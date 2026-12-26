const API_BASE_URL = 'http://localhost:4000';

export interface Account {
  name: string;
  email: string;
  orders: number;
}

export async function fetchAccount(token: string): Promise<Account> {
  const response = await fetch(`${API_BASE_URL}/api/account`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const account = (await response.json()) as Account;
  if (typeof account?.name !== 'string') throw new Error('unexpected payload');
  return account;
}
