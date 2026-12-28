import { closeSync, openSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { parse as parseYaml } from 'yaml';
import type { FactData } from '../model.ts';
import type { Collector } from './collector.ts';
import { toPath } from './source.ts';

type Json = Record<string, unknown>;
const record = (value: unknown): Json =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Json) : {};
const text = (value: unknown): string | undefined => (typeof value === 'string' ? value : undefined);

export function parseJson(content: string | undefined): Json {
  try {
    return record(JSON.parse((content ?? '{}').replace(/^﻿/, '')));
  } catch {
    return {};
  }
}

/** Development tools worth naming. Everything in `dependencies` is recorded anyway. */
const TOOL =
  /^(typescript|webpack|@rspack\/core|@rsbuild\/core|vite|rollup|esbuild|jest|vitest|cypress|@playwright\/test|playwright|eslint|prettier|storybook|@module-federation\/.*|@angular\/cli|single-spa.*|webpack-config-single-spa.*|msw|@testing-library\/.*|tailwindcss|sass)$/;

const STACK: [string, string][] = [
  ['react', 'React'],
  ['vue', 'Vue'],
  ['@angular/core', 'Angular'],
  ['svelte', 'Svelte'],
  ['next', 'Next.js'],
  ['single-spa', 'single-spa'],
  ['typescript', 'TypeScript'],
  ['webpack', 'Webpack'],
  ['@rspack/core', 'Rspack'],
  ['@rsbuild/core', 'Rsbuild'],
  ['vite', 'Vite'],
  ['express', 'Express'],
  ['fastify', 'Fastify'],
  ['@nestjs/core', 'NestJS'],
  ['jest', 'Jest'],
  ['vitest', 'Vitest'],
  ['cypress', 'Cypress'],
  ['@playwright/test', 'Playwright'],
];

export interface Manifest {
  name?: string;
  description?: string;
  /** Meant to be imported by others: has an entry point and is not an app. */
  isPackage: boolean;
  dependencies: Set<string>;
  stack: string[];
  /** There is a package.json, but it cannot be read. */
  broken: boolean;
}

/** Lock files of the package managers other than npm, which is the default. */
const LOCK_FILES = { 'pnpm-lock.yaml': 'pnpm', 'yarn.lock': 'yarn', 'bun.lock': 'bun', 'bun.lockb': 'bun' };

export function scanManifest(files: Map<string, string>, facts: Collector, root: string): Manifest {
  const pkg = parseJson(files.get('package.json'));
  const source = files.get('package.json')?.split('\n') ?? [];
  /** Line of `"key":` after the section that holds it, so the quote shows the right entry. */
  const lineOf = (key: string, section?: string) => {
    const from = section ? source.findIndex((l) => l.includes(`"${section}"`)) : 0;
    return Math.max(1, source.findIndex((l, i) => i >= from && l.includes(`"${key}"`)) + 1);
  };
  for (const [name, run] of Object.entries(record(pkg.scripts)))
    if (text(run))
      facts.add(
        'command',
        name,
        { run: String(run), purpose: purposeOf(name, String(run)) },
        'package.json',
        lineOf(name, 'scripts'),
      );
  for (const [tool, version] of Object.entries(record(pkg.engines)))
    facts.add('runtime', tool, { version: String(version) }, 'package.json', lineOf(tool, 'engines'));
  const [manager, managerVersion] = text(pkg.packageManager)?.split('@') ?? [];
  if (manager)
    facts.add(
      'runtime',
      manager,
      { version: (managerVersion ?? '').split('+')[0]! },
      'package.json',
      lineOf('packageManager'),
    );
  else scanLockFile(root, facts);

  const dependencies = new Set<string>();
  const versions = new Map<string, string>();
  for (const section of ['dependencies', 'peerDependencies', 'devDependencies']) {
    for (const [name, version] of Object.entries(record(pkg[section]))) {
      dependencies.add(name);
      if (!versions.has(name)) versions.set(name, String(version));
      const dev = section === 'devDependencies';
      if (!dev || TOOL.test(name) || STACK.some(([key]) => key === name))
        facts.add(
          'dependency',
          name,
          { version: String(version), dev },
          'package.json',
          lineOf(name, section),
        );
    }
  }

  for (const [path, content] of files) {
    if (/(^|\/)\.(nvmrc|node-version)$/.test(path))
      facts.add('runtime', 'node', { version: content.trim() }, path, 1);
    if (/(^|\/)(\.env[\w.-]*\.(example|sample|template|dist)|example\.env)$/.test(path))
      scanEnvExample(path, content, facts);
    if (/^\.github\/workflows\/.+\.ya?ml$/.test(path))
      scanWorkflow(path, content, record(pkg.scripts), facts);
    if (OTHER_PIPELINE.test(path)) {
      const scripts = scriptsIn([content], record(pkg.scripts));
      facts.add('pipeline', path, { triggers: [], jobs: [], scripts, partial: true }, path, 1);
    }
    if (/(^|\/)CODEOWNERS$/.test(path)) scanOwners(path, content, facts);
    if (/(^|\/)(openapi|swagger)[\w.-]*\.(json|ya?ml)$/i.test(path)) scanOpenApi(path, content, facts);
    if (/(^|\/)(mf|federation)\.manifest\.json$/.test(path))
      scanRemoteList(path, content, parseJson(content), facts);
    if (/(^|\/)import-?map[\w.-]*\.json$/.test(path))
      scanRemoteList(path, content, record(parseJson(content).imports), facts);
    if (/\.(html|ejs)$/.test(path)) scanHtml(path, content, facts);
  }
  // The version the pipeline uses is known to work. It only speaks when nothing else does.
  if (!facts.all('runtime').some((fact) => fact.name === 'node'))
    for (const [path, content] of files) {
      const lines = /^\.github\/workflows\/.+\.ya?ml$/.test(path) ? content.split('\n') : [];
      const line = lines.findIndex((row) => /^\s*(- )?node-version:\s*['"]?\d/.test(row));
      if (line < 0) continue;
      const version = lines[line]!.replace(/^.*?:\s*|\s*#.*$|['"]/g, '');
      facts.add('runtime', 'node', { version }, path, line + 1);
      break;
    }
  return {
    broken: !Object.keys(pkg).length && /[^\s{}]/.test(files.get('package.json') ?? ''),
    name: text(pkg.name),
    description: text(pkg.description),
    isPackage: Boolean(pkg.main ?? pkg.module ?? pkg.exports ?? pkg.types),
    dependencies,
    stack: STACK.filter(([key]) => versions.has(key)).map(([key, label]) =>
      `${label} ${major(versions.get(key)!)}`.trim(),
    ),
  };
}

/** `^18.3.1` is shown as `18`. Tags and workspace links have no number to show. */
const major = (version: string) => /\d+/.exec(version)?.[0] ?? '';

function purposeOf(name: string, run: string): FactData['command']['purpose'] {
  if (/test|e2e|cypress|coverage/i.test(name) || /\b(jest|vitest|cypress|playwright test)\b/.test(run))
    return 'test';
  if (/lint|format|prettier|typecheck|tsc/i.test(name)) return 'lint';
  if (/build|bundle/i.test(name)) return 'build';
  if (/^(dev|start|serve|develop|watch)/i.test(name)) return 'dev';
  return 'other';
}

/** Lock files are not in `files`: they are huge and only say which tool wrote them. */
function scanLockFile(root: string, facts: Collector) {
  for (const [file, manager] of Object.entries(LOCK_FILES)) {
    const start = Buffer.alloc(200);
    try {
      const handle = openSync(join(root, file), 'r');
      readSync(handle, start);
      closeSync(handle);
    } catch {
      continue;
    }
    const fact = facts.add('runtime', manager, { version: `the one in ${file}` }, file, 1);
    // `bun.lockb` is binary, so its name is the only safe quote.
    fact.evidence[0]!.quote = file.endsWith('b') ? file : start.toString().split(/[\r\n\0]/)[0]!;
    return;
  }
}

function scanEnvExample(path: string, content: string, facts: Collector) {
  content.split('\n').forEach((row, index) => {
    const [, name] = /^\s*(?:#\s*)?(?:export\s+)?([A-Z][A-Z0-9_]*)\s*=/.exec(row) ?? [];
    if (name) facts.add('env', name, { documented: true }, path, index + 1).data.documented = true;
  });
}

/** Pipelines in other formats: only the scripts they mention are read. */
const OTHER_PIPELINE =
  /(^|\/)(\.gitlab-ci\.yml|azure-pipelines\.yml|bitbucket-pipelines\.yml|\.travis\.yml|\.drone\.yml|(buildspec|cloudbuild)\.ya?ml|Jenkinsfile)$|^\.circleci\/config\.yml$/;
/** Actions that only prepare the machine or move files. Any other may run tests on its own. */
const PLAIN_ACTION = /^(actions|pnpm|docker|github|codecov|aws-actions|azure|google-github-actions)\//;
/** Tools and files that decide by themselves what to run. */
const OPAQUE_RUN =
  /\b(make|nx|turbo|lerna|rush|gradle\w*|mvn\w*|bash|sh|node|npx|bunx|dlx|workspaces?)\b|\.\w*sh\b|\b(npm|pnpm|yarn|bun)\s+-/;

function scanWorkflow(path: string, content: string, commands: Json, facts: Collector) {
  const flow = readYaml(content);
  // YAML 1.1 readers turn the key `on` into `true`.
  const on = flow.on ?? flow.true;
  const triggers =
    typeof on === 'string' ? [on] : Array.isArray(on) ? on.map(String) : Object.keys(record(on));
  const jobs = Object.values(record(flow.jobs)).map(record);
  const steps = jobs.flatMap((job) => (Array.isArray(job.steps) ? job.steps.map(record) : []));
  const runs = steps.flatMap((step) => text(step.run) ?? []);
  const visible =
    jobs.every((job) => !job.uses) &&
    steps.every((step) => !step.uses || PLAIN_ACTION.test(String(step.uses))) &&
    !runs.some((run) => OPAQUE_RUN.test(run));
  const data = { triggers, jobs: Object.keys(record(flow.jobs)), scripts: scriptsIn(runs, commands) };
  const name = text(flow.name) ?? path.split('/').at(-1)!;
  facts.add('pipeline', name, visible ? data : { ...data, partial: true }, path, 1);
}

/** Scripts a shell text calls, and the ones those scripts call. */
function scriptsIn(runs: string[], commands: Json): string[] {
  const found = new Set<string>();
  const follow = (run: string) => {
    for (const [, manager, first = '', second = ''] of run.matchAll(
      /\b(npm|pnpm|yarn|bun)\s+([\w:.-]+)(?:\s+([\w:.-]+))?/g,
    )) {
      // `npm ci` is not the script `ci`: npm only runs a few names without `run`.
      const direct = manager !== 'npm' || /^(test|start)$/.test(first) ? first : '';
      const name = /^run(-script)?$/.test(first) ? second : first === 't' ? 'test' : direct;
      if (!(name in commands) || found.has(name)) continue;
      found.add(name);
      follow(String(commands[name]));
    }
  };
  runs.forEach(follow);
  return [...found];
}

function scanOwners(path: string, content: string, facts: Collector) {
  content.split('\n').forEach((row, index) => {
    const [pattern, ...owners] = row.replace(/#.*/, '').trim().split(/\s+/);
    if (pattern && owners.length) facts.add('owner', pattern, { owners }, path, index + 1);
  });
}

function scanOpenApi(path: string, content: string, facts: Collector) {
  const spec = path.endsWith('.json') ? parseJson(content) : readYaml(content);
  const lines = content.split('\n');
  const base =
    toPath(
      text(record((spec.servers as unknown[] | undefined)?.[0]).url) ?? text(spec.basePath) ?? '',
    )?.replace(/^https?:\/\/[^/]+/, '') ?? '';
  for (const [route, operations] of Object.entries(record(spec.paths))) {
    const full = toPath(base + route) ?? route;
    for (const method of Object.keys(record(operations)).filter((key) =>
      /^(get|post|put|patch|delete)$/.test(key),
    ))
      facts.add(
        'endpoint',
        `${method.toUpperCase()} ${full}`,
        { method: method.toUpperCase(), path: full, source: 'openapi' },
        path,
        lines.findIndex((l) => l.replace(/["']/g, '').trim().startsWith(`${route}:`)) + 1 || 1,
      );
  }
}

function scanRemoteList(path: string, content: string, list: Json, facts: Collector) {
  const lines = content.split('\n');
  for (const [name, target] of Object.entries(list)) {
    const url = text(target) ?? text(record(target).url);
    if (url)
      facts.add(
        'remote',
        name,
        { container: name, url },
        path,
        lines.findIndex((l) => l.includes(`"${name}"`)) + 1 || 1,
      );
  }
}

/** single-spa: import maps and the layout that says which app owns which address. */
function scanHtml(path: string, html: string, facts: Collector) {
  // Examples left in comments are not part of the page. The lines keep their numbers.
  const content = html.replace(/<!--[\s\S]*?-->/g, (comment) => comment.replace(/[^\n]/g, ' '));
  const lineAt = (offset: number) => content.slice(0, offset).split('\n').length;
  for (const match of content.matchAll(/<script[^>]*type="[^"]*importmap"[^>]*>([\s\S]*?)<\/script>/g)) {
    for (const [name, url] of Object.entries(
      record(parseJson(match[1]!.replace(/<%[\s\S]*?%>/g, '')).imports),
    ))
      if (text(url))
        facts.add(
          'remote',
          name,
          { container: name, url: String(url) },
          path,
          lineAt(content.indexOf(`"${name}"`, match.index)),
        );
  }
  const open: { path: string; exact: boolean }[] = [];
  const everywhere = new Set<string>();
  for (const match of content.matchAll(/<route\b([^>]*)>|<\/route>|<application\b[^>]*\bname="([^"]+)"/g)) {
    const [tag, options = '', name] = match;
    if (tag === '</route>') open.pop();
    else if (name) {
      const { data } = facts.add(
        'mount',
        name,
        { container: name, activeWhen: [] },
        path,
        lineAt(match.index),
      );
      const address = `/${open.flatMap((route) => route.path || []).join('/')}`;
      // An address is on while the page address begins with it, so `/` is always on, unless it has to be exact.
      if (address === '/' && !open.some((route) => route.exact)) everywhere.add(name);
      data.activeWhen = everywhere.has(name) ? [] : [...new Set([...(data.activeWhen ?? []), address])];
    } else
      open.push({
        path: /\sdefault(?![\w-])/.test(options)
          ? '*'
          : (/\bpath="([^"]*)"/.exec(options)?.[1] ?? '').replace(/^\/|\/$/g, ''),
        exact: /\sexact(?![\w-])/.test(options),
      });
  }
}

function readYaml(content: string): Json {
  try {
    return record(parseYaml(content));
  } catch {
    return {};
  }
}
