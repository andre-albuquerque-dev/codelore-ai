import MarkdownIt, { type Token } from 'markdown-it';
import { decoded } from '../text.ts';
import { BLOCK_LINE } from './blocks.ts';

/**
 * The one way to read a page, for the checks and for the portal: what a person sees is what was checked. The text
 * comes from models, people and repositories, so HTML is never accepted. Safe to use in the browser.
 */
export const parser = new MarkdownIt({ html: false, linkify: false });

parser.inline.ruler.before('link', 'citation', (state, silent) => {
  const found = /^\[\[([^\]\n]+)\]\]/.exec(state.src.slice(state.pos, state.pos + 400));
  if (!found) return false;
  if (!silent) state.push('citation', '', 0).content = found[1]!;
  state.pos += found[0].length;
  return true;
});

parser.block.ruler.before(
  'fence',
  'codelore',
  (state, line, _end, silent) => {
    const text = state.src.slice(state.bMarks[line]! + state.tShift[line]!, state.eMarks[line]).trim();
    const found = BLOCK_LINE.exec(text);
    if (!found) return false;
    if (silent) return true;
    const token = state.push('codelore', '', 0);
    token.content = found[1]!;
    token.info = found[2] ?? '';
    state.line = line + 1;
    return true;
  },
  { alt: ['paragraph', 'list', 'blockquote'] },
);

/** Numbers of the lines shown as code, where nothing has another meaning. */
export function codeLines(body: string): Set<number> {
  const inside = parser.parse(body, {}).filter(({ type }) => type === 'fence' || type === 'code_block');
  return new Set(
    inside.flatMap(({ map }) => Array.from({ length: map![1] - map![0] }, (_, i) => map![0] + i)),
  );
}

/** What stands between two breaks on the page: a heading, a paragraph, a list item, a table row or a data block. */
export interface Piece {
  kind: 'heading' | 'text' | 'code' | 'block';
  /** Level of a heading. */
  level: number;
  /** What the reader sees. Names of code keep their backticks. */
  text: string;
  /** What is cited right there: facts, and defects of the lab as `recipe:id`. */
  proof: string[];
  links: { label: string; href: string; image: boolean }[];
}

export function piecesOf(body: string): Piece[] {
  const pieces: Piece[] = [];
  let level = 0;
  let row: Piece | undefined;
  const add = (kind: Piece['kind'], text = '', proof: string[] = [], links: Piece['links'] = []): Piece => {
    const piece = { kind, level, text, proof, links };
    pieces.push(piece);
    return piece;
  };
  for (const token of parser.parse(body, {})) {
    if (token.type === 'heading_open') level = Number(token.tag.slice(1));
    else if (token.type === 'heading_close') level = 0;
    else if (token.type === 'tr_open') row = add('text');
    else if (token.type === 'tr_close') row = undefined;
    else if (token.type === 'codelore')
      add('block', `{{${[token.content, token.info].filter(Boolean).join(' ')}}}`);
    else if (token.type === 'fence' || token.type === 'code_block') add('code', token.content);
    else if (token.type === 'inline') {
      const { text, proof, links } = readInline(token.children ?? []);
      if (!row) add(level ? 'heading' : 'text', text, proof, links);
      else {
        // A table row reads as "cause: effect".
        row.text = [row.text, text].filter(Boolean).join(': ');
        row.proof.push(...proof);
        row.links.push(...links);
      }
    }
  }
  return pieces;
}

function readInline(tokens: Token[]): Pick<Piece, 'text' | 'proof' | 'links'> {
  let text = '';
  const proof: string[] = [];
  const links: Piece['links'] = [];
  for (const [i, token] of tokens.entries()) {
    if (token.type === 'code_inline') text += `\`${token.content}\``;
    else if (token.type === 'softbreak' || token.type === 'hardbreak') text += ' ';
    else if (token.type === 'citation') proof.push(token.content);
    else if (token.type === 'image') {
      text += token.content;
      links.push({ label: token.content, href: String(token.attrGet('src')), image: true });
    } else if (token.type === 'link_open') {
      const href = String(token.attrGet('href') ?? '');
      links.push({ label: tokens[i + 1]?.content ?? '', href, image: false });
      if (href.startsWith('recipe:')) proof.push(`recipe:${decoded(href.slice(7))}`);
    } else text += token.content;
  }
  return {
    text: text
      .replace(/\s+/g, ' ')
      .replace(/ ([.,;:])/g, '$1')
      .trim(),
    proof,
    links,
  };
}
