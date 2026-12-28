import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after } from 'node:test';
import { buildAtlas } from '../../src/atlas.ts';
import { findProblems } from '../../src/findings.ts';
import { linkRepos } from '../../src/link.ts';
import type { FactData, FactKind, FactOf } from '../../src/model.ts';
import { scanRepo, type ScannedRepo } from '../../src/scan/index.ts';
import { Workspace } from '../../src/workspace.ts';

export type Files = Record<string, string | object>;

const made: string[] = [];
after(() => made.forEach((folder) => rmSync(folder, { recursive: true, force: true, maxRetries: 3 })));

/** Writes a folder that is not a git repository. Objects are written as JSON. */
export function folder(files: Files): string {
  const root = mkdtempSync(join(tmpdir(), 'codelore-'));
  made.push(root);
  put(root, files);
  return root;
}

export function put(root: string, files: Files) {
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), typeof content === 'string' ? content : JSON.stringify(content, null, 2));
  }
}

/** Runs git without the settings of whoever runs the tests. */
export const git = (root: string, ...args: string[]) =>
  execFileSync(
    'git',
    [
      '-c',
      'user.name=Ana',
      '-c',
      'user.email=ana@store.example',
      '-c',
      'core.autocrlf=false',
      '-C',
      root,
      ...args,
    ],
    { encoding: 'utf8', stdio: 'pipe', env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null' } },
  );

/** Commits everything the folder has now, creating the repository when it is the first time. */
export function commit(root: string, message = 'change') {
  git(root, 'init', '-q', '-b', 'main');
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '--allow-empty', '-m', message);
}

export const scan = (files: Files, id = 'app') => scanRepo({ root: folder(files), id });

/** `package.json` with these dependencies, any version. */
export const pkg = (dependencies: string[] = [], rest: object = {}) => ({
  name: 'app',
  dependencies: Object.fromEntries(dependencies.map((name) => [name, '^18.0.0'])),
  ...rest,
});

export const facts = <K extends FactKind>(scanned: ScannedRepo, kind: K) =>
  scanned.facts.filter((fact): fact is FactOf<K> => fact.kind === kind);

export const names = (scanned: ScannedRepo, kind: FactKind) =>
  facts(scanned, kind)
    .map((fact) => fact.name)
    .sort();

export const data = <K extends FactKind>(
  scanned: ScannedRepo,
  kind: K,
  name: string,
): FactData[K] | undefined =>
  facts(scanned, kind).find((fact) => fact.name === name)?.data as FactData[K] | undefined;

/** A documentation folder beside these repositories. `docs`: other files to put in it. */
export function workspaceOf(repos: Record<string, Files>, docs: Files = {}): Workspace {
  const root = folder({});
  for (const [id, files] of Object.entries(repos)) put(join(root, id), files);
  const listed = Object.keys(repos).map((id) => ({ path: `../${id}` }));
  // Every JSON file is also a YAML file.
  put(join(root, 'docs'), { 'codelore.yml': { name: 'Store', repos: listed }, ...docs });
  return new Workspace(join(root, 'docs'));
}

/** Everything CodeLore concludes about these repositories together. */
export const atlasOf = (repos: Record<string, Files>) => buildAtlas(workspaceOf(repos));

/** Scans several repositories and reads them together. */
export async function ecosystem(repos: Record<string, Files>) {
  const scans = await Promise.all(Object.entries(repos).map(([id, files]) => scan(files, id)));
  const contracts = linkRepos(scans);
  const findings = findProblems(scans, contracts);
  return {
    scans,
    contracts,
    findings,
    rules: (rule: string) =>
      findings
        .filter((finding) => finding.rule === rule)
        .map((finding) => finding.about)
        .sort(),
  };
}
