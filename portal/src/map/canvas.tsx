import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { fitScale, LEGIBLE } from './frame.ts';
import type { MapLayout } from './layout.ts';

/** Width and height of an element, followed as it changes. */
export function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const element = ref.current!;
    const observer = new ResizeObserver(() =>
      setSize({ width: element.clientWidth, height: element.clientHeight }),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, size] as const;
}

/**
 * A map inside an ordinary scroll area. Panning is the browser's own scrolling, so touch, wheel, trackpad and keyboard
 * work as everywhere else, and only the zoom is ours.
 */
export function Canvas({
  layoutFor,
  tools,
  children,
}: {
  /** The map drawn for the room there is. */
  layoutFor: (room: { width: number; height: number }) => MapLayout;
  /** Other controls, beside the zoom. */
  tools?: ReactNode;
  children: (layout: MapLayout, scale: number) => ReactNode;
}) {
  const [area, size] = useSize<HTMLDivElement>();
  const [zoom, setZoom] = useState<number>();
  /** Point of the map that must stay under the pointer when the zoom changes. */
  const anchor = useRef<{ x: number; y: number; left: number; top: number }>(undefined);

  const layout = size.height ? layoutFor(size) : undefined;
  const fit = useMemo(() => (layout ? fitScale(layout, size) : 1), [layout, size]);
  // On a phone a big map would open too small to read, so it opens closer and scrolls.
  const scale = Math.max(zoom ?? LEGIBLE, fit);

  const zoomTo = (next: number, point = { left: size.width / 2, top: size.height / 2 }) => {
    const { scrollLeft, scrollTop } = area.current!;
    anchor.current = { x: (scrollLeft + point.left) / scale, y: (scrollTop + point.top) / scale, ...point };
    setZoom(Math.min(Math.max(next, fit), 3));
  };
  useLayoutEffect(() => {
    const point = anchor.current;
    anchor.current = undefined;
    if (point) area.current!.scrollTo(point.x * scale - point.left, point.y * scale - point.top);
  }, [area, scale]);

  // React listens to the wheel passively, and stopping the page zoom needs an active listener.
  const onWheel = useRef<(event: WheelEvent) => void>(undefined);
  onWheel.current = (event) => {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    const box = area.current!.getBoundingClientRect();
    zoomTo(scale * Math.exp(-event.deltaY / 300), {
      left: event.clientX - box.left,
      top: event.clientY - box.top,
    });
  };
  useEffect(() => {
    const element = area.current!;
    const listen = (event: WheelEvent) => onWheel.current!(event);
    element.addEventListener('wheel', listen, { passive: false });
    return () => element.removeEventListener('wheel', listen);
  }, [area]);

  const drag = useRef<{ x: number; y: number; left: number; top: number }>(undefined);
  const grab = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    if ((event.target as Element).closest('.stop')) return;
    const { scrollLeft: left, scrollTop: top } = event.currentTarget;
    drag.current = { x: event.clientX, y: event.clientY, left, top };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    const { x, y, left, top } = drag.current;
    event.currentTarget.scrollTo(left + x - event.clientX, top + y - event.clientY);
  };
  const release = () => void (drag.current = undefined);

  return (
    <div className="canvas">
      <div
        ref={area}
        className="canvas-area"
        data-zoomed={scale > fit * 1.01 || undefined}
        onPointerDown={grab}
        onPointerMove={move}
        onPointerUp={release}
        onPointerCancel={release}
        onKeyDown={(event) => {
          if (event.ctrlKey || event.metaKey || event.altKey) return;
          if (event.key === '+' || event.key === '=') zoomTo(scale * 1.3);
          if (event.key === '-') zoomTo(scale / 1.3);
          if (event.key === '0') setZoom(fit);
        }}
      >
        {layout && children(layout, scale)}
      </div>
      <div className="canvas-tools" role="group" aria-label="Tamanho do mapa">
        <button
          type="button"
          className="button button-icon"
          onClick={() => zoomTo(scale * 1.3)}
          aria-label="Aproximar"
        >
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M10 4v12M4 10h12" />
          </svg>
        </button>
        <button
          type="button"
          className="button button-icon"
          onClick={() => zoomTo(scale / 1.3)}
          aria-label="Afastar"
        >
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M4 10h12" />
          </svg>
        </button>
        <button type="button" className="button" onClick={() => setZoom(fit)}>
          Ver tudo
        </button>
        {tools}
      </div>
    </div>
  );
}
