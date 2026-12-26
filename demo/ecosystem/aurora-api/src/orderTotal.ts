import { products } from './data/products.ts';

export interface OrderLine {
  id: string;
  quantity: number;
}

export function orderTotal(lines: OrderLine[]): number {
  return lines.reduce((total, line) => {
    const product = products.find((item) => item.id === line.id);
    return total + (product?.price ?? 0) * line.quantity;
  }, 0);
}
