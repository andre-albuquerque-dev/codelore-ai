import cors from 'cors';
import express from 'express';
import { accountRouter } from './routes/account.ts';
import { ordersRouter } from './routes/orders.ts';
import { productsRouter } from './routes/products.ts';

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());
  app.use(productsRouter);
  app.use(ordersRouter);
  app.use(accountRouter);
  return app;
}
