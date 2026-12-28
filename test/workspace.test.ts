import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { buildAtlas } from '../src/atlas.ts';
import { startOrder } from '../src/pages/blocks.ts';
import { createWorkspace, UserError, Workspace } from '../src/workspace.ts';
import { commit, folder, git, pkg, put, type Files } from './fixtures/repo.ts';

const within = (name: string, files: Files) =>
  Object.fromEntries(Object.entries(files).map(([path, content]) => [`${name}/${path}`, content]));

test('init accepts a folder full of repositories and never overwrites a file', () => {
  const root = folder({
    ...within('shell', { 'package.json': pkg() }),
    ...within('api', { '.git/HEAD': 'ref: refs/heads/main' }),
    'notes/ideas.md': 'x',
    'docs/package.json': pkg(),
  });
  const docs = join(root, 'docs');
  writeFileSync(join(docs, '.gitignore'), 'mine\n');
  const created = createWorkspace(docs, 'Store', [root]);

  const { config } = new Workspace(docs);
  assert.deepEqual(config.repos.map((repo) => repo.path).sort(), ['../api', '../shell']);
  assert.ok(!created.includes('.gitignore'));
  assert.equal(readFileSync(join(docs, '.gitignore'), 'utf8'), 'mine\n');
  assert.ok(existsSync(join(docs, 'AGENTS.md')));
  assert.deepEqual(createWorkspace(docs, 'Other', [root]), []);
  assert.throws(() => createWorkspace(docs, 'Store', [join(root, 'nothing')]), UserError);
});

test('documentation inside the repository it describes does not read itself nor enter git unfinished', async () => {
  const root = folder({
    'package.json': pkg(),
    'README.md': '# Store\n\nStore.\n',
    '.github/CODEOWNERS': '* maria.souza@store.example @store/checkout\n',
    'documentation/.gitignore': 'node_modules/\n',
  });
  const docs = join(root, 'documentation');
  createWorkspace(docs, 'Store', [root]);
  put(docs, {
    'docs/run.md': '---\ntitle: Run\n---\n\n## How to install\n\nRun npm install and then npm start.\n',
  });
  commit(root);
  const workspace = new Workspace(docs);
  const atlas = await buildAtlas(workspace);
  assert.deepEqual(
    atlas.pages.filter(({ section }) => section === 'library').map(({ title }) => title),
    ['Store'],
  );
  assert.notEqual(Object.values(atlas.coverage)[0]!.setup.by, 'docs');
  assert.doesNotMatch(JSON.stringify(atlas), /maria\.souza/);
  assert.match(JSON.stringify(atlas), /\*\*\*@store\.example/);

  workspace.write(workspace.cache('atlas.json'), '{}');
  assert.equal(git(root, 'status', '--porcelain', '--untracked-files=all'), '');

  assert.throws(() => createWorkspace(root, 'Store', [root]), /root of the repository/);
  put(root, { 'codelore.yml': 'name: Store\nrepos:\n  - path: .\n' });
  assert.throws(() => new Workspace(root), /root of the repository/);
});

test('a mistake in a file or in a command is told in one line that says where it is', () => {
  const said = (config: string) => {
    try {
      new Workspace(folder({ 'codelore.yml': config }));
    } catch (error) {
      assert.ok(error instanceof UserError);
      return error.message;
    }
    return '';
  };
  assert.match(said('name: Store\nrepos:\n\t- path: x\n'), /line 3, .*tab\. Use spaces[^]*- path: x/);
  assert.match(said('name: Store: the best\n'), /line 1, there is a colon/);
  assert.match(
    said('name: Store\nrepos:\n  - path: ../a\n    title Menu\n'),
    /line 4, the colon after the field name is missing/,
  );
  assert.match(
    said('name: Store\nrepos:\n  - path: ../a\n     title: Menu\n'),
    /line 4, the indentation[^]*title: Menu/,
  );
  assert.match(said('name: "Store\nrepos: []\n'), /a closing quote is missing\.$/);
  assert.match(said('name: Store\nrepos: x\n'), /expected[^]*→ at repos/);

  const cli = join(import.meta.dirname, '..', 'src', 'cli.ts');
  const { status, stderr } = spawnSync(process.execPath, [cli, 'scan', '--nmae', 'x'], { encoding: 'utf8' });
  assert.deepEqual([status, stderr], [1, 'Unknown option "--nmae". See: codelore --help\n']);
});

test('each project starts with its own package manager, providers first', async () => {
  const start = { scripts: { start: 'webpack serve' } };
  const root = folder({
    ...within('shell', {
      'package.json': pkg([], start),
      'pnpm-lock.yaml': '',
      'webpack.config.js': `module.exports = { name: 'shell', remotes: { cart: 'cart@http://x/e.js' } };`,
      'src/App.jsx': `const Cart = lazy(() => import('cart/Cart'));\nexport const App = () => <Cart />;`,
    }),
    ...within('cart', {
      'package.json': pkg([], start),
      'yarn.lock': '',
      'webpack.config.js': `module.exports = { name: 'cart', exposes: { './Cart': './src/Cart' } };`,
    }),
    'docs/readme.md': '',
  });
  const docs = join(root, 'docs');
  createWorkspace(docs, 'Store', [join(root, 'shell'), join(root, 'cart')]);
  const order = startOrder(await buildAtlas(new Workspace(docs)));
  assert.deepEqual(
    order.map(({ repo, install, command }) => [repo, install, command]),
    [
      ['cart', 'yarn install', 'yarn run start'],
      ['shell', 'pnpm install', 'pnpm run start'],
    ],
  );
});
