import { describe, expect, it } from 'vitest';
import { RemoteBoundary } from './RemoteBoundary';

describe('RemoteBoundary', () => {
  it('switches to the fallback after a render error', () => {
    expect(RemoteBoundary.getDerivedStateFromError()).toEqual({ failed: true });
  });
});
