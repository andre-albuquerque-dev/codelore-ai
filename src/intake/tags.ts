/**
 * XML and HTML from files people send. One pass over the text and no entity of the file's own, so no file can make
 * the reading slow or make it open something else.
 */
import MarkdownIt from 'markdown-it';
import { UserError } from '../user-error.ts';

export interface Tag {
  /** As written, with prefix: `w:p`. */
  name: string;
  attributes: Record<string, string>;
  closes: boolean;
  /** `<br/>` */
  empty: boolean;
}

const { unescapeAll } = new MarkdownIt().utils;
const ENTITY = /&(?:#x[\da-f]{1,6}|#\d{1,7}|[a-z][a-z\d]{1,31});/gi;
/** `&amp;`, `&#233;` and `&eacute;` as the characters they stand for. */
export const unescaped = (text: string) =>
  text.includes('&') ? text.replace(ENTITY, (entity) => unescapeAll(entity)) : text;

const ATTRIBUTE = /(?<=\s)([^\s=/"']+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"']+))/g;
/** Their content is code and not text. */
const RAW = /^(?:script|style)$/i;

/** Texts and tags, in order. */
export function* tags(source: string): Generator<string | Tag> {
  let at = 0;
  // A quote that never closes would swallow the rest of the file, at every tag.
  let quotes = true;
  while (at < source.length) {
    const start = source.indexOf('<', at);
    if (start !== at) yield unescaped(source.slice(at, start < 0 ? undefined : start));
    if (start < 0) return;
    const mark = [
      ['<!--', '-->'],
      ['<![CDATA[', ']]>'],
      ['<?', '?>'],
      ['<!', '>'],
    ].find(([opening]) => source.startsWith(opening!, start));
    if (mark) {
      const [opening, closing] = mark as [string, string];
      const end = source.indexOf(closing, start + opening.length);
      if (opening === '<![CDATA[') yield source.slice(start + 9, end < 0 ? undefined : end);
      at = end < 0 ? source.length : end + closing.length;
      continue;
    }
    if (!/[a-z/]/i.test(source[start + 1] ?? '')) {
      yield '<';
      at = start + 1;
      continue;
    }
    let end = quotes ? closing(source, start) : -1;
    if (end < 0) {
      quotes = false;
      end = source.indexOf('>', start);
    }
    if (end < 0) return;
    const inside = source.slice(start + 1, end);
    const [, slash, name = ''] = /^(\/?)([^\s/>]*)/.exec(inside)!;
    const attributes: Record<string, string> = {};
    for (const [, key, double, single, bare] of inside.slice(name.length).matchAll(ATTRIBUTE))
      attributes[key!] = unescaped(double ?? single ?? bare ?? '');
    yield { name, attributes, closes: Boolean(slash), empty: inside.endsWith('/') };
    at = end + 1;
    if (!slash && RAW.test(name)) {
      const over = source.slice(at).search(new RegExp(`</${name}`, 'i'));
      at = over < 0 ? source.length : at + over;
    }
  }
}

/** The `>` that ends the tag, and not one inside the value of an attribute. */
function closing(source: string, from: number): number {
  let quote = '';
  for (let i = from; i < source.length; i++) {
    const char = source[i]!;
    if (quote) quote = char === quote ? '' : quote;
    else if ((char === '"' || char === "'") && source[i - 1] === '=') quote = char;
    else if (char === '>') return i;
  }
  return -1;
}

export interface Element {
  /** Without prefix: `p`. */
  name: string;
  attributes: Record<string, string>;
  children: (Element | string)[];
}

const MAX_DEPTH = 400;
/** Tags of HTML that never have anything inside. */
const VOID = /^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/;

export const parseXml = (source: string) => tree(source, (name) => name.slice(name.indexOf(':') + 1));
export const parseHtml = (source: string) => tree(source, (name) => name.toLowerCase(), VOID);

function tree(source: string, nameOf: (written: string) => string, empty?: RegExp): Element {
  const root: Element = { name: '', attributes: {}, children: [] };
  const open = [root];
  for (const token of tags(source)) {
    if (typeof token === 'string') {
      open.at(-1)!.children.push(token);
      continue;
    }
    const name = nameOf(token.name);
    if (token.closes) {
      // People forget to close tags, and close some that were never open.
      const at = open.findLastIndex((element) => element.name === name);
      if (at > 0) open.length = at;
      continue;
    }
    const element: Element = { name, attributes: token.attributes, children: [] };
    open.at(-1)!.children.push(element);
    if (!token.empty && !empty?.test(name)) open.push(element);
    if (open.length > MAX_DEPTH) throw new UserError('o arquivo tem uma estrutura que não é de documento');
  }
  return root;
}

export const elements = (parent: Element | undefined, name?: string): Element[] =>
  (parent?.children ?? []).filter(
    (child): child is Element => typeof child !== 'string' && (!name || child.name === name),
  );

/** The first element at the end of the path: `find(p, 'pPr', 'pStyle')`. */
export const find = (parent: Element | undefined, ...path: string[]): Element | undefined =>
  path.reduce<Element | undefined>((found, name) => elements(found, name)[0], parent);

/** Every element with this name, at any depth. `Fallback` is a second copy, for older versions of Office. */
export function all(parent: Element | undefined, name: string): Element[] {
  return elements(parent).flatMap((child) =>
    child.name === 'Fallback' ? [] : [...(child.name === name ? [child] : []), ...all(child, name)],
  );
}

export const contentOf = (element: Element | undefined): string =>
  (element?.children ?? []).map((child) => (typeof child === 'string' ? child : contentOf(child))).join('');
