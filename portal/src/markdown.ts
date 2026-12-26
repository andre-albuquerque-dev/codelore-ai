import type { Token } from 'markdown-it';
import { createElement, Fragment, type ReactNode } from 'react';
import { parser } from '../../src/pages/markdown.ts';
import { slug } from '../../src/text.ts';

export interface Heading {
  id: string;
  text: string;
  level: number;
}

export interface Handlers {
  /** Address to open, or undefined when the link must stay as plain text. */
  link: (href: string) => { href: string; external: boolean } | undefined;
  citation: (id: string) => ReactNode;
  block: (name: string, target: string | undefined) => ReactNode;
  /** Wraps what may be wider than the text. */
  wide: (tag: 'div' | 'pre', label: string, child: ReactNode) => ReactNode;
}

/** Long paths and addresses may break after a slash, never in the middle of a word. */
export const breakable = (text: string): ReactNode[] =>
  text.split(/(?<=\/)(?=[^/])/).flatMap((part, i) => (i ? [createElement('wbr', { key: i }), part] : [part]));

/** Page text never becomes HTML: tokens turn into React elements, one by one, and the rest shows as plain text. */
export function renderMarkdown(
  source: string,
  handlers: Handlers,
): { content: ReactNode; headings: Heading[] } {
  const headings: Heading[] = [];
  const content = render(parser.parse(source, {}), handlers, headings);
  return { content: createElement(Fragment, null, ...content), headings };
}

/** One line of text, such as a table cell. */
export function renderInline(source: string, handlers: Handlers): ReactNode {
  return createElement(Fragment, null, ...render(parser.parseInline(source, {}), handlers, []));
}

/** A sentence from a README or a summary: code and emphasis keep their look, and the rest stays as plain text. */
export const renderText = (source: string): ReactNode =>
  renderInline(source, {
    link: () => undefined,
    citation: (id) => ` [[${id}]]`,
    block: () => null,
    wide: (_tag, _label, child) => child,
  });

const PLAIN = new Set([
  'p',
  'strong',
  'em',
  's',
  'ul',
  'ol',
  'li',
  'blockquote',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
]);

function render(tokens: Token[], handlers: Handlers, headings: Heading[]): ReactNode[] {
  const root: ReactNode[] = [];
  const open: { token: Token; children: ReactNode[] }[] = [];
  const add = (node: ReactNode) => void (open.at(-1)?.children ?? root).push(node);

  tokens.forEach((token, i) => {
    if (token.nesting === 1) return void open.push({ token, children: [] });
    if (token.nesting === -1) {
      const { token: opened, children } = open.pop()!;
      return add(element(opened, children, tokens, headings, handlers, i));
    }
    switch (token.type) {
      case 'inline':
        return render(token.children ?? [], handlers, headings).forEach(add);
      case 'text': {
        // The proof marker sticks to the word it proves.
        const next = tokens[i + 1]?.type === 'citation';
        return add(next ? token.content.trimEnd() : token.content);
      }
      case 'citation':
        return add(createElement(Fragment, { key: i }, handlers.citation(token.content)));
      case 'codelore':
        return add(
          createElement(Fragment, { key: i }, handlers.block(token.content, token.info || undefined)),
        );
      case 'softbreak':
        return add(' ');
      case 'hardbreak':
        return add(createElement('br', { key: i }));
      case 'hr':
        return add(createElement('hr', { key: i }));
      case 'code_inline':
        return add(createElement('code', { key: i }, ...breakable(token.content)));
      case 'fence':
      case 'code_block':
        return add(
          createElement(
            Fragment,
            { key: i },
            handlers.wide('pre', 'Código', createElement('code', null, token.content.trimEnd())),
          ),
        );
      // An image would have to come from somewhere else. The text that describes it stays.
      case 'image':
        return add(token.content);
      default:
        return add(token.content);
    }
  });
  return root;
}

function element(
  token: Token,
  children: ReactNode[],
  tokens: Token[],
  headings: Heading[],
  handlers: Handlers,
  key: number,
): ReactNode {
  if (token.type === 'link_open') {
    const link = handlers.link(String(token.attrGet('href') ?? ''));
    if (!link) return createElement(Fragment, { key }, ...children);
    const outside = link.external ? { target: '_blank', rel: 'noopener noreferrer' } : {};
    // "Simular" after a sentence is something to do, not part of the sentence.
    const action = /^Simular\b/.test(String(children[0])) ? { className: 'try' } : {};
    return createElement('a', { key, href: link.href, ...outside, ...action }, ...children);
  }
  if (token.type === 'heading_open') {
    // The page title is the only level one.
    const level = Math.max(2, Number(token.tag.slice(1)));
    const text = plain(tokens[tokens.indexOf(token) + 1]?.children ?? []);
    const twins = headings.filter((heading) => heading.text === text).length;
    const id = slug(text) + (twins ? `-${twins + 1}` : '');
    headings.push({ id, text, level });
    return createElement(`h${level}`, { key, id, tabIndex: -1 }, ...children);
  }
  if (token.type === 'table_open')
    return createElement(
      Fragment,
      { key },
      handlers.wide('div', 'Tabela', createElement('table', null, ...children)),
    );
  // In a compact list markdown-it hides the paragraph and keeps only its text.
  if (token.hidden || !PLAIN.has(token.tag)) return createElement(Fragment, { key }, ...children);
  // The class tells a list of the text from a list inside a block.
  const list = /^[ou]l$/.test(token.tag) ? { className: 'text-list' } : {};
  const start = token.tag === 'ol' ? { start: Number(token.attrGet('start') ?? 1) } : {};
  return createElement(token.tag, { key, ...list, ...start }, ...children);
}

const plain = (tokens: Token[]): string =>
  tokens
    .filter((token) => token.type === 'text' || token.type === 'code_inline')
    .map((token) => token.content)
    .join('')
    .trim();
