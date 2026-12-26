import type { Page } from '../../src/model.ts';
import { decoded } from '../../src/text.ts';
import { formatRoute, type Query, type View } from './route.ts';

const VIEWS: Record<string, View> = {
  map: 'mapa',
  lab: 'laboratorio',
  panel: 'painel',
  start: 'comece',
  screens: 'telas',
  contracts: 'contratos',
  repos: 'repositorios',
  documents: 'acervo',
};

/** Pages of screens and repositories live under their own destination. */
export const addressOf = ({ id, section }: Pick<Page, 'id' | 'section'>, query?: Query) =>
  formatRoute(section === 'features' ? 'telas' : section === 'repos' ? 'repositorios' : 'pagina', id, query);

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
  if (scheme === 'recipe') return { href: formatRoute('laboratorio', decoded(rest)), external: false };
  if (scheme === 'http' || scheme === 'https')
    return URL.canParse(href) ? { href, external: true } : undefined;
  // Documents that already existed point to each other by file.
  if (!source?.repo || !URL.canParse(href, `file:///${source.file}`)) return undefined;
  const file = decoded(new URL(href, `file:///${source.file}`).pathname.slice(1));
  return inside(
    [...pages.values()].find((page) => page.source?.repo === source.repo && page.source?.file === file),
  );
}
