export const SESSION_KEY = 'aurora.session';
export const SESSION_EXPIRED = 'session:expired';

export interface Session {
  token: string;
  name: string;
}

export function readSession(): Session | null {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) ?? 'null');
  } catch {
    return null;
  }
}

export function signIn(): Session {
  const session = { token: 'demo-token', name: 'Lia' };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

export function signOut(): void {
  localStorage.removeItem(SESSION_KEY);
}
