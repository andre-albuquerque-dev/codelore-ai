import React, { Suspense } from 'react';
import { RemoteBoundary } from '../components/RemoteBoundary';

const Profile = React.lazy(() => import('account/Profile'));

export function AccountPage() {
  return (
    <RemoteBoundary message="A área da conta está indisponível no momento.">
      <Suspense fallback={<p>Carregando…</p>}>
        <Profile />
      </Suspense>
    </RemoteBoundary>
  );
}
