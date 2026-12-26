import { createHash } from 'node:crypto';
import type { Fact } from './model.ts';

export const shortHash = (text: string) => createHash('sha256').update(text).digest('hex').slice(0, 12);

/** Changes when the code behind a fact changes, but not when it only moves to another line or is committed again. */
export function factHash(fact: Fact): string {
  const proof = fact.evidence.map((e) => `${e.file}\n${e.hash ?? e.quote.replace(/\s+/g, ' ')}`).sort();
  // A rebase gives the same text a new date, and a new paragraph moves the sections below it.
  const steady = (key: string, value: unknown) => (/^(updatedAt|sections)$/.test(key) ? undefined : value);
  return shortHash(JSON.stringify([fact.data, proof], steady));
}
