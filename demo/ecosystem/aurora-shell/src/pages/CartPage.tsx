import React, { Suspense } from 'react';
import { RemoteBoundary } from '../components/RemoteBoundary';

const Cart = React.lazy(() => import('cart/Cart'));

export function CartPage() {
  return (
    <RemoteBoundary message="The cart is unavailable right now.">
      <Suspense fallback={<p>Loading…</p>}>
        <Cart />
      </Suspense>
    </RemoteBoundary>
  );
}
