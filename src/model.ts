/**
 * The contract every part of CodeLore shares: scanner, linker, agents, MCP server, exporters and portal.
 *
 * Two rules hold everywhere:
 * 1. A `Fact` always carries the literal source lines that prove it. No evidence, no fact.
 * 2. Text written by an agent never becomes a fact. It cites facts, and code checks the citations.
 */

/** Literal, redacted source lines. `line` and `endLine` are 1-based and inclusive. */
export interface Evidence {
  file: string;
  line: number;
  endLine: number;
  quote: string;
  /** Of all the lines, when the quote shows only the first ones. */
  hash?: string;
  /** In a document or a meeting, where the text is as people say it: `Planning, Dec 12, 2026, at 0:52`. */
  place?: string;
}

/** A document or a meeting that someone sent, kept as text in `material/`. */
export interface Material {
  file: string;
  kind: 'document' | 'meeting';
  title: string;
  /** `2026-12-31` */
  date?: string;
  /** Where people read it: the whole document, or the page about the meeting. */
  page: string;
  /** Nobody said yet which pages it is for. */
  unsorted?: true;
}

/** `null`: the code does not show it. Never told to anyone as a yes or as a no. */
export type Certainty = boolean | null;

/** What each kind of fact knows. The key is also the middle part of the fact id. */
export interface FactData {
  /** A package.json script, or a command of another tool. `type`: what to type, when the name alone is not enough. */
  command: { run: string; purpose: 'install' | 'dev' | 'build' | 'test' | 'lint' | 'other'; type?: string };
  /** Required tool version: Node, npm, pnpm, yarn. */
  runtime: { version: string };
  dependency: { version: string; dev: boolean };
  /** A piece imported from a package that another repository of the product publishes. `*`: the package as a whole. */
  use: { package: string; piece: string };
  port: { port: number };
  /** Another address that the project uses while it runs on a machine, as in the proxy of the development server. */
  target: { url: string };
  /** The name this repository answers to inside the ecosystem. */
  container: { tech: FederationTech; entry?: string };
  /** A module other repositories may import. */
  expose: { module: string; target?: string };
  /** Another container this repository declares it depends on. */
  remote: { container: string; url?: string };
  /**
   * A shell mounting a whole microfrontend (single-spa, layout engine). `activeWhen`: the addresses that turn it on.
   * Empty when it is on every page, `null` when the code does not tell.
   */
  mount: { container: string; activeWhen: string[] | null };
  /** Code that loads a remote module. `guarded`: a catch or an error boundary covers every place that uses it. */
  import: { container: string; module: string; lazy: boolean; guarded: Certainty };
  shared: { version?: string; singleton: boolean };
  route: { path: string; component?: string };
  /** An HTTP request made by this repository. `handled`: a failure is caught here or by every caller. */
  call: { method: string; path: string; client: string; handled: Certainty };
  /** An HTTP endpoint served by this repository. */
  endpoint: { method: string; path: string; source: 'code' | 'openapi' };
  publish: { channel: string; payload: string[] };
  subscribe: { channel: string };
  /** `parse`: the value goes through `JSON.parse`, inside a catch (`safe`) or not (`unsafe`: corrupted data breaks the screen). */
  storage: {
    key: string;
    area: 'localStorage' | 'sessionStorage' | 'cookie';
    access: 'read' | 'write';
    parse?: 'safe' | 'unsafe';
  };
  /** `documented`: present in an env example file or in the docs. Only the name is kept, never the value. */
  env: { documented: boolean };
  flag: { reader: string };
  test: { level: 'unit' | 'e2e'; cases: string[] };
  testid: { attribute: string };
  /** `scripts`: package.json scripts it runs. `partial`: it also runs something this analysis cannot see. */
  pipeline: { triggers: string[]; jobs: string[]; scripts: string[]; partial?: true };
  owner: { owners: string[] };
  /** `sections`: where each answer is. `broken`: commands and files the text mentions that no longer exist. */
  doc: {
    answers: Question[];
    sections?: Partial<Record<Question, DocSection>>;
    words: number;
    updatedAt?: string;
    broken: string[];
  };
  /** Where a credential sits. Its value is removed before any other code sees the file. */
  secret: { level: 'certain' | 'possible' };
  /** Lines an author cited directly, when no other fact covers them: `repo/source/src/cart.ts#L10-L24`. */
  source: Record<string, never>;
}

export interface DocSection {
  title: string;
  line: number;
}

export type FederationTech = 'module-federation' | 'native-federation' | 'single-spa' | 'import-map';
export type FactKind = keyof FactData;

export type Fact = {
  [K in FactKind]: {
    /** `repo/kind/name`, stable between scans. Pages cite it as `[[repo/kind/name]]`. */
    id: string;
    kind: K;
    repo: string;
    name: string;
    data: FactData[K];
    evidence: Evidence[];
  };
}[FactKind];
export type FactOf<K extends FactKind> = Extract<Fact, { kind: K }>;

/** The eight questions any repository must answer for someone who just arrived. */
export const QUESTIONS = [
  'purpose',
  'setup',
  'test',
  'architecture',
  'config',
  'deploy',
  'owner',
  'troubleshooting',
] as const;
export type Question = (typeof QUESTIONS)[number];

export type RepoRole = 'shell' | 'microfrontend' | 'library' | 'service' | 'other';

export interface Repo {
  id: string;
  title: string;
  summary: string;
  /** A person wrote the summary in `codelore.yml`. Without it, it is only what a README says. */
  told?: boolean;
  role: RepoRole;
  domain?: string;
  team?: string;
  /** Web address used to link evidence to the exact commit. */
  url?: string;
  /** Path inside the git repository when only one of its folders was scanned. Ends with a slash. */
  folder?: string;
  commit?: string;
  committedAt?: string;
  /** Changes with the source code. Documents and tests do not count. */
  code: string;
  stack: string[];
  files: number;
  lines: number;
  knowledge?: Knowledge;
}

/** Aggregated on purpose: CodeLore never stores who the people are. */
export interface Knowledge {
  /** Who changed something in the last year. */
  people: number;
  /** How many people would have to leave before most files lose every author. */
  truckFactor: number;
  /** Share of files whose authors have all been inactive for a year. */
  orphanShare: number;
  /** Share of last-year commits made by the most active person. */
  topShare: number;
  commitsLastYear: number;
}

/**
 * A contract between two repositories. Direction by kind:
 * module, package: consumer to provider. api: caller to server. event: publisher to listener. storage: writer to reader.
 */
export interface Contract {
  id: string;
  kind: 'module' | 'package' | 'api' | 'event' | 'storage';
  name: string;
  from: string;
  /** `null` when no scanned repository is on the other side. */
  to: string | null;
  /** `candidate`: the names match only after normalisation, so a person should confirm. */
  certainty: 'exact' | 'candidate';
  facts: string[];
  tested: boolean;
}

export interface JourneyStep {
  repo: string;
  file: string;
  /** Contract crossed to get here. Absent on the first step. */
  via?: string;
  facts: string[];
}

/** What a screen touches, followed through imports and contracts across repositories. */
export interface Journey {
  id: string;
  /** Id of the page that documents it. */
  page: string;
  title: string;
  route: string;
  repos: string[];
  contracts: string[];
  steps: JourneyStep[];
}

/** Something the product does, recognised by the names that several repositories share. */
export interface Feature {
  /** Also the id of its page. */
  id: string;
  name: string;
  summary: string;
  /** A person named it in `codelore.yml`. */
  told: boolean;
  /** The words of each of its names, in the singular. */
  words: string[][];
  repos: string[];
  facts: string[];
  /** Folders with its name. */
  folders: { repo: string; folder: string }[];
  contracts: string[];
  journeys: string[];
  /** Facts of the tests that mention it. */
  tests: string[];
  /** Meetings and documents that mention it. */
  material: string[];
}

export type ChangeKind = 'new' | 'change' | 'fix' | 'upkeep';
/** One commit, without who made it. The title is what the team wrote. */
export interface Change {
  repo: string;
  hash: string;
  /** `2026-12-31` */
  at: string;
  title: string;
  kind: ChangeKind;
  features: string[];
}

export type Severity = 'high' | 'medium' | 'low';

export interface Finding {
  /** `rule:about`, plus the repository when the rule is about only one. */
  id: string;
  rule: string;
  severity: Severity;
  /** The exact name the finding is about: a module, an event, a variable, a repository. */
  about: string;
  title: string;
  why: string;
  fix: string;
  repos: string[];
  facts: string[];
  contract?: string;
}

export type Failure =
  'down' | 'slow' | 'error' | 'empty' | 'invalid' | 'missing' | 'duplicate' | 'expired' | 'mismatch';

/** What to break, in a form the lab can run by itself. */
export type Injection =
  | {
      type: 'request';
      /** Regular expression over the address. `null` when the address is only known in the environment. */
      url: string | null;
      method?: string;
      reply: 'abort' | 'delay' | { status: number; body: string };
    }
  | { type: 'event'; name: string; how: 'drop' | 'repeat' }
  | { type: 'storage'; area: 'localStorage' | 'sessionStorage'; key: string; value: string | null };

/** A defect a tester can cause on purpose, without touching any server. */
export interface Recipe {
  id: string;
  failure: Failure;
  title: string;
  /** What the test answers. */
  question: string;
  repos: string[];
  contract?: string;
  journeys: string[];
  facts: string[];
  /** Screen where the defect shows, with parameters still open: `/product/:id`. */
  route: string;
  inject: Injection;
  /** By hand, in the browser. */
  steps: string[];
  /** To paste in the browser console, when that is enough to cause the defect. */
  console?: string;
  /** Runnable Playwright lines. `page` is in scope. */
  playwright: string;
  /** What a healthy product does. */
  expected: string[];
  /** What the code shows today, before running anything. `null`: only running it tells. */
  prediction: { survives: boolean | null; reason: string };
  /** Changes when the code that makes the connection changes. */
  mark: string;
  observed?: Observation;
  /** Why the result may no longer be true: other code of the same repositories changed after the lab ran. */
  caution?: string;
  /** What the lab saw before the code changed. It says nothing about the code of today. */
  outdated?: LabResult;
  /** The lab tried and never got to the point that fails, so nothing is known. This is why. */
  missed?: string;
}

/** Filled by `codelore lab`, which really runs the recipe against an environment. */
export interface Observation {
  /**
   * survived: same content as on a normal day. degraded: something was lost and the screen says so.
   * broke: blank page, a wrong number, or something was lost in silence.
   */
  verdict: 'survived' | 'degraded' | 'broke';
  detail: string;
  errors: string[];
  /** The address where the defect happened. */
  url: string;
  /** The screen that has this address, as it is written in the code: `/product/:id`. */
  screen: string;
  ranAt: string;
  /** The one of the recipe that ran. */
  mark: string;
  /** The one of each repository of the recipe on that day. */
  code: Record<string, string>;
}

/** One line of `lab.json`. `not-reached`: the screen never got to the point that fails. */
export type LabResult = Omit<Observation, 'verdict'> & { verdict: Observation['verdict'] | 'not-reached' };

/**
 * `capabilities`: what the product does, whatever the repository. `features`: its screens.
 * `library`: documents people already had, inside the repositories or loose on someone's machine.
 */
export type Section =
  | 'start'
  | 'capabilities'
  | 'changes'
  | 'features'
  | 'architecture'
  | 'repos'
  | 'tests'
  | 'operation'
  | 'meetings'
  | 'library';
export type Audience = 'dev' | 'qa' | 'manager';

export interface Page {
  id: string;
  section: Section;
  title: string;
  summary: string;
  audience: Audience[];
  /** Markdown. Facts are cited inline as `[[fact-id]]`. */
  body: string;
  /** `template`: assembled by code. `agent`: written by AI and checked. `human`: edited by a person, never overwritten. */
  author: 'template' | 'agent' | 'human';
  status: 'draft' | 'approved' | 'stale';
  /**
   * What the text rested on when it was written: a mark for each cited fact and defect, and the conclusions of the
   * analysis it repeats. A different mark today means drift.
   */
  basis: Record<string, string>;
  /** What is no longer as it was, for a stale page. */
  changed?: string[];
  review?: Review;
  /** Who confirmed the page, with the code as it was on that day. */
  approval?: { by: string; at: string };
  /** What people sent and this page already took into account: a mark of each excerpt and the file it is in. */
  read?: Record<string, string>;
  /** Files of `material/` that arrived after the page was written and say something about it. */
  waiting?: string[];
  /** Original file, for pages of the library section. */
  source?: { repo?: string; file: string };
}

/** A conclusion a page repeats is part of its basis too. It has no address in the code, so its text is the value. */
export const ANALYSIS = 'analysis/';
export const isConclusion = (id: string) => id.startsWith(ANALYSIS);

/** Stands in the place of the repository in a citation: `material/source/planning.md#L10`. */
export const MATERIAL = 'material';

/** Proof that the text was checked, shown next to the page. A page with an unsupported claim is never saved. */
export interface Review {
  runtime: string;
  /** Times the writer had to correct the text before it passed. */
  rounds: number;
  claims: { supported: number; partial: number };
}

/**
 * Questions written by people and answered by a reader who sees nothing but documents. `before`: the documents the
 * repositories already had. `after`: what CodeLore shows.
 */
export interface Exam {
  ranAt: string;
  runtime: string;
  questions: {
    question: string;
    /** Of the question and of what a right answer mentions. A question that changed has no result yet. */
    mark: string;
    before: boolean;
    after: boolean;
  }[];
}

/** Something the code cannot answer. A person answers it once and it becomes documentation. */
export interface OpenQuestion {
  id: string;
  repo: string;
  question: string;
  because: string;
  facts: string[];
  /** Which of the eight questions it fills, when it fills one. */
  about?: Question;
  answer?: string;
  answeredBy?: string;
  answeredAt?: string;
}

export interface Term {
  term: string;
  meaning: string;
  aliases: string[];
}

/** Who answers each of the eight questions today. `code`: nobody wrote it, but CodeLore found it in the source. */
export interface Answer {
  by: 'docs' | 'code' | 'person' | 'nobody';
  facts: string[];
}

export interface Atlas {
  version: 1;
  name: string;
  summary: string;
  generatedAt: string;
  repos: Repo[];
  coverage: Record<string, Record<Question, Answer>>;
  facts: Fact[];
  contracts: Contract[];
  journeys: Journey[];
  features: Feature[];
  /** Of the last months, newest first. */
  changes: Change[];
  findings: Finding[];
  recipes: Recipe[];
  questions: OpenQuestion[];
  glossary: Term[];
  /** What people sent, in `material/`. */
  material: Material[];
  pages: Page[];
  exam?: Exam;
}

/** A repository someone asked `connect` to read. */
export interface Connected {
  /** What the person typed, or the address already in codelore.yml. */
  source: string;
  /** Why it is not in. Without it, the repository is ready. */
  problem?: string;
}

/** What the screen shows. It asks again every second while there is work. */
export interface AppState {
  name: string;
  folder: string;
  repos: { path: string; name: string; url?: string }[];
  /** The step of each source that is being downloaded or read. */
  steps: { source: string; step: string }[];
  busy: string | null;
  /** The sources of the last request that did not work. */
  problems: Connected[];
  error: string | null;
  found: {
    at: string;
    repos: number;
    contracts: number;
    screens: number;
    defects: number;
    features: number;
    material: Pick<Material, 'title' | 'kind' | 'date'>[];
  } | null;
}
