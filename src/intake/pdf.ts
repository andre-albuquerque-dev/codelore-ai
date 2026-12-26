/** PDF files. A PDF only knows where each piece of text is on the page, so paragraphs and titles are worked out. */
import { UserError } from '../user-error.ts';
import type { Block, Reading } from './blocks.ts';

interface Line {
  text: string;
  size: number;
  x: number;
  y: number;
  /** Where the line ends. */
  right: number;
}

const BULLET = /^[•●▪■◦‣·–-]\s+(?=\S)/;
const NUMBERED = /^\d{1,3}[.)]\s/;

export async function readPdf(bytes: Buffer): Promise<Reading> {
  const { getDocumentProxy } = await import('unpdf');
  const pdf = await getDocumentProxy(new Uint8Array(bytes), { verbosity: 0 }).catch((error: Error) => {
    throw new UserError(
      error.name === 'PasswordException'
        ? 'o PDF está protegido por senha. Salve uma cópia sem senha'
        : 'o PDF está danificado. Baixe ou exporte de novo',
    );
  });
  try {
    const pages: Line[][] = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      pages.push(linesOf((await page.getTextContent()).items as Item[]));
      page.cleanup();
    }
    const { info } = (await pdf.getMetadata()) as { info: { ModDate?: string; CreationDate?: string } };
    const [, year, month, day] = /^D:(\d{4})(\d\d)(\d\d)/.exec(info.ModDate ?? info.CreationDate ?? '') ?? [];
    const letters = pages.flat().reduce((sum, { text }) => sum + text.length, 0);
    if (letters < 25 * pages.length)
      throw new UserError(
        'o PDF parece ser uma digitalização, com imagens no lugar do texto. Passe por um programa de OCR, ou procure o arquivo de origem',
      );
    return {
      date: year && `${year}-${month}-${day}`,
      blocks: blocksOf(withoutMargins(pages)),
      left: ['imagens e o desenho das tabelas, se houver'],
    };
  } finally {
    await pdf.loadingTask.destroy();
  }
}

interface Item {
  str?: string;
  hasEOL?: boolean;
  height: number;
  width: number;
  transform: number[];
}

function linesOf(items: Item[]): Line[] {
  const lines: Line[] = [];
  let line: Line | undefined;
  for (const { str, hasEOL, height, width, transform } of items) {
    if (str === undefined) continue;
    const [x, y] = [transform[4]!, transform[5]!];
    // Some programs do not mark the end of a line.
    if (line && str.trim() && Math.abs(y - line.y) > Math.max(2, line.size / 2)) line = undefined;
    if (str.trim() || line) {
      if (!line) lines.push((line = { text: '', size: 0, x, y, right: x }));
      line.text += str;
      if (str.trim()) {
        line.size = Math.max(line.size, height);
        line.right = Math.max(line.right, x + width);
      }
    }
    if (hasEOL) line = undefined;
  }
  return lines.filter(({ text }) => text.trim());
}

/** Without what repeats on most pages, such as the name of the document and the number of the page. */
function withoutMargins(pages: Line[][]): Line[][] {
  if (pages.length < 3) return pages;
  const mark = ({ text, y }: Line) => `${Math.round(y)} ${text.replace(/\d+/g, '#')}`;
  const seen = new Map<string, number>();
  for (const page of pages)
    for (const line of new Set(page.map(mark))) seen.set(line, (seen.get(line) ?? 0) + 1);
  return pages.map((page) => page.filter((line) => seen.get(mark(line))! < pages.length * 0.6));
}

function blocksOf(pages: Line[][]): Block[] {
  const sizes = new Map<number, number>();
  for (const { size, text } of pages.flat())
    sizes.set(Math.round(size), (sizes.get(Math.round(size)) ?? 0) + text.length);
  const [body = 0] = [...sizes].sort((a, b) => b[1] - a[1])[0] ?? [];

  return pages.flatMap((page, i): Block[] => {
    const found = paragraphsOf(page).map(({ text, size }): Block => {
      if (size >= body * 1.15 && text.length < 120 && /\p{L}{3}/u.test(text)) return { heading: 2, text };
      return BULLET.test(text) ? { item: text.replace(BULLET, ''), level: 0 } : { text };
    });
    return found.length ? [{ heading: 1, text: `Página ${i + 1}` }, ...found] : [];
  });
}

/**
 * Lines that belong together: same size, one right below the other, and either the sentence goes on or the first line
 * had no room for one more word.
 */
function paragraphsOf(lines: Line[]): { text: string; size: number }[] {
  const paragraphs: { text: string; size: number }[] = [];
  lines.forEach((line, i) => {
    const before = lines[i - 1];
    const gap = before ? before.y - line.y : 0;
    const edge = Math.max(...lines.filter(({ x }) => Math.abs(x - line.x) < 3).map(({ right }) => right));
    const text = line.text.replace(/\s+/g, ' ').trim();
    const last = paragraphs.at(-1);
    const firstWord = /^\S*/.exec(text)![0].length * line.size * 0.5;
    const goesOn =
      before &&
      Math.abs(before.size - line.size) < 0.6 &&
      gap > 0 &&
      gap < line.size * 1.8 &&
      (before.right + firstWord > edge || (/^\p{Ll}/u.test(text) && !/[.:;!?]$/.test(last!.text))) &&
      !BULLET.test(text) &&
      !NUMBERED.test(text);
    if (!goesOn || !last) paragraphs.push({ text, size: line.size });
    // A word cut at the end of the line.
    else if (/\p{Ll}-$/u.test(last.text) && /^\p{Ll}/u.test(text)) last.text = last.text.slice(0, -1) + text;
    else last.text += ` ${text}`;
  });
  return paragraphs;
}
