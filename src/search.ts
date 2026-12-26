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
  ['carrinho', 'cart'],
  ['pedido', 'order'],
  ['produto', 'product'],
  ['catalogo', 'catalog'],
  ['conta', 'account'],
  ['perfil', 'profile'],
  ['usuario', 'user'],
  ['cliente', 'customer'],
  ['sessao', 'session'],
  ['senha', 'password'],
  ['entrar', 'login'],
  ['pagamento', 'payment'],
  ['fatura', 'invoice'],
  ['preco', 'price'],
  ['busca', 'search'],
  ['lista', 'list'],
  ['tela', 'page'],
  ['botao', 'button'],
  ['aviso', 'notification'],
  ['erro', 'error'],
  ['evento', 'event'],
  ['teste', 'test'],
  ['porta', 'port'],
  ['variavel', 'env'],
  ['publicar', 'deploy'],
  ['esteira', 'pipeline'],
  ['relatorio', 'report'],
  ['configuracao', 'config'],
];
const STOP = new Set(
  (
    'a o as os um uma de da do das dos e em no na nos nas para por com que se ao aos como qual quais onde quem quando ' +
    'eu ele ela eles elas voce gente meu minha seu sua dele dela isso esse essa este esta estao la aqui ja ainda so tambem ' +
    'ou mas mais pra pro ser sao foi tem ter ha vou vai quero preciso posso pode faco fazer faz uso usar ' +
    'the of to in and is for how'
  ).split(' '),
);

const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/**
 * `formato`, `formatar` and `formatação` become the same word, in the text and in the question alike.
 * shortcut: endings cut by rule, with at least five letters left. Use a real stemmer if short words miss each other.
 */
function stem(word: string): string {
  if (!/^[a-z]{5,}$/.test(word)) return word;
  const one = word.replace(/oes$/, 'ao').replace(/ais$/, 'al').replace(/ns$/, 'm').replace(/s$/, '');
  return one.replace(
    /^(.{5,}?)(amentos?|imentos?|acao|icao|ando|endo|indo|aram|eram|iram|ad[ao]|id[ao]|ava|ou|ar|er|ir|am|em|[aeo])$/,
    '$1',
  );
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
  for (const [pt, en] of WORDS) connect(pt, en);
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
    snippet: `${CONTRACT_TEXT[c.kind]} de ${c.from} para ${c.to ?? 'fora da análise'}`,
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
    names: `simular defeito ${r.id}`,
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
    command: 'Comando',
    env: 'Variável de ambiente',
    route: 'Endereço de tela',
    endpoint: 'Endereço de API',
    test: 'Teste',
    testid: 'Elemento de teste',
    flag: 'Funcionalidade opcional',
    expose: 'Módulo publicado',
    use: 'Parte compartilhada',
    port: 'Porta',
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
            snippet: `${label} em ${f.repo}`,
            repos: [f.repo],
            names: `${f.repo} ${label} ${f.evidence[0]?.file ?? ''}`,
            text: f.kind === 'test' ? f.data.cases.join(' ') : '',
          },
        ]
      : [];
  });
  return [...pages, ...contracts, ...recipes, ...findings, ...questions, ...terms, ...facts];
}
