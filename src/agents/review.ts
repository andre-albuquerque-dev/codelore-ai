import { z } from 'zod';
import type { Proof } from '../pages/basis.ts';
import { oneLine } from '../text.ts';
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
    '# Ordem de conferência',
    `- Página: \`${page}\`\n- Rascunho: \`${hash}\``,
    '## Conclusões da análise\n\nTiradas por código. Valem como prova para qualquer frase, desde que você diga em `by` quais usou.',
    fenced('conclusoes', withinRoom(conclusions.map((line, i) => `C${i + 1} ${line}`))),
    '## Provas',
    fenced('provas', [...labels].map(([id, label]) => `${label} ${find(id)?.shown ?? ''}`).join('\n')),
    '## Frases para conferir\n\nEntre parênteses, as provas que o autor indicou.',
    fenced(
      'frases',
      claims
        .map(
          ({ id, text, proof }) =>
            `${id} (${proof.map((p) => labels.get(p)).join(', ') || 'sem prova'}): ${text}`,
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
  const json = text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1);
  let parsed;
  try {
    parsed = Verdict.safeParse(JSON.parse(json));
  } catch {
    return 'A resposta não é um JSON válido.';
  }
  if (!parsed.success) return `O JSON não segue o formato pedido: ${z.prettifyError(parsed.error)}`;
  if (parsed.data.draft !== hash) return `Esta conferência é de outro rascunho. O atual é ${hash}.`;
  const given = new Map(parsed.data.claims.map((claim) => [claim.id, claim]));
  const lines = new Map(conclusions.map((line, i) => [`C${i + 1}`, line]));
  const missing = claims.filter(({ id }) => !given.has(id)).map(({ id }) => id);
  if (missing.length) return `Faltou conferir: ${missing.join(', ')}.`;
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
    return `Diga em "by" as conclusões que sustentam: ${unproven.join(', ')}. Use só números da ordem, como C3. Se nenhuma sustenta, a frase é "unsupported".`;
  return read;
}
