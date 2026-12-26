import React, { Suspense } from 'react';
import { useNavigate } from 'react-router-dom';
import { RemoteBoundary } from '../components/RemoteBoundary';

const Showcase = React.lazy(() => import('catalog/Showcase'));

export function HomePage() {
  const navigate = useNavigate();
  return (
    <RemoteBoundary message="O catálogo está indisponível no momento. Tente novamente em alguns minutos.">
      <Suspense fallback={<p>Carregando…</p>}>
        <Showcase onSelect={(id) => navigate(`/produto/${id}`)} />
      </Suspense>
    </RemoteBoundary>
  );
}
