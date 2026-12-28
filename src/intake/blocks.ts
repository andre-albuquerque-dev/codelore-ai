/** What the readers find in a file, whatever its format, and how it becomes the Markdown that stays in `material/`. */
import { codeBlock } from '../text.ts';

export type Block =
  | { heading: number; text: string }
  /** A line break inside it separates two paragraphs. */
  | { text: string }
  /** `level` counts from zero. `number` is the position in a numbered list. */
  | { item: string; level: number; number?: number }
  | { rows: string[][] }
  | { code: string };

export interface Reading {
  /** The title the author gave, when the file says so. */
  title?: string;
  /** `2026-12-12` */
  date?: string;
  blocks: Block[];
  /** What the file has and the text does not, such as images and hidden sheets. */
  left: string[];
}

/** A citation names lines, so a paragraph is cut in lines short enough to name one sentence. */
const WIDTH = 120;
/** What Markdown would take for a list, a heading, a quote, a line across the page or the start of code. */
const MARK = /^(?:#{1,6}(?=\s|$)|>|`{3}|~{3}|[-=_*](?:\s*[-=_*])*\s*$|\[[^\]]*\]:)/;
const LIST_MARK = /^(?:[-+*•]|\d{1,9}[.)])$/;

export function wrap(text: string, indent = ''): string {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const full = line && line.length + word.length + 1 > WIDTH - indent.length;
    // A line that starts with one of these would no longer be part of the paragraph.
    if (full && !MARK.test(word) && !LIST_MARK.test(word)) {
      lines.push(line);
      line = word;
    } else line += line ? ` ${word}` : word;
  }
  return [...lines, line].join(`\n${indent}`);
}

const paragraphs = (text: string) =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => wrap(line.replace(MARK, '\\$&')))
    .join('\n\n');
const cell = (text: string) =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join('; ')
    .replace(/([.,:;!?]);/g, '$1')
    .replace(/\s+/g, ' ')
    .replaceAll('|', '\\|');

function table(rows: string[][]): string {
  const filled = rows.filter((row) => row.some((text) => text.trim()));
  const columns = Math.max(0, ...filled.map((row) => row.findLastIndex((text) => text.trim()) + 1));
  // Word uses tables to place things on the page.
  if (columns < 2 || filled.length < 2) return paragraphs(filled.flat().join('\n'));
  const [head, ...body] = filled.map(
    (row) => `| ${Array.from({ length: columns }, (_, i) => cell(row[i] ?? '')).join(' | ')} |`,
  );
  return [head, `|${' --- |'.repeat(columns)}`, ...body].join('\n');
}

export function toMarkdown(blocks: Block[]): string {
  // The title of the page comes first, so the sections of the text start one level below.
  const top = Math.min(...blocks.flatMap((block) => ('heading' in block ? [block.heading] : [])));
  let text = '';
  // Depth of the item before, or -1 when what came before was not a list.
  let depth = -1;
  for (const block of blocks) {
    const inList = depth >= 0;
    depth = 'item' in block ? Math.min(block.level, depth + 1) : -1;
    const written = write(block, top, depth);
    if (written) text += (text && (inList && depth >= 0 ? '\n' : '\n\n')) + written;
  }
  return text;
}

function write(block: Block, top: number, depth: number): string {
  if ('heading' in block)
    return `${'#'.repeat(Math.min(6, block.heading - top + 2))} ${block.text.replace(/\s+/g, ' ').trim()}`;
  if ('rows' in block) return table(block.rows);
  if ('code' in block) return block.code.trim() && codeBlock('', block.code.replace(/^\s*\n|\s+$/g, ''));
  if ('item' in block) {
    const indent = '    '.repeat(depth);
    const mark = block.number ? `${block.number}. ` : '- ';
    return indent + mark + wrap(block.item.trim(), indent + ' '.repeat(mark.length));
  }
  return paragraphs(block.text);
}
