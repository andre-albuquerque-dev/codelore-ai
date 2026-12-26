import { useCallback, useEffect, useState } from 'react';

type State<T> = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: T };

export function useRequest<T>(request: () => Promise<T>, key: string) {
  const [state, setState] = useState<State<T>>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState({ status: 'loading' });
    request()
      .then((data) => active && setState({ status: 'ready', data }))
      .catch(() => active && setState({ status: 'error' }));
    return () => {
      active = false;
    };
  }, [key, attempt]);

  const retry = useCallback(() => setAttempt((current) => current + 1), []);
  return { state, retry };
}
