import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import { runLab } from '../src/lab/run.ts';
import type { Atlas, Injection, LabResult, Recipe } from '../src/model.ts';

/** Each address is a small product. `show` writes the screen, `get` calls the service and gives null when it fails. */
const PAGES: Record<string, string> = {
  '/balance': `get('/api/balance').then((r) => show('My account', '$' + (r ? r.balance : '0.00')));`,
  '/orders': `get(other + '/orders').then((r) => show('Orders', r ? 'Lamp' : 'Could not load.'));`,
  '/offline': `get('/api/offline').then((r) => show('Report', r ? 'ready' : ''));`,
  '/customer': `get('/api/customer').then((r) => { show('Customers', ...(r ? [r.name, r.id] : []));
    if (!r) throw new Error('GET https://api.x.com/c?token=abc 500 in C:/Users/maria/store/Record.tsx'); });`,
  '/notice': `let n = 0; const draw = () => show('Basket ' + n, String(performance.now()));
    document.addEventListener('basket:new', () => { n++; draw(); }); draw();
    document.dispatchEvent(new CustomEvent('basket:new'));`,
  '/clock': `const draw = () => show('Dashboard', String(performance.now()));
    window.addEventListener('tick', draw); window.dispatchEvent(new CustomEvent('tick'));`,
  '/sign-in': `document.body.innerHTML = '<p>Access your account</p><button>Sign in</button>';
    document.querySelector('button').onclick = () => { localStorage.session = '1'; localStorage.basket = '["Lamp"]'; location = '/basket'; };`,
  '/basket': `if (!localStorage.session) location = '/sign-in'; else { show('Store', 'Hi, Maria');
    const basket = JSON.parse(localStorage.getItem('basket') ?? '[]');
    show('Store', 'Hi, Maria', basket[0] ?? 'Your basket is empty'); }`,
};
const DATA: Record<string, unknown> = {
  '/api/balance': { balance: '250.00' },
  '/api/customer': { name: 'Maria da Silva', id: '123.456.789-09' },
  '/orders': [],
};

test('the lab tells what a person would see, in a real browser', async (t) => {
  const serve = (pages: Record<string, string>, other = '') =>
    new Promise<ReturnType<typeof createServer>>((ready) => {
      const server = createServer((request, response) => {
        const path = request.url!.split('?')[0]!;
        const [page, data] = [pages[path], DATA[path]];
        response.setHeader('access-control-allow-origin', '*');
        response.statusCode = page || data ? 200 : 503;
        response.setHeader('content-type', page ? 'text/html; charset=utf-8' : 'application/json');
        response.end(
          page
            ? `<body><script>const other = '${other}';
              const show = (...lines) => { document.body.innerHTML = lines.map((l) => '<p>' + l + '</p>').join(''); };
              const get = (url) => fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null);
              ${page}</script></body>`
            : JSON.stringify(data ?? {}),
        );
      }).listen(0, '127.0.0.1', () => ready(server));
    });
  const at = (server: ReturnType<typeof createServer>) =>
    `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const api = await serve({});
  const product = await serve(PAGES, at(api));
  t.after(() => [api, product].forEach((server) => server.close()));

  const recipe = (id: string, route: string, inject: Injection) =>
    ({ id, title: id, route, inject, repos: ['store'], mark: id }) as unknown as Recipe;
  const down = (path: string): Injection => ({
    type: 'request',
    url: `${path}(\\?|$)`,
    method: 'GET',
    reply: { status: 500, body: '{"error":"simulated failure"}' },
  });
  const stored = (value: string | null): Injection => ({
    type: 'storage',
    area: 'localStorage',
    key: 'basket',
    value,
  });
  const atlas = {
    repos: [{ id: 'store', code: 'c1' }],
    contracts: [],
    journeys: [{ route: '/balance/:account?' }, { route: '*' }],
    recipes: [
      // The longest path goes first, and the others run beside it.
      recipe('bad data', '/basket', stored('{corrupted')),
      recipe('erased data', '/basket', stored(null)),
      recipe('balance', '/balance', down('/api/balance')),
      recipe('same address', '/orders', down('/orders')),
      recipe('service down', '/offline', down('/api/offline')),
      recipe('customer', '/customer', down('/api/customer')),
      recipe('repeated notice', '/notice', { type: 'event', name: 'basket:new', how: 'repeat' }),
      recipe('no effect', '/clock', { type: 'event', name: 'tick', how: 'repeat' }),
      recipe('does not open', '/nothing', down('/api/x')),
    ],
  } as unknown as Atlas;
  let results: Record<string, LabResult>;
  try {
    results = await runLab(atlas, {
      url: at(product),
      remotes: {},
      examples: {},
      paths: { basket: ['open /sign-in', 'click Sign in'] },
    });
  } catch (error) {
    if (/needs Chrome/.test((error as Error).message)) return t.skip('no Chrome or Edge here');
    throw error;
  }
  const seen = Object.fromEntries(
    Object.entries(results).map(([id, r]) => [id, `${r.verdict}: ${r.detail}`]),
  );
  const expected: Record<string, RegExp> = {
    balance: /^broke: .*0\.00 instead of 250\.00/,
    'same address': /^degraded: .*Could not load/,
    'service down': /^not-reached: .*already fails in this environment.*\(status 503\)/,
    customer: /^broke: Gone from the screen with no warning: 2 lines/,
    'repeated notice': /^broke: .*from 1 to 2/,
    'no effect': /^survived/,
    'bad data': /^broke: Gone from the screen with no warning: 1 line/,
    'erased data': /^survived/,
    'does not open': /^not-reached/,
  };
  for (const [id, pattern] of Object.entries(expected)) assert.match(seen[id]!, pattern, id);
  assert.equal(results.balance!.screen, '/balance/:account?');
  assert.deepEqual(results.balance!.code, { store: 'c1' });
  assert.deepEqual(results.customer!.errors, ['GET https://api.x.com/c 500 in Record.tsx']);
  assert.doesNotMatch(JSON.stringify(results), /Maria|123\.456|token/);
});
