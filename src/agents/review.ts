import { z } from 'zod';
import type { Proof } from '../pages/basis.ts';
import { oneLine } from '../text.ts';
import { readAnswer } from './answer.ts';
import type { Claim } from './draft.ts';
import { fenced, withinRoom } from './order.ts';

const Verdict = z.object({
  draft: z.string(),
  claims: z.array(
    z.object({
      id: z.string(),
      /** `none`: the sentence only guides the reader and states nothing about the product. */
      verdict: z.enum(['supported', 'partial', 'unsupported', 'none']),
      /** The conclusions that hold the sentence up, by the number they have in the order: `C3`. */
      by: z.array(z.string()).default([]),
      why: z
        .string()
        .default('')
        .transform((text) => oneLine(text).slice(0, 400)),
    }),
  ),
});
export type Verdict = z.infer<typeof Verdict>;

/** The reviewer gets sentences and proofs, never the order or the reasons of whoever wrote them. */
export function reviewOrder(
  page: string,
  claims: Claim[],
  find: (id: string) => Proof | undefined,
  conclusions: string[],
  hash: string,
): string {
  const labels = new Map(
    [...new Set(claims.flatMap((claim) => claim.proof))].map((id, i) => [id, `P${i + 1}`]),
  );
  return [
    '# Review order',
    `- Page: \`${page}\`\n- Draft: \`${hash}\``,
    'Write every `why` in US English.',
    '## Conclusions of the analysis\n\nReached by code. They prove any sentence, as long as you list in `by` the ones you used.',
    fenced('conclusions', withinRoom(conclusions.map((line, i) => `C${i + 1} ${line}`))),
    '## Proofs',
    fenced('proofs', [...labels].map(([id, label]) => `${label} ${find(id)?.shown ?? ''}`).join('\n')),
    '## Sentences to check\n\nIn parentheses, the proofs the author pointed to.',
    fenced(
      'sentences',
      claims
        .map(
          ({ id, text, proof }) =>
            `${id} (${proof.map((p) => labels.get(p)).join(', ') || 'no proof'}): ${text}`,
        )
        .join('\n'),
    ),
  ].join('\n\n');
}

/** Reads the reviewer's answer. A review that skipped a sentence, or that is about another text, does not count. */
export function readVerdict(
  text: string,
  claims: Claim[],
  conclusions: string[],
  hash: string,
): Verdict['claims'] | string {
  const verdict = readAnswer(Verdict, text);
  if (typeof verdict === 'string') return verdict;
  if (verdict.draft !== hash) return `This review is about another draft. The current one is ${hash}.`;
  const given = new Map(verdict.claims.map((claim) => [claim.id, claim]));
  const lines = new Map(conclusions.map((line, i) => [`C${i + 1}`, line]));
  const missing = claims.filter(({ id }) => !given.has(id)).map(({ id }) => id);
  if (missing.length) return `Not reviewed yet: ${missing.join(', ')}.`;
  const unproven: string[] = [];
  const read = claims.map((claim) => {
    const one = given.get(claim.id)!;
    const holds = one.verdict === 'supported' || one.verdict === 'partial';
    // Without a citation, only a conclusion can hold the sentence. It is what tells, later, that it is outdated.
    if (one.by.some((name) => !lines.has(name)) || (holds && !claim.proof.length && !one.by.length))
      unproven.push(claim.id);
    return { ...one, by: one.by.map((name) => lines.get(name)!) };
  });
  if (unproven.length)
    return `List in "by" the conclusions that support: ${unproven.join(', ')}. Use only numbers from the order, such as C3. If none supports it, the sentence is "unsupported".`;
  return read;
}
