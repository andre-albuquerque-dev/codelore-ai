import { describe, expect, it } from 'vitest';
import { addItem, countItems, totalPrice } from './items';

const lamp = { id: 'p1', name: 'Luminária', price: 10 };

describe('items', () => {
  it('increments the quantity of a repeated product', () => {
    const items = addItem(addItem([], lamp), lamp);
    expect(countItems(items)).toBe(2);
    expect(totalPrice(items)).toBe(20);
  });
});
