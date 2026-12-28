import React, { Suspense } from 'react';
import { useParams } from 'react-router-dom';
import { RemoteBoundary } from '../components/RemoteBoundary';

const Product = React.lazy(() => import('catalog/Product'));

export function ProductPage() {
  const { id = '' } = useParams();
  return (
    <RemoteBoundary key={id} message="Could not open this product right now.">
      <Suspense fallback={<p>Loading…</p>}>
        <Product id={id} />
      </Suspense>
    </RemoteBoundary>
  );
}
