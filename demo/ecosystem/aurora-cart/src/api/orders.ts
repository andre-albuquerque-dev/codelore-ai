import type { CartItem } from '../store/items';

const API_URL = process.env.API_URL || 'http://localhost:4000';

export interface Order {
  code: string;
  total: number;
}

export async function createOrder(items: CartItem[]): Promise<Order> {
  const response = await fetch(`${API_URL}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items: items.map(({ id, quantity }) => ({ id, quantity })) }),
  });
  return response.json();
}
