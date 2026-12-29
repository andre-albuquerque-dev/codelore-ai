import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { startApp } from '../src/app.ts';
import { addressOf, connect, disconnect } from '../src/connect.ts';
import type { AppState } from '../src/model.ts';
import { UserError, Workspace } from '../src/workspace.ts';
import { commit, folder, git, pkg, put } from './fixtures/repo.ts';

const remotes = folder({
  'team/web/package.json': pkg(),
  'team/api/package.json': pkg(),
  'other/web/package.json': pkg(),
});
/** What a git server needs to be read over plain HTTP. */
const publish = (name: string) => {
  commit(join(remotes, name));
  git(join(remotes, name), 'update-server-info');
};
const server = createServer((request, response) => {
  const [, owner, name, rest] = /^\/([^/]+)\/([^/]+?)(?:\.git)?\/(.*?)(?:\?.*)?$/.exec(request.url!) ?? [];
  const file = join(remotes, `${owner}/${name}/.git/${rest}`);
  if (rest && existsSync(file)) response.end(readFileSync(file));
  else response.writeHead(404).end();
});
let host = '';
before(async () => {
  ['team/web', 'team/api', 'other/web'].forEach(publish);
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  host = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
});
after(() => server.close());

test('the address people paste becomes the one git downloads from', () => {
  for (const [text, expected] of [
    ['https://github.com/team/web', 'https://github.com/team/web'],
    [' github.com/team/web/ ', 'https://github.com/team/web'],
    ['https://github.com/team/web/tree/main/src', 'https://github.com/team/web'],
    ['https://github.com/team/web/pull/12/files?w=1#diff', 'https://github.com/team/web'],
    ['https://git.company.example/group/sub/web/-/tree/main', 'https://git.company.example/group/sub/web'],
    ['https://dev.azure.com/org/project/_git/web', 'https://dev.azure.com/org/project/_git/web'],
    ['git@github.com:team/web.git', 'git@github.com:team/web.git'],
    ['ssh://git@git.company.example:7999/team/web.git', 'ssh://git@git.company.example:7999/team/web.git'],
    ['C:\\projects\\web', undefined],
    ['../web', undefined],
    ['web', undefined],
  ] as [string, string | undefined][])
    assert.equal(addressOf(text), expected, text);

  for (const text of [
    'ext::sh -c whoami://x',
    'ext://x/y/z',
    'file:///etc/passwd',
    'https://user:token@github.com/team/web',
    'https://token@github.com/team/web',
    'https://github.com/team',
  ]) {
    let address: string | undefined;
    try {
      address = addressOf(text);
    } catch (error) {
      assert.ok(error instanceof UserError, text);
      assert.ok(!error.message.includes('token@'), 'a password is not repeated');
    }
    assert.equal(address, undefined, text);
  }
});

test('repositories come by address or folder, and one that fails does not stop the others', async () => {
  const root = join(folder({}), 'docs');
  const local = folder({ 'package.json': pkg() });
  commit(local);
  const sources = [`${host}/team/web`, `${host}/other/web`, `${host}/team/missing`, local, 'no-such-folder'];
  const results = await connect(root, sources, { name: 'Product' });
  assert.deepEqual(
    results
      .filter(({ problem }) => problem)
      .map(({ source }) => source)
      .sort(),
    [sources[2], sources[4]].sort(),
  );

  const file = join(root, 'codelore.yml');
  writeFileSync(file, readFileSync(file, 'utf8').replace('repos:', '# ours\nrepos:'));
  const paths = () => new Workspace(root).config.repos.map(({ path }) => path);
  assert.equal(paths().length, 3);
  assert.ok(paths().includes('repos/web') && paths().some((path) => /repos\/.+-web$/.test(path)));
  assert.equal(readFileSync(join(root, 'repos/.gitignore'), 'utf8'), '*\n');
  assert.ok(!existsSync(join(root, 'repos/web/package.json')), 'no file of the repository is unpacked');

  // The same one again, by another of its addresses, is not a second repository.
  await connect(root, [`${host}/team/web.git`, local]);
  assert.equal(paths().length, 3);
  await disconnect(root, 'repos/web');
  assert.ok(!existsSync(join(root, 'repos/web')) && existsSync(local));
  assert.equal(paths().length, 2);
  assert.match(readFileSync(file, 'utf8'), /# ours/);
});

test('connecting again brings the new commits', async () => {
  const root = join(folder({}), 'docs');
  await connect(root, [`${host}/team/api`]);
  put(join(remotes, 'team/api'), { 'new.js': 'x' });
  publish('team/api');
  await connect(root, []);
  assert.match(git(join(root, 'repos/api'), 'ls-tree', '--name-only', 'HEAD'), /new\.js/);
});

test('the screen reads repositories, and answers only to itself', async (t) => {
  const root = join(folder({}), 'docs');
  const { address, close } = await startApp(root, { port: 0 });
  t.after(close);
  const post = (path: string, body: object, headers: Record<string, string> = {}) =>
    fetch(address + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
    });
  const sources = `${host}/team/web\n${host}/team/missing`;

  assert.equal((await post('/connect', { sources }, { origin: 'https://evil.example' })).status, 403);
  assert.equal((await post('/connect', { sources }, { 'content-type': 'text/plain' })).status, 415);
  assert.equal((await post('/connect', { sources: ' ' })).status, 400);
  assert.equal((await fetch(`${address}/documentation`)).status, 404);
  assert.match(await (await fetch(address)).text(), /connect-src 'self'/);

  assert.equal((await post('/connect', { sources, name: 'Product' })).status, 202);
  assert.equal((await post('/update', {})).status, 400, 'one request at a time');
  const settled = async () => {
    for (;;) {
      await new Promise((next) => setTimeout(next, 100));
      const now = (await (await fetch(`${address}/state`)).json()) as AppState;
      if (!now.busy) return now;
    }
  };
  let state = await settled();
  assert.equal(state.error, null);
  assert.deepEqual(
    [state.name, state.repos.map(({ name }) => name), state.problems.length, state.found?.repos],
    ['Product', ['web'], 1, 1],
  );
  assert.match(await (await fetch(`${address}/documentation`)).text(), /Product: product documentation/);

  const sendFile = (name: string, body: string, type = 'application/octet-stream') =>
    fetch(`${address}/files/${encodeURIComponent(name)}`, {
      method: 'POST',
      headers: { 'content-type': type },
      body,
    });
  assert.equal((await sendFile('a.txt', 'x', 'text/plain')).status, 415);
  assert.equal((await sendFile(' ', 'x')).status, 400);
  const spoken = `WEBVTT\n\n00:00:01.000 --> 00:00:04.000\n<v Ana Souza>Vamos planejar a sprint. O carrinho vai mostrar o frete.</v>\n\n00:00:05.000 --> 00:00:08.000\n<v Rui Lima>Combinado, entra nesta sprint.</v>\n`;
  assert.equal((await sendFile('..\\..\\Planejamento 2026-12-10.vtt', spoken)).status, 200);
  assert.equal((await sendFile('photo.png', 'x')).status, 200);
  assert.equal((await post('/files', {})).status, 202);
  state = await settled();
  assert.deepEqual(
    state.problems.map(({ source }) => source),
    ['photo.png'],
  );
  assert.deepEqual(
    state.found?.material.map(({ kind, date }) => [kind, date]),
    [['meeting', '2026-12-10']],
  );
  const [saved] = readdirSync(join(root, 'material')).filter((file) => file.endsWith('.md'));
  const text = readFileSync(join(root, 'material', saved!), 'utf8');
  assert.match(text, /O carrinho vai mostrar o frete/);
  assert.doesNotMatch(text, /Ana|Souza|Rui/);
});
