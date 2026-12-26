import type { HTMLAttributes } from 'react';

export function Notice(props: HTMLAttributes<HTMLDivElement>) {
  return <div role="status" className="notice" {...props} />;
}
