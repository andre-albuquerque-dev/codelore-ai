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
import { codeSpan as code, listed, literal } from '../text.ts';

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
  shell: 'Aplicação principal',
  microfrontend: 'Microfrontend',
  library: 'Biblioteca',
  service: 'Serviço',
  other: 'Outro',
};
export const CONTRACT_TEXT: Record<Contract['kind'], string> = {
  module: 'Módulo remoto',
  package: 'Pacote',
  api: 'API',
  event: 'Evento',
  storage: 'Dado no navegador',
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
  const column = repo ? [] : ['Repositório'];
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
        ['Repositório', 'Papel', 'O que faz', 'Tecnologia'],
        atlas.repos.map((r) => [
          link(r.id),
          ROLE_TEXT[r.role],
          r.summary || 'Ainda sem descrição',
          r.stack.slice(0, 3).join(', '),
        ]),
      );
    case 'setup':
      return table(
        ['Ordem', 'Repositório', 'Uma vez', 'Para subir', 'Endereço'],
        startOrder(atlas).map((step, i) => [
          String(i + 1),
          link(step.repo),
          code(step.install),
          code(step.command),
          step.port
            ? code(`http://localhost:${step.port}`)
            : 'O código não informa a porta. Veja no terminal',
        ]),
      );
    case 'screens':
      return table(
        ['Tela', 'O que precisa estar no ar'],
        atlas.journeys
          .filter((j) => j.route !== '*')
          .map((j) => [`[${literal(j.title)}](page:${j.page})`, listed(neededFor(atlas, j).map(link))]),
      );
    case 'uses':
      return table(['Parte', 'Quem usa', 'Onde'], usesOf(atlas, repo?.id));
    case 'newmodule':
      return table(['Passo', 'Exemplo que já existe'], newModule(atlas));
    case 'commands':
      return table(
        [...column, 'Comando', 'O que executa'],
        facts('command').map((fact) => [
          ...from(fact),
          code(`${managerOf(atlas, fact.repo)} run ${fact.name}`),
          code(fact.data.run),
        ]),
      );
    case 'runtime':
      return table(
        [...column, 'Ferramenta', 'Versão'],
        facts('runtime').map((fact) => [...from(fact), fact.name, code(fact.data.version)]),
      );
    case 'env':
      return table(
        [...column, 'Variável', 'Documentada', 'Onde é lida'],
        facts('env').map((fact) => [
          ...from(fact),
          code(fact.name),
          fact.data.documented ? 'Sim' : 'Não',
          place(fact),
        ]),
      );
    case 'contracts': {
      const kinds = prefix === 'kind' ? atlas.contracts.filter((c) => c.kind === rest) : atlas.contracts;
      const mine = kinds.filter(
        (c) => touches([c.from, c.to ?? '']) && (!journey || journey.contracts.includes(c.id)),
      );
      return table(
        ['Tipo', 'Nome', 'De', 'Para', 'Em teste'],
        mine.map((c) => [
          CONTRACT_TEXT[c.kind],
          code(c.name),
          link(c.from),
          c.to ? link(c.to) : 'Fora da análise',
          c.kind === 'package' ? 'Não se aplica' : c.tested ? 'Sim' : 'Não',
        ]),
      );
    }
    case 'shared':
      return table(
        ['Biblioteca', 'Repositório', 'Versão pedida', 'Cópia única'],
        facts('shared')
          .map((fact) => [
            code(fact.name),
            link(fact.repo),
            code(fact.data.version ?? 'qualquer'),
            fact.data.singleton ? 'Sim' : 'Não',
          ])
          .sort((a, b) => a[0]!.localeCompare(b[0]!)),
      );
    case 'tests':
      return table(
        [...column, 'Arquivo', 'Nível', 'O que verifica'],
        facts('test').map((fact) => [
          ...from(fact),
          code(fact.name),
          fact.data.level === 'e2e' ? 'Navegador' : 'Unidade',
          literal(fact.data.cases.slice(0, 6).join('; ')),
        ]),
      );
    case 'testids':
      return table(
        [...column, 'Identificador', 'Onde está'],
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
        [...column, 'Esteira', 'Quando roda', 'Comandos que roda'],
        facts('pipeline').map((fact) => [
          ...from(fact),
          literal(fact.name),
          fact.data.triggers.map(code).join(', ') || 'Não informado',
          [
            ...fact.data.scripts.map(code),
            fact.data.partial ? 'passos que o arquivo não detalha' : fact.data.scripts.length ? '' : 'Nenhum',
          ]
            .filter(Boolean)
            .join(', '),
        ]),
      );
    case 'documents':
      return table(
        [...column, 'Documento', 'Responde a', 'Última mudança'],
        facts('doc').map((fact) => [
          ...from(fact),
          `[${literal(fact.name)}](page:${libraryOf(atlas, fact.repo, fact.name)?.id})`,
          fact.data.answers
            .map((q) => `${QUESTION_TEXT[q]} ${literal(sectionOf(fact, q))}`.trim())
            .join(' ') || 'Nenhuma das oito perguntas',
          fact.data.updatedAt?.slice(0, 10).split('-').reverse().join('/') ?? 'Sem histórico',
        ]),
      );
    case 'coverage':
      return table(
        ['Repositório', ...QUESTIONS.map((q) => QUESTION_TEXT[q])],
        atlas.repos.map((r) => [
          link(r.id),
          ...QUESTIONS.map(
            (q) =>
              ({ docs: 'Documento', code: 'Código', person: 'Pessoa', nobody: 'Ninguém' })[
                atlas.coverage[r.id]![q].by
              ],
          ),
        ]),
      );
    case 'glossary':
      return table(
        ['Termo', 'Significado', 'Também chamado de'],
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
      facts[0]!.data.piece === '*' ? `Todo o ${code(facts[0]!.data.package)}` : code(facts[0]!.data.piece),
      listed(facts.map((fact) => link(fact.repo))),
      facts.flatMap((fact) => fact.evidence.map((e) => code(`${fact.repo}/${e.file}`))).join(', '),
    ]);
}

/** How to add a microfrontend, told by the places where today's ones do each step. */
function newModule(atlas: Atlas): string[][] {
  const shell = atlas.repos.find((repo) => repo.role === 'shell');
  const all = <K extends FactKind>(kind: K, inShell: boolean) =>
    atlas.facts.filter((f): f is FactOf<K> => f.kind === kind && (f.repo === shell?.id) === inShell);
  const where = (fact: Fact | undefined) => (fact ? `${link(fact.repo)}, em ${place(fact)}` : undefined);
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
      'Publique o módulo na configuração do repositório novo.',
      where(exposes.find((fact) => providers.includes(fact.repo)) ?? exposes[0]),
    ],
    [
      'Escolha uma porta livre.',
      ports.length
        ? `Em uso: ${ports
            .toSorted((a, b) => a - b)
            .map((port) => code(String(port)))
            .join(', ')}`
        : undefined,
    ],
    [`Registre o nome e o endereço dele no ${shell.id}.`, where(remote)],
    ...(mount
      ? [[`Diga no ${shell.id} em que endereços ele aparece.`, where(mount)] as [string, string]]
      : ([
          [
            'Carregue o módulo com uma proteção para quando ele não abrir.',
            where(all('import', true).find((fact) => fact.data.guarded)) ??
              'Nenhum módulo tem essa proteção hoje',
          ],
          ['Crie o endereço da tela, se ela for nova.', where(all('route', true)[0])],
        ] as [string, string | undefined][])),
    [
      `Inclua o repositório em ${code('codelore.yml')} e rode ${code('codelore scan')}.`,
      'Ele passa a aparecer no mapa, com os contratos e os defeitos para simular.',
    ],
  ];
  return steps.map(([step, example]) => [step, example ?? 'Nenhum exemplo encontrado']);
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
        .filter((fact) => fact.kind === 'command' && fact.data.purpose === 'dev')
        .map((fact) => fact.name);
      const command = ['start', 'dev', 'serve'].find((name) => commands.includes(name)) ?? commands[0];
      const port = own.find((fact) => fact.kind === 'port');
      return command
        ? [
            {
              repo: repo.id,
              install: `${managerOf(atlas, repo.id)} install`,
              command: `${managerOf(atlas, repo.id)} run ${command}`,
              port: port?.kind === 'port' ? port.data.port : undefined,
            },
          ]
        : [];
    });
}

const managerOf = (atlas: Atlas, repo: string) =>
  atlas.facts.find((f) => f.repo === repo && f.kind === 'runtime' && /^(yarn|pnpm|bun)$/.test(f.name))
    ?.name ?? 'npm';
