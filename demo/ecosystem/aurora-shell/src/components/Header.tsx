import React, { Suspense } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@aurora/ui';
import type { Session } from '../session';

const CartBadge = React.lazy(() => import('cart/Badge'));

interface Props {
  session: Session | null;
  onSignIn: () => void;
}

export function Header({ session, onSignIn }: Props) {
  return (
    <header>
      <Link to="/" data-testid="brand">
        Aurora Store
      </Link>
      <nav>
        <Link to="/account" data-testid="nav-account">
          My account
        </Link>
        <Link to="/cart" data-testid="nav-cart">
          Cart{' '}
          <Suspense fallback={<span>…</span>}>
            <CartBadge />
          </Suspense>
        </Link>
        {session ? (
          <span data-testid="greeting">Hi, {session.name}</span>
        ) : (
          <Button data-testid="sign-in" onClick={onSignIn}>
            Sign in
          </Button>
        )}
      </nav>
    </header>
  );
}
