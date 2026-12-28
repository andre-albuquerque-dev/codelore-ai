/** Small helpers for text. Safe to use in the browser. */
import type { Evidence, Material } from './model.ts';

/** An address cut or typed by hand must never take anything down. */
export const decoded = (text: string): string => {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
};

export const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const oneLine = (text: string) => text.replace(/\s*[\r\n\u2028\u2029]+\s*/g, ' ').trim();

/** Code inside Markdown, with whatever it has: the fence is longer than any run of backticks in the text. */
export const codeSpan = (text: string) => {
  const line = oneLine(text);
  const runs = line.match(/`+/g) ?? [];
  const fence = '`'.repeat(1 + Math.max(0, ...runs.map((run) => run.length)));
  return runs.length ? `${fence} ${line} ${fence}` : `\`${line}\``;
};

/** A block of code in Markdown, with a fence longer than any run of backticks in the text. */
export function codeBlock(language: string, text: string): string {
  const longest = Math.max(2, ...[...text.matchAll(/`+/g)].map((m) => m[0].length));
  const fence = '`'.repeat(longest + 1);
  return `${fence}${language}\n${text}\n${fence}`;
}

/** Words of a repository that must show as they are, and not turn into links or emphasis. */
export const literal = (text: string) => text.replace(/[\\`*_[\]{}~!]/g, '\\$&');

export const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** `a, b and c` */
export const listed = (items: string[]) =>
  items.length < 2 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** `2026-12-31` becomes `Dec 31, 2026`: with the month in letters, no country reads it the other way round. */
export const day = (date: string) => {
  const [year, month, days] = date.slice(0, 10).split('-').map(Number);
  return `${MONTHS[month! - 1]} ${days}, ${year}`;
};

/** `Sprint 12 planning, Dec 14, 2026` */
export const nameOf = ({ title, date }: Pick<Material, 'title' | 'date'>) =>
  [title, date && day(date)].filter(Boolean).join(', ');

/** Where a proof is, as people say it: the moment of a meeting, the page of a document, or the line of a file. */
export const whereIs = ({ place, file, line }: Evidence) => place ?? `${file}:${line}`;

/** `/product/:id` becomes `product-id`. */
export const slug = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'home';
