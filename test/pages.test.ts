import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { buildAtlas } from '../src/atlas.ts';
import { checkHealth } from '../src/check.ts';
import { factHash } from '../src/hash.ts';
import type { Atlas, Fact, Page } from '../src/model.ts';
import { basisOf, proofs } from '../src/pages/basis.ts';
import { parsePage, savePage, serializePage } from '../src/pages/store.ts';
import { createSearch } from '../src/search.ts';
import { UserError, Workspace } from '../src/workspace.ts';
import { folder, put, type Files } from './fixtures/repo.ts';

const REPO = 'loja/package.json';
/** A documentation folder next to its repositories. */
function open(files: Files, repos = ['loja']) {
  const root = folder({ [REPO]: { name: 'loja' }, ...files });
  put(root, {
    'docs/codelore.yml': `name: Loja\nrepos:\n${repos.map((id) => `  - path: ../${id}\n`).join('')}`,
  });
  const workspace = new Workspace(join(root, 'docs'));
  return { root, workspace, read: () => buildAtlas(workspace) };
}
const written = (id: string, body: string, rest: Partial<Page> = {}): Page => ({
  id,
  section: 'start',
  title: 'Página',
  summary: 'O que há aqui.',
  audience: ['dev'],
  body,
  author: 'agent',
  status: 'draft',
  basis: {},
  ...rest,
});
const find = (atlas: Atlas, id: string) => atlas.pages.find((page) => page.id === id)!;

test('a citation follows its lines, and tells apart lines that repeat', async () => {
  const code = 'inicio();\nreturn nada;\nmeio();\nreturn nada;\nfim();\n';
  const { root, workspace, read } = open({ 'loja/src/a.js': code });
  const save = async (page: Page) =>
    savePage(workspace, { ...page, basis: basisOf(page.body, proofs(workspace, await read()), []) });
  await save(written('a', 'Depois do meio. [[loja/source/src/a.js#L4]]'));
  await save(written('b', 'No começo. [[loja/source/src/a.js#L1]]'));

  put(root, { 'loja/src/a.js': `novo();\n${code}` });
  await save(written('c', 'O novo. [[loja/source/src/a.js#L1]]'));
  let atlas = await read();
  assert.match(find(atlas, 'a').body, /#L5\]\]/, 'the second one, not the first with the same text');
  assert.match(find(atlas, 'b').body, /#L2\]\]/);
  assert.match(find(atlas, 'c').body, /#L1\]\]/, 'the same address of another day is another line');
  const quote = (id: string) => atlas.facts.find((fact) => fact.id === id)?.evidence[0]!.quote;
  assert.deepEqual(
    [quote('loja/source/src/a.js#L1'), quote('loja/source/src/a.js#L2'), quote('loja/source/src/a.js#L5')],
    ['novo();', 'inicio();', 'return nada;'],
  );
  assert.deepEqual(checkHealth(atlas).stale, []);

  put(root, { 'loja/src/a.js': `novo();\n${code}`.replace('meio()', 'outro()') });
  atlas = await read();
  assert.deepEqual(
    checkHealth(atlas).stale.map(({ id }) => id),
    ['a'],
    'the line is still in the file, but nobody can tell which one it was',
  );
});

test('the same document committed again on another day is not a change', () => {
  const doc = (updatedAt: string, quote = '# Loja'): Fact => ({
    id: 'loja/doc/README.md',
    kind: 'doc',
    repo: 'loja',
    name: 'README.md',
    data: { answers: [], words: 2, broken: [], updatedAt },
    evidence: [{ file: 'README.md', line: 1, endLine: 1, quote }],
  });
  assert.equal(factHash(doc('2026-01-10')), factHash(doc('2026-06-20')));
  assert.notEqual(factHash(doc('2026-01-10')), factHash(doc('2026-01-10', '# Outra')));
});

test('a page tells who wrote it, who reviewed it and what was approved', async () => {
  const { workspace, read } = open({});
  const review = { runtime: 'teste', rounds: 0, claims: { supported: 1, partial: 0 } };
  const file = workspace.path('docs', 'a.md');
  savePage(workspace, written('a', 'Texto.', { review, approval: { by: 'Ana', at: '2026-12-01' } }));
  const saved = readFileSync(file, 'utf8');
  const now = async (text: string) => {
    writeFileSync(file, text);
    const { author, status, review, approval } = find(await read(), 'a');
    return [author, status, Boolean(review), approval?.by];
  };
  assert.deepEqual(await now(saved), ['agent', 'approved', true, 'Ana']);
  assert.deepEqual(await now(`\uFEFF${saved.replace(/\n/g, '\r\n')}`), ['agent', 'approved', true, 'Ana']);
  for (const [from, to] of [
    ['Texto.', 'Outro texto.'],
    ['title: Página', 'title: Outra'],
    ['summary: O que há aqui.', 'summary: Outra coisa.'],
  ] as const)
    assert.deepEqual(await now(saved.replace(from, to)), ['human', 'draft', false, undefined], to);

  assert.throws(() => parsePage('b.md', saved), UserError, 'one file cannot answer for another');
  assert.throws(() => parsePage('a.md', '---\ntitle: "x\n---\n'), UserError);
  assert.equal(parsePage('nova.md', '---\ntitle: Nova\n---\nOi.').id, 'nova');
  assert.equal(serializePage(parsePage('a.md', saved)), saved);
});

test('a citation nobody confirmed is a problem until somebody does', async () => {
  const { workspace, read } = open({ [REPO]: { name: 'loja', scripts: { start: 'vite' } } });
  workspace.write(
    workspace.path('docs', 'minha.md'),
    '---\ntitle: Minha\n---\n\nRode assim. [[loja/command/start]]\n',
  );
  const [problem] = checkHealth(await read()).broken;
  assert.match(problem!.problems.join(), /Ninguém confirmou.*approve minha/);
  const page = find(await read(), 'minha');
  savePage(workspace, { ...page, basis: basisOf(page.body, proofs(workspace, await read()), []) });
  assert.deepEqual(checkHealth(await read()).broken, []);
});

test('without any page written, the report says so instead of giving a grade', async () => {
  const { read } = open({ [REPO]: { name: 'loja' } });
  const { report } = checkHealth(await read());
  assert.match(report, /Páginas escritas: nenhuma/);
  assert.doesNotMatch(report, /0 de 0/);
});

test('screens, documents and defects with the same name keep separate addresses', async () => {
  const screen = (path: string) => `<Route path="${path}" element={<Tela />} />`;
  const { read } = open(
    {
      'loja/src/App.jsx': `const Tela = () => { fetch('/api/pedidos'); return <p data-testid="x">a</p>; };\nexport const App = () => <>${screen('/a-b')}${screen('/a/b')}</>;\n`,
      'loja/docs/uso-geral.md': '# Uso\n\nUm documento qualquer do time.\n',
      'loja/docs/uso_geral.md': '# Uso\n\nOutro documento qualquer do time.\n',
      'conta/package.json': { name: 'conta' },
      'conta/src/a.js': "export const ler = () => fetch('/api/pedidos');\n",
    },
    ['loja', 'conta'],
  );
  const atlas = await read();
  for (const [name, ids] of Object.entries({
    pages: atlas.pages.map(({ id }) => id),
    screens: atlas.journeys.map(({ page }) => page),
    recipes: atlas.recipes.map(({ id }) => id),
    titles: atlas.recipes.map(({ title }) => title),
  }))
    assert.equal(new Set(ids).size, ids.length, name);
  assert.ok(atlas.recipes.some(({ title }) => title.endsWith('(conta)')));
  assert.ok(atlas.journeys.every(({ page }) => find(atlas, page)));
  assert.ok(createSearch(atlas)('pedidos').length);
});

test('a result of the lab or of the exam counts only for what was measured', async () => {
  const { root, workspace, read } = open({
    'loja/src/a.js': "export const ler = () => fetch('/api/pedidos');\n",
  });
  const { recipes, repos } = await read();
  const [recipe] = recipes;
  const seen = { verdict: 'broke', detail: 'Tela em branco.', errors: [], url: '/', ranAt: '2026-12-01' };
  workspace.write(
    workspace.path('laboratorio.json'),
    JSON.stringify({ [recipe!.id]: { ...seen, mark: recipe!.mark, code: { loja: repos[0]!.code } } }),
  );
  put(root, { 'docs/perguntas.yml': '- question: Em que porta abre?\n  must: ["3100"]\n' });
  const { mark } = workspace.questions[0]!;
  const exam = { question: 'Em que porta abre?', mark, before: false, after: true };
  workspace.write(
    workspace.path('prova.json'),
    JSON.stringify({ ranAt: '2026-12-01', runtime: 'teste', questions: [exam] }),
  );
  let atlas = await read();
  assert.equal(atlas.recipes[0]!.observed?.verdict, 'broke');
  assert.equal(atlas.exam?.questions.length, 1);

  // The fix of a defect may be in code the analysis does not connect to it.
  put(root, { 'loja/README.md': '# Loja', 'loja/src/a.test.js': 'ler();' });
  assert.equal((await read()).recipes[0]!.caution, undefined);
  put(root, { 'loja/src/aviso.js': 'export const avisa = (falha) => alert(falha.message);\n' });
  atlas = await read();
  assert.equal(atlas.recipes[0]!.observed?.verdict, 'broke');
  assert.match(atlas.recipes[0]!.caution!, /^O código de loja mudou depois/);

  put(root, {
    'loja/src/a.js': "export const ler = () => fetch('/api/pedidos').catch(() => []);\n",
    'docs/perguntas.yml': '- question: Em que porta abre?\n  must: ["3100|porta"]\n',
  });
  atlas = await read();
  assert.equal(atlas.recipes[0]!.observed, undefined);
  assert.equal(atlas.recipes[0]!.outdated?.verdict, 'broke');
  assert.match(checkHealth(atlas).report, /antes da última mudança no código: 1 de/);
  assert.equal(atlas.exam?.questions.length, 0);
  for (const must of ['3100|', 'PORT || 3100', '*']) {
    put(root, { 'docs/perguntas.yml': `- question: Em que porta abre?\n  must: ["${must}"]\n` });
    assert.throws(() => workspace.questions, UserError, must);
  }
});
