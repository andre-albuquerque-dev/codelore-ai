import { useEffect, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import { Header } from './components/Header';
import { AccountPage } from './pages/AccountPage';
import { CartPage } from './pages/CartPage';
import { HomePage } from './pages/HomePage';
import { ProductPage } from './pages/ProductPage';
import { SESSION_EXPIRED, readSession, signIn, signOut } from './session';

export function App() {
  const [session, setSession] = useState(readSession);

  useEffect(() => {
    const onExpired = () => {
      signOut();
      setSession(null);
    };
    window.addEventListener(SESSION_EXPIRED, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED, onExpired);
  }, []);

  return (
    <>
      <Header session={session} onSignIn={() => setSession(signIn())} />
      <main>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/produto/:id" element={<ProductPage />} />
          <Route path="/carrinho" element={<CartPage />} />
          <Route path="/conta" element={<AccountPage key={session?.token ?? 'anonymous'} />} />
        </Routes>
      </main>
    </>
  );
}
