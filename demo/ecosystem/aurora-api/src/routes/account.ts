import { Router } from 'express';

export const accountRouter = Router();

// Fixed demo token, the same one the shell stores on sign in.
accountRouter.get('/api/account', (request, response) => {
  if (request.headers.authorization !== 'Bearer demo-token') {
    return response.status(401).json({ error: 'unauthorized' });
  }
  response.json({ name: 'Lia Moraes', email: 'lia.moraes@aurora.example', orders: 3 });
});
