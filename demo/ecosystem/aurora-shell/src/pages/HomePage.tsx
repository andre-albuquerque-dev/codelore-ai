import React, { Suspense } from 'react';
import { useNavigate } from 'react-router-dom';
import { RemoteBoundary } from '../components/RemoteBoundary';

const Showcase = React.lazy(() => import('catalog/Showcase'));

export function HomePage() {
  const navigate = useNavigate();
  return (
    <RemoteBoundary message="The catalog is unavailable right now. Try again in a few minutes.">
      <Suspense fallback={<p>Loading…</p>}>
        <Showcase onSelect={(id) => navigate(`/product/${id}`)} />
      </Suspense>
    </RemoteBoundary>
  );
}
