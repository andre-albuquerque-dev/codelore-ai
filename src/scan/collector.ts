import { shortHash } from '../hash.ts';
import type { Evidence, Fact, FactData, FactKind, FactOf } from '../model.ts';

const MAX_EVIDENCE = 12;
const MAX_QUOTE_LINES = 6;
const MAX_LINE = 240;

export const factId = (repo: string, kind: FactKind, name: string) =>
  `${repo}/${kind}/${name.trim().replace(/[\s[\]|]+/g, '_')}`;

/** Gathers the facts of one repository. The same thing seen twice is one fact with two pieces of evidence. */
export class Collector {
  private readonly found = new Map<string, Fact>();
  /** Every place of each fact. The evidence keeps only the first ones. */
  readonly places = new Map<string, [file: string, line: number][]>();
  readonly repo: string;
  private readonly files: Map<string, string>;

  constructor(repo: string, files: Map<string, string>) {
    this.repo = repo;
    this.files = files;
  }

  /** Returns the stored fact, so a caller can weaken its data when another occurrence disagrees. */
  add<K extends FactKind>(
    kind: K,
    name: string,
    data: FactData[K],
    file: string,
    line: number,
    endLine = line,
  ): FactOf<K> {
    // Half of an emoji is valid in code (`'\\uD83D'`), but no address can carry it.
    name = name.toWellFormed();
    for (const [key, value] of Object.entries(data))
      if (typeof value === 'string') Object.assign(data, { [key]: value.toWellFormed() });
    const id = factId(this.repo, kind, name);
    const fact = (this.found.get(id) ?? { id, kind, repo: this.repo, name, data, evidence: [] }) as FactOf<K>;
    this.found.set(id, fact);
    const places = this.places.get(id);
    if (places) places.push([file, line]);
    else this.places.set(id, [[file, line]]);
    if (fact.evidence.length < MAX_EVIDENCE && !fact.evidence.some((e) => e.file === file && e.line === line))
      fact.evidence.push(this.quote(file, line, endLine));
    return fact;
  }

  private quote(file: string, line: number, endLine: number): Evidence {
    const all = (this.files.get(file) ?? '').split('\n').slice(line - 1, endLine);
    const lines = all.slice(0, MAX_QUOTE_LINES).map((text) => text.slice(0, MAX_LINE).trimEnd());
    const indent = Math.min(...lines.filter((text) => text.trim()).map((text) => text.search(/\S/)));
    return {
      file,
      line,
      endLine: Math.min(endLine, line + MAX_QUOTE_LINES - 1),
      quote: lines.map((text) => text.slice(Number.isFinite(indent) ? indent : 0)).join('\n'),
      // A rule that changes below the part that is shown still changes the fact.
      hash: all.some((text, i) => i >= MAX_QUOTE_LINES || text.length > MAX_LINE)
        ? shortHash(all.join('\n').replace(/\s+/g, ' '))
        : undefined,
    };
  }

  all<K extends FactKind>(kind: K): FactOf<K>[] {
    return [...this.found.values()].filter((fact) => fact.kind === kind) as FactOf<K>[];
  }

  get facts(): Fact[] {
    return [...this.found.values()];
  }
}
