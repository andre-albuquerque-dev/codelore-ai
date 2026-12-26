import type { Page } from '../model.ts';
import { answersIn, firstParagraph } from '../scan/docs.ts';
import { slug } from '../text.ts';

/** Code stays as it is. Of the tags a README uses to look good on GitHub, only the text inside stays. */
const LAYOUT =
  /(```[\s\S]*?```|~~~[\s\S]*?~~~|`[^`\n]*`)|<!--[\s\S]*?-->|<\/?(?:a|b|br|center|details|div|em|font|h[1-6]|hr|i|img|kbd|li|ol|p|picture|source|span|strong|sub|summary|sup|table|tbody|td|th|thead|tr|u|ul)\b[^<>]*>/gi;

/** A document that already existed, with the words of its author. CodeLore neither rewrites nor vouches for it. */
export function libraryPage(
  file: string,
  raw: string,
  { repo, name }: { repo?: string; name?: string },
): Page {
  const text = raw.replace(LAYOUT, (tag: string, code?: string) => code ?? (/^<br/i.test(tag) ? ' ' : ''));
  const title =
    name ??
    /^#\s+(.+)$/m.exec(text)?.[1]?.replace(/[*_`]/g, '').trim() ??
    file
      .split('/')
      .at(-1)!
      .replace(/\.\w+$/, '');
  const answered = Object.keys(answersIn(raw, file)).length;
  return {
    id: `acervo-${slug(`${repo ?? 'solto'} ${file}`)}`,
    section: 'library',
    title,
    summary:
      firstParagraph(text).slice(0, 160) ||
      (answered ? 'Documento sem texto de abertura.' : 'Documento muito curto.'),
    audience: ['dev', 'qa'],
    body: text.trimStart().replace(/^#\s+.+\n+/, ''),
    author: 'human',
    status: 'draft',
    basis: {},
    source: { repo, file },
  };
}
