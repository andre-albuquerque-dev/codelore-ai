import { useSyncExternalStore } from 'react';
import { CART_ADD, CART_CLEARED, CART_UPDATED, type CartAddDetail } from '../events';
import { addItem, type CartItem } from './items';

const STORAGE_KEY = 'aurora.cart';

function load(): CartItem[] {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
}

let items: CartItem[] | undefined;

function getItems(): CartItem[] {
  items ??= load();
  return items;
}

function save(next: CartItem[]): void {
  items = next;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  window.dispatchEvent(new CustomEvent(CART_UPDATED));
}

export function clearCart(): void {
  save([]);
  window.dispatchEvent(new CustomEvent(CART_CLEARED));
}

window.addEventListener(CART_ADD, (event) => {
  save(addItem(getItems(), (event as CustomEvent<CartAddDetail>).detail));
});

function subscribe(onChange: () => void): () => void {
  window.addEventListener(CART_UPDATED, onChange);
  return () => window.removeEventListener(CART_UPDATED, onChange);
}

export function useCart(): CartItem[] {
  return useSyncExternalStore(subscribe, getItems);
}
