import { Router } from 'express';
import { orderTotal } from '../orderTotal.ts';

export const ordersRouter = Router();

let sequence = 1000;

ordersRouter.post('/api/orders', (request, response) => {
  const items = request.body?.items;
  if (!Array.isArray(items) || items.length === 0) {
    return response.status(400).json({ error: 'empty order' });
  }
  sequence += 1;
  response.status(201).json({ code: `AUR-${sequence}`, total: orderTotal(items) });
});
