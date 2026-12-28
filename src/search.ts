import MiniSearch from 'minisearch';
import type { Atlas, Fact } from './model.ts';
import { CONTRACT_TEXT } from './pages/blocks.ts';

export type ResultKind = 'page' | 'contract' | 'recipe' | 'finding' | 'fact' | 'question' | 'term';

export interface Result {
  kind: ResultKind;
  id: string;
  title: string;
  /** Section of a page where the words are, when the result is a page. */
  section?: string;
  snippet: string;
  repos: string[];
  score: number;
}

interface Entry extends Omit<Result, 'score'> {
  key: string;
  names: string;
  text: string;
}

/** Everyday words of a product team on the left, what programmers usually write on the right. */
const WORDS: [string, string][] = [
  ['basket', 'cart'],
  ['purchase', 'order'],
  ['customer', 'user'],
  ['login', 'signin'],
  ['payment', 'billing'],
  ['screen', 'page'],
  ['message', 'notification'],
  ['failure', 'error'],
  ['setting', 'env'],
  ['variable', 'env'],
  ['config', 'env'],
  ['release', 'deploy'],
  ['ship', 'deploy'],
  ['ci', 'pipeline'],
  ['defect', 'bug'],
  ['install', 'setup'],
];
const STOP = new Set(
  (
    'a an the of to in on at by and or but not no is are was be been do does did how what which where who when why ' +
    'i you he she it we they me my your our their this that these those there here for from with as if so can could ' +
    'should would will just also get got have has had want need'
  ).split(' '),
);

const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/**
 * `format`, `formats`, `formatted` and `formatting` become the same word, in the text and in the question alike.
 * shortcut: endings cut by rule, with at least four letters left. Use a real stemmer if short words miss each other.
 */
function stem(word: string): string {
  if (!/^[a-z]{5,}$/.test(word)) return word;
  const one = word.replace(/ies$/, 'y').replace(/(?<=[^s])s$/, '');
  return one.replace(/^(.{4,}?)(?:ment|ations?|ing|ed|er|e)$/, '$1').replace(/([b-df-hj-np-rtv-z])\1$/, '$1');
}

/** `aurora.cart`, `cartStore` and `cart/Badge` are found by any of their parts and by the whole name. */
export function tokenize(text: string): string[] {
  const whole = text.match(/[\p{L}\d][\p{L}\d_.:/@-]*[\p{L}\d]|[\p{L}\d]/gu) ?? [];
  const parts = whole.flatMap((word) => word.replace(/([a-z\d])([A-Z])/g, '$1 $2').split(/[^\p{L}\d]+/u));
  return [...whole, ...parts].map(fold).filter((word) => word.length > 1 && !STOP.has(word));
}

/**
 * Lexical search over the whole atlas. Code questions are mostly about exact names, where this beats vector search,
 * and it runs offline, inside the portal and in the MCP server alike. Safe to use in the browser.
 */
export function createSearch(
  atlas: Atlas,
): (query: string, options?: { limit?: number; kinds?: ResultKind[] }) => Result[] {
  const index = new MiniSearch<Entry>({
    idField: 'key',
    fields: ['title', 'names', 'text'],
    storeFields: ['kind', 'id', 'title', 'section', 'snippet', 'repos'],
    tokenize,
    processTerm: stem,
    searchOptions: {
      boost: { title: 3, names: 2 },
      prefix: (term) => term.length > 2,
      fuzzy: (term) => (term.length > 5 ? 0.2 : false),
    },
  });
  index.addAll(entries(atlas));

  const synonyms = new Map<string, Set<string>>();
  const connect = (a: string, b: string) => {
    synonyms.set(stem(a), (synonyms.get(stem(a)) ?? new Set()).add(b));
    synonyms.set(stem(b), (synonyms.get(stem(b)) ?? new Set()).add(a));
  };
  for (const [said, written] of WORDS) connect(said, written);
  for (const { term, aliases } of atlas.glossary)
    for (const alias of aliases)
      for (const a of tokenize(term)) for (const b of tokenize(alias)) connect(a, b);

  return (query, { limit = 20, kinds } = {}) => {
    const extra = tokenize(query).flatMap((word) => [...(synonyms.get(stem(word)) ?? [])]);
    return index
      .search(
        { combineWith: 'OR', queries: [query, { queries: extra, boost: { title: 1, names: 1 } }] },
        { filter: (hit) => !kinds || kinds.includes(hit.kind as ResultKind) },
      )
      .slice(0, limit)
      .map(({ kind, id, title, section, snippet, repos, score }) => ({
        kind,
        id,
        title,
        section,
        snippet,
        repos,
        score,
      }));
  };
}

function entries(atlas: Atlas): Entry[] {
  const quotes = (ids: string[]) => ids.join(' ');
  const plain = (markdown: string) =>
    markdown
      .replace(/\[\[[^\]]+\]\]|\{\{[^}]+\}\}/g, '')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/[*#`>|]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  const pages = atlas.pages.flatMap((page) =>
    page.body.split(/^(?=##\s)/m).map((part, i): Entry => {
      const heading = /^##\s+(.+)/.exec(part)?.[1];
      const text = plain(part);
      return {
        key: `page:${page.id}:${i}`,
        kind: 'page',
        id: page.id,
        title: page.title,
        section: heading,
        snippet: (i ? text : page.summary || text).slice(0, 180),
        repos: page.source?.repo ? [page.source.repo] : [],
        names: `${heading ?? ''} ${page.id} ${quotes([...part.matchAll(/\[\[([^\]]+)\]\]/g)].map((m) => m[1]!))}`,
        text,
      };
    }),
  );
  const contracts = atlas.contracts.map((c): Entry => ({
    key: `contract:${c.id}`,
    kind: 'contract',
    id: c.id,
    title: c.name,
    snippet: `${CONTRACT_TEXT[c.kind]} from ${c.from} to ${c.to ?? 'outside this analysis'}`,
    repos: [c.from, ...(c.to ? [c.to] : [])],
    names: `${c.from} ${c.to ?? ''} ${CONTRACT_TEXT[c.kind]}`,
    text: '',
  }));
  const recipes = atlas.recipes.map((r): Entry => ({
    key: `recipe:${r.id}`,
    kind: 'recipe',
    id: r.id,
    title: r.title,
    snippet: r.observed?.detail ?? r.question,
    repos: r.repos,
    names: `simulate defect ${r.id}`,
    text: [r.question, ...r.expected, r.prediction.reason].join(' '),
  }));
  const findings = atlas.findings.map((f): Entry => ({
    key: `finding:${f.id}`,
    kind: 'finding',
    id: f.id,
    title: f.title,
    snippet: f.why,
    repos: f.repos,
    names: f.about,
    text: `${f.why} ${f.fix}`,
  }));
  const questions = atlas.questions.map((q): Entry => ({
    key: `question:${q.id}`,
    kind: 'question',
    id: q.id,
    title: q.question,
    snippet: q.answer ?? q.because,
    repos: [q.repo],
    names: q.id,
    text: `${q.because} ${q.answer ?? ''}`,
  }));
  const terms = atlas.glossary.map((t): Entry => ({
    key: `term:${t.term}`,
    kind: 'term',
    id: t.term,
    title: t.term,
    snippet: t.meaning,
    repos: [],
    names: t.aliases.join(' '),
    text: t.meaning,
  }));
  const names: Partial<Record<Fact['kind'], string>> = {
    command: 'Command',
    env: 'Environment variable',
    route: 'Screen address',
    endpoint: 'API address',
    test: 'Test',
    testid: 'Test element',
    flag: 'Feature flag',
    expose: 'Published module',
    use: 'Shared part',
    port: 'Port',
  };
  const facts = atlas.facts.flatMap((f): Entry[] => {
    const label = names[f.kind];
    return label
      ? [
          {
            key: `fact:${f.id}`,
            kind: 'fact',
            id: f.id,
            title: f.name,
            snippet: `${label} in ${f.repo}`,
            repos: [f.repo],
            names: `${f.repo} ${label} ${f.evidence[0]?.file ?? ''}`,
            text: f.kind === 'test' ? f.data.cases.join(' ') : '',
          },
        ]
      : [];
  });
  return [...pages, ...contracts, ...recipes, ...findings, ...questions, ...terms, ...facts];
}
