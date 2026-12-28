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

const REPO = 'store/package.json';
/** A documentation folder next to its repositories. */
function open(files: Files, repos = ['store']) {
  const root = folder({ [REPO]: { name: 'store' }, ...files });
  put(root, {
    'docs/codelore.yml': `name: Store\nrepos:\n${repos.map((id) => `  - path: ../${id}\n`).join('')}`,
  });
  const workspace = new Workspace(join(root, 'docs'));
  return { root, workspace, read: () => buildAtlas(workspace) };
}
const written = (id: string, body: string, rest: Partial<Page> = {}): Page => ({
  id,
  section: 'start',
  title: 'Page',
  summary: 'What is here.',
  audience: ['dev'],
  body,
  author: 'agent',
  status: 'draft',
  basis: {},
  ...rest,
});
const find = (atlas: Atlas, id: string) => atlas.pages.find((page) => page.id === id)!;

test('a citation follows its lines, and tells apart lines that repeat', async () => {
  const code = 'start();\nreturn nothing;\nmiddle();\nreturn nothing;\nend();\n';
  const { root, workspace, read } = open({ 'store/src/a.js': code });
  const save = async (page: Page) =>
    savePage(workspace, { ...page, basis: basisOf(page.body, proofs(workspace, await read()), []) });
  await save(written('a', 'After the middle. [[store/source/src/a.js#L4]]'));
  await save(written('b', 'At the beginning. [[store/source/src/a.js#L1]]'));

  put(root, { 'store/src/a.js': `added();\n${code}` });
  await save(written('c', 'The new one. [[store/source/src/a.js#L1]]'));
  let atlas = await read();
  assert.match(find(atlas, 'a').body, /#L5\]\]/, 'the second one, not the first with the same text');
  assert.match(find(atlas, 'b').body, /#L2\]\]/);
  assert.match(find(atlas, 'c').body, /#L1\]\]/, 'the same address of another day is another line');
  const quote = (id: string) => atlas.facts.find((fact) => fact.id === id)?.evidence[0]!.quote;
  assert.deepEqual(
    [quote('store/source/src/a.js#L1'), quote('store/source/src/a.js#L2'), quote('store/source/src/a.js#L5')],
    ['added();', 'start();', 'return nothing;'],
  );
  assert.deepEqual(checkHealth(atlas).stale, []);

  put(root, { 'store/src/a.js': `added();\n${code}`.replace('middle()', 'other()') });
  atlas = await read();
  assert.deepEqual(
    checkHealth(atlas).stale.map(({ id }) => id),
    ['a'],
    'the line is still in the file, but nobody can tell which one it was',
  );
});

test('the same document committed again on another day is not a change', () => {
  const doc = (updatedAt: string, quote = '# Store'): Fact => ({
    id: 'store/doc/README.md',
    kind: 'doc',
    repo: 'store',
    name: 'README.md',
    data: { answers: [], words: 2, broken: [], updatedAt },
    evidence: [{ file: 'README.md', line: 1, endLine: 1, quote }],
  });
  assert.equal(factHash(doc('2026-01-10')), factHash(doc('2026-06-20')));
  assert.notEqual(factHash(doc('2026-01-10')), factHash(doc('2026-01-10', '# Other')));
});

test('a page tells who wrote it, who reviewed it and what was approved', async () => {
  const { workspace, read } = open({});
  const review = { runtime: 'test', rounds: 0, claims: { supported: 1, partial: 0 } };
  const file = workspace.path('docs', 'a.md');
  savePage(workspace, written('a', 'Text.', { review, approval: { by: 'Ana', at: '2026-12-01' } }));
  const saved = readFileSync(file, 'utf8');
  const now = async (text: string) => {
    writeFileSync(file, text);
    const { author, status, review, approval } = find(await read(), 'a');
    return [author, status, Boolean(review), approval?.by];
  };
  assert.deepEqual(await now(saved), ['agent', 'approved', true, 'Ana']);
  assert.deepEqual(await now(`\uFEFF${saved.replace(/\n/g, '\r\n')}`), ['agent', 'approved', true, 'Ana']);
  for (const [from, to] of [
    ['Text.', 'Other text.'],
    ['title: Page', 'title: Other'],
    ['summary: What is here.', 'summary: Something else.'],
  ] as const)
    assert.deepEqual(await now(saved.replace(from, to)), ['human', 'draft', false, undefined], to);

  assert.throws(() => parsePage('b.md', saved), UserError, 'one file cannot answer for another');
  assert.throws(() => parsePage('a.md', '---\ntitle: "x\n---\n'), UserError);
  assert.equal(parsePage('new.md', '---\ntitle: New\n---\nHi.').id, 'new');
  assert.equal(serializePage(parsePage('a.md', saved)), saved);
});

test('a citation nobody confirmed is a problem until somebody does', async () => {
  const { workspace, read } = open({ [REPO]: { name: 'store', scripts: { start: 'vite' } } });
  workspace.write(
    workspace.path('docs', 'mine.md'),
    '---\ntitle: Mine\n---\n\nRun it like this. [[store/command/start]]\n',
  );
  const [problem] = checkHealth(await read()).broken;
  assert.match(problem!.problems.join(), /Nobody confirmed.*approve mine/);
  const page = find(await read(), 'mine');
  savePage(workspace, { ...page, basis: basisOf(page.body, proofs(workspace, await read()), []) });
  assert.deepEqual(checkHealth(await read()).broken, []);
});

test('without any page written, the report says so instead of giving a grade', async () => {
  const { read } = open({ [REPO]: { name: 'store' } });
  const { report } = checkHealth(await read());
  assert.match(report, /Written pages: none/);
  assert.doesNotMatch(report, /0 of 0/);
});

test('screens, documents and defects with the same name keep separate addresses', async () => {
  const screen = (path: string) => `<Route path="${path}" element={<Screen />} />`;
  const { read } = open(
    {
      'store/src/App.jsx': `const Screen = () => { fetch('/api/orders'); return <p data-testid="x">a</p>; };\nexport const App = () => <>${screen('/a-b')}${screen('/a/b')}</>;\n`,
      'store/docs/general-use.md': '# Use\n\nSome document of the team.\n',
      'store/docs/general_use.md': '# Use\n\nAnother document of the team.\n',
      'account/package.json': { name: 'account' },
      'account/src/a.js': "export const load = () => fetch('/api/orders');\n",
    },
    ['store', 'account'],
  );
  const atlas = await read();
  for (const [name, ids] of Object.entries({
    pages: atlas.pages.map(({ id }) => id),
    screens: atlas.journeys.map(({ page }) => page),
    recipes: atlas.recipes.map(({ id }) => id),
    titles: atlas.recipes.map(({ title }) => title),
  }))
    assert.equal(new Set(ids).size, ids.length, name);
  assert.ok(atlas.recipes.some(({ title }) => title.endsWith('(account)')));
  assert.ok(atlas.journeys.every(({ page }) => find(atlas, page)));
  assert.ok(createSearch(atlas)('orders').length);
});

test('a result of the lab or of the exam counts only for what was measured', async () => {
  const { root, workspace, read } = open({
    'store/src/a.js': "export const load = () => fetch('/api/orders');\n",
  });
  const { recipes, repos } = await read();
  const [recipe] = recipes;
  const seen = { verdict: 'broke', detail: 'Blank screen.', errors: [], url: '/', ranAt: '2026-12-01' };
  workspace.write(
    workspace.path('lab.json'),
    JSON.stringify({ [recipe!.id]: { ...seen, mark: recipe!.mark, code: { store: repos[0]!.code } } }),
  );
  put(root, { 'docs/questions.yml': '- question: What port does it open on?\n  must: ["3100"]\n' });
  const { mark } = workspace.questions[0]!;
  const exam = { question: 'What port does it open on?', mark, before: false, after: true };
  workspace.write(
    workspace.path('exam.json'),
    JSON.stringify({ ranAt: '2026-12-01', runtime: 'test', questions: [exam] }),
  );
  let atlas = await read();
  assert.equal(atlas.recipes[0]!.observed?.verdict, 'broke');
  assert.equal(atlas.exam?.questions.length, 1);

  // The fix of a defect may be in code the analysis does not connect to it.
  put(root, { 'store/README.md': '# Store', 'store/src/a.test.js': 'load();' });
  assert.equal((await read()).recipes[0]!.caution, undefined);
  put(root, { 'store/src/notice.js': 'export const notify = (failure) => alert(failure.message);\n' });
  atlas = await read();
  assert.equal(atlas.recipes[0]!.observed?.verdict, 'broke');
  assert.match(atlas.recipes[0]!.caution!, /^The code of store changed after/);

  put(root, {
    'store/src/a.js': "export const load = () => fetch('/api/orders').catch(() => []);\n",
    'docs/questions.yml': '- question: What port does it open on?\n  must: ["3100|port"]\n',
  });
  atlas = await read();
  assert.equal(atlas.recipes[0]!.observed, undefined);
  assert.equal(atlas.recipes[0]!.outdated?.verdict, 'broke');
  assert.match(checkHealth(atlas).report, /before the last code change: 1 of/);
  assert.equal(atlas.exam?.questions.length, 0);
  for (const must of ['3100|', 'PORT || 3100', '*']) {
    put(root, { 'docs/questions.yml': `- question: What port does it open on?\n  must: ["${must}"]\n` });
    assert.throws(() => workspace.questions, UserError, must);
  }
});
