import { describe, expect, it } from 'vitest';
import { formatPrice } from './Price';

describe('formatPrice', () => {
  it('formats in Brazilian reais', () => {
    expect(formatPrice(1234.5)).toContain('1.234,50');
  });
});
