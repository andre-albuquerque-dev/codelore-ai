import type { CartAddDetail } from '../events';

export interface CartItem extends CartAddDetail {
  quantity: number;
}

export function addItem(items: CartItem[], added: CartAddDetail): CartItem[] {
  const found = items.some((item) => item.id === added.id);
  if (!found) return [...items, { ...added, quantity: 1 }];
  return items.map((item) => (item.id === added.id ? { ...item, quantity: item.quantity + 1 } : item));
}

export function countItems(items: CartItem[]): number {
  return items.reduce((total, item) => total + item.quantity, 0);
}

export function totalPrice(items: CartItem[]): number {
  return items.reduce((total, item) => total + item.price * item.quantity, 0);
}
