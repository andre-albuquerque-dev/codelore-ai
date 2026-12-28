import React, { Suspense } from 'react';
import { RemoteBoundary } from '../components/RemoteBoundary';

const Profile = React.lazy(() => import('account/Profile'));

export function AccountPage() {
  return (
    <RemoteBoundary message="The account area is unavailable right now.">
      <Suspense fallback={<p>Loading…</p>}>
        <Profile />
      </Suspense>
    </RemoteBoundary>
  );
}
