import { describe, expect, it } from 'vitest';
import { orderTotal } from './orderTotal.ts';

describe('orderTotal', () => {
  it('ignores unknown products', () => {
    expect(orderTotal([{ id: 'nope', quantity: 3 }])).toBe(0);
  });
});
