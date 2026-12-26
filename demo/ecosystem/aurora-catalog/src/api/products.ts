const API_BASE = process.env.API_URL ?? 'http://localhost:4000';

export interface Product {
  id: string;
  name: string;
  price: number;
  description: string;
}

export async function listProducts(): Promise<Product[]> {
  const response = await fetch(`${API_BASE}/api/products`);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const body: unknown = await response.json();
  if (!Array.isArray(body)) throw new Error('unexpected payload');
  return body as Product[];
}

export async function getProduct(id: string): Promise<Product> {
  const response = await fetch(`${API_BASE}/api/products/${encodeURIComponent(id)}`);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const body = (await response.json()) as Product;
  if (typeof body?.price !== 'number') throw new Error('unexpected payload');
  return body;
}
