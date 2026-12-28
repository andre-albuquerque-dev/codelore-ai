import { existsSync, readFileSync } from 'node:fs';
import { rm, writeFile, mkdir } from 'node:fs/promises';
import { basename, isAbsolute, join, relative, resolve } from 'node:path';
import { parseDocument, type YAMLSeq } from 'yaml';
import { download, refresh, toWebUrl } from './git.ts';
import type { Connected } from './model.ts';
import { pool } from './pool.ts';
import { UserError } from './user-error.ts';
import { createWorkspace, reposIn, sharedRoot } from './workspace.ts';

interface Entry {
  path: string;
  url?: string;
}

/** The pages of GitHub, GitLab, Bitbucket and Azure that people copy from the address bar. */
const INSIDE =
  /\/(?:-\/.*|(?:tree|blob|commits?|pulls?|issues|actions|wiki|releases|branches|settings|src)(?:\/.*)?)$/;

/** The address to download from, or undefined when the text is a folder on this machine. */
export function addressOf(text: string): string | undefined {
  const source = text.trim();
  if (/^[a-z]:[\\/]|^[\\/.~]/i.test(source)) return undefined;
  const scheme = /^([a-z][\w+.-]*):\/\//i.exec(source)?.[1]?.toLowerCase();
  const scp = !scheme && /^[\w.-]+@[\w.-]+:[^-]/.test(source);
  const bare = !scheme && !scp && /^[\w-]+(\.[\w-]+)+(:\d+)?\/[^\s\\]+$/.test(source);
  if (!scheme && !scp && !bare) return undefined;
  if (scheme && !['https', 'http', 'ssh'].includes(scheme))
    throw new UserError('Use an address that starts with https:// or git@.');
  if (scp) return source;
  let url: URL;
  try {
    url = new URL(bare ? `https://${source}` : source);
  } catch {
    throw new UserError('This is not a valid address.');
  }
  // It would end up in codelore.yml and in git.
  if (url.password || (url.username && scheme !== 'ssh'))
    throw new UserError(
      'Take the user name, token or password out of the address. CodeLore uses the Git sign-in of this machine.',
    );
  const [, owner, ...rest] = url.pathname.replace(/\/+$/, '').split('/');
  if (!owner || !rest.length)
    throw new UserError('This is not the address of a repository. It needs the owner and the name.');
  const [name, ...page] = rest;
  const path = `/${owner}/${name}${`/${page.join('/')}`.replace(/\/$/, '').replace(INSIDE, '')}`;
  return `${url.protocol}//${url.username ? `${url.username}@` : ''}${url.host}${path}`;
}

/** The same repository by any of its addresses. */
const same = (url: string) => (toWebUrl(url) ?? url).toLowerCase();
/** `owner/name`, or only the last part that fits a folder. */
const parts = (url: string) =>
  same(url)
    .split('/')
    .slice(3)
    .map((part) => decodeURIComponent(part).replace(/[^\w.-]+/g, '-'))
    .filter((part) => /\w/.test(part));

function entriesOf(root: string): Entry[] {
  const file = join(root, 'codelore.yml');
  if (!existsSync(file)) return [];
  const { repos } = (parseDocument(readFileSync(file, 'utf8')).toJS() ?? {}) as { repos?: unknown };
  return Array.isArray(repos) ? repos.filter((repo) => typeof repo?.path === 'string') : [];
}

/** Changes the list in codelore.yml and keeps the rest of the file, comments included. */
async function editRepos(root: string, change: (repos: YAMLSeq, entries: Entry[]) => void) {
  const file = join(root, 'codelore.yml');
  const document = parseDocument(readFileSync(file, 'utf8'));
  if (document.errors.length)
    throw new UserError(`codelore.yml has an error: ${document.errors[0]!.message}`);
  change(document.get('repos') as YAMLSeq, entriesOf(root));
  await writeFile(file, document.toString({ lineWidth: 0 }));
}

/**
 * Adds repositories by address or folder, and brings the ones already downloaded to their newest commit. One that
 * fails does not stop the others.
 */
export async function connect(
  root: string,
  sources: string[],
  { name, onRepo = () => {} }: { name?: string; onRepo?: (source: string, step: string) => void } = {},
): Promise<Connected[]> {
  const known = entriesOf(root);
  const fresh: Entry[] = [];
  const results: Connected[] = [];
  const downloads: { url: string; folder: string; entry?: Entry; source: string }[] = [];

  for (const entry of known)
    if (entry.url)
      downloads.push({ source: entry.url, url: entry.url, folder: resolve(root, entry.path), entry });

  for (const source of new Set(sources.map((text) => text.trim()).filter(Boolean))) {
    try {
      const url = addressOf(source);
      if (url) {
        if (downloads.some((one) => same(one.url) === same(url))) continue;
        const names = parts(url);
        const taken = (id: string) =>
          existsSync(join(root, 'repos', id)) ||
          [
            ...known.map(({ path }) => basename(path)),
            ...downloads.map(({ folder }) => basename(folder)),
          ].some((other) => other.toLowerCase() === id);
        const id = [names.at(-1)!, names.join('-')].find((one) => !taken(one));
        if (!id) throw new UserError(`There is already a folder for it in ${join(root, 'repos')}.`);
        downloads.push({ source, url, folder: join(root, 'repos', id) });
      } else {
        for (const folder of reposIn(source, root)) {
          if (folder === resolve(root)) throw sharedRoot(folder);
          if (known.concat(fresh).some(({ path }) => resolve(root, path) === folder)) continue;
          fresh.push({ path: relative(root, folder).replaceAll('\\', '/') });
        }
        results.push({ source });
      }
    } catch (error) {
      if (!(error instanceof UserError)) throw error;
      results.push({ source, problem: error.message });
    }
  }

  if (downloads.length) {
    // The code of the product never goes to the git of the documentation.
    await mkdir(join(root, 'repos'), { recursive: true });
    await writeFile(join(root, 'repos', '.gitignore'), '*\n');
  }
  await pool(downloads, 4, async ({ source, url, folder, entry }) => {
    const exists = existsSync(folder);
    onRepo(source, exists ? 'Updating' : 'Downloading');
    try {
      await (exists ? refresh(folder) : download(url, folder));
      if (!entry) fresh.push({ path: relative(root, folder).replaceAll('\\', '/'), url });
      results.push({ source });
      onRepo(source, exists ? 'Updated' : 'Downloaded');
    } catch (error) {
      if (!(error instanceof UserError)) throw error;
      results.push({ source, problem: error.message });
      onRepo(source, 'Failed');
    }
  });

  if (fresh.length) {
    fresh.sort((a, b) => a.path.localeCompare(b.path));
    const isNew = !existsSync(join(root, 'codelore.yml'));
    if (isNew) createWorkspace(root, name?.trim() || basename(root), [resolve(root, fresh[0]!.path)]);
    await editRepos(root, (repos) => {
      if (isNew) repos.delete(0);
      for (const entry of fresh) repos.add(entry);
    });
  }
  return results;
}

/** Takes a repository out of the documentation. Deletes only the copy that `connect` downloaded. */
export async function disconnect(root: string, path: string): Promise<void> {
  const entries = entriesOf(root);
  const entry = entries.find((one) => one.path === path);
  if (!entry) throw new UserError('This repository is not in codelore.yml.');
  if (entries.length === 1)
    throw new UserError('This is the only repository. Add another one before you remove it.');
  await editRepos(root, (repos) => repos.delete(entries.indexOf(entry)));
  const inside = relative(join(root, 'repos'), resolve(root, path));
  if (entry.url && inside && !inside.startsWith('..') && !isAbsolute(inside))
    await rm(resolve(root, path), { recursive: true, force: true, maxRetries: 3 });
}
