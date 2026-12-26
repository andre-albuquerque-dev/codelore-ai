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
    'notas/ideias.md': 'x',
    'docs/package.json': pkg(),
  });
  const docs = join(root, 'docs');
  writeFileSync(join(docs, '.gitignore'), 'meu\n');
  const created = createWorkspace(docs, 'Loja', [root]);

  const { config } = new Workspace(docs);
  assert.deepEqual(config.repos.map((repo) => repo.path).sort(), ['../api', '../shell']);
  assert.ok(!created.includes('.gitignore'));
  assert.equal(readFileSync(join(docs, '.gitignore'), 'utf8'), 'meu\n');
  assert.ok(existsSync(join(docs, 'AGENTS.md')));
  assert.deepEqual(createWorkspace(docs, 'Outra', [root]), []);
  assert.throws(() => createWorkspace(docs, 'Loja', [join(root, 'nada')]), UserError);
});

test('documentation inside the repository it describes does not read itself nor enter git unfinished', async () => {
  const root = folder({
    'package.json': pkg(),
    'README.md': '# Loja\n\nLoja.\n',
    '.github/CODEOWNERS': '* maria.souza@loja.example @loja/compra\n',
    'documentacao/.gitignore': 'node_modules/\n',
  });
  const docs = join(root, 'documentacao');
  createWorkspace(docs, 'Loja', [root]);
  put(docs, {
    'docs/rodar.md': '---\ntitle: Rodar\n---\n\n## Como instalar\n\nRode npm install e depois npm start.\n',
  });
  commit(root);
  const workspace = new Workspace(docs);
  const atlas = await buildAtlas(workspace);
  assert.deepEqual(
    atlas.pages.filter(({ section }) => section === 'library').map(({ title }) => title),
    ['Loja'],
  );
  assert.notEqual(Object.values(atlas.coverage)[0]!.setup.by, 'docs');
  assert.doesNotMatch(JSON.stringify(atlas), /maria\.souza/);
  assert.match(JSON.stringify(atlas), /\*\*\*@loja\.example/);

  workspace.write(workspace.cache('atlas.json'), '{}');
  assert.equal(git(root, 'status', '--porcelain', '--untracked-files=all'), '');

  assert.throws(() => createWorkspace(root, 'Loja', [root]), /raiz do repositório/);
  put(root, { 'codelore.yml': 'name: Loja\nrepos:\n  - path: .\n' });
  assert.throws(() => new Workspace(root), /raiz do repositório/);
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
  assert.match(said('name: Loja\nrepos:\n\t- path: x\n'), /linha 3, .*tabulação[^]*- path: x/);
  assert.match(said('name: Loja: a melhor\n'), /linha 1, há dois-pontos/);
  assert.match(said('name: Loja\nrepos:\n  - path: ../a\n    title Menu\n'), /linha 4, falta o dois-pontos/);
  assert.match(
    said('name: Loja\nrepos:\n  - path: ../a\n     title: Menu\n'),
    /linha 4, os espaços[^]*title: Menu/,
  );
  assert.match(said('name: "Loja\nrepos: []\n'), /falta fechar as aspas\.$/);
  assert.match(said('name: Loja\nrepos: x\n'), /esperava[^]*→ em repos/);

  const cli = join(import.meta.dirname, '..', 'src', 'cli.ts');
  const { status, stderr } = spawnSync(process.execPath, [cli, 'scan', '--nmae', 'x'], { encoding: 'utf8' });
  assert.deepEqual([status, stderr], [1, 'Não conheço a opção "--nmae". Veja: codelore --help\n']);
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
    'docs/leia.md': '',
  });
  const docs = join(root, 'docs');
  createWorkspace(docs, 'Loja', [join(root, 'shell'), join(root, 'cart')]);
  const order = startOrder(await buildAtlas(new Workspace(docs)));
  assert.deepEqual(
    order.map(({ repo, install, command }) => [repo, install, command]),
    [
      ['cart', 'yarn install', 'yarn run start'],
      ['shell', 'pnpm install', 'pnpm run start'],
    ],
  );
});
