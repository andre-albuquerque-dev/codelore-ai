import { describe, expect, it } from 'vitest';
import './cartStore';

describe('cart:add', () => {
  it('stores the product that was announced', () => {
    window.dispatchEvent(new CustomEvent('cart:add', { detail: { id: 'p1', name: 'Luminária', price: 10 } }));

    expect(Object.values(localStorage).join()).toContain('Luminária');
  });
});
