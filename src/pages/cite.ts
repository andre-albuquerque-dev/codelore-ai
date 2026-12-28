import { placeOf } from '../material.ts';
import { factHash, shortHash } from '../hash.ts';
import { MATERIAL, type Fact } from '../model.ts';
import type { Workspace } from '../workspace.ts';

export const CITATION = /\[\[([^\]\n]+)\]\]/g;
export const citationsIn = (body: string) => [...new Set([...body.matchAll(CITATION)].map(([, id]) => id!))];

const SOURCE = /^([^/]+)\/source\/(.+)#L(\d+)(?:-L(\d+))?$/;
const MAX_LINES = 60;

/**
 * Lines of a repository cited directly, for what no extracted fact covers. Code moves inside a file all the time:
 * with the mark of the day the page was written, the same lines are found again wherever they are now, and the id
 * of the result says where. When the text repeats in the file, the lines next to it tell one from the other.
 */
export function findSource(
  workspace: Workspace,
  id: string,
  mark?: string,
): { fact: Fact; mark: string } | undefined {
  const [, repo, file, from, to = from] = SOURCE.exec(id) ?? [];
  const text = workspace.sources.get(repo!)?.get(file!);
  if (text === undefined) return undefined;
  const lines = text.split('\n');
  const size = Number(to) - Number(from) + 1;
  const last = lines.length - size + 1;
  if (size < 1 || size > MAX_LINES || last < 1) return undefined;
  const textAt = (line: number) => lines.slice(line - 1, line - 1 + size);
  const around = (line: number) =>
    shortHash([lines[line - 2], lines[line - 1 + size]].map((next) => next?.trim() ?? '').join('\n'));
  const at = (line: number): Fact => {
    const quote = textAt(line);
    const indent = Math.min(...quote.filter((text) => text.trim()).map((text) => text.search(/\S/)));
    const note = repo === MATERIAL ? workspace.notes.get(file!) : undefined;
    return {
      id: `${repo}/source/${file}#L${line}${size > 1 ? `-L${line + size - 1}` : ''}`,
      kind: 'source',
      repo: repo!,
      name: `${file}:${line}`,
      data: {},
      evidence: [
        {
          file: file!,
          line,
          endLine: line + size - 1,
          quote: quote.map((text) => text.slice(indent).trimEnd()).join('\n'),
          ...(note && { place: placeOf(note, line) }),
        },
      ],
    };
  };
  const cited = Number(from) >= 1 && Number(from) <= last ? at(Number(from)) : undefined;
  if (mark) {
    const [hash, next] = mark.split(':');
    if (cited && factHash(cited) === hash) return { fact: cited, mark };
    for (let line = 1; line <= last; line++) {
      const moved = at(line);
      if (factHash(moved) === hash && (!next || around(line) === next)) return { fact: moved, mark };
    }
  }
  if (!cited?.evidence[0]!.quote.trim()) return undefined;
  const wanted = textAt(Number(from)).join('\n');
  const repeats = lines.some((_, i) => i + 1 !== Number(from) && textAt(i + 1).join('\n') === wanted);
  return { fact: cited, mark: factHash(cited) + (repeats ? `:${around(Number(from))}` : '') };
}
