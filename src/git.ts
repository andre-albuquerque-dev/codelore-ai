import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, rename, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';
import type { Knowledge } from './model.ts';
import { UserError } from './user-error.ts';

const run = promisify(execFile);
/** What git sets for its own hooks. Inside one, every command here would read that repository instead. */
const HOOK =
  /^GIT_(DIR|WORK_TREE|INDEX_FILE|PREFIX|COMMON_DIR|OBJECT_DIRECTORY|ALTERNATE_OBJECT_DIRECTORIES|GRAFT_FILE|SHALLOW_FILE)$/;

/** Read-only and offline. Both options close ways for the configuration of a repository to run a program. */
function start(root: string, args: string[], encoding: 'utf8' | 'buffer') {
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !HOOK.test(name)));
  return run(
    'git',
    ['-c', 'core.fsmonitor=false', '-c', 'log.showSignature=false', '-c', 'core.quotepath=false']
      .concat('-C', root)
      .concat(args),
    {
      encoding,
      maxBuffer: 1 << 29,
      windowsHide: true,
      // In a partial clone git would silently download what is missing. Nothing here may touch the network.
      env: { ...env, GIT_NO_LAZY_FETCH: '1', GIT_TERMINAL_PROMPT: '0', GIT_OPTIONAL_LOCKS: '0' },
    },
  );
}

/**
 * The only commands that use the network, with the access the person already has: Git Credential Manager or an SSH key.
 * CodeLore never sees a password. No file is unpacked, because only the commits are read, so nothing in the repository
 * gets to run.
 */
function remote(args: string[]) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !HOOK.test(name)));
  return run('git', ['-c', 'core.longpaths=true', ...args], {
    maxBuffer: 1 << 26,
    windowsHide: true,
    timeout: 30 * 60_000,
    env: { ...env, GIT_TERMINAL_PROMPT: '0', GIT_ALLOW_PROTOCOL: 'https:http:ssh' },
  }).catch((error: { code?: unknown; killed?: boolean; stderr?: string; message: string }) => {
    throw new UserError(whyRefused(error));
  });
}

function whyRefused({
  code,
  killed,
  stderr = '',
  message,
}: {
  code?: unknown;
  killed?: boolean;
  stderr?: string;
  message: string;
}): string {
  if (code === 'ENOENT') return 'The git program was not found. Install Git and try again.';
  if (killed) return 'It took more than 30 minutes, so the download stopped.';
  if (/could not resolve host|failed to connect|timed out|connection refused/i.test(stderr))
    return 'Could not reach the server. Check the address, the network and the VPN.';
  if (
    /not found|authentication failed|could not read (username|password)|permission denied|access denied|returned error: 40[134]|SAML/i.test(
      stderr,
    )
  )
    return 'Not found, or your Git sign-in cannot read it. Check that "git clone" works with this address in your terminal.';
  return (stderr || message).trim().split('\n').at(-1)!;
}

/** Downloads the history of the main branch. The folder only gets its name once it is complete. */
export async function download(url: string, folder: string): Promise<void> {
  const part = `${folder}.part`;
  await rm(part, { recursive: true, force: true, maxRetries: 3 });
  await mkdir(dirname(folder), { recursive: true });
  await remote(['clone', '--no-checkout', '--single-branch', '--no-tags', '--quiet', '--', url, part]);
  await rename(part, folder);
}

/** Moves a downloaded repository to the newest commit. */
export async function refresh(folder: string): Promise<void> {
  await remote(['-C', folder, 'fetch', '--no-tags', '--quiet', 'origin', 'HEAD']);
  await remote(['-C', folder, 'update-ref', 'HEAD', 'FETCH_HEAD']);
}

/** Undefined when the folder is not a repository or the command fails. */
export async function git(root: string, args: string[]): Promise<string | undefined> {
  if (!underGit(root)) return undefined;
  return start(root, args, 'utf8').then(
    ({ stdout }) => String(stdout),
    () => undefined,
  );
}

const underGit = (folder: string): boolean =>
  existsSync(join(folder, '.git')) || (dirname(folder) !== folder && underGit(dirname(folder)));

/** Stops with the reason git gave. Going on as if the folder had no git would read what it was told to ignore. */
export async function whyNot(root: string): Promise<void> {
  if (!underGit(root)) return;
  const reason = await start(root, ['rev-parse', '--git-dir'], 'utf8').then(
    () => 'There are no commits yet. CodeLore reads what has been committed.',
    (error: { code?: unknown; stderr?: string; message: string }) =>
      error.code === 'ENOENT' ? 'The git program was not found.' : error.stderr || error.message,
  );
  throw new UserError(`Could not read ${root} with git.\n${reason.trim()}`);
}

/**
 * The files of the last commit, by path. What is only on this machine stays out: work in progress, private notes and
 * ignored files. It also keeps every proof equal to what its link shows. Undefined when the folder is not under git.
 */
export async function committedFiles(
  root: string,
  wanted: (path: string, bytes: number) => boolean,
): Promise<Map<string, Buffer> | undefined> {
  const tree = await git(root, ['ls-tree', '-r', '-l', '-z', 'HEAD']);
  if (tree === undefined) return void (await whyNot(root));
  if (!tree)
    throw new UserError(`${root} is inside a git repository, but none of its files have been committed.`);
  // Links and submodules have another mode. Both would lead outside the repository.
  const entries = [...tree.matchAll(/100\d{3} blob ([0-9a-f]+) +(\d+)\t([^\0]+)\0/g)]
    .map(([, id, bytes, path]) => ({ id: id!, bytes: Number(bytes), path: path! }))
    .filter(({ path, bytes }) => wanted(path, bytes));
  const files = new Map<string, Buffer>();
  while (entries.length) {
    // In parts, so that a very large repository does not have to fit in one answer.
    let bytes = 0;
    const part = entries.splice(
      0,
      entries.findIndex((entry) => (bytes += entry.bytes) > 1 << 27) + 1 || Infinity,
    );
    const reading = start(root, ['cat-file', '--batch'], 'buffer');
    reading.child.stdin!.on('error', () => {}).end(part.map(({ id }) => `${id}\n`).join(''));
    const answer = (await reading).stdout as unknown as Buffer;
    let at = 0;
    for (const { path } of part) {
      const content = answer.indexOf(10, at) + 1;
      const size = / blob (\d+)$/.exec(answer.toString('latin1', at, content - 1))?.[1];
      at = content;
      // A partial clone does not have every file.
      if (size === undefined) continue;
      files.set(path, answer.subarray(content, content + Number(size)));
      at += Number(size) + 1;
    }
  }
  return files;
}

export async function headInfo(root: string) {
  const [head, remote, prefix] = await Promise.all([
    git(root, ['log', '-1', '--format=%H%x09%cI']),
    git(root, ['remote', 'get-url', 'origin']),
    git(root, ['rev-parse', '--show-prefix']),
  ]);
  const [commit, committedAt] = (head ?? '').trim().split('\t');
  return {
    commit: commit || undefined,
    committedAt,
    url: remote ? toWebUrl(remote.trim()) : undefined,
    folder: prefix?.trim() || undefined,
  };
}

/** `git@host:org/repo.git` and `https://user:token@host/org/repo.git` both become `https://host/org/repo`. */
export function toWebUrl(remote: string): string | undefined {
  // The host comes after the last `@`: a password typed in the address may have any character.
  const match =
    /^(?:https?|ssh|git):\/\/(?:.*@)?([\w.-]+)(?::\d+)?\/([^?#@]+)/.exec(remote) ??
    /^(?:[^@/\s]+@([\w.-]+):\/?|([\w.-]{2,}):(?![\\/]))([^?#@]+)$/.exec(remote);
  if (!match) return undefined;
  const path = match
    .at(-1)!
    .replace(/\/+$/, '')
    .replace(/\.git$/, '');
  return `https://${match[1] ?? match[2]}/${path}`;
}

interface Authorship {
  commits: number;
  created: boolean;
}
export interface History {
  /** file, then author key, then what that person did there. */
  files: Map<string, Map<string, Authorship>>;
  lastChange: Map<string, number>;
  lastSeen: Map<string, number>;
  /** Paths that a commit deleted or renamed. */
  gone: Set<string>;
  /** Newest first. */
  commits: { author: string; at: number; hash: string; subject: string; files: string[] }[];
}

export const isShallow = async (root: string) =>
  (await git(root, ['rev-parse', '--is-shallow-repository']))?.trim() === 'true';

/** Author keys live only in memory while the metrics are computed. They are never written to the atlas. */
export async function readHistory(root: string): Promise<History | undefined> {
  // A shallow clone gives every file to whoever made the last commits.
  if (await isShallow(root)) return undefined;
  // shortcut: the newest 20,000 commits, raise it if a repository is older and busier than that.
  const read = (renames: string) =>
    git(root, [
      'log',
      '--no-merges',
      '-n',
      '20000',
      renames,
      '--relative',
      '--name-status',
      '--format=%x00%aE%x09%at%x09%h%x09%s',
      '--',
      '.',
    ]);
  // Similar files are only comparable when their content is here. Identical ones can be matched by hash.
  const log = (await read('-M')) ?? (await read('-M100%'));
  if (!log) return undefined;
  const history: History = {
    files: new Map(),
    lastChange: new Map(),
    lastSeen: new Map(),
    gone: new Set(),
    commits: [],
  };
  const currentName = new Map<string, string>();
  for (const block of log.split('\0').slice(1)) {
    const [head = '', ...changes] = block.split('\n');
    const [email = '', seconds = '0', hash = '', ...subject] = head.split('\t');
    const author = email.toLowerCase();
    const at = Number(seconds) * 1000;
    for (const change of changes) if (/^[DR]/.test(change)) history.gone.add(change.split('\t')[1]!);
    if (author.includes('[bot]')) continue;
    const files: string[] = [];
    history.commits.push({ author, at, hash, subject: subject.join(' '), files });
    if (!history.lastSeen.has(author)) history.lastSeen.set(author, at);
    for (const change of changes) {
      const [status = '', first, second] = change.split('\t');
      if (!first) continue;
      const file = currentName.get(second ?? first) ?? second ?? first;
      // The log runs from newest to oldest, so an older name points to the name the file has today.
      if (second && status.startsWith('R')) currentName.set(first, file);
      files.push(file);
      if (!history.lastChange.has(file)) history.lastChange.set(file, at);
      const people = history.files.get(file) ?? new Map<string, Authorship>();
      const work = people.get(author) ?? { commits: 0, created: false };
      work.commits++;
      if (status === 'A') work.created = true;
      people.set(author, work);
      history.files.set(file, people);
    }
  }
  return history;
}

const YEAR = 365 * 24 * 3600 * 1000;

/**
 * Knowledge concentration by Degree of Authorship (Avelino et al., ICPC 2016, arXiv 1604.06766).
 * `lastSeen` must cover every scanned repository: someone who moved to another one has not left.
 */
export function measureKnowledge(
  history: History,
  sourceFiles: string[],
  lastSeen: Map<string, number>,
): Knowledge {
  const newest = Math.max(...lastSeen.values());
  const authorsOf = new Map<string, Set<string>>();
  for (const file of sourceFiles) {
    const people = history.files.get(file);
    if (!people) continue;
    const total = [...people.values()].reduce((sum, work) => sum + work.commits, 0);
    const scores = [...people].map(([author, { commits, created }]) => {
      const degree =
        3.293 + 1.098 * Number(created) + 0.164 * commits - 0.321 * Math.log(1 + total - commits);
      return { author, degree };
    });
    const top = Math.max(...scores.map((s) => s.degree));
    const authors = scores.filter((s) => s.degree >= 3.293 && s.degree / top > 0.75).map((s) => s.author);
    if (authors.length) authorsOf.set(file, new Set(authors));
  }
  const files = [...authorsOf.values()];
  const active = (author: string) => newest - (lastSeen.get(author) ?? 0) < YEAR;
  const recent = history.commits.filter((commit) => newest - commit.at < YEAR);
  const perPerson = Map.groupBy(recent, (commit) => commit.author);
  return {
    people: perPerson.size,
    truckFactor: truckFactor(files),
    orphanShare: files.length
      ? files.filter((authors) => ![...authors].some(active)).length / files.length
      : 0,
    topShare: recent.length
      ? Math.max(...[...perPerson.values()].map((own) => own.length)) / recent.length
      : 0,
    commitsLastYear: recent.length,
  };
}

/** People to remove, starting with whoever authors the most files, until fewer than half keep an author. */
export function truckFactor(files: Set<string>[]): number {
  let left = files.map((authors) => new Set(authors));
  let removed = 0;
  while (left.length && left.filter((authors) => authors.size).length / left.length >= 0.5) {
    const owned = new Map<string, number>();
    for (const authors of left) for (const author of authors) owned.set(author, (owned.get(author) ?? 0) + 1);
    const busiest = [...owned].sort((a, b) => b[1] - a[1])[0]![0];
    left = left.map((authors) => authors.difference(new Set([busiest])));
    removed++;
  }
  return removed;
}
