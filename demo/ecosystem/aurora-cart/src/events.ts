export const CART_ADD = 'cart:add';
export const CART_UPDATED = 'cart:updated';
export const CART_CLEARED = 'cart:cleared';

export interface CartAddDetail {
  id: string;
  name: string;
  price: number;
}
