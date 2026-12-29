import { redact } from '../files.ts';
import type { Atlas } from '../model.ts';
import { BLOCK_LINE, resolveBlock } from '../pages/blocks.ts';
import { citationsIn } from '../pages/cite.ts';
import { piecesOf } from '../pages/markdown.ts';
import { decoded } from '../text.ts';
import { claimsOf, type Draft } from './draft.ts';

const VIEWS = [
  'map',
  'lab',
  'panel',
  'start',
  'features',
  'changes',
  'screens',
  'contracts',
  'repos',
  'documents',
];
const INLINE_CODE = /`([^`\n]+)`/g;
const EMPTY_WORDS =
  /\b(simply|easily|obviously|seamless(?:ly)?|robust|powerful|worth noting|it is important to (?:note|remember)|in summary|in this document|on this page)\b/i;

/** Problems of any page, whoever wrote it. Code finds them without understanding the text. */
export function inspectPage(body: string, atlas: Atlas, isFact: (id: string) => boolean): string[] {
  const problems: string[] = [];
  const pages = new Set(atlas.pages.map((page) => page.id));
  const recipes = new Set(atlas.recipes.map((recipe) => recipe.id));
  const pieces = piecesOf(body);

  for (const id of citationsIn(body))
    if (!isFact(id))
      problems.push(
        `The citation [[${id}]] leads to no proof. Use an identifier from the order, or lines that exist.`,
      );
  for (const line of body.split('\n').filter((text) => text.includes('{{'))) {
    const [, name, target] = BLOCK_LINE.exec(line.trim()) ?? [];
    if (!name || !resolveBlock(atlas, name, target))
      problems.push(
        `The block "${line.trim()}" does not exist. Copy the blocks of the current version, one per line.`,
      );
  }

  const leads = (href: string) => {
    const [, scheme, id = ''] = /^([a-z]+):(.*)$/s.exec(href) ?? [];
    if (scheme === 'page') return pages.has(decoded(id));
    if (scheme === 'recipe') return recipes.has(decoded(id));
    return scheme === 'view' ? VIEWS.includes(id) : /^https?$/.test(scheme ?? '');
  };
  const nowhere = (link: string) =>
    `The link "${link}" leads nowhere. Use page:, view: or recipe: with a target that exists.`;
  for (const { kind, text, links } of pieces) {
    if (kind === 'code' || kind === 'block') continue;
    for (const { label, href, image } of links)
      if (image) problems.push(`Remove the image "${label || href}". Pages do not load images.`);
      else if (!leads(href)) problems.push(nowhere(`[${label}](${href})`));
    const loose = text.replace(INLINE_CODE, '');
    // What Markdown refuses to turn into a link stays on the page as text.
    const broken = /\[[^\]]*\]\([^)]*\)?/.exec(loose);
    if (broken) problems.push(nowhere(broken[0]));
    if (/<\/?[a-z!][^>]*>/i.test(loose)) problems.push('Remove the HTML. Use only Markdown.');
  }
  if (redact(body).secrets.length)
    problems.push('The text has something that looks like a password or a key. Remove it.');
  return [...new Set(problems)];
}

/** What a draft is compared with. */
export interface Shown {
  /** Everything its author read. */
  order: string;
  /** The version made by code. Its data blocks have to stay. */
  template: string;
  conclusions: string[];
  /** What a cited proof says. */
  says: (id: string) => string;
}

/** Extra rules for text written by AI: it may only name what it was shown, and must prove what it says. */
export function inspectDraft(draft: Draft, { order, template, conclusions, says }: Shown): string[] {
  const problems: string[] = [];
  const shown = flat(order);
  const pieces = piecesOf(draft.body);
  const claims = claimsOf(draft);
  const blocks = (markdown: string) =>
    new Set(piecesOf(markdown).flatMap(({ kind, text }) => (kind === 'block' ? text : [])));

  for (const block of blocks(template).difference(blocks(draft.body)))
    problems.push(`The block ${block} is missing. It brings the data that the text comments on.`);
  if (pieces.some(({ kind }) => kind === 'code'))
    problems.push(
      'Remove the code blocks. Commands come from the {{...}} blocks, and code shows through the citations.',
    );
  for (const { text } of claims)
    for (const [, name] of text.matchAll(INLINE_CODE))
      if (!shown.includes(flat(name!)))
        problems.push(`\`${name}\` is not in the order. Only use names you have seen.`);
  const outside = pieces.flatMap(({ links }) => links).find(({ href }) => /^https?:/.test(href))?.href;
  const address = outside ?? claims.find(({ text }) => ADDRESS.test(text.replace(INLINE_CODE, '')))?.text;
  if (address)
    problems.push(
      `Remove the external address in "${start(address)}". The text only links to page:, view: and recipe:.`,
    );

  const general = amounts(conclusions.join('\n'));
  const told = new Map(claims.flatMap(({ proof }) => proof).map((id) => [id, amounts(says(id))]));
  for (const { text, proof } of claims)
    for (const number of amounts(text))
      if (
        number.length > 1 &&
        ![general, ...proof.map((id) => told.get(id)!)].some((set) => has(set, number))
      )
        problems.push(
          `The number ${number} in "${start(text)}" is not in the proof cited there, nor in the conclusions. Cite the right proof or cut it. Do not estimate.`,
        );

  const headings = pieces.filter(({ kind }) => kind === 'heading');
  if (headings.some(({ level }) => level === 1 || level > 3))
    problems.push('Use only level 2 and 3 headings. The page title already shows on its own.');
  for (const [i, { kind, level, text }] of pieces.entries()) {
    const next = pieces[i + 1];
    if (kind === 'heading' && (!next || (next.kind === 'heading' && next.level <= level)))
      problems.push(`The section "${text}" is empty.`);
    if (kind === 'text' && text.search(INLINE_CODE) >= 0 && !pieces[i]!.proof.length)
      problems.push(
        `Proof is missing in: "${start(text)}". Cite the fact or the lines that support the sentence. For what the lab saw, use the recipe: link of the defect.`,
      );
  }

  for (const { text } of claims)
    if (text.split(/\s+/).length > 35) problems.push(`Sentence too long, split it: "${start(text)}".`);
  const prose = claims.map(({ text }) => text).join('\n');
  if (/[—–]/.test(prose)) problems.push('Replace the dash with a comma, a colon or a period.');
  const empty = EMPTY_WORDS.exec(prose);
  if (empty) problems.push(`Cut "${empty[0]}": it adds nothing.`);
  const words = prose.split(/\s+/).length;
  if (words > 900)
    problems.push(`The text has ${words} words. Stay under 900: cut what the blocks already show.`);
  return [...new Set(problems)];
}

const ADDRESS = /\b(https?:\/\/|www\.)/i;
const flat = (text: string) => text.replace(/\s+/g, ' ').trim();
const start = (text: string) => (text.length > 80 ? `${text.slice(0, 80).trimEnd()}…` : text);

/** Numbers of a text in one spelling: `5.000`, `5000` and `5_000` are the same. */
const amounts = (text: string) =>
  new Set(
    (text.replace(/(?<=\d)_(?=\d)/g, '').match(/\d+(?:[.,]\d+)*/g) ?? []).map((number) => {
      const plain = number.replace(/[.,](?=\d{3}(?!\d))/g, '').replace(',', '.');
      return Number.isNaN(Number(plain)) ? plain : String(Number(plain));
    }),
  );
/** Milliseconds, seconds, minutes, hours, days, cents and percent: the same amount told in another unit. */
const UNITS = [1, 60, 100, 1_000, 3_600, 60_000, 86_400, 3_600_000, 86_400_000, 0.01];
const has = (known: Set<string>, number: string) =>
  UNITS.some((unit) => {
    const same = String(Number((Number(number) * unit).toPrecision(12)));
    // A single digit is everywhere, so it proves nothing.
    return same.length > 1 && known.has(same);
  }) || known.has(number);
