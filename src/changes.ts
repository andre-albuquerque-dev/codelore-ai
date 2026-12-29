import type { Change, ChangeKind, Fact, Feature } from './model.ts';
import { wordsIn } from './features.ts';
import { redact } from './files.ts';
import type { ScannedRepo } from './scan/index.ts';
import { oneLine } from './text.ts';

const DAY = 24 * 3600 * 1000;
export const WINDOW = 90;

/** Teams write commits in English and in Portuguese, with or without the conventional prefix. */
const TYPES =
  /^(feat|fix|chore|docs?|ci|build|tests?|style|refactor|perf|revert|release|deps)(\([^)]*\))?!?:\s*/i;
const KINDS: [ChangeKind, RegExp][] = [
  [
    'upkeep',
    /^(bump|merge|wip\b|typo|lint|prettier|v?\d+\.\d+|release v?\d|prepare (for )?(the )?(next )?release|(update|upgrade|atualiza\w*) ((the|as|o) )?(dep|lock|version|vers[aã]o|package|readme|changelog)|(add|update|improve|fix|adiciona|atualiza|corrige) ([\w-]+ ){0,3}(tests?|testes?|docs|documentation|documenta[cç][aã]o)\b)/i,
  ],
  ['fix', /^(fix|hotfix|bug|patch|revert|resolve|correct|corrig|corre[cç]|conserta)/i],
  [
    'new',
    /^(add|new|create|implement|introduce|support|enable|allow|adiciona|cria|implementa|nov[oa]s? |inclui|habilita|permite)/i,
  ],
];
/** `[ABC-123]`, `ABC-123:` or an emoji before what was done. */
const TICKET = /^(?:\[[^\]]*\]|[A-Z][A-Z\d]+-\d+|:\w+:|[^\p{L}\p{N}[])[\s:–-]*/u;
/** `Checkout: add the total` */
const AREA = /^[\w./ -]{2,40}:\s+/;

export function kindOf(subject: string): ChangeKind {
  let text = subject;
  while (TICKET.test(text)) text = text.replace(TICKET, '');
  const type = TYPES.exec(text)?.[1]?.toLowerCase();
  if (type) return type === 'feat' ? 'new' : /^(fix|revert)$/.test(type) ? 'fix' : 'upkeep';
  const starts = (words: string) => KINDS.find(([, pattern]) => pattern.test(words))?.[0];
  return starts(text) ?? starts(text.replace(AREA, '')) ?? 'change';
}

/** Who wrote or reviewed it never leaves the history. */
const withoutPeople = (subject: string) =>
  redact(oneLine(subject))
    .text.replace(/<?[\w.+-]+@[\w-]+\.[\w.-]+>?/g, '')
    .replace(/(^|\s)@[\w-]+/g, '$1')
    .replace(/\s*\((?:thanks|by|co-authored|reviewed)[^)]*\)/gi, '')
    .trim();

/** What changed in the last months, and in which feature. A few words of each commit, never who made it. */
export function readChanges(scans: ScannedRepo[], features: Feature[]): Change[] {
  const newest = Math.max(0, ...scans.flatMap(({ history }) => history?.commits[0]?.at ?? []));
  const facts = new Map(scans.flatMap((scan) => scan.facts.map((fact) => [fact.id, fact] as const)));
  return scans
    .flatMap(({ repo, history }): Change[] => {
      const places = features
        .filter(({ repos }) => repos.includes(repo.id))
        .map((feature) => ({ feature, ...placesOf(feature, repo.id, facts) }));
      return (history?.commits ?? [])
        .filter(({ at, subject }) => subject && newest - at < WINDOW * DAY)
        .map(({ hash, at, subject, files }) => {
          const text = withoutPeople(subject);
          const words = wordsIn(text).join(' ');
          return {
            repo: repo.id,
            hash,
            at: new Date(at).toISOString().slice(0, 10),
            title: text.replace(TYPES, '').replace(/^\p{Ll}/u, (first) => first.toUpperCase()) || text,
            kind: kindOf(text),
            features: places
              .filter(
                ({ feature, touches }) =>
                  feature.words.some((one) => ` ${words} `.includes(` ${one.join(' ')} `)) ||
                  // A sweep over the whole repository is about no feature in particular.
                  (files.length <= 30 && files.some(touches)),
              )
              .map(({ feature }) => feature.id),
          };
        });
    })
    .sort((a, b) => b.at.localeCompare(a.at) || a.repo.localeCompare(b.repo));
}

function placesOf(feature: Feature, repo: string, facts: Map<string, Fact>) {
  const files = new Set(
    feature.facts.flatMap((id) => {
      const fact = facts.get(id);
      // Every feature is registered in the configuration and in the list of routes.
      return fact?.repo === repo && !/^(route|mount|expose|import)$/.test(fact.kind)
        ? fact.evidence.map(({ file }) => file)
        : [];
    }),
  );
  const folders = feature.folders.filter((one) => one.repo === repo).map(({ folder }) => `${folder}/`);
  return { touches: (file: string) => files.has(file) || folders.some((folder) => file.startsWith(folder)) };
}
