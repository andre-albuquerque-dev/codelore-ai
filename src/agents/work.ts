import type { Atlas } from '../model.ts';
import { planPages } from '../pages/plan.ts';
import { UserError, type Workspace } from '../workspace.ts';
import { sortDocuments } from './sort.ts';
import { advance, type Step } from './team.ts';

export interface Work {
  /** The page, or the file, it is about. */
  about: string;
  next: () => Step;
}

const SORTING = 'destinations.yml';

/**
 * What the team can do now. Meetings and documents come first, because the other pages use what comes out of them.
 * `only`: names the person asked for. `done`: what already went as far as it could.
 */
export function workLeft(
  workspace: Workspace,
  atlas: Atlas,
  { only = [], done = new Set(), runtime }: { only?: string[]; done?: Set<string>; runtime: string },
): Work[] {
  const plans = planPages(atlas).filter(({ page }) => !/^(glossary|what-changed)$/.test(page.id));
  const chosen = plans.filter(
    ({ page }) => !only.length || only.some((name) => page.id.includes(name) || page.section === name),
  );
  if (!chosen.length)
    throw new UserError(
      `No page has "${only.join(' ')}" in its name. Pages: ${plans.map(({ page }) => page.id).join(', ')}`,
    );
  // Dozens of names inside a single repository would cost more than they explain. Naming one still writes it.
  const small = new Set(
    atlas.features.flatMap(({ id, told, repos, material }) =>
      told || repos.length > 1 || material.length ? [] : id,
    ),
  );
  const now = new Map(atlas.pages.map((page) => [page.id, page]));
  const pages = chosen.filter(({ page: { id } }) => {
    const { author, status, waiting } = now.get(id)!;
    // A page a person edited is never written over. Without names, only what is missing or was left behind.
    return (
      !done.has(id) &&
      (only.length > 0 || !small.has(id)) &&
      author !== 'human' &&
      (only.length > 0 || author === 'template' || status === 'stale' || waiting)
    );
  });
  const meetings = pages.filter(({ page }) => page.section === 'meetings');
  const sorting = !only.length && !done.has(SORTING) && atlas.material.some(({ unsorted }) => unsorted);
  return [
    ...(sorting ? [{ about: SORTING, next: () => sortDocuments(workspace, atlas) }] : []),
    ...(sorting || meetings.length ? meetings : pages).map((planned) => ({
      about: planned.page.id,
      next: () => advance(workspace, atlas, planned, runtime),
    })),
  ];
}
