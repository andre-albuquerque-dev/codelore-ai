import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stringify } from 'yaml';
import { z } from 'zod';
import { listFiles, readText } from './files.ts';
import { shortHash } from './hash.ts';
import type { Page } from './model.ts';
import { libraryPage } from './pages/library.ts';
import { UserError } from './user-error.ts';
import { parseYaml, validated } from './yaml.ts';

export { UserError };

const Config = z.strictObject({
  name: z.string().min(1),
  summary: z.string().default(''),
  repos: z
    .array(
      z.strictObject({
        path: z.string().min(1),
        id: z
          .string()
          .regex(/^[\w.-]+$/, 'use só letras, números, ponto, hífen e sublinhado')
          .optional(),
        title: z.string().optional(),
        summary: z.string().optional(),
        role: z.enum(['shell', 'microfrontend', 'library', 'service', 'other']).optional(),
        domain: z.string().optional(),
        team: z.string().optional(),
        /** Names other repositories use for this one, when the code does not say them. */
        provides: z.array(z.string()).default([]),
      }),
    )
    .min(1),
  glossary: z
    .array(
      z.strictObject({ term: z.string(), meaning: z.string(), aliases: z.array(z.string()).default([]) }),
    )
    .default([]),
  lab: z
    .strictObject({
      url: z.url().optional(),
      /** Values for route parameters: `id: p1` opens `/produto/:id` as `/produto/p1`. */
      examples: z.record(z.string(), z.coerce.string()).default({}),
      /** Where each remote is served in the environment under test. */
      remotes: z.record(z.string(), z.string()).default({}),
      /** How to get to the point that fails, by contract name: `open /x`, `click test-id`, `type test-id text`. */
      paths: z
        .record(
          z.string(),
          z.array(z.string().regex(/^(open|click|type) \S/, 'comece com open, click ou type')),
        )
        .default({}),
    })
    .prefault({}),
  ai: z
    .strictObject({
      runtime: z.enum(['none', 'claude', 'openai', 'command']).default('none'),
      model: z.string().optional(),
      /** For `openai`: address of a compatible server, such as the company's endpoint or a local Ollama. */
      baseUrl: z.url().optional(),
      /** For `command`: a program that reads the order from its input and writes the answer to its output. */
      command: z.string().min(1).optional(),
    })
    .prefault({}),
});
export type Config = z.infer<typeof Config>;

const Questions = z.array(
  z.strictObject({
    question: z.string().min(5),
    /** What a right answer has to mention. `a|b` accepts either, `a*` any ending. */
    must: z
      .array(
        z
          .string()
          .refine(
            (part) => part.split('|').every((one) => /[^\s*]/.test(one)),
            'cada alternativa precisa de um texto. Confira se sobrou uma barra "|"',
          ),
      )
      .min(1),
  }),
);

/** The folder that holds the documentation: configuration, pages, loose documents and answers. */
export class Workspace {
  readonly root: string;
  readonly config: Config;

  constructor(root: string) {
    this.root = resolve(root);
    const file = this.path('codelore.yml');
    if (!existsSync(file))
      throw new UserError(`Não encontrei codelore.yml em ${this.root}. Rode "codelore init" para criar um.`);
    this.config = validated('codelore.yml', Config, readYaml(file));
    const seen = new Set<string>();
    for (const repo of this.config.repos) {
      const folder = this.path(repo.path);
      if (!statSync(folder, { throwIfNoEntry: false })?.isDirectory())
        throw new UserError(`O repositório "${repo.path}" do codelore.yml não é uma pasta: ${folder}`);
      if (this.inside(folder) === '') throw sharedRoot(folder);
      repo.id ??= basename(folder).replace(/[^\w.-]+/g, '-');
      if (seen.has(repo.id))
        throw new UserError(
          `Dois repositórios ficaram com o nome "${repo.id}". Dê um "id" diferente a um deles no codelore.yml.`,
        );
      seen.add(repo.id);
    }
  }

  path(...parts: string[]): string {
    return resolve(this.root, ...parts);
  }

  /** Where this folder is inside a repository: `docs/produto`, or undefined when it is somewhere else. */
  inside(repository: string): string | undefined {
    const path = relative(realpathSync.native(repository), realpathSync.native(this.root));
    return path.startsWith('..') || isAbsolute(path) ? undefined : path.replaceAll('\\', '/');
  }

  /** What was read of each repository, by name and path. A citation can only point to something here. */
  readonly sources = new Map<string, Map<string, string>>();

  /** Generated files live in `.codelore`, which the workspace ignores in git. */
  cache(...parts: string[]): string {
    return this.path('.codelore', ...parts);
  }

  readJson<T>(path: string): T | undefined {
    return existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as T) : undefined;
  }

  write(path: string, content: string) {
    mkdirSync(dirname(path), { recursive: true });
    // The working files carry excerpts of code. They stay out of git even where a `.gitignore` already existed.
    const ignore = this.cache('.gitignore');
    if (path.startsWith(this.cache()) && !existsSync(ignore)) writeFileSync(ignore, '*\n');
    writeFileSync(path, content);
  }

  /** Documents that lived on someone's machine, dropped in `acervo/`. */
  async looseDocuments(): Promise<Page[]> {
    const folder = this.path('acervo');
    if (!existsSync(folder)) return [];
    const files = (await listFiles(folder)).filter(
      (file) => /\.(md|txt)$/i.test(file) && !/^leia-me\.md$/i.test(file),
    );
    return files.flatMap((file) => {
      const read = readText(folder, file);
      return read?.text.trim() ? [libraryPage(file, read.text)] : [];
    });
  }

  /** People answer in `respostas.yml`: question id, answer, who and when. */
  get answers(): Record<string, { answer: string; by?: string; at?: string }> {
    const file = this.path('respostas.yml');
    if (!existsSync(file)) return {};
    const Answers = z.record(
      z.string(),
      z.strictObject({
        answer: z.string().min(1),
        by: z.string().optional(),
        at: z.coerce.string().optional(),
      }),
    );
    return validated('respostas.yml', Answers, readYaml(file) ?? {});
  }

  /** What the team really asks, in `perguntas.yml`, with what a right answer has to mention. */
  get questions(): { id: string; question: string; must: string[]; mark: string }[] {
    const file = this.path('perguntas.yml');
    if (!existsSync(file)) return [];
    return validated('perguntas.yml', Questions, readYaml(file) ?? []).map(({ question, must }, i) => ({
      id: `q${i + 1}`,
      question,
      must,
      mark: shortHash(JSON.stringify([question, must])),
    }));
  }
}

const sharedRoot = (folder: string) =>
  new UserError(
    `A documentação não pode ficar na raiz do repositório que ela descreve (${folder}), porque os arquivos dos dois se misturariam. Crie uma pasta só para ela: codelore init . -C documentacao`,
  );

const readYaml = (file: string) => parseYaml(basename(file), readFileSync(file, 'utf8'));

/** Agents, skills and instructions for the AI assistant of whoever opens the documentation folder. */
const ASSISTANT = fileURLToPath(new URL('../assistant/', import.meta.url));
const CLI = fileURLToPath(new URL('./cli.ts', import.meta.url));

/**
 * Creates the workspace files. Never overwrites one that already exists. A path to a folder full of repositories
 * stands for all of them.
 */
export function createWorkspace(root: string, name: string, paths: string[]): string[] {
  const isRepo = (folder: string) =>
    existsSync(join(folder, '.git')) || existsSync(join(folder, 'package.json'));
  const repos = paths.flatMap((path) => {
    const folder = resolve(path);
    if (!statSync(folder, { throwIfNoEntry: false })?.isDirectory())
      throw new UserError(`"${path}" não é uma pasta.`);
    const inside = readdirSync(folder).map((child) => join(folder, child));
    const own = [resolve(root), dirname(ASSISTANT)];
    const found = isRepo(folder) ? [folder] : inside.filter((child) => isRepo(child) && !own.includes(child));
    return found.length ? found : [folder];
  });
  if (repos.includes(resolve(root))) throw sharedRoot(root);
  // Relative paths, so the file works for whoever clones the repositories side by side.
  const fromRoot = (path: string) => relative(root, path).replaceAll('\\', '/');
  const server = { type: 'stdio', command: 'node', args: [fromRoot(CLI), 'mcp', '-C', '.'] };
  const files: Record<string, string> = {
    'codelore.yml': `# Todas as opções: https://github.com/andre-albuquerque-dev/codelore-ai/blob/main/docs/configuracao.md\n${stringify({ name, summary: '', repos: repos.length ? repos.map((path) => ({ path: fromRoot(path) })) : [{ path: '../meu-repositorio' }] }, { lineWidth: 0 })}`,
    '.mcp.json': `${JSON.stringify({ mcpServers: { codelore: server } }, null, 2)}\n`,
    [join('.vscode', 'mcp.json')]: `${JSON.stringify({ servers: { codelore: server } }, null, 2)}\n`,
    '.gitignore': '.codelore/\nportal/\nout/\n',
    'respostas.yml':
      '# Respostas das pessoas às perguntas que o código não responde.\n# O portal mostra o identificador de cada pergunta e monta este trecho para você copiar.\n',
    [join('acervo', 'LEIA-ME.md')]:
      '# Acervo\n\nColoque aqui os documentos soltos que hoje estão na máquina das pessoas (.md ou .txt). Eles entram na busca do portal, marcados como não verificados.\n',
    ...Object.fromEntries(
      readdirSync(ASSISTANT, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => join(entry.parentPath, entry.name))
        .map((file) => [relative(ASSISTANT, file), readFileSync(file, 'utf8')]),
    ),
  };
  const created: string[] = [];
  for (const [path, content] of Object.entries(files)) {
    const full = join(root, path);
    if (existsSync(full)) continue;
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content);
    created.push(path);
  }
  return created;
}
