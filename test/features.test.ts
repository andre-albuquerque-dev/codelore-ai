import assert from 'node:assert/strict';
import { join } from 'node:path';
import { before, test } from 'node:test';
import { buildAtlas } from '../src/atlas.ts';
import { kindOf } from '../src/changes.ts';
import { wordsIn } from '../src/features.ts';
import type { Atlas } from '../src/model.ts';
import { resolveBlock } from '../src/pages/blocks.ts';
import { Workspace } from '../src/workspace.ts';
import { commit, folder, pkg, put } from './fixtures/repo.ts';

const root = folder({
  'shell/package.json': pkg([], { scripts: { start: 'vite', 'start:qa': 'vite --mode qa' } }),
  'shell/vite.config.ts': `export default {
  server: { port: 3000, proxy: { '/api': { target: 'https://qa.store.example', changeOrigin: true } } },
};\n`,
  'shell/src/App.tsx': `import { Route } from 'react-router-dom';
export const App = () => <><Route path="/checkout" element={<Pay />} /><Route path="/gift-cards" element={<Gift />} /></>;
const Pay = () => { fetch('/api/checkout/total'); return <p />; };
const Gift = () => { fetch('/api/gift-cards'); return <p />; };\n`,
  'shell/src/features/checkout/total.test.ts': "test('checkout adds the shipping', () => {});\n",
  'orders/package.json': pkg([], { scripts: { dev: 'node server.js' } }),
  'orders/src/server.ts': `import express from 'express';
const app = express();
app.get('/api/checkout/total', total);
app.get('/api/gift-cards', cards);
app.get('/api/subscriptions', cards);
app.listen(4000);\n`,
  'docs/codelore.yml': `name: Store
repos:
  - path: ../shell
  - path: ../orders
features:
  - name: Plans
    aliases: [subscriptions, assinatura]
    summary: What people pay for every month.\n`,
  'docs/material/planning.md': `---
title: Planejamento da sprint 4
kind: meeting
date: 2026-12-10
mark: a1
---

Pessoa 1: a assinatura vai ter um período de teste.\n`,
});
let atlas: Atlas;
const rows = (name: string, target = '') => {
  const block = resolveBlock(atlas, name, target);
  assert.equal(block?.type, 'table', name);
  return block!.type === 'table' ? block!.rows : [];
};
before(async () => {
  commit(join(root, 'shell'));
  commit(join(root, 'orders'));
  put(root, { 'shell/src/features/checkout/total.ts': 'export const total = 1;\n' });
  commit(join(root, 'shell'), 'feat(cart): [AB-12] show the shipping, thanks @ana ana@store.example');
  put(root, { 'orders/src/cards.ts': 'export const cards = 1;\n' });
  commit(join(root, 'orders'), 'corrige gift cards sem saldo');
  put(root, { 'orders/README.md': '# Orders\n' });
  commit(join(root, 'orders'), 'chore: bump checkout version');
  atlas = await buildAtlas(new Workspace(join(root, 'docs')));
});

test('a name is the same however the code writes it', () => {
  for (const text of ['paymentMethods', 'payment-method', 'Payment methods', 'PAYMENT_METHOD'])
    assert.deepEqual(wordsIn(text), ['payment', 'method'], text);
  assert.deepEqual(wordsIn('Cobrança'), ['cobranca']);
});

test('a feature joins what every repository has with its name', () => {
  assert.deepEqual(
    atlas.features.map(({ name, repos }) => [name, repos]),
    [
      ['Plans', ['orders']],
      ['Checkout', ['shell', 'orders']],
      ['Gift cards', ['shell', 'orders']],
    ],
  );
  const checkout = atlas.features[1]!;
  assert.deepEqual(
    checkout.journeys.map((id) => atlas.journeys.find((one) => one.id === id)!.route),
    ['/checkout'],
  );
  assert.deepEqual(checkout.folders, [{ repo: 'shell', folder: 'src/features/checkout' }]);
  assert.equal(checkout.tests.length, 1);
  assert.ok(checkout.contracts.length);
  assert.ok(
    rows('places', `feature:${checkout.id}`).some(([, what]) => what === 'API `GET /api/checkout/total`'),
  );
  assert.match(
    atlas.pages.find(({ id }) => id === checkout.id)!.body,
    /\{\{tests feature:feature-checkout\}\}/,
  );
});

test('a meeting in Portuguese reaches the feature the team named', () => {
  assert.deepEqual(atlas.features[0]!.material, ['planning.md']);
  assert.match(rows('meetings')[0]!.join(' '), /Planejamento da sprint 4.*Dec 10, 2026.*Plans/);
});

test('what changed names the feature and never the person', () => {
  const [bump, fix, news] = ['bump', 'saldo', 'shipping'].map((word) =>
    atlas.changes.find(({ title }) => title.includes(word))!,
  );
  assert.deepEqual([news!.kind, news!.features], ['new', ['feature-checkout']]);
  assert.deepEqual([fix!.kind, fix!.features], ['fix', ['feature-gift-cards']]);
  assert.equal(bump, undefined);
  assert.doesNotMatch(JSON.stringify(atlas), /ana@store|@ana|Ana Souza/);
  assert.equal(rows('changes', 'kind:fix').length, 1);
  assert.ok(!rows('changes').some((row) => row.join().includes('version')), 'upkeep is left out');
});

test('a commit message in either language says what kind of change it is', () => {
  for (const [text, kind] of [
    ['feat(cart)!: gift cards', 'new'],
    ['[AB-12] Add gift cards', 'new'],
    ['AB-12: adiciona vale-presente', 'new'],
    ['fix: total', 'fix'],
    ['Corrige o total', 'fix'],
    ['chore(deps): bump vite', 'upkeep'],
    ['Merge pull request #1', 'upkeep'],
    ['Checkout: add the total', 'new'],
    ['Add tests for the total', 'upkeep'],
    ['Format the price in dollars', 'change'],
    ['Show the total in the header', 'change'],
  ])
    assert.equal(kindOf(text!), kind, text);
});

test('every repository has onboarding, setup and test guides', () => {
  for (const repo of ['shell', 'orders'])
    for (const kind of ['repo', 'setup', 'tests'])
      assert.ok(atlas.pages.some(({ id, section }) => id === `${kind}-${repo}` && section === 'repos'));
  const alone = rows('alone', 'shell').map(([what]) => what);
  assert.match(alone[0]!, /npm run start:qa/);
  assert.match(alone[1]!, /https:\/\/qa\.store\.example/);
  assert.deepEqual(
    rows('setup', 'shell').map(([, repo]) => repo),
    ['[orders](page:repo-orders)', '[shell](page:repo-shell)'],
  );
});
