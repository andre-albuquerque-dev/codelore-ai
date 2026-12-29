import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { stringify } from 'yaml';
import { z } from 'zod';
import { shortHash } from '../hash.ts';
import { isConclusion, type Atlas, type Page } from '../model.ts';
import { UserError, type Workspace } from '../workspace.ts';
import { parseYaml, validated } from '../yaml.ts';
import { citedIn, conclusions, proofs } from './basis.ts';
import { CITATION, citationsIn } from './cite.ts';
import { planPages, type PlannedPage } from './plan.ts';

/**
 * Pages written by AI or by people live in `docs/` as Markdown, where they can be reviewed like code. The name of
 * the file is the id of the page. Pages made only from templates are never saved: they are rebuilt every time.
 */
const FrontMatter = z.object({
  id: z.string().optional(),
  section: z
    .enum([
      'start',
      'capabilities',
      'changes',
      'features',
      'architecture',
      'repos',
      'tests',
      'operation',
      'meetings',
      'library',
    ])
    .default('start'),
  title: z.string(),
  summary: z.string().default(''),
  audience: z.array(z.enum(['dev', 'qa', 'manager'])).default(['dev', 'qa']),
  author: z.enum(['agent', 'human']).default('human'),
  basis: z.record(z.string(), z.string()).default({}),
  /** Hash of the text as the tool wrote it. A different text today means a person edited it. */
  written: z.string().optional(),
  /** `text`: hash of what was approved. Nobody approved a text that came later. */
  approval: z.object({ by: z.string(), at: z.coerce.string(), text: z.string().optional() }).optional(),
  review: z
    .object({
      runtime: z.string(),
      rounds: z.number(),
      claims: z.object({ supported: z.number(), partial: z.number() }),
    })
    .optional(),
  read: z.record(z.string(), z.string()).optional(),
});

/** Of everything a person reads as the text of the page. */
export const textHash = ({ title, summary, body }: Pick<Page, 'title' | 'summary' | 'body'>) =>
  shortHash([title, summary, body.trim()].join('\n'));

export function serializePage(page: Page): string {
  const { id, section, title, summary, audience, author, basis, review, approval, read } = page;
  const text = textHash(page);
  const head = {
    id,
    section,
    title,
    summary,
    audience,
    author,
    written: author === 'agent' ? text : undefined,
    approval: approval && { ...approval, text },
    review,
    read: read && Object.keys(read).length ? read : undefined,
    basis,
  };
  return `---\n${stringify(JSON.parse(JSON.stringify(head)), { lineWidth: 0 })}---\n\n${page.body.trim()}\n`;
}

export function parsePage(file: string, content: string): Page {
  const text = content.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const [, head, body = ''] = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text) ?? [];
  if (head === undefined)
    throw new UserError(`docs/${file} must start with a header between "---" lines, with a title.`);
  const header = `The header of docs/${file}`;
  const name = file.replace(/\.md$/, '');
  const {
    written,
    approval,
    review,
    id = name,
    ...page
  } = validated(header, FrontMatter, parseYaml(header, head, 1));
  // Links, exports and commands find a page by its id, so one file cannot answer for another.
  if (id !== name)
    throw new UserError(`docs/${file} says "id: ${id}". Use the file name as the id, or rename the file.`);
  const hash = textHash({ ...page, body });
  const edited = page.author === 'agent' && written !== hash;
  const approved = approval?.text === hash;
  return {
    ...page,
    id,
    body: body.trim(),
    author: edited ? 'human' : page.author,
    approval: approved ? { by: approval.by, at: approval.at } : undefined,
    // Nobody reviewed what a person wrote afterwards.
    review: edited ? undefined : review,
    status: approved ? 'approved' : 'draft',
  };
}

const fileOf = (workspace: Workspace, id: string) => workspace.path('docs', `${id}.md`);

/** One page as it is on disk right now. */
export function savedPage(workspace: Workspace, id: string): Page | undefined {
  const file = fileOf(workspace, id);
  return existsSync(file) ? parsePage(`${id}.md`, readFileSync(file, 'utf8')) : undefined;
}

export function savedPages(workspace: Workspace): Page[] {
  const folder = workspace.path('docs');
  if (!existsSync(folder)) return [];
  return readdirSync(folder)
    .filter((file) => file.endsWith('.md'))
    .map((file) => parsePage(file, readFileSync(workspace.path('docs', file), 'utf8')));
}

export const savePage = (workspace: Workspace, page: Page) =>
  workspace.write(fileOf(workspace, page.id), serializePage(page));

/**
 * Brings a saved page up to today: a citation follows its lines to where they are now, and the page tells what is no
 * longer as it was. Two pages may cite the same address on different days, so each one is followed on its own.
 */
export function upToDate(workspace: Workspace, atlas: Atlas) {
  const find = proofs(workspace, atlas);
  return (page: Page, planned?: PlannedPage): Page => {
    const cited = new Set(citedIn(page.body));
    const told = new Set(planned && conclusions(atlas, planned));
    const moved = new Map<string, string>();
    const changed: string[] = [];
    const basis: Page['basis'] = {};
    for (const [id, mark] of Object.entries(page.basis)) {
      if (!isConclusion(id) && !cited.has(id)) continue;
      const proof = isConclusion(id) ? undefined : find(id, mark);
      const now = proof?.id ?? id;
      if (now !== id) moved.set(id, now);
      if (isConclusion(id) ? !told.has(mark) : proof?.mark !== mark) changed.push(now);
      basis[now] = mark;
    }
    return {
      ...page,
      body: page.body.replace(CITATION, (whole, id: string) =>
        moved.has(id) ? `[[${moved.get(id)}]]` : whole,
      ),
      basis,
      ...(changed.length ? { status: 'stale', changed } : {}),
    };
  };
}

/**
 * The fixed index, with every saved page in the place of its template, plus the pages only people created.
 * Lines of code cited by the saved pages join the atlas as facts.
 */
export function mergePages(workspace: Workspace, atlas: Atlas, saved: Page[]): Page[] {
  const pending = new Map(saved.map((page) => [page.id, page]));
  const update = upToDate(workspace, atlas);
  const pages = planPages(atlas).map((planned) => {
    const own = pending.get(planned.page.id);
    pending.delete(planned.page.id);
    if (!own) return planned.page;
    // The name of a screen came from its page, and may have gained the repository to tell it from a twin.
    const title = planned.journeys.length ? planned.page.title : own.title;
    return update({ ...own, title, section: planned.page.section }, planned);
  });
  for (const page of pending.values()) pages.push(update(page));

  const find = proofs(workspace, atlas);
  const known = new Set(atlas.facts.map((fact) => fact.id));
  for (const id of new Set(pages.flatMap((page) => citationsIn(page.body)))) {
    const fact = known.has(id) ? undefined : find(id)?.fact;
    if (fact) atlas.facts.push(fact);
  }
  return pages;
}
