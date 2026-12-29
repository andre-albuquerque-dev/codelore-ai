import type { Page } from '../../src/model.ts';
import { decoded } from '../../src/text.ts';
import { formatRoute, type Query, type View } from './route.ts';

const VIEWS: Record<string, View> = {
  map: 'map',
  lab: 'lab',
  panel: 'dashboard',
  start: 'start',
  features: 'features',
  changes: 'changes',
  screens: 'screens',
  contracts: 'contracts',
  repos: 'repos',
  documents: 'material',
};

/** These groups of pages live under their own destination. */
const UNDER: Partial<Record<Page['section'], View>> = {
  features: 'screens',
  capabilities: 'features',
  changes: 'changes',
  repos: 'repos',
};
export const addressOf = ({ id, section }: Pick<Page, 'id' | 'section'>, query?: Query) =>
  formatRoute(UNDER[section] ?? 'page', id, query);

/** The only addresses the text of a page may open. Anything else stays as plain text. */
export function openable(
  href: string,
  pages: Map<string, Page>,
  source?: Page['source'],
): { href: string; external: boolean } | undefined {
  const [, scheme, rest = ''] = /^([a-z]+):(.*)$/s.exec(href) ?? [];
  const inside = (page: Page | undefined) => page && { href: addressOf(page), external: false };
  if (scheme === 'page') return inside(pages.get(decoded(rest)));
  if (scheme === 'view') return VIEWS[rest] && { href: formatRoute(VIEWS[rest]), external: false };
  if (scheme === 'recipe') return { href: formatRoute('lab', decoded(rest)), external: false };
  if (scheme === 'http' || scheme === 'https')
    return URL.canParse(href) ? { href, external: true } : undefined;
  // Documents that already existed point to each other by file.
  if (!source?.repo || !URL.canParse(href, `file:///${source.file}`)) return undefined;
  const file = decoded(new URL(href, `file:///${source.file}`).pathname.slice(1));
  return inside(
    [...pages.values()].find((page) => page.source?.repo === source.repo && page.source?.file === file),
  );
}
