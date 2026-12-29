#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { once } from 'node:events';
import { basename, relative, resolve } from 'node:path';
import { isConclusion, type Atlas, type LabResult, type Page } from './model.ts';
import type { Step } from './agents/team.ts';
import { count, day, listed, nameOf } from './text.ts';
import { createWorkspace, UserError, Workspace } from './workspace.ts';

// On Windows, a `git.exe` or `claude.exe` inside the current folder would run in the place of the real one.
process.env.NoDefaultCurrentDirectoryInExePath = '1';

const HELP = `CodeLore: the documentation of all your repositories in one place, with proof in the code.

Usage: codelore <command> [options]

Get started
  start                    opens CodeLore in the browser: paste the repository addresses, get the documentation
  connect [addresses...]   the same from the terminal. Downloads each repository, or updates them all
  init [folders...]        creates the documentation folder. Takes repositories or a folder full of them
  scan                     reads the repositories and shows what it found (no AI, no network)
  build                    builds the portal as a single HTML file
  add [files...]           brings in loose documents and meetings: Teams transcript, Word, PDF, PowerPoint,
                           Excel, Confluence page or a folder with all of these

Write
  write [page...]          the AI team writes and reviews the pages that are missing or out of date
  edit <page>              copies a page to docs/ so a person can edit it
  approve <page> --by      records that someone on the team read and confirmed the page
  exam                     measures how many team questions (questions.yml) the documentation answers
                           A page goes by the name in its portal address, such as overview or
                           repo-store. "codelore edit" with no name lists them all

Test
  lab                      causes the defects in a browser and records what happens

Maintain and publish
  check                    compares the documentation with the code. Exits with an error if anything is out of date
  export <format>          markdown, confluence or playwright
  mcp                      serves AI assistants over the MCP protocol

Options
  -C, --folder <folder>    documentation folder, where codelore.yml is (default: the current one)
  --name <name>            product name, for init
  --url <address>          lab environment (default: lab.url in codelore.yml)
  --only <text>            only the defects whose id contains the text
  --login                  opens a window so you can sign in before the lab starts
  --by <name>              who approves the page
  --publish                sends to Confluence. Without it, export confluence only reads and shows what it would do
  -h, --help               shows this help`;

const { values, positionals } = readOptions();
const [command = 'help', ...args] = positionals;

const commands: Record<string, () => Promise<void> | void> = {
  help: () => console.log(HELP),

  async start() {
    const { startApp } = await import('./app.ts');
    const { address } = await startApp(resolve(values.folder), { open: true });
    console.log(`CodeLore is open at ${address}\nOnly this machine can reach it. Press Ctrl+C to close it.`);
  },

  async connect() {
    const { connect } = await import('./connect.ts');
    const results = await connect(resolve(values.folder), args, {
      name: values.name,
      onRepo: (source, step) => console.error(`${step}: ${source}`),
    });
    if (!results.length)
      throw new UserError('Say which repository: codelore connect https://github.com/owner/name');
    const failed = results.filter(({ problem }) => problem);
    for (const { source, problem } of failed) console.error(`\n${source}\n  ${problem}`);
    if (failed.length) process.exitCode = 1;
    if (failed.length < results.length) console.log('\nNext step: codelore build');
  },

  init() {
    const root = resolve(values.folder);
    const created = createWorkspace(root, values.name ?? basename(root), args);
    console.log(
      created.length
        ? `Created:\n${created.map((file) => `  ${file}`).join('\n')}`
        : 'Nothing to create: the files already exist.',
    );
    console.log(
      args.length
        ? '\nNext step: codelore scan'
        : '\nEdit the "repos" list in codelore.yml and run: codelore scan',
    );
  },

  async scan() {
    const atlas = await scan(open());
    const { repos, contracts, journeys, findings, recipes, questions } = atlas;
    console.log(
      `${atlas.name}: ${count(repos.length, 'repository', 'repositories')}, ${count(contracts.length, 'contract', 'contracts')} between them, ${count(journeys.length, 'screen', 'screens')}.`,
    );
    const answers = Object.values(atlas.coverage).flatMap((coverage) =>
      Object.values(coverage).map((answer) => answer.by),
    );
    const share = (by: string) => `${answers.filter((x) => x === by).length} of ${answers.length}`;
    console.log(
      `Basic questions answered by documents: ${share('docs')}. Now answered by the code: ${share('code')}. Unanswered: ${share('nobody')}.`,
    );
    console.log(
      `${count(recipes.length, 'defect', 'defects')} ready to simulate and ${count(questions.length, 'question', 'questions')} for key people.\n`,
    );
    const label = { high: 'high', medium: 'medium', low: 'low' };
    for (const finding of findings) console.log(`  ${label[finding.severity].padEnd(6)} ${finding.title}`);
  },

  async add() {
    const workspace = open();
    const { addFiles } = await import('./intake/add.ts');
    const added = await addFiles(workspace, args);
    if (!added.length)
      throw new UserError(
        'Say which files or folders: codelore add "C:\\path\\Planning.vtt". You can also put them in material/ before running codelore add.',
      );
    for (const { from, file, note, people } of added) {
      console.log(file ? `material/${file}\n  ${note}` : `${from}: not read: ${note}.`);
      if (people.length) console.log(`  ${people.join('\n  ')}`);
    }
    const files = added.filter(({ file }) => file).length;
    if (files !== added.length) process.exitCode = 1;
    if (files)
      console.log(
        `\nRead the ${files === 1 ? 'text' : 'texts'} before you go on, and delete anything that must not leave this machine: "codelore write" sends it to the AI. Names of people who were only mentioned stay in the text. Documents appear in full in the portal. From meetings, only the excerpts the pages cite.\n\nNext step: codelore write`,
      );
  },

  async write() {
    const workspace = open();
    const { workLeft } = await import('./agents/work.ts');
    const { isTask, runTeam } = await import('./agents/team.ts');
    const { createRuntime } = await import('./agents/runtime.ts');
    const runtime = createRuntime(workspace.config.ai);
    const label = { write: 'write', fix: 'fix', review: 'review', sort: 'assign' };
    const show = (step: Step) => {
      if (step.do === 'saved')
        return console.log(
          `${step.page}: saved to docs/${step.page}.md, with ${count(step.saved.review!.claims.supported, 'proven claim', 'proven claims')}`,
        );
      if (step.do === 'sorted')
        return console.log(
          `${step.page}: ${count(step.documents, 'document', 'documents')} assigned to pages. Fix anything that is wrong there.`,
        );
      if (step.do === 'stopped')
        return console.log(
          `${step.page}: stopped, needs a person\n${step.problems.map((p) => `  - ${p}`).join('\n')}`,
        );
      console.log(`${step.page}: ${label[step.do]}`);
      for (const problem of step.problems) console.log(`  - ${problem}`);
      if (runtime) return;
      console.log(`  agent: ${step.agent}${step.skill ? `, skill ${step.skill}` : ''}`);
      console.log(`  read: ${step.read.map(short).join(' ')}\n  save to: ${short(step.answer)}`);
    };

    // What a meeting agreed on reaches the other pages only after its own page is ready, so it goes in turns.
    const done = new Set<string>();
    for (;;) {
      const atlas = await scan(workspace);
      const work = workLeft(workspace, atlas, {
        only: args,
        done,
        runtime: runtime?.name ?? 'assistant',
      });
      if (!done.size) tellOwners(atlas);
      if (!work.length) break;
      for (const { about } of work) done.add(about);
      const jobs = work.map(({ next }) => next);
      if (runtime) {
        console.log(
          `${count(jobs.length, 'task', 'tasks')} for ${runtime.name}. The writing orders send excerpts of code, meetings and documents to that model.\n`,
        );
        await runTeam(workspace, jobs, runtime, show);
        continue;
      }
      const steps = jobs.map((next) => next());
      steps.forEach(show);
      if (steps.some(isTask))
        return console.log(
          '\nAsk your AI assistant to follow the "document" skill, or set ai.runtime in codelore.yml.',
        );
    }
    if (!done.size) console.log('No pages to write.');
  },

  async exam() {
    const workspace = open();
    const { advanceExam } = await import('./agents/exam.ts');
    const { createRuntime } = await import('./agents/runtime.ts');
    const { readFileSync } = await import('node:fs');
    const atlas = await scan(workspace);
    const runtime = createRuntime(workspace.config.ai);
    let step = advanceExam(workspace, atlas, runtime?.name ?? 'assistant');
    if (step.do === 'answer' && runtime) {
      for (const { read, answer } of step.orders)
        workspace.write(answer, await runtime.ask('reader', undefined, readFileSync(read, 'utf8')));
      step = advanceExam(workspace, atlas, runtime.name);
    }
    if (step.do === 'answer') {
      console.log('Answers are missing. Start a new reader agent for each order:');
      for (const { read, answer, problem } of step.orders)
        console.log(
          `  read: ${short(read)}\n  save to: ${short(answer)}${problem ? `\n  - ${problem}` : ''}`,
        );
      if (runtime) process.exitCode = 1;
      return;
    }
    const { questions } = step.exam;
    for (const { question, before, after } of questions)
      console.log(`  ${before ? 'yes' : 'no '}  ${after ? 'yes' : 'no '}  ${question}`);
    const right = (when: 'before' | 'after') => questions.filter((question) => question[when]).length;
    console.log(
      `\nWith the documents that already existed: ${right('before')} of ${questions.length}. With this documentation: ${right('after')} of ${questions.length}.`,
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
    console.log(`Edit docs/${page.id}.md. The {{...}} lines turn into tables and maps that stay up to date.`);
  },

  async approve() {
    if (!values.by) throw new UserError('Say who approves: codelore approve <page> --by "Name"');
    const workspace = open();
    const { savePage } = await import('./pages/store.ts');
    const { basisOf, proofs } = await import('./pages/basis.ts');
    const atlas = await scan(workspace);
    const page = find(atlas);
    if (page.author === 'template')
      throw new UserError('This page is rebuilt from the code on every scan and needs no approval.');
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
    console.log(`${page.title}: approved by ${values.by}.`);
  },

  async lab() {
    const workspace = open();
    const { lab } = workspace.config;
    const url = values.url ?? lab.url;
    if (!url) throw new UserError('Pass the environment with --url, or set lab.url in codelore.yml.');
    const atlas = await scan(workspace);
    const { runLab } = await import('./lab/run.ts');
    const label: Record<LabResult['verdict'], string> = {
      survived: 'survived',
      degraded: 'warned',
      broke: 'BROKE',
      'not-reached': 'not reached',
    };
    console.log(`Causing defects at ${url}\n`);
    const file = workspace.path('lab.json');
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
            `  ${label[result.verdict].padEnd(11)} ${recipe.title}: ${result.detail}${stays ? ' The earlier result still stands.' : ''}`,
          );
        },
      });
    } finally {
      save();
    }
    console.log(`\nResults in ${file}`);
  },

  async build() {
    const workspace = open();
    const { buildPortal } = await import('./portal.ts');
    const file = workspace.path('portal', 'index.html');
    await buildPortal(await scan(workspace), file);
    console.log(`Portal ready: ${file}`);
  },

  async export() {
    const workspace = open();
    const [format] = args;
    if (format === 'markdown') {
      const { exportMarkdown } = await import('./export/markdown.ts');
      const folder = workspace.path('out', 'markdown');
      console.log(
        `${count(exportMarkdown(await scan(workspace), folder).length, 'file', 'files')} in ${folder}`,
      );
    } else if (format === 'playwright') {
      const { exportPlaywright } = await import('./export/playwright.ts');
      const file = workspace.path('out', 'defects.spec.ts');
      workspace.write(file, exportPlaywright(await scan(workspace), workspace.config.lab));
      console.log(`Tests in ${file}`);
    } else if (format === 'confluence') {
      const { planConfluence, publishConfluence } = await import('./export/confluence.ts');
      const folder = workspace.path('out', 'confluence');
      const results = await publishConfluence(planConfluence(await scan(workspace)), {
        folder,
        publish: values.publish,
      });
      const label = { create: 'create', update: 'update', skip: 'same', blocked: 'BLOCKED' };
      for (const { action, title, reason } of results)
        console.log(`  ${label[action].padEnd(10)} ${title}${reason ? `: ${reason}` : ''}`);
      console.log(
        values.publish
          ? '\nPublishing finished.'
          : `\nNothing was published. The pages are in ${folder}. To publish: codelore export confluence --publish`,
      );
      if (results.some(({ action }) => action === 'blocked')) process.exitCode = 1;
    } else throw new UserError('Choose a format: codelore export markdown, confluence or playwright.');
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
    const problem = code === 'ERR_PARSE_ARGS_UNKNOWN_OPTION' ? 'Unknown option' : 'Check the value of option';
    console.error(`${problem} "${option}". See: codelore --help`);
    process.exit(1);
  }
}

/** Waits for Enter. Whoever runs the lab signs in by hand, in the window of the product. */
async function signedIn() {
  console.log(
    'Sign in using the window that opened. When the product screen appears, come back here and press Enter.\n',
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
      `docs/${id}.md: a person edited this page, so it stays as it is.${status === 'stale' ? ' The code changed.' : ''}${news.length ? ` New material about it: ${listed(news)}.` : ''} After you review it: codelore approve ${id} --by "Name"`,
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
      `${args[0] ? `Unknown page "${args[0]}"` : 'Say which page'}. Pages: ${atlas.pages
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
    const version = commit ? ` at commit ${commit.slice(0, 7)}, ${day(committedAt!)}` : '';
    console.error(`[${++read}/${total}] ${id}${version}${note ? `: ${note}` : ''}`);
  });
  workspace.write(workspace.cache('atlas.json'), JSON.stringify(atlas));
  const waiting = await workspace.readMaterial();
  if (waiting.length)
    console.error(
      `material/ has ${count(waiting.length, 'file', 'files')} not brought in yet: ${waiting.slice(0, 5).join(', ')}${waiting.length > 5 ? ' and others' : ''}. Run: codelore add`,
    );
  return atlas;
}

try {
  const run = commands[values.help ? 'help' : command];
  if (!run) throw new UserError(`Unknown command "${command}". See: codelore --help`);
  await run();
} catch (error) {
  if (!(error instanceof UserError)) throw error;
  console.error(`\n${error.message}`);
  process.exitCode = 1;
}
