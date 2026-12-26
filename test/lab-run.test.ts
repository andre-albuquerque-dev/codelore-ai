import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import { runLab } from '../src/lab/run.ts';
import type { Atlas, Injection, LabResult, Recipe } from '../src/model.ts';

/** Each address is a small product. `show` writes the screen, `get` calls the service and gives null when it fails. */
const PAGES: Record<string, string> = {
  '/saldo': `get('/api/saldo').then((r) => show('Minha conta', 'R$ ' + (r ? r.saldo : '0,00')));`,
  '/pedidos': `get(other + '/pedidos').then((r) => show('Pedidos', r ? 'Luminária' : 'Não foi possível carregar.'));`,
  '/fora': `get('/api/fora').then((r) => show('Relatório', r ? 'pronto' : ''));`,
  '/cliente': `get('/api/cliente').then((r) => { show('Clientes', ...(r ? [r.nome, r.cpf] : []));
    if (!r) throw new Error('GET https://api.x.com/c?token=abc 500 em C:/Users/maria/loja/Ficha.tsx'); });`,
  '/aviso': `let n = 0; const draw = () => show('Cesta ' + n, String(performance.now()));
    document.addEventListener('cesta:nova', () => { n++; draw(); }); draw();
    document.dispatchEvent(new CustomEvent('cesta:nova'));`,
  '/relogio': `const draw = () => show('Painel', String(performance.now()));
    window.addEventListener('tique', draw); window.dispatchEvent(new CustomEvent('tique'));`,
  '/entrar': `document.body.innerHTML = '<p>Entre na sua conta</p><button>Entrar</button>';
    document.querySelector('button').onclick = () => { localStorage.sessao = '1'; localStorage.cesta = '["Luminária"]'; location = '/cesta'; };`,
  '/cesta': `if (!localStorage.sessao) location = '/entrar'; else { show('Loja', 'Olá, Maria');
    const cesta = JSON.parse(localStorage.getItem('cesta') ?? '[]');
    show('Loja', 'Olá, Maria', cesta[0] ?? 'Sua cesta está vazia'); }`,
};
const DATA: Record<string, unknown> = {
  '/api/saldo': { saldo: '250,00' },
  '/api/cliente': { nome: 'Maria da Silva', cpf: '123.456.789-09' },
  '/pedidos': [],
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
    ({ id, title: id, route, inject, repos: ['loja'], mark: id }) as unknown as Recipe;
  const down = (path: string): Injection => ({
    type: 'request',
    url: `${path}(\\?|$)`,
    method: 'GET',
    reply: { status: 500, body: '{"error":"falha simulada"}' },
  });
  const stored = (value: string | null): Injection => ({
    type: 'storage',
    area: 'localStorage',
    key: 'cesta',
    value,
  });
  const atlas = {
    repos: [{ id: 'loja', code: 'c1' }],
    contracts: [],
    journeys: [{ route: '/saldo/:conta?' }, { route: '*' }],
    recipes: [
      // The longest path goes first, and the others run beside it.
      recipe('dado ruim', '/cesta', stored('{corrompido')),
      recipe('dado apagado', '/cesta', stored(null)),
      recipe('saldo', '/saldo', down('/api/saldo')),
      recipe('mesmo endereço', '/pedidos', down('/pedidos')),
      recipe('serviço fora', '/fora', down('/api/fora')),
      recipe('cliente', '/cliente', down('/api/cliente')),
      recipe('aviso repetido', '/aviso', { type: 'event', name: 'cesta:nova', how: 'repeat' }),
      recipe('sem efeito', '/relogio', { type: 'event', name: 'tique', how: 'repeat' }),
      recipe('não abre', '/nada', down('/api/x')),
    ],
  } as unknown as Atlas;
  let results: Record<string, LabResult>;
  try {
    results = await runLab(atlas, {
      url: at(product),
      remotes: {},
      examples: {},
      paths: { cesta: ['open /entrar', 'click Entrar'] },
    });
  } catch (error) {
    if (/precisa do Chrome/.test((error as Error).message)) return t.skip('no Chrome or Edge here');
    throw error;
  }
  const seen = Object.fromEntries(
    Object.entries(results).map(([id, r]) => [id, `${r.verdict}: ${r.detail}`]),
  );
  const expected: Record<string, RegExp> = {
    saldo: /^broke: .*0,00 em vez de 250,00/,
    'mesmo endereço': /^degraded: .*Não foi possível carregar/,
    'serviço fora': /^not-reached: .*já falha neste ambiente \(resposta 503\)/,
    cliente: /^broke: Some da tela, sem aviso: 2 linhas/,
    'aviso repetido': /^broke: .*de 1 para 2/,
    'sem efeito': /^survived/,
    'dado ruim': /^broke: Some da tela, sem aviso: 1 linha/,
    'dado apagado': /^survived/,
    'não abre': /^not-reached/,
  };
  for (const [id, pattern] of Object.entries(expected)) assert.match(seen[id]!, pattern, id);
  assert.equal(results.saldo!.screen, '/saldo/:conta?');
  assert.deepEqual(results.saldo!.code, { loja: 'c1' });
  assert.deepEqual(results.cliente!.errors, ['GET https://api.x.com/c 500 em Ficha.tsx']);
  assert.doesNotMatch(JSON.stringify(results), /Maria|123\.456|token/);
});
