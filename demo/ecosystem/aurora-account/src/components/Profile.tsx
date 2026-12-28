import { useEffect, useState } from 'react';
import { Notice } from '@aurora/ui';
import { fetchAccount, type Account } from '../api/account';
import { initials } from '../format/initials';

function readToken(): string | null {
  try {
    return JSON.parse(localStorage.getItem('aurora.session') ?? 'null')?.token ?? null;
  } catch {
    return null;
  }
}

export default function Profile() {
  const [token] = useState(readToken);
  const [account, setAccount] = useState<Account | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!token) return;
    fetchAccount(token)
      .then(setAccount)
      .catch(() => setFailed(true));
  }, [token]);

  if (!token) return <Notice data-testid="account-anonymous">Sign in to see your account.</Notice>;
  if (failed) return <Notice data-testid="account-error">Could not load your account.</Notice>;
  if (!account) return <p>Loading account…</p>;

  return (
    <section className="card" data-testid="account">
      <h1>
        {initials(account.name)} · {account.name}
      </h1>
      <p>{account.email}</p>
      <p>Orders placed: {account.orders}</p>
    </section>
  );
}
