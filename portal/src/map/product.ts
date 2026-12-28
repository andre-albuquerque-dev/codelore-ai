import { atlas, contracts, named, repos } from '../data.ts';
import { crowded, fitScale, LEGIBLE, sizesAt } from './frame.ts';
import { OUTSIDE, planMap, type Air, type Link, type MapLayout, type Station } from './layout.ts';
import type { Highlight } from './network.tsx';

/** Up to this size the map can breathe. Beyond it, fitting matters more. */
const FEW = 14;

export const links: Link[] = atlas.contracts.map((contract) => ({
  contract: contract.id,
  kind: contract.kind,
  from: contract.from,
  to: contract.to ?? OUTSIDE,
}));

const stations: Station[] = atlas.repos.map((repo) => ({
  id: repo.id,
  title: repo.title,
  role: repo.role,
  zone: repo.domain,
}));
if (links.some((link) => link.to === OUTSIDE))
  stations.push({ id: OUTSIDE, title: 'Outside this analysis', role: 'outside' });

/** The second line of a name is the folder, for who knows the code. Without room for it, the drawer shows it. */
const explained = stations.map((station) => {
  const repo = repos.get(station.id);
  return repo && named(repo) ? { ...station, note: repo.id } : station;
});

const domains = new Set(atlas.repos.map((repo) => repo.domain).filter(Boolean));
export const hasDomains = domains.size > 1;
/** Bands help when a domain holds several repositories. With one each, they only spread the map. */
export const groupedByDefault = hasDomains && atlas.repos.length >= domains.size * 2;

const plans = new Map<string, (air: Air) => MapLayout>();
const chosen = new Map<string, MapLayout>();

/** The last of the options that suits. Going through them takes a while, so it happens once for each kind of screen. */
function choose(
  names: Station[],
  grouped: boolean,
  /** Kind of screen it is for. */
  shape: number | string,
  airs: Air[],
  suits: (option: MapLayout) => boolean,
  otherwise?: MapLayout,
): MapLayout {
  const plan = `${grouped} ${names === explained}`;
  const key = `${plan} ${shape}`;
  const known = chosen.get(key);
  if (known) return known;
  const place = plans.get(plan) ?? planMap(names, links, grouped);
  plans.set(plan, place);
  const options = airs.map(place);
  const best = options.findLast(suits) ?? otherwise ?? options[0]!;
  chosen.set(key, best);
  return best;
}

/** The map in the shape of the screen: as much room between repositories as there is, without making it smaller. */
export function mapFor(grouped: boolean, room: { width: number; height: number }): MapLayout {
  const shape = Math.min(3, Math.max(1, Math.round((room.width / room.height) * 4) / 4));
  const tight = (rows: number): Air => ({ rows, columns: 1 });
  if (stations.length > FEW) {
    let whole: number | undefined;
    return choose(stations, grouped, shape, [1, 2, 3, 4].map(tight), (option) => {
      const fit = fitScale(option, room);
      return fit >= (whole ??= fit) * 0.94;
    });
  }
  const suits = (option: MapLayout) => option.width / option.height >= shape * 1.15;
  const airs = [2, 3, 4, 6, 8, 10].map((rows) => ({ rows, columns: Math.min(rows, 3) }));
  const easy = choose(explained, grouped, shape, airs, suits);
  if (sizesAt(fitScale(easy, room)).text === 1) return easy;
  const airy = [2, 4, 6, 10, 14, 20].map(tight);
  const best = choose(stations, grouped, shape, airy, suits);
  const complete = (option: MapLayout) => crowded(option, fitScale(option, room)).size === 0;
  if (complete(best)) return best;
  // A name without a place matters more than the shape of the drawing.
  return choose(stations, grouped, `${room.width}x${room.height}`, airy, complete, best);
}

/** Wide and low, to sit in the middle of a text. On a narrow screen it grows until every name has a place. */
export function lowMapFor(width: number): { layout: MapLayout; scale: number } {
  const option = (shape: number) => {
    const layout = mapFor(false, { width, height: width / shape });
    return { layout, scale: Math.max(LEGIBLE, fitScale(layout, { width, height: Infinity }, 1.1)) };
  };
  const shape = [2.6, 1.6, 1.2, 1].find((one) => {
    const { layout, scale } = option(one);
    return crowded(layout, scale).size === 0;
  });
  return option(shape ?? 2.6);
}

/** One repository and everything it talks to. */
export function around(repo: string): Highlight {
  const own = links.filter((link) => link.from === repo || link.to === repo);
  return {
    contracts: new Set(own.map((link) => link.contract)),
    repos: new Set([repo, ...own.flatMap((link) => [link.from, link.to])]),
  };
}

/** The route of a screen. */
export const along = (route: { contracts: string[]; repos: string[] }): Highlight => ({
  contracts: new Set(route.contracts),
  repos: new Set([
    ...route.repos,
    ...route.contracts.flatMap((id) => (contracts.get(id)?.to === null ? [OUTSIDE] : [])),
  ]),
});
