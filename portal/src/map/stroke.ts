import type { Kind } from './layout.ts';

/**
 * Pattern of each line, stretched so that every piece starts and ends in the middle of a mark. That way the pieces
 * of a route join without a seam.
 */
export function dashes(kind: Kind, length: number): { strokeDasharray?: string; strokeDashoffset?: number } {
  const step = (size: number) => length / Math.max(1, Math.round(length / size));
  if (kind === 'event') return { strokeDasharray: `0 ${step(10).toFixed(2)}` };
  if (kind === 'storage' && length > 20) {
    const size = step(18);
    return {
      strokeDasharray: `${(size * 0.7).toFixed(2)} ${(size * 0.3).toFixed(2)}`,
      strokeDashoffset: size * 0.35,
    };
  }
  return {};
}
