import { parse } from 'yaml';
import { z } from 'zod';
import { piecesOf } from '../pages/markdown.ts';

const Draft = z.object({
  title: z.string().min(3).max(80),
  summary: z.string().min(10).max(200),
  body: z.string().min(1),
});
export type Draft = z.infer<typeof Draft>;

export function parseDraft(text: string): Draft | string {
  const [, head, body] = /^\s*---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(text) ?? [];
  if (head === undefined) return 'Comece o arquivo com title e summary entre duas linhas `---`.';
  try {
    const parsed = Draft.safeParse({ ...parse(head), body: body!.trim() });
    return parsed.success ? parsed.data : `Corrija o cabeçalho: ${z.prettifyError(parsed.error)}`;
  } catch {
    return 'O cabeçalho não é um YAML válido. Ponha title e summary entre aspas.';
  }
}

/** One sentence that can be true or false, with the proof its author pointed to. */
export interface Claim {
  id: string;
  text: string;
  proof: string[];
}

/** `Vale para o [Carrinho](page:x).` sends the item to a page and says nothing about the product. */
const POINTER =
  /(?<=^|\s)Vale para (?:(?:,? e |, )?(?:[oa]s? )?\[[^\]\n]*\]\(page:[^)\s]*\))+(?:\.(?=\s|$)|$)/gm;

/** Every sentence a reader of the page sees, titles included. What is not here was not checked. */
export function claimsOf({ title, summary, body }: Draft): Claim[] {
  const pieces = piecesOf(body.replace(POINTER, ''));
  const all = pieces.flatMap((piece) => piece.proof);
  const under = (at: number) => {
    const next = pieces.findIndex(
      ({ kind, level }, i) => i > at && kind === 'heading' && level <= pieces[at]!.level,
    );
    return pieces.slice(at, next < 0 ? undefined : next).flatMap((piece) => piece.proof);
  };
  return [
    { text: title, proof: all },
    { text: summary, proof: all },
    ...pieces.flatMap(({ kind, text, proof }, i) =>
      kind === 'block' || kind === 'code' ? [] : { text, proof: kind === 'heading' ? under(i) : proof },
    ),
  ]
    .flatMap(({ text, proof }) => sentences(text).map((one) => ({ text: one, proof: [...new Set(proof)] })))
    .map((claim, i) => ({ id: `c${i + 1}`, ...claim }));
}

const sentences = (text: string) =>
  text
    .split(/(?<=[.!?])\s+(?=[\p{Lu}"`])/u)
    .map((s) => s.trim())
    .filter(Boolean);
