import { decoded } from '../../src/text.ts';

/** Every view and selection has an address: `#/view/id?key=value`. Pure functions, so they can be tested without a browser. */

export const VIEWS = [
  'map',
  'start',
  'features',
  'changes',
  'screens',
  'contracts',
  'repos',
  'material',
  'lab',
  'dashboard',
  'page',
] as const;
export type View = (typeof VIEWS)[number];
export type Query = Record<string, string | undefined>;

export interface Route {
  view: View;
  id: string;
  query: Query;
}

export function parseRoute(hash: string): Route {
  const [path = '', search = ''] = hash.replace(/^#\/?/, '').split(/\?(.*)/s);
  const slash = path.indexOf('/');
  const name = slash < 0 ? path : path.slice(0, slash);
  const view = VIEWS.find((known) => known === name);
  if (!view) return { view: 'map', id: '', query: {} };
  return {
    view,
    id: slash < 0 ? '' : decoded(path.slice(slash + 1)),
    query: Object.fromEntries(new URLSearchParams(search)),
  };
}

export function formatRoute(view: View, id = '', query: Query = {}): string {
  // Ids carry `/`, `:` and `>`. Only what would confuse the address is escaped, so links stay readable.
  const path = id && `/${encodeURI(id).replace(/[?#]/g, encodeURIComponent)}`;
  const search = new URLSearchParams(
    Object.entries(query).filter((entry): entry is [string, string] => Boolean(entry[1])),
  );
  return `#/${view}${path}${search.size ? `?${search}` : ''}`;
}
