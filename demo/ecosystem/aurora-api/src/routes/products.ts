import { Router } from 'express';
import { products } from '../data/products.ts';

export const productsRouter = Router();

productsRouter.get('/api/products', (_request, response) => {
  response.json(products);
});

productsRouter.get('/api/products/:id', (request, response) => {
  const product = products.find((item) => item.id === request.params.id);
  if (!product) return response.status(404).json({ error: 'product not found' });
  response.json(product);
});
