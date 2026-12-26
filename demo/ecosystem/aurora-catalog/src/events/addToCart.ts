import type { Product } from '../api/products';

export function addToCart({ id, name, price }: Product): void {
  window.dispatchEvent(new CustomEvent('cart:add', { detail: { id, name, price } }));
}
