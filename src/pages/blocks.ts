import { QUESTION_TEXT } from '../coverage.ts';
import { neededFor } from '../impact.ts';
import {
  QUESTIONS,
  type Atlas,
  type Contract,
  type Fact,
  type FactKind,
  type FactOf,
  type Finding,
  type Journey,
  type OpenQuestion,
  type Question,
  type Recipe,
  type RepoRole,
} from '../model.ts';
import { codeSpan as code, day, listed, literal } from '../text.ts';

/**
 * A page is prose with blocks in the middle. A block is a line such as `{{commands aurora-cart}}`: it says what
 * to show, and the data comes from the atlas at the moment of display. That keeps tables right without asking
 * any person or model to copy them. This file is safe to use in the browser.
 */
export type Block =
  | { type: 'table'; columns: string[]; rows: string[][] }
  | { type: 'map' }
  | { type: 'journey'; journey: Journey }
  | { type: 'recipes'; recipes: Recipe[] }
  | { type: 'findings'; findings: Finding[] }
  | { type: 'questions'; questions: OpenQuestion[] };

export const BLOCK_LINE = /^\{\{([a-z]+)(?: ([^{}]+))?\}\}$/;

export const ROLE_TEXT: Record<RepoRole, string> = {
  shell: 'Shell application',
  microfrontend: 'Microfrontend',
  library: 'Library',
  service: 'Service',
  other: 'Other',
};
export const CONTRACT_TEXT: Record<Contract['kind'], string> = {
  module: 'Remote module',
  package: 'Package',
  api: 'API',
  event: 'Event',
  storage: 'Browser storage',
};

/** Undefined when the block does not exist or its target is not in the atlas. An empty table means "nothing to show". */
export function resolveBlock(atlas: Atlas, name: string, target = ''): Block | undefined {
  const [prefix, rest] = target.includes(':')
    ? [target.slice(0, target.indexOf(':')), target.slice(target.indexOf(':') + 1)]
    : ['', target];
  const journey =
    prefix === 'journey' || name === 'journey'
      ? atlas.journeys.find((j) => j.id === (name === 'journey' ? target : rest))
      : undefined;
  const repo = !prefix && target && name !== 'journey' ? atlas.repos.find((r) => r.id === target) : undefined;
  if (target && !journey && !repo && prefix !== 'kind') return undefined;

  const facts = <K extends FactKind>(kind: K) =>
    atlas.facts.filter(
      (fact): fact is FactOf<K> =>
        fact.kind === kind &&
        (!repo || fact.repo === repo.id) &&
        (!journey || journey.steps.some((step) => step.facts.includes(fact.id))),
    );
  const table = (columns: string[], rows: string[][]): Block => ({ type: 'table', columns, rows });
  const from = (fact: Fact) => (repo ? [] : [link(fact.repo)]);
  const column = repo ? [] : ['Repository'];
  const touches = (repos: string[]) => !repo || repos.includes(repo.id);

  switch (name) {
    case 'map':
      return { type: 'map' };
    case 'journey':
      return journey && { type: 'journey', journey };
    case 'recipes':
      return {
        type: 'recipes',
        recipes: atlas.recipes.filter(
          (recipe) => touches(recipe.repos) && (!journey || recipe.journeys.includes(journey.id)),
        ),
      };
    case 'findings':
      return {
        type: 'findings',
        findings: atlas.findings.filter(
          (finding) => touches(finding.repos) && (!journey || concerns(journey, finding)),
        ),
      };
    case 'questions':
      return { type: 'questions', questions: atlas.questions.filter((question) => touches([question.repo])) };
    case 'repos':
      return table(
        ['Repository', 'Role', 'What it does', 'Technology'],
        atlas.repos.map((r) => [
          link(r.id),
          ROLE_TEXT[r.role],
          r.summary || 'No description yet',
          r.stack.slice(0, 3).join(', '),
        ]),
      );
    case 'setup':
      return table(
        ['Order', 'Repository', 'Once', 'To start', 'Address'],
        startOrder(atlas).map((step, i) => [
          String(i + 1),
          link(step.repo),
          step.install.split('\n').map(code).join(', then '),
          code(step.command),
          step.port
            ? code(`http://localhost:${step.port}`)
            : 'The code does not say which port. Check the terminal',
        ]),
      );
    case 'screens':
      return table(
        ['Screen', 'What has to be running'],
        atlas.journeys
          .filter((j) => j.route !== '*')
          .map((j) => [`[${literal(j.title)}](page:${j.page})`, listed(neededFor(atlas, j).map(link))]),
      );
    case 'uses':
      return table(['Part', 'Used by', 'Where'], usesOf(atlas, repo?.id));
    case 'newmodule':
      return table(['Step', 'Existing example'], newModule(atlas));
    case 'commands':
      return table(
        [...column, 'Command', 'What it runs'],
        facts('command').map((fact) => [...from(fact), code(typed(atlas, fact)), code(fact.data.run)]),
      );
    case 'runtime':
      return table(
        [...column, 'Tool', 'Version'],
        facts('runtime').map((fact) => [...from(fact), fact.name, code(fact.data.version)]),
      );
    case 'env':
      return table(
        [...column, 'Variable', 'Documented', 'Where it is read'],
        facts('env').map((fact) => [
          ...from(fact),
          code(fact.name),
          fact.data.documented ? 'Yes' : 'No',
          place(fact),
        ]),
      );
    case 'contracts': {
      const kinds = prefix === 'kind' ? atlas.contracts.filter((c) => c.kind === rest) : atlas.contracts;
      const mine = kinds.filter(
        (c) => touches([c.from, c.to ?? '']) && (!journey || journey.contracts.includes(c.id)),
      );
      return table(
        ['Type', 'Name', 'From', 'To', 'In a test'],
        mine.map((c) => [
          CONTRACT_TEXT[c.kind],
          code(c.name),
          link(c.from),
          c.to ? link(c.to) : 'Outside this analysis',
          c.kind === 'package' ? 'Does not apply' : c.tested ? 'Yes' : 'No',
        ]),
      );
    }
    case 'shared':
      return table(
        ['Library', 'Repository', 'Requested version', 'Single copy'],
        facts('shared')
          .map((fact) => [
            code(fact.name),
            link(fact.repo),
            code(fact.data.version ?? 'any'),
            fact.data.singleton ? 'Yes' : 'No',
          ])
          .sort((a, b) => a[0]!.localeCompare(b[0]!)),
      );
    case 'tests':
      return table(
        [...column, 'File', 'Level', 'What it checks'],
        facts('test').map((fact) => [
          ...from(fact),
          code(fact.name),
          fact.data.level === 'e2e' ? 'Browser' : 'Unit',
          literal(fact.data.cases.slice(0, 6).join('; ')),
        ]),
      );
    case 'testids':
      return table(
        [...column, 'Test id', 'Where it is'],
        facts('testid').map((fact) => {
          // The same name can sit in two screens: only the files of this one count.
          const here = fact.evidence.filter(
            (e) => !journey || journey.steps.some((step) => step.repo === fact.repo && step.file === e.file),
          );
          return [...from(fact), code(fact.name), here.map((e) => code(`${e.file}:${e.line}`)).join(', ')];
        }),
      );
    case 'pipelines':
      return table(
        [...column, 'Pipeline', 'When it runs', 'Commands it runs'],
        facts('pipeline').map((fact) => [
          ...from(fact),
          literal(fact.name),
          fact.data.triggers.map(code).join(', ') || 'Not stated',
          [
            ...fact.data.scripts.map(code),
            fact.data.partial ? 'steps the file does not spell out' : fact.data.scripts.length ? '' : 'None',
          ]
            .filter(Boolean)
            .join(', '),
        ]),
      );
    case 'documents':
      return table(
        [...column, 'Document', 'Answers', 'Last change'],
        facts('doc').map((fact) => [
          ...from(fact),
          `[${literal(fact.name)}](page:${libraryOf(atlas, fact.repo, fact.name)?.id})`,
          fact.data.answers
            .map((q) => `${QUESTION_TEXT[q]} ${literal(sectionOf(fact, q))}`.trim())
            .join(' ') || 'None of the eight questions',
          fact.data.updatedAt ? day(fact.data.updatedAt) : 'No history',
        ]),
      );
    case 'coverage':
      return table(
        ['Repository', ...QUESTIONS.map((q) => QUESTION_TEXT[q])],
        atlas.repos.map((r) => [
          link(r.id),
          ...QUESTIONS.map(
            (q) =>
              ({ docs: 'Document', code: 'Code', person: 'Person', nobody: 'Nobody' })[
                atlas.coverage[r.id]![q].by
              ],
          ),
        ]),
      );
    case 'glossary':
      return table(
        ['Term', 'Meaning', 'Also called'],
        atlas.glossary.map((term) => [term.term, term.meaning, term.aliases.join(', ')]),
      );
    default:
      return undefined;
  }
}

const link = (repo: string) => `[${repo}](page:repo-${repo})`;
const place = (fact: Fact) => code(`${fact.evidence[0]!.file}:${fact.evidence[0]!.line}`);

/** Where the document answers: `(Getting Started)`. Empty when it is the opening text. */
const sectionOf = ({ data }: FactOf<'doc'>, question: Question) => {
  const title = data.sections?.[question]?.title;
  return title ? `(${title})` : '';
};

/** The document a repository already had at this path. */
export const libraryOf = (atlas: Pick<Atlas, 'pages'>, repo: string, file: string) =>
  atlas.pages.find(({ source }) => source?.repo === repo && source.file === file);

/** A finding belongs to a journey when they share a fact, or a contract the journey crosses. */
export const concerns = (journey: Journey, finding: Finding) =>
  (finding.contract !== undefined && journey.contracts.includes(finding.contract)) ||
  finding.facts.some(
    (id) => journey.steps.some((step) => step.facts.includes(id)) && finding.rule !== 'contract-untested',
  );

/** Who feels it when one piece of a shared package changes. */
function usesOf(atlas: Atlas, provider?: string): string[][] {
  const wanted = new Set(
    atlas.contracts
      .filter((c) => c.kind === 'package' && (!provider || c.to === provider))
      .flatMap((c) => c.facts),
  );
  const uses = atlas.facts.filter((f): f is FactOf<'use'> => f.kind === 'use' && wanted.has(f.id));
  return [...Map.groupBy(uses, (fact) => fact.name)]
    .sort(([a, x], [b, y]) => y.length - x.length || a.localeCompare(b))
    .map(([, facts]) => [
      facts[0]!.data.piece === '*' ? `All of ${code(facts[0]!.data.package)}` : code(facts[0]!.data.piece),
      listed(facts.map((fact) => link(fact.repo))),
      facts.flatMap((fact) => fact.evidence.map((e) => code(`${fact.repo}/${e.file}`))).join(', '),
    ]);
}

/** How to add a microfrontend, told by the places where today's ones do each step. */
function newModule(atlas: Atlas): string[][] {
  const shell = atlas.repos.find((repo) => repo.role === 'shell');
  const all = <K extends FactKind>(kind: K, inShell: boolean) =>
    atlas.facts.filter((f): f is FactOf<K> => f.kind === kind && (f.repo === shell?.id) === inShell);
  const where = (fact: Fact | undefined) => (fact ? `${link(fact.repo)}, at ${place(fact)}` : undefined);
  // An import map also lists the shell itself. A real example is one that leads to another repository.
  const linked = new Set(
    atlas.contracts.filter((c) => c.kind === 'module' && c.from === shell?.id).flatMap((c) => c.facts),
  );
  const remote = all('remote', true).find((fact) => linked.has(fact.id));
  const mounts = all('mount', true);
  const mount = mounts.find((fact) => fact.data.activeWhen?.length) ?? mounts[0];
  if (!shell || !(remote ?? mount)) return [];
  const providers = atlas.contracts.flatMap((c) => (c.from === shell.id && c.kind === 'module' ? c.to : []));
  const exposes = all('expose', false);
  const ports = [...new Set(atlas.facts.flatMap((f) => (f.kind === 'port' ? [f.data.port] : [])))];
  const steps: [string, string | undefined][] = [
    [
      "Expose the module in the new repository's configuration.",
      where(exposes.find((fact) => providers.includes(fact.repo)) ?? exposes[0]),
    ],
    [
      'Pick a free port.',
      ports.length
        ? `In use: ${ports
            .toSorted((a, b) => a - b)
            .map((port) => code(String(port)))
            .join(', ')}`
        : undefined,
    ],
    [`Register its name and address in ${shell.id}.`, where(remote)],
    ...(mount
      ? [[`Tell ${shell.id} which addresses it shows up on.`, where(mount)] as [string, string]]
      : ([
          [
            'Load the module with a fallback for when it does not open.',
            where(all('import', true).find((fact) => fact.data.guarded)) ??
              'No module has this fallback today',
          ],
          ['Create the route for the screen, if it is new.', where(all('route', true)[0])],
        ] as [string, string | undefined][])),
    [
      `Add the repository to ${code('codelore.yml')} and run ${code('codelore scan')}.`,
      'It then shows up on the map, with its contracts and the defects to simulate.',
    ],
  ];
  return steps.map(([step, example]) => [step, example ?? 'No example found']);
}

/** Services first, then what the shell mounts, then the shell: each one finds what it needs already running. */
export function startOrder(
  atlas: Atlas,
): { repo: string; install: string; command: string; port?: number }[] {
  const order: RepoRole[] = ['service', 'other', 'microfrontend', 'shell'];
  return atlas.repos
    .filter((repo) => repo.role !== 'library')
    .toSorted((a, b) => order.indexOf(a.role) - order.indexOf(b.role))
    .flatMap((repo) => {
      const own = atlas.facts.filter((fact) => fact.repo === repo.id);
      const commands = own
        .filter((fact) => fact.kind === 'command')
        .filter((fact) => fact.data.purpose === 'dev');
      // Beside a server in another language, the scripts of package.json only build the screens.
      const command =
        commands.find((fact) => fact.data.type && !fact.data.type.startsWith('make ')) ??
        ['start', 'dev', 'serve'].flatMap((name) => commands.filter((fact) => fact.name === name))[0] ??
        commands[0];
      const installs = own.flatMap((fact) =>
        fact.kind === 'command' && fact.data.purpose === 'install' && !fact.name.startsWith('make ')
          ? (fact.data.type ?? [])
          : [],
      );
      if (!installs.length || own.some((fact) => fact.evidence[0]?.file === 'package.json'))
        installs.push(`${managerOf(atlas, repo.id)} install`);
      const port = own.find((fact) => fact.kind === 'port');
      return command
        ? [
            {
              repo: repo.id,
              install: installs.join('\n'),
              command: typed(atlas, command),
              port: port?.kind === 'port' ? port.data.port : undefined,
            },
          ]
        : [];
    });
}

/** What a person types to run a command. */
const typed = (atlas: Atlas, { repo, name, data }: FactOf<'command'>) =>
  data.type ?? `${managerOf(atlas, repo)} run ${name}`;

const managerOf = (atlas: Atlas, repo: string) =>
  atlas.facts.find((f) => f.repo === repo && f.kind === 'runtime' && /^(yarn|pnpm|bun)$/.test(f.name))
    ?.name ?? 'npm';
