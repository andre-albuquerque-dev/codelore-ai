import { Graph, layout as dagre } from '@dagrejs/dagre';
import type { Contract, RepoRole } from '../../../src/model.ts';
import { drawLines, TURN, type Piece } from './lines.ts';

export type Kind = Contract['kind'];
/** Order in which lines leave a repository, from top to bottom. */
export const KINDS: Kind[] = ['module', 'api', 'event', 'storage', 'package'];

/** Stands for everything the contracts reach that no scanned repository provides. */
export const OUTSIDE = '?';

export interface Station {
  id: string;
  title: string;
  /** Second line of the label, when it says more than the title. */
  note?: string;
  role: RepoRole | 'outside';
  zone?: string;
}

export interface Link {
  contract: string;
  kind: Kind;
  from: string;
  to: string;
}

export interface Placed extends Station {
  x: number;
  y: number;
  height: number;
  label: 'left' | 'above' | 'right';
  /** How many contracts touch it. */
  links: number;
}

export interface Zone {
  name: string;
  y: number;
  height: number;
}

export interface MapLayout {
  width: number;
  height: number;
  stations: Placed[];
  pieces: Piece[];
  /** Keys of the pieces each contract runs over. */
  routes: Map<string, string[]>;
  zones: Zone[];
}

/** All links of one kind that reach the same repository share one line, which picks up each user on its way. */
interface Flow {
  key: string;
  kind: Kind;
  lefts: string[];
  right: string;
}

/** The lines of one kind that start at the same places, between two neighbouring columns. */
export interface Bus {
  key: string;
  kind: Kind;
  gap: number;
  sources: string[];
  targets: string[];
  x: number;
}

/** Something in a column: a repository, or the place where a longer line passes through. */
export interface Item {
  id: string;
  rank: number;
  y: number;
  /** Room it needs above and below its centre. */
  above: number;
  below: number;
  station?: Station;
  zone: string;
  left: Kind[];
  right: Kind[];
}

export const MARK = 18;
const DOCK = 11;
const LINE = { title: 20, note: 17 };
const LABEL_GAP = 9;
const MARGIN = 28;
const ZONE = { name: 34, pad: 20 };

/** How much room to leave between repositories. A small product can breathe, a big one has to fit. */
export interface Air {
  rows: number;
  columns: number;
}

export const layoutMap = (stations: Station[], links: Link[], byZone = false): MapLayout =>
  planMap(stations, links, byZone)({ rows: 1, columns: 1 });

/**
 * Columns come from who depends on whom: whoever uses is on the left, whoever provides is on the right. Dagre decides
 * the order inside each column; the rest is about running lines straight and never over a name. The order is the slow
 * part and does not depend on the room, so one plan can be placed several times.
 */
export function planMap(stations: Station[], links: Link[], byZone = false): (air: Air) => MapLayout {
  const known = new Set(stations.map((station) => station.id));
  const used = links.filter((link) => link.from !== link.to && known.has(link.from) && known.has(link.to));
  const linked = new Set(used.flatMap((link) => [link.from, link.to]));
  const joined = stations.filter((station) => linked.has(station.id));

  const { rank, backward } = rankStations(joined, used);
  const items = new Map<string, Item>();
  for (const station of joined) items.set(station.id, itemOf(station.id, rank.get(station.id)!, station));
  const flows = flowsOf(used, backward);
  const buses = busesOf(flows, rank, items);
  for (const item of items.values()) measure(item);
  orderRows(items, buses);
  const order = [...items.values()].map((item) => [item, item.y] as const);

  return (air) => {
    for (const [item, y] of order) item.y = y;
    const zones = placeRows(items, buses, byZone, air.rows);
    const xs = placeColumns(items, buses, air.columns);
    const { pieces, routeOf } = drawLines(buses, items, xs, dockY);

    const placed = joined.map((station): Placed => {
      const item = items.get(station.id)!;
      return {
        ...station,
        x: xs[item.rank]!,
        y: item.y - markHeight(item) / 2,
        height: markHeight(item),
        label: sideOf(item),
        links: used.filter(({ from, to }) => from === station.id || to === station.id).length,
      };
    });
    const right =
      Math.max(...[...items.values()].map((item) => xs[item.rank]! + labelBox(item).right), 0) + MARGIN;
    const bottom = Math.max(
      ...[...items.values()].map((item) => item.y + item.below),
      ...zones.map((z) => z.y + z.height),
      0,
    );
    const loose = placeLoose(
      stations.filter((station) => !linked.has(station.id)),
      Math.max(right, 640),
      bottom,
    );

    return {
      width: Math.max(right, ...loose.map((s) => s.x + MARK / 2 + 10 + labelWidth(s) + MARGIN)),
      height: Math.max(bottom, ...loose.map((s) => s.y + s.height)) + MARGIN,
      stations: [...placed, ...loose],
      pieces,
      routes: new Map(used.map((link) => [link.contract, routeOf(pathOf(link, backward, rank), link.kind)])),
      zones,
    };
  };
}

/** Longest path from whoever nobody uses. Contracts that close a cycle are drawn backwards. */
function rankStations(stations: Station[], links: Link[]) {
  const out = new Map(stations.map((s) => [s.id, new Set<string>()]));
  const incoming = new Map(stations.map((s) => [s.id, new Set<string>()]));
  for (const { from, to } of links) {
    out.get(from)!.add(to);
    incoming.get(to)!.add(from);
  }
  const weight = (s: Station) =>
    (s.role === 'shell' ? -1000 : 0) + incoming.get(s.id)!.size - out.get(s.id)!.size / 100;

  const backward = new Set<string>();
  const state = new Map<string, 'open' | 'done'>();
  const finished: string[] = [];
  const visit = (id: string) => {
    state.set(id, 'open');
    for (const next of out.get(id)!) {
      if (state.get(next) === 'open') backward.add(`${id}>${next}`);
      else if (!state.has(next)) visit(next);
    }
    state.set(id, 'done');
    finished.push(id);
  };
  for (const { id } of stations.toSorted((a, b) => weight(a) - weight(b))) if (!state.has(id)) visit(id);

  const rank = new Map(stations.map((s) => [s.id, 0]));
  for (const id of finished.reverse())
    for (const next of out.get(id)!)
      if (!backward.has(`${id}>${next}`)) rank.set(next, Math.max(rank.get(next)!, rank.get(id)! + 1));
  // Whoever only provides goes to the last column, so services and libraries line up on the right.
  const last = Math.max(...rank.values(), 0);
  for (const { id, role } of stations)
    if (!out.get(id)!.size && (role === 'outside' || last <= 5)) rank.set(id, last);
  return { rank, backward };
}

function flowsOf(links: Link[], backward: Set<string>): Flow[] {
  const flows = new Map<string, Flow>();
  for (const link of links) {
    const { key, left, right } = sidesOf(link, backward);
    const flow = flows.get(key) ?? { key, kind: link.kind, right, lefts: [] };
    if (!flow.lefts.includes(left)) flow.lefts.push(left);
    flows.set(key, flow);
  }
  return [...flows.values()];
}

function sidesOf({ kind, from, to }: Link, backward: Set<string>) {
  const reverse = backward.has(`${from}>${to}`);
  const [left, right] = reverse ? [to, from] : [from, to];
  return { left, right, key: `${kind}|${right}|${reverse ? 'back' : 'forward'}` };
}

const passing = (flow: string, rank: number) => `${flow}@${rank}`;

/** The items a link goes through, from left to right. */
function pathOf(link: Link, backward: Set<string>, rank: Map<string, number>): string[] {
  const { key, left, right } = sidesOf(link, backward);
  const between = [];
  for (let at = rank.get(left)! + 1; at < rank.get(right)!; at++) between.push(passing(key, at));
  return [left, ...between, right];
}

/** Splits every flow into one stretch per pair of columns and joins the stretches that start at the same places. */
function busesOf(flows: Flow[], rank: Map<string, number>, items: Map<string, Item>): Bus[] {
  const buses = new Map<string, Bus>();
  const dock = (id: string, side: 'left' | 'right', kind: Kind) => {
    const list = items.get(id)![side];
    if (!list.includes(kind)) list.push(kind);
  };
  for (const { key, kind, lefts, right } of flows) {
    const end = rank.get(right)!;
    const first = Math.min(...lefts.map((id) => rank.get(id)!));
    for (let gap = first; gap < end; gap++) {
      const sources = lefts.filter((id) => rank.get(id) === gap);
      if (gap > first) sources.push(passing(key, gap));
      const target = gap + 1 === end ? right : passing(key, gap + 1);
      if (!items.has(target)) items.set(target, { ...itemOf(target, gap + 1), zone: items.get(right)!.zone });
      for (const source of sources) dock(source, 'right', kind);
      dock(target, 'left', kind);
      const name = `${gap}|${kind}|${sources.toSorted().join('|')}`;
      const bus = buses.get(name) ?? { key: name, kind, gap, sources, targets: [], x: 0 };
      if (!bus.targets.includes(target)) bus.targets.push(target);
      buses.set(name, bus);
    }
  }
  return [...buses.values()];
}

const itemOf = (id: string, rank: number, station?: Station): Item => ({
  id,
  rank,
  y: 0,
  above: 0,
  below: 0,
  station,
  zone: station?.zone ?? '',
  left: [],
  right: [],
});

const markHeight = (item: Item) => (Math.max(item.left.length, item.right.length, 1) - 1) * DOCK + MARK;
const labelHeight = (station: Station) => LINE.title + (station.note ? LINE.note : 0);
const sideOf = (item: Item): Placed['label'] =>
  !item.left.length ? 'left' : item.right.length ? 'above' : 'right';

/** Widths of the bold letters of the map, by group. Measuring text would tie this file to a browser. */
const LETTERS: [RegExp, number][] = [
  [/[ .,:;ijlI|!']/, 4.8],
  [/[ftr1()-]/, 6.8],
  [/[A-HKN-RU-Z04w]/, 11.4],
  [/[mMW]/, 14],
];
const letter = (character: string) => LETTERS.find(([group]) => group.test(character))?.[1] ?? 9.5;
export const labelWidth = ({ title, note }: Pick<Station, 'title' | 'note'>) =>
  Math.max(
    [...title].reduce((sum, character) => sum + letter(character), 0),
    (note?.length ?? 0) * 8.05,
  );

function measure(item: Item) {
  item.left = KINDS.filter((kind) => item.left.includes(kind));
  item.right = KINDS.filter((kind) => item.right.includes(kind));
  if (!item.station) return void (item.above = item.below = 5);
  const half = markHeight(item) / 2;
  const label = labelHeight(item.station);
  const beside = sideOf(item) !== 'above';
  item.above = beside ? Math.max(half, label / 2) : half + LABEL_GAP + label;
  item.below = beside ? item.above : half;
}

/** Where the name is, relative to the column and to the centre of the item. */
function labelBox(item: Item) {
  if (!item.station) return { right: 0, top: 0, bottom: 0 };
  const width = labelWidth(item.station);
  const height = labelHeight(item.station);
  const side = sideOf(item);
  if (side === 'left') return { right: MARK / 2, top: 0, bottom: 0 };
  if (side === 'right') return { right: MARK / 2 + 10 + width, top: -height / 2, bottom: height / 2 };
  return { right: width - MARK / 2, top: -item.above, bottom: -item.above + height };
}

/** Where a line touches an item: one position for each kind, on each side. */
export function dockY(item: Item, side: 'left' | 'right', kind: Kind): number {
  if (!item.station) return item.y;
  const list = item[side];
  return item.y + (list.indexOf(kind) - (list.length - 1) / 2) * DOCK;
}

function placeRows(items: Map<string, Item>, buses: Bus[], byZone: boolean, air: number): Zone[] {
  const all = [...items.values()];
  const ranks = Math.max(...all.map((item) => item.rank), 0);
  const members = byZone ? Map.groupBy(all, (item) => item.zone) : new Map([['', all]]);
  const middle = (list: Item[]) => list.reduce((sum, item) => sum + item.y, 0) / list.length;
  const names = [...members.keys()].sort((a, b) => middle(members.get(a)!) - middle(members.get(b)!));
  const columns = Array.from({ length: ranks + 1 }, (_, rank) =>
    names.map((name) =>
      members
        .get(name)!
        .filter((item) => item.rank === rank)
        .sort((a, b) => a.y - b.y),
    ),
  );

  const limits = new Map<Item[], [number, number]>();
  const zones: Zone[] = [];
  if (byZone) {
    let top = MARGIN;
    names.forEach((name, i) => {
      const height = Math.max(...columns.map((column) => stackHeight(column[i]!, air)));
      const zone = { name, y: top, height: ZONE.name + height + ZONE.pad };
      for (const column of columns) limits.set(column[i]!, [top + ZONE.name, top + ZONE.name + height]);
      zones.push(zone);
      top += zone.height + 8;
    });
  }

  for (let round = 0; round < 12; round++) {
    const forward = round % 2 === 0;
    if (round % 4 === 0) orderDocks(items, buses);
    for (const column of forward ? columns : columns.toReversed()) {
      const wanted = wishes(column.flat(), buses, items, round > 7 ? 'both' : forward ? 'left' : 'right');
      for (const stack of column) settle(stack, wanted, air, limits.get(stack));
    }
  }
  // Repositories stay where they are, and the lines that pass by run straight into where they are going.
  for (const column of columns.toReversed()) {
    const wanted = wishes(column.flat(), buses, items, 'right');
    for (const stack of column) settle(stack, wanted, 1, limits.get(stack), true);
  }
  if (!byZone) {
    const top = Math.min(...all.map((item) => item.y - item.above));
    for (const item of all) item.y += MARGIN - top;
  }
  return zones;
}

function orderRows(items: Map<string, Item>, buses: Bus[]) {
  const ranks = Math.max(...[...items.values()].map((item) => item.rank), 0);
  const graph = new Graph({ multigraph: true });
  graph.setGraph({ rankdir: 'LR', nodesep: 20, edgesep: 10, ranksep: 40 });
  graph.setDefaultEdgeLabel(() => ({}));
  for (const item of items.values()) graph.setNode(item.id, { width: 10, height: item.above + item.below });
  for (const bus of buses)
    for (const source of bus.sources)
      for (const target of bus.targets)
        graph.setEdge(source, target, { weight: items.get(source)!.station ? 1 : 3 }, bus.kind);
  // The guides keep every item in its own column, even when dagre would let it slide.
  for (let rank = 0; rank <= ranks; rank++) {
    graph.setNode(`guide ${rank}`, { width: 1, height: 1 });
    if (rank) graph.setEdge(`guide ${rank - 1}`, `guide ${rank}`, { weight: 100 });
  }
  for (const item of items.values()) {
    if (item.rank > 0) graph.setEdge(`guide ${item.rank - 1}`, item.id, { weight: 0 });
    if (item.rank < ranks) graph.setEdge(item.id, `guide ${item.rank + 1}`, { weight: 0 });
  }
  dagre(graph);
  for (const item of items.values())
    item.y = graph.node(item.id).y! - (item.above + item.below) / 2 + item.above;
}

/** A line that goes up leaves from the top of the repository, so it does not cross the ones that go down. */
function orderDocks(items: Map<string, Item>, buses: Bus[]) {
  const sort = (side: 'left' | 'right', own: 'sources' | 'targets', other: 'sources' | 'targets') => {
    const ends = new Map<string, number[]>();
    for (const bus of buses)
      for (const id of bus[own]) {
        const levels = ends.get(`${bus.kind} ${id}`) ?? [];
        // The repositories on the left were sorted before, so parallel lines keep the same order at both ends.
        for (const end of bus[other])
          levels.push(side === 'left' ? dockY(items.get(end)!, 'right', bus.kind) : items.get(end)!.y);
        ends.set(`${bus.kind} ${id}`, levels);
      }
    for (const item of items.values()) {
      const level = (kind: Kind) => {
        const levels = ends.get(`${kind} ${item.id}`)!;
        return levels.reduce((sum, y) => sum + y, 0) / levels.length;
      };
      item[side].sort((a, b) => level(a) - level(b) || KINDS.indexOf(a) - KINDS.indexOf(b));
    }
  };
  sort('right', 'sources', 'targets');
  sort('left', 'targets', 'sources');
}

const between = (upper: Item, lower: Item, air: number) =>
  upper.station && lower.station ? 14 * air : upper.station || lower.station ? 9 * air : 4 * air;
const stackHeight = (stack: Item[], air: number) =>
  stack.reduce(
    (sum, item, i) => sum + item.above + item.below + (i ? between(stack[i - 1]!, item, air) : 0),
    0,
  );

/** How far each item would have to move for its lines to run straight. */
function wishes(column: Item[], buses: Bus[], items: Map<string, Item>, side: 'left' | 'right' | 'both') {
  const wanted = new Map<Item, number[]>();
  const add = (item: Item, move: number) =>
    void (wanted.get(item) ?? wanted.set(item, []).get(item)!).push(move);
  const own = new Set(column);
  for (const bus of buses)
    for (const source of bus.sources)
      for (const target of bus.targets) {
        const [from, to] = [items.get(source)!, items.get(target)!];
        const gap = dockY(from, 'right', bus.kind) - dockY(to, 'left', bus.kind);
        if (side !== 'right' && own.has(to)) add(to, gap);
        if (side !== 'left' && own.has(from)) add(from, -gap);
      }
  return wanted;
}

/** Moves a stack as close as possible to where its items want to be, keeping order and distance. */
function settle(
  stack: Item[],
  wanted: Map<Item, number[]>,
  air: number,
  limits: [number, number] = [-Infinity, Infinity],
  anchored = false,
) {
  if (!stack.length) return;
  const offsets: number[] = [];
  stack.forEach((item, i) => {
    const upper = stack[i - 1];
    offsets.push(upper ? offsets[i - 1]! + upper.below + between(upper, item, air) + item.above : 0);
  });
  // Items that would collide join in a block, and the block settles at the average of what they want.
  const blocks: { value: number; weight: number; size: number }[] = [];
  stack.forEach((item, i) => {
    const still = anchored && item.station !== undefined;
    const moves = still ? [0] : (wanted.get(item)?.sort((a, b) => a - b) ?? []);
    const target = item.y + (moves[(moves.length - 1) >> 1] ?? 0) - offsets[i]!;
    const weight = still ? 1000 : !moves.length ? 0.05 : item.station ? 1 : 2;
    let block = { value: target, weight, size: 1 };
    while (blocks.length && blocks.at(-1)!.value > block.value) {
      const other = blocks.pop()!;
      const weight = other.weight + block.weight;
      const value = (other.value * other.weight + block.value * block.weight) / weight;
      block = { value, weight, size: other.size + block.size };
    }
    blocks.push(block);
  });
  const lowest = limits[0] + stack[0]!.above;
  const highest = limits[1] - stack.at(-1)!.below - offsets.at(-1)!;
  let i = 0;
  for (const { value, size } of blocks)
    for (const end = i + size; i < end; i++)
      stack[i]!.y = Math.min(Math.max(value, lowest), highest) + offsets[i]!;
}

const THICKNESS: Record<Kind, number> = { module: 14, api: 14, event: 14, storage: 14, package: 10 };

/** Gives each line its own track between two columns, as close to the left as the names allow. */
function placeColumns(items: Map<string, Item>, buses: Bus[], air: number): number[] {
  const all = [...items.values()];
  const ranks = Math.max(...all.map((item) => item.rank), 0);
  const names = all
    .filter((item) => item.station && sideOf(item) === 'left')
    .map((item) => labelWidth(item.station!));
  const xs = [MARGIN + Math.max(...names, 0) + 10 + MARK / 2];
  for (let gap = 0; gap < ranks; gap++) {
    const start = xs[gap]!;
    const labels = all
      .filter((item) => item.rank === gap && item.station)
      .map((item) => ({ ...labelBox(item), y: item.y }));
    const spans = new Map<Bus, Span>();
    for (const bus of buses) if (bus.gap === gap) spans.set(bus, spanOf(bus, items));
    const order = orderTracks(
      [...spans.keys()].filter((bus) => spans.get(bus)!.low < spans.get(bus)!.high),
      spans,
    );
    for (const bus of spans.keys()) bus.x = start + MARK / 2 + TURN + 8;
    order.forEach((bus, i) => {
      const { low, high } = spans.get(bus)!;
      for (const label of labels)
        if (label.y + label.top < high && label.y + label.bottom > low)
          bus.x = Math.max(bus.x, start + label.right + 6 + TURN);
      for (const other of order.slice(0, i)) {
        const theirs = spans.get(other)!;
        if (theirs.low <= high + 8 && theirs.high >= low - 8)
          bus.x = Math.max(bus.x, other.x + (THICKNESS[other.kind] + THICKNESS[bus.kind]) / 2);
      }
    });
    const tracks = order.map((bus) => bus.x + TURN + 16);
    xs.push(
      Math.max(
        start + 70 + 26 * air,
        ...labels.map((label) => start + label.right + 14 + 8 * air),
        ...tracks,
      ) +
        MARK / 2,
    );
  }
  return xs;
}

interface Span {
  from: number[];
  to: number[];
  low: number;
  high: number;
}

function spanOf(bus: Bus, items: Map<string, Item>): Span {
  const from = bus.sources.map((id) => dockY(items.get(id)!, 'right', bus.kind));
  const to = bus.targets.map((id) => dockY(items.get(id)!, 'left', bus.kind));
  return { from, to, low: Math.min(...from, ...to), high: Math.max(...from, ...to) };
}

/** Orders the tracks so that few lines cross. */
function orderTracks(buses: Bus[], spans: Map<Bus, Span>): Bus[] {
  const inside = (y: number, span: Span) => y > span.low && y < span.high;
  /** Crossings when `a` runs on the left of `b`. */
  const cost = (a: Bus, b: Bus) => {
    const [x, y] = [spans.get(a)!, spans.get(b)!];
    return x.to.filter((at) => inside(at, y)).length + y.from.filter((at) => inside(at, x)).length;
  };
  const order = buses.toSorted((a, b) => spans.get(a)!.low - spans.get(b)!.low);
  for (let round = 0; round < order.length; round++) {
    let moved = false;
    for (let i = 1; i < order.length; i++) {
      const [a, b] = [order[i - 1]!, order[i]!];
      if (cost(b, a) >= cost(a, b)) continue;
      [order[i - 1], order[i]] = [b, a];
      moved = true;
    }
    if (!moved) break;
  }
  return order;
}

/** Repositories without any contract wait in rows under the map. */
function placeLoose(stations: Station[], width: number, bottom: number): Placed[] {
  if (!stations.length) return [];
  const step = Math.max(...stations.map(labelWidth)) + MARK + 40;
  const perRow = Math.max(1, Math.floor((width - MARGIN) / step));
  const top = bottom ? bottom + 56 : MARGIN;
  return stations.map((station, i) => ({
    ...station,
    x: MARGIN + MARK / 2 + (i % perRow) * step,
    y: top + Math.floor(i / perRow) * 44,
    height: MARK,
    label: 'right',
    links: 0,
  }));
}
