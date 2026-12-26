import React, { Suspense } from 'react';
import { useParams } from 'react-router-dom';
import { RemoteBoundary } from '../components/RemoteBoundary';

const Product = React.lazy(() => import('catalog/Product'));

export function ProductPage() {
  const { id = '' } = useParams();
  return (
    <RemoteBoundary key={id} message="Não foi possível abrir este produto agora.">
      <Suspense fallback={<p>Carregando…</p>}>
        <Product id={id} />
      </Suspense>
    </RemoteBoundary>
  );
}
