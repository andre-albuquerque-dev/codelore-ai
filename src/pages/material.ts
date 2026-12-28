/** What people sent that a page has to take into account: what a meeting agreed on, and documents on its subject. */
import { shortHash } from '../hash.ts';
import { MATERIAL, type Atlas } from '../model.ts';
import { decoded } from '../text.ts';
import type { Workspace } from '../workspace.ts';
import { findSource } from './cite.ts';
import { piecesOf } from './markdown.ts';

export interface Excerpt {
  /** In `material/`. */
  file: string;
  lines: { from: number; to: number }[];
  /** How the page of the meeting tells it. */
  said?: string;
  /** Changes when the text changes. A page that read it has nothing new to read. */
  mark: string;
}

/**
 * By page. The page of a meeting reads all of it and says, in its links, which page each item is for. A document
 * goes whole to the pages that `destinations.yml` names.
 */
export function findExcerpts(workspace: Workspace, atlas: Atlas): Map<string, Excerpt[]> {
  const found = new Map<string, Excerpt[]>();
  const add = (page: string, excerpt: Excerpt) => {
    const list = found.get(page) ?? [];
    if (!list.some(({ mark }) => mark === excerpt.mark)) found.set(page, [...list, excerpt]);
  };
  const { destinations } = workspace;
  for (const { file, kind, page } of atlas.material) {
    const { body, start, hash } = workspace.notes.get(file)!;
    const whole = { file, lines: [{ from: start, to: start + body.split('\n').length - 1 }], mark: hash };
    for (const id of kind === 'meeting' ? [page] : (destinations[file] ?? [])) add(id, whole);
  }
  for (const { section, author, body, basis } of atlas.pages) {
    if (section !== 'meetings' || author === 'template') continue;
    for (const { text, proof, links } of piecesOf(body)) {
      const said = proof.flatMap((id) => {
        const fact = id.startsWith(`${MATERIAL}/`) ? findSource(workspace, id, basis[id])?.fact : undefined;
        return fact?.evidence ?? [];
      });
      if (!said.length) continue;
      const excerpt = {
        file: said[0]!.file,
        lines: said.map(({ line, endLine }) => ({ from: line, to: endLine })),
        said: text,
        mark: shortHash(said.map(({ quote }) => quote).join('\n')),
      };
      for (const { href } of links) if (href.startsWith('page:')) add(decoded(href.slice(5)), excerpt);
    }
  }
  return found;
}

/** Tells each written page what arrived after it. */
export function markWaiting(workspace: Workspace, atlas: Atlas) {
  for (const page of atlas.pages) {
    if (page.author === 'template' || page.section === 'library') continue;
    const unread = (workspace.excerpts.get(page.id) ?? []).filter(({ mark }) => !(mark in (page.read ?? {})));
    if (unread.length) page.waiting = [...new Set(unread.map(({ file }) => file))];
  }
}
