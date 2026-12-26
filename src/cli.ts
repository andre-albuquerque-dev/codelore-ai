#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { once } from 'node:events';
import { basename, relative, resolve } from 'node:path';
import { isConclusion, type Atlas, type LabResult, type Page } from './model.ts';
import type { Step } from './agents/team.ts';
import { count, listed, nameOf } from './text.ts';
import { createWorkspace, UserError, Workspace } from './workspace.ts';

// On Windows, a `git.exe` or `claude.exe` inside the current folder would run in the place of the real one.
process.env.NoDefaultCurrentDirectoryInExePath = '1';

const HELP = `CodeLore: a documentação de todos os repositórios em um lugar só, com prova no código.

Uso: codelore <comando> [opções]

Começar
  init [pastas...]         cria a pasta da documentação. Aceita repositórios ou uma pasta cheia deles
  scan                     lê os repositórios e mostra o que encontrou (sem IA e sem rede)
  build                    gera o portal em um único arquivo HTML
  add [arquivos...]        traz documentos soltos e reuniões: transcrição do Teams, Word, PDF, PowerPoint,
                           Excel, página do Confluence ou uma pasta com tudo isso

Escrever
  write [página...]        a equipe de IA escreve e confere as páginas que faltam ou ficaram para trás
  edit <página>            copia uma página para docs/, para uma pessoa editar
  approve <página> --by    registra que uma pessoa do time leu e confirma a página
  exam                     mede quantas perguntas do time (perguntas.yml) a documentação responde
                           A página é chamada pelo nome que aparece no endereço dela no portal, como
                           visao-geral ou repo-loja. "codelore edit", sem nome, mostra todas

Testar
  lab                      provoca os defeitos em um navegador e registra o que acontece

Manter e publicar
  check                    compara a documentação com o código. Sai com erro se algo ficou para trás
  export <formato>         markdown, confluence ou playwright
  mcp                      responde a assistentes de IA pelo protocolo MCP

Opções
  -C, --folder <pasta>     pasta da documentação, onde fica o codelore.yml (padrão: a atual)
  --name <nome>            nome do produto, no init
  --url <endereço>         ambiente do laboratório (padrão: lab.url do codelore.yml)
  --only <texto>           só os defeitos cujo identificador contém o texto
  --login                  abre uma janela para você entrar na sua conta antes de o laboratório começar
  --by <nome>              quem aprova a página
  --publish                envia ao Confluence. Sem ela, export confluence só consulta e mostra o que faria
  -h, --help               mostra esta ajuda`;

const { values, positionals } = readOptions();
const [command = 'help', ...args] = positionals;

const commands: Record<string, () => Promise<void> | void> = {
  help: () => console.log(HELP),

  init() {
    const root = resolve(values.folder);
    const created = createWorkspace(root, values.name ?? basename(root), args);
    console.log(
      created.length
        ? `Criado:\n${created.map((file) => `  ${file}`).join('\n')}`
        : 'Nada a criar: os arquivos já existem.',
    );
    console.log(
      args.length
        ? '\nPróximo passo: codelore scan'
        : '\nEdite a lista "repos" do codelore.yml e rode: codelore scan',
    );
  },

  async scan() {
    const atlas = await scan(open());
    const { repos, contracts, journeys, findings, recipes, questions } = atlas;
    console.log(
      `${atlas.name}: ${count(repos.length, 'repositório', 'repositórios')}, ${count(contracts.length, 'contrato', 'contratos')} entre eles, ${count(journeys.length, 'tela', 'telas')}.`,
    );
    const answers = Object.values(atlas.coverage).flatMap((coverage) =>
      Object.values(coverage).map((answer) => answer.by),
    );
    const share = (by: string) => `${answers.filter((x) => x === by).length} de ${answers.length}`;
    console.log(
      `Perguntas básicas respondidas por documentos: ${share('docs')}. Respondidas agora pelo código: ${share('code')}. Sem resposta: ${share('nobody')}.`,
    );
    console.log(
      `${count(recipes.length, 'defeito pronto', 'defeitos prontos')} para simular e ${count(questions.length, 'pergunta', 'perguntas')} para as pessoas-chave.\n`,
    );
    const label = { high: 'grave', medium: 'médio', low: 'leve' };
    for (const finding of findings) console.log(`  ${label[finding.severity].padEnd(6)} ${finding.title}`);
  },

  async add() {
    const workspace = open();
    const { addFiles } = await import('./intake/add.ts');
    const added = await addFiles(workspace, args);
    if (!added.length)
      throw new UserError(
        'Diga quais arquivos ou pastas: codelore add "C:\\caminho\\Planning.vtt". Eles também podem ser colocados em acervo/ antes de rodar codelore add.',
      );
    for (const { from, file, note, people } of added) {
      console.log(file ? `acervo/${file}\n  ${note}` : `${from}: não li: ${note}.`);
      if (people.length) console.log(`  ${people.join('\n  ')}`);
    }
    const files = added.filter(({ file }) => file).length;
    if (files !== added.length) process.exitCode = 1;
    if (files)
      console.log(
        `\nLeia ${files === 1 ? 'o texto' : 'os textos'} antes de seguir, e apague o que não deve sair daqui: "codelore write" envia para a IA. O nome de quem só foi citado continua no texto. Documentos aparecem inteiros no portal. De reuniões, só os trechos que as páginas citam.\n\nPróximo passo: codelore write`,
      );
  },

  async write() {
    const workspace = open();
    const { workLeft } = await import('./agents/work.ts');
    const { isTask, runTeam } = await import('./agents/team.ts');
    const { createRuntime } = await import('./agents/runtime.ts');
    const runtime = createRuntime(workspace.config.ai);
    const label = { write: 'escrever', fix: 'corrigir', review: 'conferir', sort: 'dar destino' };
    const show = (step: Step) => {
      if (step.do === 'saved')
        return console.log(
          `${step.page}: salva em docs/${step.page}.md, com ${count(step.saved.review!.claims.supported, 'afirmação provada', 'afirmações provadas')}`,
        );
      if (step.do === 'sorted')
        return console.log(
          `${step.page}: ${count(step.documents, 'documento', 'documentos')} com destino. Corrija ali o que não estiver certo.`,
        );
      if (step.do === 'stopped')
        return console.log(
          `${step.page}: parada, precisa de uma pessoa\n${step.problems.map((p) => `  - ${p}`).join('\n')}`,
        );
      console.log(`${step.page}: ${label[step.do]}`);
      for (const problem of step.problems) console.log(`  - ${problem}`);
      if (runtime) return;
      console.log(`  agente: ${step.agent}${step.skill ? `, habilidade ${step.skill}` : ''}`);
      console.log(`  ler: ${step.read.map(short).join(' ')}\n  salvar em: ${short(step.answer)}`);
    };

    // What a meeting agreed on reaches the other pages only after its own page is ready, so it goes in turns.
    const done = new Set<string>();
    for (;;) {
      const atlas = await scan(workspace);
      const work = workLeft(workspace, atlas, {
        only: args,
        done,
        runtime: runtime?.name ?? 'assistente',
      });
      if (!done.size) tellOwners(atlas);
      if (!work.length) break;
      for (const { about } of work) done.add(about);
      const jobs = work.map(({ next }) => next);
      if (runtime) {
        console.log(
          `${count(jobs.length, 'tarefa', 'tarefas')} para ${runtime.name}. As ordens levam trechos do código, das reuniões e dos documentos para esse modelo.\n`,
        );
        await runTeam(workspace, jobs, runtime, show);
        continue;
      }
      const steps = jobs.map((next) => next());
      steps.forEach(show);
      if (steps.some(isTask))
        return console.log(
          '\nPeça ao seu assistente de IA para seguir a habilidade "documentar" ou configure ai.runtime no codelore.yml.',
        );
    }
    if (!done.size) console.log('Nenhuma página para escrever.');
  },

  async exam() {
    const workspace = open();
    const { advanceExam } = await import('./agents/exam.ts');
    const { createRuntime } = await import('./agents/runtime.ts');
    const { readFileSync } = await import('node:fs');
    const atlas = await scan(workspace);
    const runtime = createRuntime(workspace.config.ai);
    let step = advanceExam(workspace, atlas, runtime?.name ?? 'assistente');
    if (step.do === 'answer' && runtime) {
      for (const { read, answer } of step.orders)
        workspace.write(answer, await runtime.ask('leitor', undefined, readFileSync(read, 'utf8')));
      step = advanceExam(workspace, atlas, runtime.name);
    }
    if (step.do === 'answer') {
      console.log('Falta responder. Chame um agente leitor novo para cada ordem:');
      for (const { read, answer, problem } of step.orders)
        console.log(
          `  ler: ${short(read)}\n  salvar em: ${short(answer)}${problem ? `\n  - ${problem}` : ''}`,
        );
      if (runtime) process.exitCode = 1;
      return;
    }
    const { questions } = step.exam;
    for (const { question, before, after } of questions)
      console.log(`  ${before ? 'sim' : 'não'}  ${after ? 'sim' : 'não'}  ${question}`);
    const right = (when: 'before' | 'after') => questions.filter((question) => question[when]).length;
    console.log(
      `\nCom os documentos que já existiam: ${right('before')} de ${questions.length}. Com esta documentação: ${right('after')} de ${questions.length}.`,
    );
  },

  async edit() {
    const workspace = open();
    const { savePage } = await import('./pages/store.ts');
    const { basisOf, proofs } = await import('./pages/basis.ts');
    const atlas = await scan(workspace);
    const page = find(atlas);
    if (page.author === 'template')
      savePage(workspace, {
        ...page,
        author: 'human',
        basis: basisOf(page.body, proofs(workspace, atlas), []),
      });
    console.log(`Edite docs/${page.id}.md. As linhas {{...}} viram tabelas e mapas, sempre atualizados.`);
  },

  async approve() {
    if (!values.by) throw new UserError('Diga quem aprova: codelore approve <página> --by "Nome"');
    const workspace = open();
    const { savePage } = await import('./pages/store.ts');
    const { basisOf, proofs } = await import('./pages/basis.ts');
    const atlas = await scan(workspace);
    const page = find(atlas);
    if (page.author === 'template')
      throw new UserError(
        'Esta página é montada a partir do código a cada leitura e não precisa de aprovação.',
      );
    // Whoever approves confirms the text against the code of today, so what is gone no longer counts.
    const kept = Object.entries(page.basis).filter(([id]) => isConclusion(id) && !page.changed?.includes(id));
    savePage(workspace, {
      ...page,
      basis: basisOf(
        page.body,
        proofs(workspace, atlas),
        kept.map(([, line]) => line),
      ),
      approval: { by: values.by, at: new Date().toISOString().slice(0, 10) },
      read: Object.fromEntries((workspace.excerpts.get(page.id) ?? []).map(({ mark, file }) => [mark, file])),
    });
    console.log(`${page.title}: aprovada por ${values.by}.`);
  },

  async lab() {
    const workspace = open();
    const { lab } = workspace.config;
    const url = values.url ?? lab.url;
    if (!url) throw new UserError('Informe o ambiente com --url ou preencha lab.url no codelore.yml.');
    const atlas = await scan(workspace);
    const { runLab } = await import('./lab/run.ts');
    const label: Record<LabResult['verdict'], string> = {
      survived: 'resistiu',
      degraded: 'avisou',
      broke: 'QUEBROU',
      'not-reached': 'não chegou',
    };
    console.log(`Provocando defeitos em ${url}\n`);
    const file = workspace.path('laboratorio.json');
    const all = workspace.readJson<Record<string, LabResult>>(file) ?? {};
    const save = () =>
      workspace.write(
        file,
        `${JSON.stringify(Object.fromEntries(Object.entries(all).sort(([a], [b]) => a.localeCompare(b))), null, 2)}\n`,
      );
    // A long run that is interrupted keeps what it already saw.
    process.once('SIGINT', () => {
      save();
      process.exit(130);
    });
    try {
      await runLab(atlas, {
        ...lab,
        url,
        only: values.only,
        signedIn: values.login ? signedIn : undefined,
        onResult: (recipe, result) => {
          const old = all[recipe.id];
          // Not getting there today does not undo what was seen on another day.
          const stays =
            result.verdict === 'not-reached' && old?.mark === recipe.mark && old.verdict !== 'not-reached';
          if (!stays) all[recipe.id] = result;
          console.log(
            `  ${label[result.verdict].padEnd(10)} ${recipe.title}: ${result.detail}${stays ? ' Continua valendo o resultado anterior.' : ''}`,
          );
        },
      });
    } finally {
      save();
    }
    console.log(`\nResultados em ${file}`);
  },

  async build() {
    const workspace = open();
    const { buildPortal } = await import('./portal.ts');
    const file = workspace.path('portal', 'index.html');
    await buildPortal(await scan(workspace), file);
    console.log(`Portal pronto: ${file}`);
  },

  async export() {
    const workspace = open();
    const [format] = args;
    if (format === 'markdown') {
      const { exportMarkdown } = await import('./export/markdown.ts');
      const folder = workspace.path('out', 'markdown');
      console.log(
        `${count(exportMarkdown(await scan(workspace), folder).length, 'arquivo', 'arquivos')} em ${folder}`,
      );
    } else if (format === 'playwright') {
      const { exportPlaywright } = await import('./export/playwright.ts');
      const file = workspace.path('out', 'defeitos.spec.ts');
      workspace.write(file, exportPlaywright(await scan(workspace), workspace.config.lab));
      console.log(`Testes em ${file}`);
    } else if (format === 'confluence') {
      const { planConfluence, publishConfluence } = await import('./export/confluence.ts');
      const folder = workspace.path('out', 'confluence');
      const results = await publishConfluence(planConfluence(await scan(workspace)), {
        folder,
        publish: values.publish,
      });
      const label = { create: 'criar', update: 'atualizar', skip: 'igual', blocked: 'BLOQUEADA' };
      for (const { action, title, reason } of results)
        console.log(`  ${label[action].padEnd(10)} ${title}${reason ? `: ${reason}` : ''}`);
      console.log(
        values.publish
          ? '\nPublicação terminada.'
          : `\nNada foi publicado. As páginas estão em ${folder}. Para publicar: codelore export confluence --publish`,
      );
      if (results.some(({ action }) => action === 'blocked')) process.exitCode = 1;
    } else throw new UserError('Escolha o formato: codelore export markdown, confluence ou playwright.');
  },

  async mcp() {
    const { startMcp } = await import('./mcp.ts');
    await startMcp(open());
  },

  async check() {
    const { checkHealth } = await import('./check.ts');
    const { stale, broken, report } = checkHealth(await scan(open()));
    console.log(report);
    if (stale.length || broken.length) process.exitCode = 1;
  },
};

const short = (file: string) => relative(process.cwd(), file).replaceAll('\\', '/');

function readOptions() {
  try {
    return parseArgs({
      allowPositionals: true,
      options: {
        folder: { type: 'string', short: 'C', default: '.' },
        name: { type: 'string' },
        url: { type: 'string' },
        only: { type: 'string' },
        login: { type: 'boolean' },
        by: { type: 'string' },
        publish: { type: 'boolean' },
        help: { type: 'boolean', short: 'h' },
      },
    });
  } catch (error) {
    const { code, message } = error as NodeJS.ErrnoException;
    const option = /'(-[^\s']+)/.exec(message)?.[1] ?? '';
    const problem =
      code === 'ERR_PARSE_ARGS_UNKNOWN_OPTION' ? 'Não conheço a opção' : 'Confira o valor da opção';
    console.error(`${problem} "${option}". Veja: codelore --help`);
    process.exit(1);
  }
}

/** Waits for Enter. Whoever runs the lab signs in by hand, in the window of the product. */
async function signedIn() {
  console.log(
    'Entre na sua conta na janela que abriu. Quando a tela do produto aparecer, volte aqui e tecle Enter.\n',
  );
  await Promise.race([once(process.stdin, 'data'), once(process.stdin, 'end')]);
  process.stdin.pause();
}

/** The pages people wrote are theirs. They are told what changed, and decide what to do. */
function tellOwners({ pages, material }: Atlas) {
  for (const { id, author, section, status, waiting = [] } of pages) {
    if (author !== 'human' || section === 'library' || (args.length && !args.some((arg) => id.includes(arg))))
      continue;
    const news = material.filter(({ file }) => waiting.includes(file)).map(nameOf);
    if (status !== 'stale' && !news.length) continue;
    console.log(
      `docs/${id}.md: uma pessoa editou esta página, então não mexo nela.${status === 'stale' ? ' O código mudou.' : ''}${news.length ? ` Chegou material sobre ela: ${listed(news)}.` : ''} Depois de revisar: codelore approve ${id} --by "Nome"`,
    );
  }
}

function open(): Workspace {
  return new Workspace(values.folder);
}

function find(atlas: Atlas): Page {
  const page = atlas.pages.find(({ id, section }) => id === args[0] && section !== 'library');
  if (!page)
    throw new UserError(
      `${args[0] ? `Não conheço a página "${args[0]}"` : 'Diga qual página'}. Páginas: ${atlas.pages
        .filter((p) => p.section !== 'library')
        .map((p) => p.id)
        .join(', ')}`,
    );
  return page;
}

/** Progress goes to the error output, so the result of a command can be sent to a file. */
async function scan(workspace: Workspace): Promise<Atlas> {
  const { buildAtlas } = await import('./atlas.ts');
  let read = 0;
  const total = workspace.config.repos.length;
  const atlas = await buildAtlas(workspace, ({ id, commit, committedAt }, note) => {
    const version = commit ? ` no commit ${commit.slice(0, 7)}, de ${committedAt!.slice(0, 10)}` : '';
    console.error(`[${++read}/${total}] ${id}${version}${note ? `: ${note}` : ''}`);
  });
  workspace.write(workspace.cache('atlas.json'), JSON.stringify(atlas));
  const waiting = await workspace.readAcervo();
  if (waiting.length)
    console.error(
      `Em acervo/, falta trazer ${count(waiting.length, 'arquivo', 'arquivos')}: ${waiting.slice(0, 5).join(', ')}${waiting.length > 5 ? ' e outros' : ''}. Rode: codelore add`,
    );
  return atlas;
}

try {
  const run = commands[values.help ? 'help' : command];
  if (!run) throw new UserError(`Não conheço o comando "${command}". Veja: codelore --help`);
  await run();
} catch (error) {
  if (!(error instanceof UserError)) throw error;
  console.error(`\n${error.message}`);
  process.exitCode = 1;
}
