/** What people sent: documents and meetings, kept as text in the folder `acervo/`. */
import { z } from 'zod';
import { shortHash } from './hash.ts';
import type { Material } from './model.ts';
import { nameOf } from './text.ts';
import { parseYaml, validated } from './yaml.ts';

/** Longest text of a meeting, in characters: about four hours. A model reads all of it at once. */
export const MEETING = 240_000;

/** What `add` picks from a folder. A file named one by one is tried whatever its name. */
export const READABLE =
  /\.(docx|docm|pptx|xlsx|xlsm|pdf|vtt|srt|html?|mht|mhtml|doc|csv|tsv|txt|md|markdown)$/i;

export interface Note extends Omit<Material, 'page'> {
  /** Without the header. */
  body: string;
  /** Number of the first line of the body in the file. */
  start: number;
  /** Changes when the body changes. */
  hash: string;
  /** Of the original file, to know it when it comes again. */
  mark?: string;
}

const Header = z.object({
  title: z.string().optional(),
  kind: z.enum(['document', 'meeting']).default('document'),
  date: z.coerce
    .string()
    .regex(/^20\d\d-\d\d-\d\d$/, 'escreva a data como 2026-12-31')
    .optional(),
  from: z.string().optional(),
  mark: z.string().optional(),
});

/** A file that someone wrote by hand has no header, and it is a document. */
export function readNote(file: string, text: string): Note {
  const [, head, rest = text] = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text) ?? [];
  const name = `O cabeçalho de acervo/${file}`;
  const { title, kind, date, mark } = validated(name, Header, head ? (parseYaml(name, head, 1) ?? {}) : {});
  const own = /^#\s+(.+)$/m.exec(rest)?.[1]?.replace(/[*_`]/g, '').trim();
  return {
    file,
    kind,
    title:
      title ??
      own ??
      file
        .split('/')
        .at(-1)!
        .replace(/\.\w+$/, ''),
    date,
    body: rest,
    start: text.slice(0, text.length - rest.length).split('\n').length,
    hash: shortHash(rest.trim()),
    mark,
  };
}

/**
 * Where a line of the file is, as people say it: `Planning da sprint 12, 12/12/2026, aos 0:52` or `Guia de acesso,
 * Página 3`. A line number means nothing to who has the original.
 */
export function placeOf(note: Note, line: number): string {
  const above = note.body
    .split('\n')
    .slice(0, line - note.start + 1)
    .reverse();
  const minute = above.map((one) => /^(\d+:\d\d(?::\d\d)?)(?: Pessoa \d+)?: /.exec(one)?.[1]).find(Boolean);
  const section = above.map((one) => /^#{2,6} (.+)$/.exec(one)?.[1]).find(Boolean);
  const where = note.kind === 'meeting' && minute ? `aos ${minute}` : section;
  return [nameOf(note), where].filter(Boolean).join(', ');
}
