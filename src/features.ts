import { shortHash } from './hash.ts';
import type { Contract, Fact, Feature, Journey } from './model.ts';
import { addresses } from './names.ts';
import type { ScannedRepo } from './scan/index.ts';
import { slug } from './text.ts';

/** A feature as the team calls it, from `codelore.yml`. */
export interface NamedFeature {
  name: string;
  aliases: string[];
  summary?: string;
}

/** Folders whose children are named after what the product does. */
const FOLDER =
  /^(.*?(?:^|\/)(?:features?|modules?|domains?|pages|views|screens|containers|areas|controllers|services)\/([A-Za-z][\w-]*))\//;
/** Words that say how something is built, or that any product has. */
const PLAIN = new Set(
  `a all alpha an apis auto beta disable preview backend broadcast custom enable external frontend home known metadata microservice mode refresh revoke sync uid and any api app application async auth-callback base body bootstrap bundle button by callback chart check client common
component config configuration constant container content context controller core count create css current data db
default delete demo detail dev dialog dist edit element entry error event example export feature fetch field file filter
find footer for form format frame from full function generic get global graphql handler header health hook html http
icon id image import in index info init input internal item js json key kind label layout legacy lib library list load
loader local main manager meta mfe micro microfrontend middleware mock modal model module mount name nav navbar new next
node not note number of on open option or other package page panel param parent parser part path plugin post prev private
provider proxy public put query read ready redirect ref remote remove render request reset resource response rest result
root route router save schema screen script section select send server service session set setting shared shell show
sidebar slot source spec src start state static status step storage store style sub submit success switch tab table
template test text theme title to toast token toggle tool type ui undefined update url use user util utility v value
version view web widget window with wrapper www`.split(/\s+/),
);

/** As the code writes it most of the time: `planets`, and not `planet`. */
function shownAs(name: string, own: Mention[]): string {
  const seen = new Map<string, number>();
  const last = name.split(' ').at(-1)!;
  for (const { raw } of own)
    for (const [word] of raw
      .replace(/([a-z\d])([A-Z])/g, '$1 $2')
      .toLowerCase()
      .matchAll(/[a-z]+/g))
      if (singular(word) === last) seen.set(word, (seen.get(word) ?? 0) + 1);
  const [most = last] = [...seen].sort((a, b) => b[1] - a[1]).map(([word]) => word);
  const text = [...name.split(' ').slice(0, -1), most].join(' ');
  return text[0]!.toUpperCase() + text.slice(1);
}

const singular = (word: string) =>
  word.length < 4 || /(ss|us|is)$/.test(word)
    ? word
    : word
        .replace(/ies$/, 'y')
        .replace(/(ch|sh|x|ss)es$/, '$1')
        .replace(/s$/, '');

/** `paymentMethods`, `payment-method` and `Payment methods` are all `payment`, `method`. Also used on what people write. */
export const wordsIn = (text: string): string[] =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/([a-z\d])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean)
    .map(singular);
/** The parameters of an address name nothing: `/payment_methods/:id`. */
const wordsOf = (name: string) => wordsIn(name.replace(/[:{<[$][^/]*/g, '/'));

interface Mention {
  repo: string;
  kind: string;
  fact?: string;
  folder?: string;
  words: string[];
  /** The same, before the singular. */
  raw: string;
}

/** The name a fact gives to what the product does. The others say how it is built. */
function nameIn(fact: Fact): string | undefined {
  switch (fact.kind) {
    case 'route':
      return fact.data.path;
    case 'endpoint':
    case 'call':
      return fact.data.path.startsWith('/') ? fact.data.path : undefined;
    case 'expose':
    case 'import':
      return fact.data.module;
    case 'mount':
      return fact.data.container.split('/').at(-1);
    case 'publish':
    case 'subscribe':
      return fact.data.channel;
    case 'storage':
      return fact.data.key;
    case 'flag':
      return fact.name;
    default:
      return undefined;
  }
}

function mentionsIn(scans: ScannedRepo[]): Mention[] {
  return scans.flatMap(({ repo: { id: repo }, facts, sourceFiles }) => {
    const folders = new Map<string, string>();
    for (const file of sourceFiles) {
      const [, folder, name] = FOLDER.exec(file) ?? [];
      if (folder) folders.set(folder, name!);
    }
    return [
      ...facts.flatMap((fact) => {
        const name = nameIn(fact);
        return name ? { repo, kind: fact.kind, fact: fact.id, raw: name, words: wordsOf(name) } : [];
      }),
      ...[...folders].map(([folder, name]) => ({
        repo,
        kind: 'folder',
        folder,
        raw: name,
        words: wordsOf(name),
      })),
      // Teams name a repository after what it does.
      ...(scans.length > 1 ? [{ repo, kind: 'repo', raw: repo, words: wordsOf(repo) }] : []),
    ];
  });
}

/** Says it more than in passing. A name the team chose needs to appear only once. */
export function isAbout({ words, told }: Feature, title: string[], text: string[]): boolean {
  if (words.some((one) => holds(title, one))) return true;
  const said = ` ${text.join('  ')} `;
  const times = words.reduce((n, one) => n + said.split(` ${one.join('  ')} `).length - 1, 0);
  return times >= (told ? 1 : 3);
}

const holds = (words: string[], wanted: string[]) =>
  wanted.length > 0 && words.some((_, i) => wanted.every((word, j) => words[i + j] === word));

/** Beyond this, a list stops helping. The ones that cross more repositories stay. */
const MOST = 60;

/**
 * What the product does, found by the names that repeat: the address of a screen, the API it calls, the module, the
 * event and the folder of the same feature share a word, whatever the repository. What a person named comes first.
 */
export function findFeatures(
  scans: ScannedRepo[],
  contracts: Contract[],
  journeys: Journey[],
  { features: named = [], name: called = '' }: { features?: NamedFeature[]; name?: string } = {},
): Feature[] {
  const product = new Set(wordsIn(called));
  const mentions = mentionsIn(scans);
  const page = addresses();
  const chosen: { name: string; summary: string; told: boolean; words: string[][]; own: Mention[] }[] = [];
  const taken = new Set<string>();
  for (const { name, aliases, summary = '' } of named) {
    const words = [name, ...aliases].map(wordsOf).filter((one) => one.length);
    words.forEach((one) => taken.add(one.join(' ')));
    const own = mentions.filter((mention) => words.some((one) => holds(mention.words, one)));
    chosen.push({ name, summary, told: true, words, own });
  }

  const groups = new Map<string, Mention[]>();
  for (const mention of mentions) {
    const { words } = mention;
    const useful = words.map((word) => word.length > 2 && !PLAIN.has(word));
    const names = new Set<string>();
    words.forEach((word, i) => {
      if (useful[i]) names.add(word);
      if (i && useful[i] && useful[i - 1]) names.add(`${words[i - 1]} ${word}`);
    });
    for (const name of names) groups.set(name, [...(groups.get(name) ?? []), mention]);
  }
  const spread = (own: Mention[]) => {
    const [repos, kinds] = [
      new Set(own.map(({ repo }) => repo)).size,
      new Set(own.map(({ kind }) => kind)).size,
    ];
    return { repos, kinds, weight: repos * 3 + kinds * 2 + Math.log2(own.length) };
  };
  const candidates = [...groups]
    .map(([name, own]) => ({ name, own, ...spread(own) }))
    .filter(({ own, repos, kinds }) => own.length > 1 && (repos > 1 || kinds > 1))
    // The name of the company or of the product is in everything, so it separates nothing.
    .filter(({ own }) => mentions.length < 12 || own.length < mentions.length / 2)
    .sort((a, b) => b.weight - a.weight || b.name.length - a.name.length || a.name.localeCompare(b.name));
  const auto: typeof candidates = [];
  for (const one of candidates) {
    if (auto.length === MOST) break;
    const words = one.name.split(' ');
    if (words.some((word) => product.has(word))) continue;
    // Its own name, repeated inside it, is not something it does.
    if (one.repos === 1 && one.own.every(({ repo }) => holds(wordsOf(repo), words))) continue;
    if ([...taken].some((name) => holds(words, name.split(' ')) || holds(name.split(' '), words))) continue;
    // `method` that only shows up inside `payment method` is not another feature.
    const inside = auto.some(({ own }) => {
      const all = new Set(own);
      return one.own.filter((mention) => all.has(mention)).length >= one.own.length * 0.8;
    });
    if (!inside) auto.push(one);
  }
  for (const { name, own } of auto.toSorted((a, b) => a.name.localeCompare(b.name)))
    chosen.push({
      name: shownAs(name, own),
      summary: '',
      told: false,
      words: [name.split(' ')],
      own,
    });

  const tests = scans.flatMap(({ facts }) =>
    facts.flatMap((fact) =>
      fact.kind === 'test' ? { fact, said: wordsIn([fact.name, ...fact.data.cases].join(' / ')) } : [],
    ),
  );
  return chosen.map(({ name, summary, told, words, own }) => {
    const facts = new Set(own.flatMap(({ fact }) => fact ?? []));
    const crossed = contracts.filter((contract) => contract.facts.some((id) => facts.has(id)));
    for (const { facts: both } of crossed) both.forEach((id) => facts.add(id));
    const repos = scans.map(({ repo }) => repo.id);
    const inside = new Set([
      ...own.map(({ repo }) => repo),
      ...crossed.flatMap(({ from, to }) => (to ? [from, to] : [from])),
    ]);
    return {
      id: page(`feature-${slug(name)}`, `-${shortHash(name).slice(0, 4)}`),
      name,
      summary,
      told,
      words,
      repos: repos.filter((id) => inside.has(id)),
      facts: [...facts],
      folders: own.flatMap(({ repo, folder }) => (folder ? [{ repo, folder }] : [])),
      contracts: crossed.map(({ id }) => id),
      journeys: journeys
        .filter(({ route }) => words.some((one) => holds(wordsOf(route), one)))
        .map(({ id }) => id),
      tests: tests
        .filter(({ fact, said }) => inside.has(fact.repo) && words.some((one) => holds(said, one)))
        .map(({ fact }) => fact.id),
      material: [],
    };
  });
}
