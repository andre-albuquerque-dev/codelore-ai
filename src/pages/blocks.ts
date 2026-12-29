import { QUESTION_TEXT } from '../coverage.ts';
import { neededFor } from '../impact.ts';
import {
  QUESTIONS,
  type Atlas,
  type Change,
  type ChangeKind,
  type Contract,
  type Fact,
  type Feature,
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
 * A page is prose with blocks in the middle. A block is a line such as `{{commands cart}}`: it says what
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

export const CHANGE_TEXT: Record<ChangeKind, string> = {
  new: 'New',
  change: 'Change',
  fix: 'Fix',
  upkeep: 'Upkeep',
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
  const feature = prefix === 'feature' ? atlas.features.find(({ id }) => id === rest) : undefined;
  if (target && !journey && !repo && !feature && prefix !== 'kind') return undefined;

  const facts = <K extends FactKind>(kind: K) =>
    atlas.facts.filter(
      (fact): fact is FactOf<K> =>
        fact.kind === kind &&
        (!repo || fact.repo === repo.id) &&
        (!journey || journey.steps.some((step) => step.facts.includes(fact.id))) &&
        (!feature || feature.facts.includes(fact.id) || feature.tests.includes(fact.id)),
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
          (recipe) =>
            touches(recipe.repos) &&
            (!journey || recipe.journeys.includes(journey.id)) &&
            (!feature || causes(feature, recipe)),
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
        startOrder(atlas)
          .filter((step) => !repo || nearby(atlas, repo.id).has(step.repo))
          .map((step, i) => [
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
          .filter((j) => j.route !== '*' && touches(j.repos) && (!feature || feature.journeys.includes(j.id)))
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
        (c) =>
          touches([c.from, c.to ?? '']) &&
          (!journey || journey.contracts.includes(c.id)) &&
          (!feature || feature.contracts.includes(c.id)),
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
    case 'testcommands':
      return table(
        [...column, 'Command', 'What it runs'],
        facts('command')
          .filter(({ data }) => data.purpose === 'test')
          .map((fact) => [...from(fact), code(typed(atlas, fact)), code(fact.data.run)]),
      );
    case 'alone':
      return repo && table(['What you can point elsewhere', 'Where'], pointers(atlas, repo.id));
    case 'features':
      return table(
        ['Feature', 'Where it lives', 'Screens', 'Last change'],
        atlas.features
          .filter(({ repos }) => touches(repos))
          .map(({ id, name: called, repos, journeys }) => [
            `[${literal(called)}](page:${id})`,
            listed(repos.map(link)),
            String(journeys.length),
            dayOf(atlas.changes.find(({ features }) => features.includes(id))),
          ]),
      );
    case 'places':
      return feature && table(['Repository', 'What it has', 'Where'], placesOf(atlas, feature));
    case 'changes':
      return table(
        [
          'Date',
          'What changed',
          ...(prefix === 'kind' ? [] : ['Kind']),
          ...column,
          ...(feature ? [] : ['Feature']),
          'Commit',
        ],
        atlas.changes
          .filter(
            (change) =>
              touches([change.repo]) &&
              (!feature || change.features.includes(feature.id)) &&
              // A list of everything hides the news behind version bumps.
              (prefix === 'kind' ? change.kind === rest : change.kind !== 'upkeep'),
          )
          .map((change) => [
            day(change.at),
            literal(change.title),
            ...(prefix === 'kind' ? [] : [CHANGE_TEXT[change.kind]]),
            ...(repo ? [] : [link(change.repo)]),
            ...(feature ? [] : [featureLinks(atlas, change.features)]),
            commit(atlas, change),
          ]),
      );
    case 'activity':
      return table(
        ['Feature', 'New', 'Changes', 'Fixes', 'Last change'],
        atlas.features
          .map((one) => ({ one, own: atlas.changes.filter(({ features }) => features.includes(one.id)) }))
          .filter(({ own }) => own.length)
          .toSorted((a, b) => b.own.length - a.own.length)
          .map(({ one, own }) => [
            `[${literal(one.name)}](page:${one.id})`,
            ...(['new', 'change', 'fix'] as const).map((kind) =>
              String(own.filter((change) => change.kind === kind).length),
            ),
            dayOf(own[0]),
          ]),
      );
    case 'meetings':
      return table(
        ['Meeting or document', 'Date', ...(feature ? [] : ['Features it mentions'])],
        atlas.material
          .filter(({ kind, file }) => (feature ? feature.material.includes(file) : kind === 'meeting'))
          .toSorted((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
          .map(({ file, title, date, page }) => [
            // The summary has its title in English, whatever the language of the meeting.
            `[${literal(atlas.pages.find(({ id, author }) => id === page && author !== 'template')?.title ?? title)}](page:${page})`,
            date ? day(date) : 'No date',
            ...(feature
              ? []
              : [
                  featureLinks(
                    atlas,
                    atlas.features.filter(({ material }) => material.includes(file)).map(({ id }) => id),
                  ),
                ]),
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

const dayOf = (change?: Change) => (change ? day(change.at) : 'No recent change');

const featureLinks = (atlas: Atlas, ids: string[]) =>
  listed(
    atlas.features
      .filter(({ id }) => ids.includes(id))
      .slice(0, 4)
      .map(({ id, name }) => `[${literal(name)}](page:${id})`),
  );

function commit(atlas: Atlas, { repo, hash }: Change): string {
  const url = atlas.repos.find(({ id }) => id === repo)?.url;
  return url && /^https?:/.test(url) ? `[${hash}](${url.replace(/\/$/, '')}/commit/${hash})` : code(hash);
}

const causes = (feature: Feature, recipe: Recipe) =>
  (recipe.contract !== undefined && feature.contracts.includes(recipe.contract)) ||
  recipe.facts.some((id) => feature.facts.includes(id));

/** What each repository has of a feature, in the words of whoever looks for it. */
function placesOf(atlas: Atlas, feature: Feature): string[][] {
  const says: Partial<Record<FactKind, string>> = {
    route: 'Screen',
    endpoint: 'API',
    call: 'Request',
    expose: 'Module it offers',
    import: 'Module it loads',
    mount: 'Module it shows',
    remote: 'Module it uses',
    publish: 'Event it sends',
    subscribe: 'Event it hears',
    storage: 'Browser storage',
    flag: 'Feature flag',
  };
  const own = new Set(feature.facts);
  const known = atlas.facts.filter(({ id, kind }) => own.has(id) && says[kind]);
  return feature.repos.flatMap((repo) => {
    const rows = known
      .filter((fact) => fact.repo === repo)
      .map((fact) => {
        const { data } = fact;
        const name = 'method' in data ? `${data.method} ${data.path}` : 'key' in data ? data.key : fact.name;
        return [link(repo), `${says[fact.kind]} ${code(name)}`, place(fact)];
      });
    const folders = feature.folders
      .filter((one) => one.repo === repo)
      .map(({ folder }) => [link(repo), 'Folder', code(folder)]);
    const all = [...new Map([...rows, ...folders].map((row) => [row[1]! + row[2], row])).values()];
    return all.length ? all : [[link(repo), 'The repository itself', '']];
  });
}

/** What has to be running, or somewhere else, for this repository to work: itself and what it uses. */
const nearby = (atlas: Atlas, repo: string) =>
  new Set([repo, ...atlas.contracts.flatMap(({ from, to }) => (from === repo && to ? to : []))]);

const LOCAL = /\/\/(localhost|127\.|0\.0\.0\.0|\[::1\]|host\.docker)/;
const SHARED =
  /(^|[\s:=_-])(qa\d*|stag(e|ing)?|stg|uat|hml|homolog\w*|sandbox|preprod|test-?env|standalone|isolated)(?=$|[\s:=_.-])/i;
const ADDRESS = /(^|_)(URL|URI|HOST|HOSTNAME|ENDPOINT|ORIGIN|DOMAIN|BASE|SERVER|GATEWAY|PROXY|BACKEND)(_|$)/i;

/** The places where the code lets someone run one repository and take the rest from a test environment. */
export function pointers(atlas: Pick<Atlas, 'facts'>, repo: string): string[][] {
  return atlas.facts
    .flatMap((fact): [number, string, string][] => {
      if (fact.repo !== repo) return [];
      const at = place(fact);
      if (
        fact.kind === 'command' &&
        fact.data.purpose === 'dev' &&
        SHARED.test(`${fact.name} ${fact.data.run}`)
      )
        return [[0, `The command ${code(typed(atlas, fact))}, which runs ${code(fact.data.run)}`, at]];
      if (fact.kind === 'target')
        return [[1, `Requests of the development server, which go to ${code(fact.data.url)}`, at]];
      if (fact.kind === 'remote' && fact.data.url)
        return [
          [
            LOCAL.test(fact.data.url) ? 3 : 2,
            `The module ${code(fact.data.container)}, which comes from ${code(fact.data.url)}`,
            at,
          ],
        ];
      if (fact.kind === 'env' && ADDRESS.test(fact.name.replace(/([a-z])([A-Z])/g, '$1_$2')))
        return [[4, `The variable ${code(fact.name)}`, at]];
      return [];
    })
    .sort((a, b) => a[0] - b[0])
    .map(([, what, where]) => [what, where]);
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
const typed = (atlas: Pick<Atlas, 'facts'>, { repo, name, data }: FactOf<'command'>) =>
  data.type ?? `${managerOf(atlas, repo)} run ${name}`;

const managerOf = (atlas: Pick<Atlas, 'facts'>, repo: string) =>
  atlas.facts.find((f) => f.repo === repo && f.kind === 'runtime' && /^(yarn|pnpm|bun)$/.test(f.name))
    ?.name ?? 'npm';
