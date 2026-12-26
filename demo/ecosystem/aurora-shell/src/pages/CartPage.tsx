import React, { Suspense } from 'react';
import { RemoteBoundary } from '../components/RemoteBoundary';

const Cart = React.lazy(() => import('cart/Cart'));

export function CartPage() {
  return (
    <RemoteBoundary message="O carrinho está indisponível no momento.">
      <Suspense fallback={<p>Carregando…</p>}>
        <Cart />
      </Suspense>
    </RemoteBoundary>
  );
}
