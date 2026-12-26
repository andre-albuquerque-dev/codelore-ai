import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, parse } from 'node:path';
import { safeAddress, whyFailed } from '../address.ts';
import { UserError, type Config } from '../workspace.ts';

export interface Runtime {
  name: string;
  ask(agent: string, skill: string | undefined, input: string): Promise<string>;
}

const MINUTES = 60_000;
const assistant = new URL('../../assistant/.claude/', import.meta.url);

/** The same instructions an assistant reads from the documentation folder, without the header only it understands. */
export function instructions(agent: string, skill?: string): string {
  const read = (path: string) =>
    readFileSync(new URL(path, assistant), 'utf8')
      .replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '')
      .trim();
  return [
    read(`agents/${agent}.md`),
    skill && read(`skills/${skill}/SKILL.md`),
    'Você não tem ferramentas nesta execução: tudo de que precisa está na mensagem. Responda somente com o conteúdo do arquivo pedido, sem comentário antes ou depois.',
  ]
    .filter(Boolean)
    .join('\n\n');
}

/** Undefined when no model is configured: the orders are left for the assistant the company already uses. */
export function createRuntime({ runtime, model, baseUrl, command }: Config['ai']): Runtime | undefined {
  const build = (name: string, send: (system: string, input: string) => Promise<string>): Runtime => ({
    name,
    ask: async (agent, skill, input) => unwrap(await send(instructions(agent, skill), input)),
  });
  if (runtime === 'claude')
    return build(`claude ${model ?? 'sonnet'}`, (system, input) =>
      askClaude(model ?? 'sonnet', system, input),
    );
  if (runtime === 'openai') {
    if (!baseUrl || !model)
      throw new UserError('Para usar ai.runtime: openai, preencha ai.baseUrl e ai.model no codelore.yml.');
    safeAddress(baseUrl, 'ai.baseUrl');
    return build(model, (system, input) => askServer(baseUrl, model, system, input));
  }
  if (runtime === 'command') {
    if (!command) throw new UserError('Para usar ai.runtime: command, preencha ai.command no codelore.yml.');
    // The name goes into the pages, so it cannot tell where things are on this machine.
    const [, quoted, plain] = /^\s*(?:"([^"]+)"|(\S+))/.exec(command) ?? [];
    return build(parse(quoted ?? plain ?? command).name, (system, input) =>
      run(command, [], `${system}\n\n---\n\n${input}`, { shell: true }),
    );
  }
  return undefined;
}

/** Models like to put the whole file inside a code block. */
const unwrap = (text: string) => /^\s*```\w*\n([\s\S]*?)\n```\s*$/.exec(text)?.[1] ?? text.trim();

/**
 * Claude Code with the login of whoever runs it. Every way of being charged outside the plan is closed: no API key
 * reaches the process, and it stops at the first sign of paid usage. It runs without tools, hooks or MCP servers,
 * in an empty folder, because the order carries text from repositories nobody has vetted.
 */
async function askClaude(model: string, system: string, input: string): Promise<string> {
  const folder = mkdtempSync(join(tmpdir(), 'codelore-'));
  try {
    writeFileSync(join(folder, 'system.md'), system);
    const args = `-p --output-format stream-json --verbose --strict-mcp-config --setting-sources user --disable-slash-commands --no-session-persistence --permission-mode dontAsk --system-prompt-file system.md`;
    let answer: string | undefined;
    await run(
      'claude',
      [...args.split(' '), '--model', model, '--tools', '', '--settings', '{"disableAllHooks":true}'],
      input,
      { cwd: folder, env: claudeEnv(process.env), onLine: (line) => (answer ??= claudeEvent(line)) },
    );
    if (!answer) throw new UserError('O Claude Code terminou sem responder.');
    return answer;
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

/** Everything that would send the request to a paid account is left out. */
export const claudeEnv = (env: NodeJS.ProcessEnv): NodeJS.ProcessEnv => ({
  ...Object.fromEntries(
    Object.entries(env).filter(([name]) => !/^(ANTHROPIC_|CLAUDE_CODE_USE_)/i.test(name)),
  ),
  CLAUDE_CODE_DISABLE_FAST_MODE: '1',
  CLAUDE_CODE_DISABLE_1M_CONTEXT: '1',
});

/** One line of `stream-json`. Returns the answer when it comes, and refuses to go on when it would cost money. */
export function claudeEvent(line: string): string | undefined {
  if (!line.startsWith('{')) return undefined;
  const event = JSON.parse(line);
  if (event.type === 'system' && event.subtype === 'init' && event.apiKeySource !== 'none')
    throw new UserError(
      'O Claude Code está usando uma chave de API, que é cobrada à parte. Entre com a sua assinatura (claude, depois /login) e tente de novo.',
    );
  const limit = event.type === 'rate_limit_event' ? event.rate_limit_info : undefined;
  if (limit?.overageEnabled || limit?.status === 'rejected')
    throw new UserError(
      'Parei antes de gerar cobrança: o limite do plano acabou ou o uso adicional pago está ligado (claude.ai, Settings, Usage). As páginas prontas foram salvas. Rode de novo quando o limite voltar.',
    );
  if (event.type !== 'result') return undefined;
  if (event.is_error) throw new UserError(`O Claude Code não respondeu: ${event.result ?? event.subtype}`);
  return event.result;
}

/** Any server that speaks the OpenAI format: the company's own endpoint or a model on this machine. */
async function askServer(baseUrl: string, model: string, system: string, input: string): Promise<string> {
  const key = process.env.CODELORE_API_KEY;
  const response = await fetch(`${baseUrl.replace(/\/$/, '')}/chat/completions`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(key && { authorization: `Bearer ${key}`, 'api-key': key }),
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: input },
      ],
    }),
    redirect: 'error',
    signal: AbortSignal.timeout(15 * MINUTES),
  }).catch((error: Error) => {
    throw new UserError(`Não consegui falar com ${new URL(baseUrl).host}: ${whyFailed(error)}.`);
  });
  if (!response.ok)
    throw new UserError(
      `${new URL(baseUrl).host} respondeu ${response.status}: ${(await response.text()).slice(0, 300)}`,
    );
  const { choices } = (await response.json()) as {
    choices?: { message?: { content?: string }; finish_reason?: string }[];
  };
  const [choice] = choices ?? [];
  if (choice?.finish_reason === 'length')
    throw new UserError(`${model} parou no meio da resposta: o limite de saída dele é pequeno demais.`);
  if (!choice?.message?.content) throw new UserError(`${model} respondeu sem texto.`);
  return choice.message.content;
}

function run(
  program: string,
  args: string[],
  input: string,
  {
    onLine,
    ...options
  }: { cwd?: string; env?: NodeJS.ProcessEnv; shell?: boolean; onLine?: (line: string) => void },
): Promise<string> {
  return new Promise((done, fail) => {
    const child = spawn(program, args, {
      ...options,
      stdio: 'pipe',
      timeout: 15 * MINUTES,
      windowsHide: true,
    });
    let output = '';
    let errors = '';
    let rest = '';
    child.stdout.setEncoding('utf8').on('data', (chunk: string) => {
      output += chunk;
      const lines = (rest + chunk).split('\n');
      rest = lines.pop()!;
      try {
        for (const line of lines) onLine?.(line);
      } catch (error) {
        child.kill();
        fail(error);
      }
    });
    child.stderr.setEncoding('utf8').on('data', (chunk: string) => (errors += chunk));
    child.on('error', (error: NodeJS.ErrnoException) =>
      fail(
        new UserError(
          error.code === 'ENOENT'
            ? `Não encontrei o programa "${program}". Ele está instalado e no PATH?`
            : error.message,
        ),
      ),
    );
    child.on('close', (status) => {
      if (rest) onLine?.(rest);
      if (status === 0) done(output);
      else
        fail(
          new UserError(`"${program}" terminou com erro ${status}: ${(errors || output).trim().slice(-400)}`),
        );
    });
    child.stdin.on('error', () => {}).end(input);
  });
}
