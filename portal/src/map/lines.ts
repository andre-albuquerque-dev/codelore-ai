import type { Bus, Item, Kind } from './layout.ts';

/** A piece of line, drawn once however many contracts run over it. */
export interface Piece {
  key: string;
  kind: Kind;
  d: string;
  length: number;
}

/** Size of the 45 degree turns, as in a network map. */
export const TURN = 11;

type DockY = (item: Item, side: 'left' | 'right', kind: Kind) => number;
const n = (value: number) => Math.round(value * 10) / 10;

/**
 * Every line between two columns has the same shape: it leaves on a level run, turns into a vertical trunk, and turns
 * out again. Cutting it at each junction lets one contract be highlighted without drawing anything twice.
 */
export function drawLines(buses: Bus[], items: Map<string, Item>, xs: number[], dockY: DockY) {
  const pieces = new Map<string, Piece>();
  const routes = new Map<string, string[]>();
  for (const bus of buses) {
    const { x, kind } = bus;
    const add = (name: string, d: string, length: number) => {
      const key = `${bus.key}|${name}`;
      if (length > 0.1) pieces.set(key, { key, kind, d, length });
      return key;
    };
    const run = (name: string, from: number, to: number, y: number) =>
      add(name, `M${n(from)} ${n(y)}H${n(to)}`, to - from);
    const turn = (name: string, fromX: number, fromY: number, toX: number, toY: number) =>
      add(name, `M${n(fromX)} ${n(fromY)}L${n(toX)} ${n(toY)}`, Math.hypot(toX - fromX, toY - fromY));

    const pairs = bus.sources.flatMap((source) => bus.targets.map((target) => ({ source, target })));
    const ends = pairs.map(({ source, target }) => {
      const from = dockY(items.get(source)!, 'right', kind);
      const to = dockY(items.get(target)!, 'left', kind);
      const way = Math.sign(to - from);
      return { source, target, from, to, way, long: Math.abs(to - from) >= TURN * 2 };
    });
    const junctions = [
      ...new Set(
        ends.filter((end) => end.long).flatMap((end) => [end.from + end.way * TURN, end.to - end.way * TURN]),
      ),
    ].sort((a, b) => a - b);

    for (const { source, target, from, to, way, long } of ends) {
      const route = [run(`sai ${source}`, xs[bus.gap]!, x - TURN, from)];
      if (Math.abs(to - from) < 0.5) route.push(run(`segue ${from}`, x - TURN, x + TURN, from));
      else if (!long) route.push(turn(`desvia ${from} ${to}`, x - TURN, from, x + TURN, to));
      else {
        route.push(turn(`vira ${from} ${way}`, x - TURN, from, x, from + way * TURN));
        const [low, high] = [from + way * TURN, to - way * TURN].sort((a, b) => a - b) as [number, number];
        for (let i = 1; i < junctions.length; i++) {
          const [a, b] = [junctions[i - 1]!, junctions[i]!];
          if (a >= low - 0.01 && b <= high + 0.01)
            route.push(add(`tronco ${a}`, `M${n(x)} ${n(a)}V${n(b)}`, b - a));
        }
        route.push(turn(`entra ${to} ${way}`, x, to - way * TURN, x + TURN, to));
      }
      route.push(run(`chega ${target}`, x + TURN, xs[bus.gap + 1]!, to));
      routes.set(`${kind}|${source}|${target}`, route);
    }
  }
  return {
    pieces: [...pieces.values()],
    routeOf: (path: string[], kind: Kind) =>
      path.slice(1).flatMap((id, i) => routes.get(`${kind}|${path[i]}|${id}`) ?? []),
  };
}
