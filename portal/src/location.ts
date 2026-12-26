import { useEffect, useState, useSyncExternalStore } from 'react';
import { formatRoute, parseRoute, type Query, type Route } from './route.ts';

let current = parseRoute(location.hash);
const listeners = new Set<() => void>();
addEventListener('hashchange', () => {
  current = parseRoute(location.hash);
  for (const listener of listeners) listener();
});

/**
 * The browser puts the scroll back before the page is drawn, when there is nothing to scroll yet. So each entry of the
 * history remembers where the reader was, and the page asks for it once it is drawn.
 */
const heights = new Map<number, number>();
let entry = 0;
let returned = false;
function arrive() {
  const known: unknown = history.state?.entry;
  returned = typeof known === 'number';
  if (typeof known === 'number') return void (entry = known);
  entry = Math.random();
  heights.set(entry, scrollY);
  history.replaceState({ entry }, '');
}
arrive();
addEventListener('popstate', arrive);
addEventListener('scroll', () => heights.set(entry, scrollY), { passive: true });

/** Where the reader was in a page they came back to, or undefined when the page is a new one. */
export const savedScroll = () => (returned ? (heights.get(entry) ?? 0) : undefined);

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const useRoute = (): Route => useSyncExternalStore(subscribe, () => current);

/** Every address change goes through here or through a link, so the back button always works. */
export function go(hash: string, { replace = false } = {}) {
  if (replace) location.replace(hash);
  else location.hash = hash;
}

/** The current page with some of its selections changed. */
export const withQuery = (changes: Query) =>
  formatRoute(current.view, current.id, { ...current.query, ...changes });

/** Text typed in a filter. It reaches the address when the person pauses, and never fills the history. */
export function useTypedQuery(key: string): [string, (text: string) => void] {
  const [text, setText] = useState(current.query[key] ?? '');
  useEffect(() => {
    if (text === (current.query[key] ?? '')) return;
    const timer = setTimeout(() => go(withQuery({ [key]: text }), { replace: true }), 300);
    return () => clearTimeout(timer);
  }, [key, text]);
  return [text, setText];
}
