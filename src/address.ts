import { UserError } from './user-error.ts';

/** Code and credentials only leave this machine encrypted. `name` is the setting the person has to fix. */
export function safeAddress(address: string, name: string): URL {
  const url = URL.canParse(address) ? new URL(address) : undefined;
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(url?.hostname ?? '');
  if (!url || (url.protocol !== 'https:' && !(local && url.protocol === 'http:')))
    throw new UserError(`${name} precisa ser um endereço https.`);
  if (url.username || url.password)
    throw new UserError(
      `Tire o usuário e a senha do endereço em ${name}. Credenciais têm variáveis próprias.`,
    );
  return url;
}

/** Why a request failed, without the address or the headers, which may carry a credential. */
export function whyFailed(error: Error): string {
  const cause = error.cause as { code?: string; message?: string } | undefined;
  return cause?.code ?? cause?.message ?? error.name;
}
