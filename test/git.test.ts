import assert from 'node:assert/strict';
import { test } from 'node:test';
import { join } from 'node:path';
import { readRepo } from '../src/files.ts';
import { headInfo, readHistory, toWebUrl, truckFactor } from '../src/git.ts';
import { UserError } from '../src/user-error.ts';
import { scanRepo } from '../src/scan/index.ts';
import { commit, folder, git, put } from './fixtures/repo.ts';

test('remote addresses lose credentials', () => {
  for (const remote of [
    'git@host.com:o/r.git',
    'https://user:token@host.com/o/r.git',
    'ssh://git@host.com:22/o/r',
    'https://user:p@ss/word@host.com/o/r.git',
    'https://host.com/o/r.git?private_token=abc',
  ])
    assert.equal(toWebUrl(remote), 'https://host.com/o/r');
  for (const place of [
    'C:\\repos\\r',
    'C:/repos/r',
    'file:///C:/repos/r.git',
    '/home/ana/r',
    '\\\\server\\r',
  ])
    assert.equal(toWebUrl(place), undefined, place);
});

test('only what was committed is read', async () => {
  const root = folder({ '.gitignore': 'private/\n', 'src/a.ts': 'one\n', 'app/b.ts': 'two\n' });
  commit(root);
  put(root, { 'private/notes.md': 'x', 'draft.md': 'x', 'src/a.ts': 'changed\n', '.env': 'X=1' });
  const read = async (folder: string) => Object.fromEntries((await readRepo(folder)).files);
  assert.deepEqual(await read(root), {
    '.gitignore': 'private/\n',
    'app/b.ts': 'two\n',
    'src/a.ts': 'one\n',
  });
  assert.deepEqual(await read(join(root, 'app')), { 'b.ts': 'two\n' });
  // Inside a hook, git tells every command to use the repository of the hook.
  process.env.GIT_DIR = join(folder({}), '.git');
  try {
    assert.deepEqual(await read(join(root, 'app')), { 'b.ts': 'two\n' });
  } finally {
    delete process.env.GIT_DIR;
  }
});

test('a repository git cannot read stops with the reason', async () => {
  const empty = folder({ 'a.ts': 'x' });
  git(empty, 'init', '-q');
  await assert.rejects(
    readRepo(empty),
    (error: Error) => error instanceof UserError && /commit/.test(error.message),
  );
  const outside = folder({ 'a.ts': 'x' });
  commit(outside);
  put(outside, { 'new/b.ts': 'x' });
  await assert.rejects(readRepo(join(outside, 'new')), /none of its files have been committed/);
});

test('a shallow clone has no history, and the configuration of a repository runs nothing', async () => {
  const root = folder({ 'a.ts': 'one' });
  commit(root);
  put(root, { 'a.ts': 'two' });
  commit(root);
  const clone = folder({});
  git(clone, 'clone', '-q', '--depth', '1', `file://${root.replaceAll('\\', '/')}`, '.');
  assert.equal(await readHistory(clone), undefined);
  assert.equal((await headInfo(clone)).url, undefined);
  git(root, 'config', 'log.showSignature', 'true');
  git(root, 'config', 'gpg.program', 'does-not-exist');
  assert.match((await headInfo(root)).commit!, /^[0-9a-f]{40}$/);
  assert.equal((await readHistory(root))!.commits.length, 2);
});

test('a folder that is not under git has no history', async () => {
  const root = folder({ 'a.ts': '' });
  assert.equal(await readHistory(root), undefined);
  assert.equal((await headInfo(root)).commit, undefined);
});

test('truck factor', () => {
  assert.equal(truckFactor([new Set(['a']), new Set(['a']), new Set(['b'])]), 1);
});

test('a document that points to a deleted file is found in the history', async () => {
  const root = folder({ 'src/old.ts': 'one', 'README.md': 'See `src/old.ts` and `src/never.ts`.\n' });
  commit(root);
  git(root, 'rm', '-q', 'src/old.ts');
  commit(root, 'feat: drop it');
  const { facts } = await scanRepo({ root, id: 'app' });
  assert.deepEqual(facts.find((fact) => fact.kind === 'doc')?.data, {
    ...(facts.find((fact) => fact.kind === 'doc')?.data as object),
    broken: ['src/old.ts'],
  });
  const [newest] = (await readHistory(root))!.commits;
  assert.deepEqual([newest!.subject, newest!.files], ['feat: drop it', ['src/old.ts']]);
});
