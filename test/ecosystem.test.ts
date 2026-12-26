import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildAtlas } from '../src/atlas.ts';
import { impactOf, isAt, neededFor } from '../src/impact.ts';
import type { Atlas, Contract, Finding, Observation } from '../src/model.ts';
import { resolveBlock } from '../src/pages/blocks.ts';
import { createSearch } from '../src/search.ts';
import { Workspace } from '../src/workspace.ts';

const demo = fileURLToPath(new URL('../demo/', import.meta.url));
const truth = JSON.parse(readFileSync(join(demo, 'truth.json'), 'utf8')) as {
  contracts: Pick<Contract, 'kind' | 'name' | 'from' | 'to'>[];
  findings: Pick<Finding, 'rule' | 'about' | 'repos'>[];
  behaviour: { failure: string; target: string; url: string; verdict: string }[];
};

let folder: string;
let atlas: Atlas;

before(async () => {
  folder = mkdtempSync(join(tmpdir(), 'codelore-demo-'));
  execFileSync(process.execPath, [join(demo, 'materialize.mjs'), join(folder, 'repos')]);
  // The demo's own configuration, pointed at the repositories just created.
  const config = readFileSync(join(demo, 'docs', 'codelore.yml'), 'utf8');
  writeFileSync(join(folder, 'codelore.yml'), config.replaceAll('../../.codelore/demo/repos/', './repos/'));
  atlas = await buildAtlas(new Workspace(folder));
});

after(() => rmSync(folder, { recursive: true, force: true, maxRetries: 3 }));

test('contracts are exactly the ones in the answer key', () => {
  const line = (c: (typeof truth.contracts)[number]) => `${c.kind} ${c.from} > ${c.to} ${c.name}`;
  assert.deepEqual(atlas.contracts.map(line).sort(), truth.contracts.map(line).sort());
});

test('findings are exactly the ones in the answer key', () => {
  const line = (f: (typeof truth.findings)[number]) => `${f.rule} ${f.about} [${[...f.repos].sort()}]`;
  assert.deepEqual(atlas.findings.map(line).sort(), truth.findings.map(line).sort());
});

test('the lab saw what the answer key says each failure does', () => {
  const lab = JSON.parse(readFileSync(join(demo, 'docs', 'laboratorio.json'), 'utf8')) as Record<
    string,
    Observation
  >;
  const compared = truth.behaviour.flatMap(({ failure, target, verdict }) => {
    const seen = lab[`${failure}:${target}`];
    return seen ? [[`${failure}:${target}`, seen.verdict, verdict]] : [];
  });
  assert.ok(compared.length >= 15, `${compared.length} compared`);
  for (const [id, seen, expected] of compared) assert.equal(seen, expected, id);
});

test('what surrounds every screen counts for all of them', () => {
  const profile = atlas.journeys.find((journey) => journey.route === '/conta')!;
  // The cart is there only because of the counter in the header.
  assert.ok(!profile.contracts.some((id) => id.includes('aurora-cart')));
  assert.ok(neededFor(atlas, profile).includes('aurora-cart'));

  const effects = (repo: string) =>
    Object.fromEntries(impactOf(atlas, repo).map(({ journey, effect }) => [journey.route, effect]));
  assert.deepEqual(effects('aurora-cart'), {
    '/': 'broke',
    '/carrinho': 'broke',
    '/conta': 'broke',
    '/produto/:id': 'broke',
  });
  assert.equal(effects('aurora-catalog')['/'], 'degraded');
  assert.equal(effects('aurora-catalog')['/conta'], undefined);
  // A library is copied when each project is built, so nothing stops when its repository does.
  assert.deepEqual(effects('aurora-ui'), {});
});

test('a result of the lab counts only for the screen where it was seen', () => {
  const [id, detail] = ['down:module:catalog', 'Perde uma parte e avisa.'];
  const seenAt = (screen: string) => {
    const observed: Observation = {
      verdict: 'degraded',
      detail,
      errors: [],
      url: '/',
      screen,
      ranAt: '',
      mark: '',
      code: {},
    };
    const recipes = atlas.recipes.map((recipe) => (recipe.id === id ? { ...recipe, observed } : recipe));
    const impact = impactOf({ ...atlas, recipes }, 'aurora-catalog');
    return ['/', '/produto/:id'].map((route) => {
      const told = impact.find(({ journey }) => journey.route === route)!;
      return told.observed ? told.because : /error boundary/.test(told.because) && 'código';
    });
  };
  assert.deepEqual(seenAt('/'), [detail, 'código']);
  assert.deepEqual(seenAt('/produto/:id'), ['código', detail]);
});

test('without a repository, every screen tells the worst that was seen', () => {
  const lab = JSON.parse(readFileSync(join(demo, 'docs', 'laboratorio.json'), 'utf8')) as Record<
    string,
    Observation
  >;
  const recipes = atlas.recipes.map((recipe) => ({ ...recipe, observed: lab[recipe.id] }));
  // The cart also changes a number, and its screen has a reading of the code. None matters more than an empty page.
  for (const { because, observed } of impactOf({ ...atlas, recipes }, 'aurora-cart'))
    assert.deepEqual([observed, /A página inteira fica em branco\.$/.test(because)], [true, true], because);
});

test('an address is recognised as the screen that opens there', () => {
  for (const [route, url, expected = true] of [
    ['/produto/:id', '/produto/p1'],
    ['/produto/:id', '/#/produto/p1'],
    ['/produto/:id', '/produto', false],
    ['/produto/:id?', '/produto'],
    ['/:idioma?/ofertas', '/pt/ofertas'],
    ['/:idioma?/ofertas', '/ofertas'],
    ['/pedido/:id(\\\\d+)', '/pedido/7'],
    ['/promoção', '/promo%C3%A7%C3%A3o'],
    ['/arquivos/*', '/arquivos/a/b'],
    ['/', '/'],
    ['/', '/conta', false],
  ] as [string, string, boolean?][])
    assert.equal(isAt(route, url), expected, `${route} ${url}`);
});

test('the steps to add a microfrontend point to where the current ones do it', () => {
  const block = resolveBlock(atlas, 'newmodule');
  assert.ok(block?.type === 'table');
  const examples = block.rows.map(([, example]) => example);
  assert.match(examples[1]!, /3000.*3001.*3002/);
  assert.match(examples[2]!, /aurora-shell.*rspack\.config\.mjs:\d+/);
  assert.ok(!examples.includes('Nenhum exemplo encontrado'));
});

test('everyday words and endings do not change what a search finds', () => {
  const search = createSearch(atlas);
  const found = (query: string) => search(query, { limit: 5 }).map((result) => result.id);
  assert.ok(found('publicar').length);
  assert.deepEqual(found('como é que eu faço para publicar'), found('publicar'));
  assert.deepEqual(found('publicação'), found('publicar'));
  assert.ok(found('pedidos').some((id) => id.includes('order')));
});
