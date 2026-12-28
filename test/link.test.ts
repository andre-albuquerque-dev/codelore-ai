import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isTested, linkRepos, matchPath } from '../src/link.ts';
import { ecosystem, facts, pkg, scan } from './fixtures/repo.ts';

test('a person tells the beginning that a gateway puts in the addresses', async () => {
  const code = `const app = require('express')(); app.get('/orders/:id', f); app.get('/orders/open', f);`;
  const api = await scan({ 'api.js': code }, 'api');
  const calls = `export const a = (id) => fetch('/shop/v1/orders/' + id); fetch('/shop/v1/orders/open');`;
  const site = await scan({ 'a.js': calls }, 'site');
  const found = () =>
    linkRepos([api, site]).map(({ name, to, certainty }) => `${name} > ${to}, ${certainty}`);
  // One word and a parameter are too little to join two addresses. Two words are enough to suggest it.
  assert.deepEqual(found(), [
    'GET /shop/v1/orders/:id > null, exact',
    'GET /shop/v1/orders/open > api, candidate',
  ]);
  api.provides.push('/shop/v1');
  assert.deepEqual(found(), [
    'GET /shop/v1/orders/:id > api, exact',
    'GET /shop/v1/orders/open > api, exact',
  ]);
});

test('paths: exact, parameters, gateway prefix and different', () => {
  assert.ok(matchPath('/api/users/:id', '/api/users/:userId') >= 1);
  assert.ok(matchPath('/api/a/report-:id', '/api/a/:name') >= 1);
  assert.ok(matchPath('/gw/api/users', '/api/users') > 0);
  assert.equal(matchPath('/api/users', '/api/orders'), 0);
  assert.equal(matchPath('https://x.com/api/users', '/api/users'), 0);
});

test('importing a package of another repository bundles it: no module that could fail to load', async () => {
  const { contracts, rules, scans } = await ecosystem({
    web: {
      'package.json': pkg(['react']),
      'src/a.tsx': `import { x } from '@o/ui';\nimport { y } from '@o/orders/src/api';\nimport { type T } from '@o/ui/src/types';`,
      'src/b.ts': `import Button from '@o/ui/Button';\nexport { x as again } from '@o/ui';\nimport * as ui from '@o/ui';`,
      'src/b.test.ts': `import { onlyInTest } from '@o/ui';`,
    },
    ui: { 'package.json': { name: '@o/ui', main: 'i.js' } },
    orders: { 'package.json': { name: '@o/orders' } },
  });
  assert.deepEqual(
    contracts.map((c) => `${c.kind} ${c.name}`),
    ['package @o/orders', 'package @o/ui'],
  );
  assert.deepEqual(rules('remote-unguarded'), []);
  assert.deepEqual(rules('deep-import'), ['@o/orders/src/api']);
  // Who feels it when one piece changes, with every place that takes it.
  const uses = facts(scans[0]!, 'use').filter((fact) => fact.data.package === '@o/ui');
  assert.deepEqual(
    uses.map((fact) => `${fact.data.piece}: ${fact.evidence.map((e) => `${e.file}:${e.line}`)}`).sort(),
    ['*: src/b.ts:3', 'Button: src/b.ts:1', 'T: src/a.tsx:3', 'x: src/a.tsx:1,src/b.ts:2'],
  );
  assert.ok(uses.every((fact) => contracts.find((c) => c.name === '@o/ui')!.facts.includes(fact.id)));
});

test('events and storage join writers to readers by name', async () => {
  const { contracts } = await ecosystem({
    a: { 'src/a.js': `eventBus.emit('cart:add'); localStorage.setItem('k', 1);` },
    b: { 'src/b.js': `eventBus.on('cart:add', f); localStorage.getItem('k');` },
  });
  assert.deepEqual(
    contracts.map((c) => `${c.kind} ${c.from}>${c.to} ${c.name}`),
    ['event a>b cart:add', 'storage a>b k'],
  );
});

test('a contract is tested only when a test mentions its address, and its proof is the exact route', async () => {
  const spec = "openapi: 3.0.0\npaths:\n  /api/orders/{id}:\n    get: {}\n  '/api/orders':\n    get: {}\n";
  const read = async (test: string) => {
    const { contracts, scans } = await ecosystem({
      web: { 'src/a.js': 'export const list = (t) => fetch(`/${t}/orders`);', 'src/a.test.js': test },
      api: { 'openapi.yaml': spec },
    });
    const route = facts(scans[1]!, 'endpoint').find((fact) => fact.name === 'GET /api/orders')!;
    return { tested: contracts.map((c) => c.tested), line: route.evidence[0]!.line };
  };
  assert.deepEqual(await read("test('x', () => {});"), { tested: [false], line: 5 });
  assert.deepEqual((await read("test('x', () => call('/api/orders'));")).tested, [true]);
  for (const [name, text, expected] of [
    ['DELETE /api/orders/:id', "cy.request('/api/orders')", false],
    ['DELETE /api/orders/:id', "cy.request('/api/orders/7')", true],
    ['DELETE /api/orders/:id', 'request(`/api/orders/${id}?x=1`)', true],
    ['DELETE /api/orders/:id', "request('/api/orders/' + id)", true],
    ['GET /api/orders/:id/items', "request('/api/orders/7')", false],
    ['GET /api/orders/:id/items', "page.route('**/api/orders/*/items', ok)", true],
    ['GET /api/orders', "request('/api/orders?page=2')", true],
    ['GET /api/orders', "request('/api/orders-archive')", false],
    ['GET /:lang/orders', "request('/pt/orders')", true],
    ['GET /:id', "request('/7')", false],
    ['GET https://pay.example.com/v1/:id', "nock('https://pay.example.com/v1/7')", true],
  ] as const)
    assert.equal(isTested(text, 'api', name), expected, `${name} in ${text}`);
});
