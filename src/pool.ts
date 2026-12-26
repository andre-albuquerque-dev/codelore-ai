/** Work waits for its turn: at most `limit` pieces at the same time, whoever asks first goes first. */
export function turns(limit: number) {
  const waiting: (() => void)[] = [];
  let busy = 0;
  return async <T>(work: () => Promise<T>): Promise<T> => {
    if (busy < limit) busy++;
    else await new Promise<void>((go) => waiting.push(go));
    try {
      return await work();
    } finally {
      const next = waiting.shift();
      if (next) next();
      else busy--;
    }
  };
}

/** Runs `work` over `items`, at most `limit` at a time, and keeps the order of the results. */
export function pool<T, R>(
  items: readonly T[],
  limit: number,
  work: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const turn = turns(limit);
  return Promise.all(items.map((item, i) => turn(() => work(item, i))));
}
