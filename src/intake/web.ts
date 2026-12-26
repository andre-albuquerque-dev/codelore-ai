/** Pages saved from a browser or exported from a wiki, read as text. */
import { count } from '../text.ts';
import type { Block, Reading } from './blocks.ts';
import { all, contentOf, elements, parseHtml, type Element } from './tags.ts';

/** Menus, buttons, drawings and code of the page. */
const SKIPPED = /^(head|script|style|template|svg|noscript|iframe|object|button|select|textarea|nav)$/;
/** What starts a new line. */
const APART =
  /^(address|article|aside|blockquote|body|caption|center|dd|details|div|dl|dt|fieldset|figcaption|figure|footer|form|h[1-6]|header|hr|html|li|main|ol|p|pre|section|summary|table|tr|ul)$/;

export function readWeb(html: string): Reading {
  const root = parseHtml(html);
  const text = mainOf(root) ?? root;
  const images = all(text, 'img').filter(
    ({ attributes }) => !/emoticon|icon/i.test(attributes['class'] ?? ''),
  );
  return {
    title: contentOf(all(root, 'title')[0]).replace(/\s+/g, ' ').trim() || undefined,
    blocks: blocksOf(text),
    left: images.length ? [count(images.length, 'imagem', 'imagens')] : [],
  };
}

/** Where a saved page keeps its text, when it says so. `main-content` is how Confluence calls it. */
const mainOf = (root: Element): Element | undefined => {
  const inside = (parent: Element): Element[] =>
    elements(parent).flatMap((child) => [child, ...inside(child)]);
  const everything = inside(root);
  return (
    everything.find(({ attributes }) => attributes['id'] === 'main-content') ??
    everything.find(({ name, attributes }) => name === 'main' || attributes['role'] === 'main')
  );
};

function blocksOf(root: Element): Block[] {
  const blocks: Block[] = [];
  let text = '';
  /** The mark of the item being read. Its second paragraph has none. */
  let item: { level: number; number?: number } | undefined;
  const flush = () => {
    if (text.trim()) {
      blocks.push(item ? { item: text, ...item } : { text });
      item = undefined;
    }
    text = '';
  };
  const walk = (parent: Element, level: number) => {
    for (const child of parent.children) {
      if (typeof child === 'string') {
        text += child.replace(/\s+/g, ' ');
        continue;
      }
      const { name } = child;
      if (SKIPPED.test(name)) continue;
      if (!APART.test(name)) {
        if (name === 'br') text += '\n';
        else if (name === 'a') text += link(child);
        else walk(child, level);
        continue;
      }
      flush();
      if (name === 'table') blocks.push({ rows: rowsOf(child) });
      else if (name === 'pre') blocks.push({ code: contentOf(child) });
      else if (/^h[1-6]$/.test(name)) blocks.push({ heading: Number(name[1]), text: textOf(child) });
      else if (name === 'ul' || name === 'ol') {
        let number = Number(child.attributes['start'] ?? 1);
        for (const one of elements(child)) {
          if (one.name === 'li') item = { level, number: name === 'ol' ? number++ : undefined };
          walk({ name: '', attributes: {}, children: [one] }, level + 1);
          flush();
          item = undefined;
        }
      } else walk(child, level);
      flush();
    }
  };
  walk(root, 0);
  flush();
  return blocks;
}

function link(element: Element): string {
  const text = textOf(element).trim();
  const { href = '' } = element.attributes;
  return /^https?:/i.test(href) && text && !text.includes(href)
    ? `[${text}](${href.replace(/[()\s]/g, (char) => `%${char.charCodeAt(0).toString(16)}`)})`
    : text;
}

const textOf = (element: Element): string =>
  element.children
    .map((child) => {
      if (typeof child === 'string') return child.replace(/\s+/g, ' ');
      if (SKIPPED.test(child.name)) return '';
      if (child.name === 'br') return '\n';
      if (child.name === 'a') return link(child);
      return APART.test(child.name) ? `\n${textOf(child)}\n` : textOf(child);
    })
    .join('');

/** The rows of a table, and not the ones of a table inside a cell. */
function rowsOf(table: Element): string[][] {
  const rows = (parent: Element): Element[] =>
    elements(parent).flatMap((child) =>
      child.name === 'tr' ? [child] : /^(thead|tbody|tfoot)$/.test(child.name) ? rows(child) : [],
    );
  return rows(table).map((row) =>
    elements(row)
      .filter(({ name }) => name === 'td' || name === 'th')
      .flatMap((cell) => {
        const span = Math.min(Number(cell.attributes['colspan'] ?? 1) || 1, 100);
        return [textOf(cell), ...Array.from({ length: span - 1 }, () => '')];
      }),
  );
}
