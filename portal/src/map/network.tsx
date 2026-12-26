import { memo, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { ROLE_TEXT } from '../../../src/pages/blocks.ts';
import { crowded, frameOf, placeOf, tapReach, type Sizes } from './frame.ts';
import { KINDS, type Kind, type MapLayout, type Placed } from './layout.ts';
import { dashes } from './stroke.ts';

export interface Highlight {
  contracts: Set<string>;
  repos: Set<string>;
}

interface Props {
  layout: MapLayout;
  scale: number;
  hidden: Set<Kind>;
  /** What to bring forward. The rest fades. */
  lit?: Highlight;
  /** Repository that is out. */
  out?: string;
  selected?: string;
  /** Without it the drawing is an illustration: nothing to press, one description for the whole. */
  onOpen?: (id: string) => void;
  onPoint?: (id: string | undefined) => void;
  label: string;
}

const DRAWN: Kind[] = KINDS.toReversed();

export function Network({ layout, scale, hidden, lit, out, selected, onOpen, onPoint, label }: Props) {
  const [cursor, setCursor] = useState(layout.stations[0]?.id);
  /** Under the pointer or with the focus: its name shows even where there is no room for it. */
  const [near, setNear] = useState<string>();
  const nodes = useRef(new Map<string, SVGGElement>());
  const users = useMemo(() => contractsByPiece(layout), [layout]);
  const frame = useMemo(() => frameOf(layout, scale), [layout, scale]);
  const tap = useMemo(() => tapReach(layout, scale), [layout, scale]);
  const nameless = useMemo(
    () => crowded(layout, scale, selected ? new Set([selected]) : lit?.repos),
    [layout, scale, lit, selected],
  );
  const point = (id: string | undefined) => {
    setNear(id);
    onPoint?.(id);
  };
  const front = near && nameless.has(near) && layout.stations.find((station) => station.id === near);

  const walk = (event: KeyboardEvent, from: Placed) => {
    const direction = STEPS[event.key];
    if (!direction) return;
    event.preventDefault();
    const next = nearest(layout.stations, from, direction);
    if (!next) return;
    setCursor(next.id);
    nodes.current.get(next.id)?.focus();
  };

  return (
    <svg
      className="network"
      width={frame.width * scale}
      height={frame.height * scale}
      viewBox={`${frame.x} ${frame.y} ${frame.width} ${frame.height}`}
      role={onOpen ? 'group' : 'img'}
      aria-label={label}
      style={{ '--text-scale': frame.sizes.text } as CSSProperties}
    >
      {layout.zones.map((zone, i) => (
        <g key={zone.name} className="zone" data-odd={i % 2 === 1 || undefined}>
          <rect x={frame.x} y={zone.y} width={frame.width} height={zone.height} />
          <text x={frame.x + 14} y={zone.y + 22}>
            {zone.name || 'Sem domínio'}
          </text>
        </g>
      ))}
      <Lines layout={layout} users={users} hidden={hidden} lit={lit?.contracts} out={out} />
      {layout.stations.map((station) => {
        const stop = (
          <Stop
            station={station}
            sizes={frame.sizes}
            tap={tap}
            out={station.id === out}
            nameless={nameless.has(station.id)}
          />
        );
        if (!onOpen) return <g key={station.id}>{stop}</g>;
        const open = () => {
          setCursor(station.id);
          onOpen(station.id);
        };
        return (
          <g
            key={station.id}
            ref={(node) =>
              void (node ? nodes.current.set(station.id, node) : nodes.current.delete(station.id))
            }
            className="stop"
            role="button"
            tabIndex={station.id === cursor ? 0 : -1}
            aria-pressed={station.id === selected}
            aria-label={describe(station, station.id === out)}
            data-faded={(lit && !lit.repos.has(station.id)) || undefined}
            data-nameless={nameless.has(station.id) || undefined}
            onClick={open}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' && event.key !== ' ') return walk(event, station);
              event.preventDefault();
              open();
            }}
            onPointerEnter={() => point(station.id)}
            onPointerLeave={() => point(undefined)}
            onFocus={() => setNear(station.id)}
            onBlur={() => setNear(undefined)}
          >
            {stop}
          </g>
        );
      })}
      {front && (
        <g className="front" aria-hidden="true">
          <Name station={front} sizes={frame.sizes} />
        </g>
      )}
    </svg>
  );
}

function Stop({
  station,
  sizes,
  tap,
  out,
  nameless,
}: {
  station: Placed;
  sizes: Sizes;
  tap: number;
  out: boolean;
  nameless: boolean;
}) {
  const { shape } = placeOf(station, sizes);
  const reach = 9 * sizes.mark;
  const half = Math.max(shape.height / 2 + reach, tap);
  const size = Math.max(28 * sizes.mark, shape.height + 4);
  return (
    <>
      <rect
        className="hit"
        x={shape.x - reach}
        y={shape.y + shape.height / 2 - half}
        width={shape.width + reach * 2}
        height={half * 2}
      />
      {!nameless && <Name station={station} sizes={sizes} />}
      {out ? (
        <g
          className="outage"
          transform={`translate(${station.x} ${shape.y + shape.height / 2}) scale(${size / 20}) translate(-10 -10)`}
        >
          <path className="shape" d="M6.3 1h7.4L19 6.3v7.4L13.7 19H6.3L1 13.7V6.3z" />
          <path className="sign" d="M6.5 6.5l7 7m0-7l-7 7" />
        </g>
      ) : (
        <rect
          className={`station station-${station.role}`}
          {...shape}
          rx={station.role === 'service' ? 2 : shape.width / 2}
        />
      )}
    </>
  );
}

function Name({ station, sizes }: { station: Placed; sizes: Sizes }) {
  const { at, line, plate } = placeOf(station, sizes);
  return (
    <g transform={`translate(${at.x} ${at.y})`}>
      <g className="name" textAnchor={station.label === 'left' ? 'end' : 'start'}>
        <rect
          className="ring"
          x={plate.x - 4}
          y={plate.y - 4}
          width={plate.width + 8}
          height={plate.height + 8}
          rx="3"
        />
        <rect className="plate" {...plate} rx="3" />
        <text className="title" y={line}>
          {station.title}
        </text>{' '}
        {station.note && (
          <text className="note" y={line + 17}>
            {station.note}
          </text>
        )}
      </g>
    </g>
  );
}

const Lines = memo(function Lines({
  layout,
  users,
  hidden,
  lit,
  out,
}: {
  layout: MapLayout;
  users: Map<string, string[]>;
  hidden: Set<Kind>;
  lit?: Set<string>;
  out?: string;
}) {
  const state = (kind: Kind, piece: string) => {
    const contracts = users.get(piece) ?? [];
    if (lit && !contracts.some((id) => lit.has(id))) return 'faded';
    // A line stops only when nobody else runs over it. Packages were copied at build time, so they never stop.
    return out && kind !== 'package' && contracts.every((id) => touches(id, out)) ? 'stopped' : undefined;
  };
  const layer = (faded: boolean) =>
    DRAWN.filter((kind) => !hidden.has(kind)).map((kind) => {
      const pieces = layout.pieces
        .filter((piece) => piece.kind === kind)
        .map((piece) => ({ ...piece, state: state(kind, piece.key) }))
        .filter((piece) => (piece.state === 'faded') === faded);
      return (
        <g key={kind} data-faded={faded || undefined}>
          {pieces.map((piece) => (
            <path
              key={piece.key}
              className={`line line-${kind}`}
              data-state={piece.state}
              d={piece.d}
              {...dashes(kind, piece.length)}
            />
          ))}
          {kind === 'api' &&
            pieces.map((piece) => (
              <path key={piece.key} className="line line-core" data-state={piece.state} d={piece.d} />
            ))}
        </g>
      );
    });
  // What was not chosen goes underneath, so it never cuts through a chosen line.
  return (
    <g aria-hidden="true">
      {lit && <g>{layer(true)}</g>}
      <g>{layer(false)}</g>
    </g>
  );
});

/** Contract ids read `kind:from>to:name`. */
const touches = (contract: string, repo: string) => {
  const [from, to] = contract.slice(contract.indexOf(':') + 1).split(/>|:/);
  return from === repo || to === repo;
};

function contractsByPiece(layout: MapLayout): Map<string, string[]> {
  const users = new Map<string, string[]>();
  for (const [contract, pieces] of layout.routes)
    for (const piece of pieces) (users.get(piece) ?? users.set(piece, []).get(piece)!).push(contract);
  return users;
}

/** Starts with what is written on the map, so whoever speaks to the computer can say what they read. */
const describe = ({ title, note, role }: Placed, out: boolean) =>
  [
    [title, note].filter(Boolean).join(' '),
    role === 'outside' ? 'serviços que ninguém leu' : ROLE_TEXT[role].toLowerCase(),
    out && 'fora do ar',
  ]
    .filter(Boolean)
    .join(', ');

const STEPS: Record<string, [number, number]> = {
  ArrowRight: [1, 0],
  ArrowLeft: [-1, 0],
  ArrowDown: [0, 1],
  ArrowUp: [0, -1],
};

/** The closest repository in the direction of the arrow. What is straight ahead wins over what is beside. */
function nearest(stations: Placed[], from: Placed, [dx, dy]: [number, number]): Placed | undefined {
  const centre = (station: Placed) => ({ x: station.x, y: station.y + station.height / 2 });
  const start = centre(from);
  const distance = (station: Placed) => {
    const { x, y } = centre(station);
    const ahead = (x - start.x) * dx + (y - start.y) * dy;
    const beside = Math.abs((x - start.x) * dy) + Math.abs((y - start.y) * dx);
    return ahead > 1 ? ahead + beside * 2 : Infinity;
  };
  const [best] = stations.toSorted((a, b) => distance(a) - distance(b));
  return best && distance(best) < Infinity ? best : undefined;
}
