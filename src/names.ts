/**
 * Several repositories can have a screen at the same address or call the same service, and then they share a name.
 * A name and an address must lead to a single place.
 */

/** Twins say in the title where each one belongs. Changes what it receives. */
export function tellApart<T extends { title: string }>(items: T[], where: (item: T) => string) {
  for (const twins of [...Map.groupBy(items, ({ title }) => title).values()])
    if (twins.length > 1) for (const one of twins) one.title += ` (${where(one)})`;
}

/** Hands out each address once. The first to ask keeps it, because a text may already point there. */
export function addresses() {
  const taken = new Set<string>();
  return (wanted: string, twist: string): string => {
    let id = wanted;
    for (let n = 1; taken.has(id); n++) id = `${wanted}${twist}${n > 1 ? n : ''}`;
    taken.add(id);
    return id;
  };
}
