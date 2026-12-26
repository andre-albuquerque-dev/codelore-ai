/** A folder of Markdown that reads well on GitHub and in any wiki. */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { shortHash } from '../hash.ts';
import type { Atlas, Page } from '../model.ts';
import { UserError } from '../workspace.ts';
import {
  about,
  clean,
  documents,
  inline,
  renderDoc,
  SECTION_TEXT,
  type Doc,
  type Edge,
  type Format,
} from './render.ts';

const MANIFEST = '.codelore-export.json';

const label = (text: string) =>
  text.replace(/[#"<>&]/g, (c) => `#${c.charCodeAt(0)};`).replace(/\r?\n/g, '<br/>');

export function mermaid(nodes: string[], edges: Edge[]): string {
  return [
    'flowchart LR',
    ...nodes.map((name, i) => `  n${i}["${label(name)}"]`),
    ...edges.map((e) => `  n${e.from} -->${e.label ? `|"${label(e.label)}"|` : ''} n${e.to}`),
  ].join('\n');
}

export function fenced(language: string, text: string): string {
  const longest = Math.max(2, ...[...text.matchAll(/`+/g)].map((m) => m[0].length));
  const fence = '`'.repeat(longest + 1);
  return `${fence}${language}\n${text}\n${fence}`;
}

const format: Format = {
  link: (to, text, anchor) => `[${text}](${to.key}.md${anchor ? `#${anchor}` : ''})`,
  cite: (n) => `[^${n}]`,
  sources: (list) =>
    list.map((s) => `[^${s.n}]: ${s.url ? `[${s.place}](${s.url})` : `\`${s.place}\``}`).join('\n'),
  diagram: (nodes, edges) => fenced('mermaid', mermaid(nodes, edges)),
  code: (language, text, collapsed) =>
    collapsed
      ? `<details>\n<summary>${collapsed}</summary>\n\n${fenced(language, text)}\n\n</details>`
      : fenced(language, text),
  anchor: (name) => `<a id="${name}"></a>\n\n`,
};

const file = (atlas: Atlas, docs: Doc[], doc: Doc) =>
  `> ${about(doc).map(inline).join(' ')}\n\n# ${inline(doc.title)}\n\n${renderDoc(atlas, docs, doc, format)}\n`;

/** One page as a person reads it: header, title, blocks expanded and sources. Writes nothing. */
export function renderPage(atlas: Atlas, page: Page): string {
  // The page may be a new text that the atlas does not have yet.
  const safe = clean({ ...atlas, pages: [...atlas.pages.filter((p) => p.id !== page.id), page] });
  const docs = documents(safe);
  return file(
    safe,
    docs,
    docs.find((d) => d.page?.id === page.id)!,
  );
}

/** Writes the pages and returns the files written. Replaces and removes only what it wrote and nobody changed. */
export function exportMarkdown(atlas: Atlas, folder: string): string[] {
  const safe = clean(atlas);
  const docs = documents(safe);
  const files = new Map<string, string>();
  const index = [`# ${inline(safe.name)}`, inline(safe.summary)];
  for (const [section, title] of Object.entries(SECTION_TEXT)) {
    const own = docs.filter((doc) => doc.section === section);
    if (!own.length) continue;
    index.push(
      `## ${title}`,
      own.map((d) => `- [${inline(d.title)}](${d.key}.md): ${inline(d.summary)}`).join('\n'),
    );
  }
  index.push('Gerado pelo CodeLore a partir do código. Cada página diz se alguém já a aprovou.');
  files.set('README.md', `${index.filter(Boolean).join('\n\n')}\n`);
  for (const doc of docs) files.set(`${doc.key}.md`, file(safe, docs, doc));

  // What each file had when it was written. Git may change the line ends on its own.
  const mark = (text: string) => shortHash(text.replaceAll('\r\n', '\n'));
  const manifest = join(folder, MANIFEST);
  const before: Record<string, string> = existsSync(manifest)
    ? JSON.parse(readFileSync(manifest, 'utf8'))
    : {};
  // Pages of an earlier export that no longer exist. Left there, someone would publish them.
  const gone = Object.keys(before).filter((name) => /^[\w.-]+\.md$/.test(name) && !files.has(name));
  const changed = [...files.keys(), ...gone].filter((name) => {
    const path = join(folder, name);
    return existsSync(path) && before[name] !== mark(readFileSync(path, 'utf8'));
  });
  if (changed.length)
    throw new UserError(
      `Nada foi exportado. Estes arquivos de ${folder} não são do CodeLore ou foram editados depois da última exportação: ${changed.join(', ')}. Leve as mudanças para a pasta docs/, tire os arquivos de lá e exporte de novo.`,
    );
  mkdirSync(folder, { recursive: true });
  const marks = Object.fromEntries([...files].map(([name, text]) => [name, mark(text)]));
  for (const name of gone) rmSync(join(folder, name), { force: true });
  for (const [name, text] of files) writeFileSync(join(folder, name), text);
  writeFileSync(manifest, `${JSON.stringify(marks, null, 2)}\n`);
  return [...files.keys()].map((name) => join(folder, name));
}
