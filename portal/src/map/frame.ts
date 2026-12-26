import { labelWidth, MARK, type MapLayout, type Placed } from './layout.ts';

/** Size of a name in the drawing, and the smallest it may get on the screen. */
const DRAWN = 16.5;
const READABLE = 12.5;
const LARGEST = 4.2;
const GAP = 14;

/** Below this scale the lines are too thin to follow. */
export const LEGIBLE = 0.18;

export interface Sizes {
  text: number;
  mark: number;
}

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Names and marks keep a useful size however small the map gets. */
export function sizesAt(scale: number): Sizes {
  const text = Math.min(LARGEST, Math.max(1, READABLE / (DRAWN * scale)));
  return { text, mark: Math.min(text, 1.8) };
}

/** Where a repository and its name go. The name grows from the point that touches the mark, so it stays beside it. */
export function placeOf(station: Placed, { text, mark }: Sizes) {
  const { x, label, note } = station;
  const middle = station.y + station.height / 2;
  const edge = (MARK / 2) * mark;
  const half = station.height / 2 + edge - MARK / 2;
  const at = {
    left: { x: x - edge - 10 * mark, y: middle },
    right: { x: x + edge + 10 * mark, y: middle },
    above: { x: x - edge + 1, y: middle - half - 12 * mark },
  }[label];
  /** Baseline of the title and the plate behind it, both before the name grows. */
  const line = label === 'above' ? (note ? -17 : 0) : note ? -3 : 6;
  const width = labelWidth(station) + 12;
  const plate: Box = { x: label === 'left' ? 6 - width : -6, y: line - 17, width, height: note ? 41 : 23 };
  return {
    at,
    line,
    plate,
    shape: { x: x - edge, y: middle - half, width: edge * 2, height: half * 2 } satisfies Box,
    name: {
      x: at.x + plate.x * text,
      y: at.y + plate.y * text,
      width: width * text,
      height: plate.height * text,
    } satisfies Box,
  };
}

/** The part of the plane to show at a given scale: the smaller the map, the more room its names need around it. */
export function frameOf(layout: MapLayout, scale: number) {
  const sizes = sizesAt(scale);
  let [left, top, right, bottom] = [0, 0, layout.width, layout.height];
  for (const station of layout.stations) {
    const { name } = placeOf(station, sizes);
    left = Math.min(left, name.x - GAP);
    top = Math.min(top, name.y - GAP);
    right = Math.max(right, name.x + name.width + GAP);
    bottom = Math.max(bottom, name.y + name.height + GAP);
  }
  return { sizes, x: left, y: top, width: right - left, height: bottom - top };
}

/** The largest scale that shows the whole map, names included. */
export function fitScale(layout: MapLayout, room: { width: number; height: number }, largest = 1.4): number {
  let [low, high] = [0.02, largest];
  for (let i = 0; i < 16; i++) {
    const middle = (low + high) / 2;
    const { width, height } = frameOf(layout, middle);
    if (width * middle <= room.width && height * middle <= room.height) low = middle;
    else high = middle;
  }
  return low;
}

/** Half the height that answers to a tap: 22px, or half the way to the closest repository on a crowded map. */
export function tapReach({ stations }: MapLayout, scale: number): number {
  const middle = ({ y, height }: Placed) => y + height / 2;
  let reach = 22 / scale;
  stations.forEach((a, i) => {
    for (const b of stations.slice(i + 1))
      reach = Math.min(reach, Math.max(Math.abs(a.x - b.x), Math.abs(middle(a) - middle(b))) / 2);
  });
  return reach;
}

/**
 * Repositories whose name would cover another one at this scale. The most connected keep theirs, as big cities do on a
 * map, after whatever the reader chose. The rest show up on zoom, on focus and under the pointer.
 */
export function crowded(layout: MapLayout, scale: number, chosen?: Set<string>): Set<string> {
  const sizes = sizesAt(scale);
  const slack = 4 / scale;
  const covers = (a: Box, b: Box) =>
    a.x + slack < b.x + b.width &&
    b.x + slack < a.x + a.width &&
    a.y + slack < b.y + b.height &&
    b.y + slack < a.y + a.height;
  const places = layout.stations.map((station) => ({ station, ...placeOf(station, sizes) }));
  const weight = ({ id, links }: Placed) => (chosen?.has(id) ? 1e6 : 0) + links;
  const shown: Box[] = [];
  const without = new Set<string>();
  for (const { station, name } of places.toSorted((a, b) => weight(b.station) - weight(a.station))) {
    const blocked =
      shown.some((other) => covers(other, name)) ||
      places.some((other) => other.station !== station && covers(other.shape, name));
    if (blocked) without.add(station.id);
    else shown.push(name);
  }
  return without;
}
