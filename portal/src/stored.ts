import { useState } from 'react';
import { atlas } from './data.ts';

/** Reads and writes what the person ticked. When the browser refuses to store, it lasts until the page closes. */
const memory = new Map<string, string>();
const address = (key: string) => `codelore/${atlas.name}/${key}`;

export function load(key: string): string | undefined {
  try {
    return localStorage.getItem(address(key)) ?? memory.get(key);
  } catch {
    return memory.get(key);
  }
}

export function save(key: string, value: string | undefined) {
  if (value === undefined) memory.delete(key);
  else memory.set(key, value);
  try {
    if (value === undefined) localStorage.removeItem(address(key));
    else localStorage.setItem(address(key), value);
  } catch {
    // Private windows and blocked storage: the copy in memory is enough.
  }
}

/** A set of ticked items. The component using it must be remounted (`key`) when `name` changes. */
export function useTicks(name: string): [Set<string>, (item: string) => void] {
  const [ticks, setTicks] = useState(() => new Set(load(name)?.split('\n').filter(Boolean)));
  const toggle = (item: string) => {
    const next = new Set(ticks);
    if (!next.delete(item)) next.add(item);
    setTicks(next);
    save(name, next.size ? [...next].join('\n') : undefined);
  };
  return [ticks, toggle];
}
