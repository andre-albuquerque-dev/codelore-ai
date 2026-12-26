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
        Loja Aurora
      </Link>
      <nav>
        <Link to="/conta" data-testid="nav-account">
          Minha conta
        </Link>
        <Link to="/carrinho" data-testid="nav-cart">
          Carrinho{' '}
          <Suspense fallback={<span>…</span>}>
            <CartBadge />
          </Suspense>
        </Link>
        {session ? (
          <span data-testid="greeting">Olá, {session.name}</span>
        ) : (
          <Button data-testid="sign-in" onClick={onSignIn}>
            Entrar
          </Button>
        )}
      </nav>
    </header>
  );
}
