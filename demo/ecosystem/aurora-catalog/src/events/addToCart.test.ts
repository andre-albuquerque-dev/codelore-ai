import { describe, expect, it, vi } from 'vitest';
import { addToCart } from './addToCart';

describe('cart:add', () => {
  it('publishes id, name and price only', () => {
    const listener = vi.fn();
    window.addEventListener('cart:add', listener);

    addToCart({ id: 'p1', name: 'Luminária', price: 10, description: 'x' });

    expect(listener.mock.calls[0]?.[0].detail).toEqual({ id: 'p1', name: 'Luminária', price: 10 });
    window.removeEventListener('cart:add', listener);
  });
});
