import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { data, facts, names, pkg, scan } from './fixtures/repo.ts';

describe('events, storage, flags and environment', () => {
  test('events from buses and the window, and what only looks like one', async () => {
    const scanned = await scan({
      'src/a.ts': `window.addEventListener('session:expired', f);
window.dispatchEvent(new CustomEvent('cart:add', { detail: { id, qty } }));
eventBus.on('user:login', f);
eventBus.emit('user:logout');
window.addEventListener('resize', f);
map.addEventListener('moveend', f);
eventSource.addEventListener('price', f);
this.selectedEvent.emit('delete');
emitter.on('data', f);`,
    });
    assert.deepEqual(names(scanned, 'subscribe'), ['session:expired', 'user:login']);
    assert.deepEqual(names(scanned, 'publish'), ['cart:add', 'user:logout']);
    assert.deepEqual(data(scanned, 'publish', 'cart:add')!.payload, ['id', 'qty']);
  });

  test('storage, cookies and how the value is parsed', async () => {
    const scanned = await scan({
      'src/a.ts': `export const a = JSON.parse(localStorage.getItem('a') || '{}');
export function b() { try { return JSON.parse(localStorage.getItem('b')); } catch { return null; } }
const raw = sessionStorage.getItem('c');
export const c = raw ? JSON.parse(raw) : null;
export const d = qs.parse(localStorage.getItem('d'));
localStorage['e'] = '1';
cookies.set('f', 1);
export const g = map.get('g');`,
    });
    assert.deepEqual(names(scanned, 'storage'), [
      'read a',
      'read b',
      'read c',
      'read d',
      'write e',
      'write f',
    ]);
    const parse = (key: string) => data(scanned, 'storage', `read ${key}`)!.parse;
    assert.deepEqual(['a', 'b', 'c', 'd'].map(parse), ['unsafe', 'safe', 'unsafe', undefined]);
  });

  test('flags', async () => {
    const scanned = await scan({
      'src/a.ts': `useFlag('new-cart'); client.variation('dark', false); useToggle('x');`,
    });
    assert.deepEqual(names(scanned, 'flag'), ['dark', 'new-cart']);
  });

  test('environment variables, with and without documentation', async () => {
    const scanned = await scan({
      'src/a.ts': `process.env.A; import.meta.env.B; const { C, D: renamed } = process.env; process.env['E'];
process.env[name]; process.env.NODE_ENV; process.env.JEST_WORKER_ID;`,
      '.env.local.example': '# B=\nC=1\n',
      'README.md': 'Set `D` before you run it.',
    });
    const documented = Object.fromEntries(facts(scanned, 'env').map((f) => [f.name, f.data.documented]));
    assert.deepEqual(documented, { A: false, B: true, C: true, D: true, E: false });
  });
});

describe('routes', () => {
  test('React Router, JSX and objects, nested', async () => {
    const scanned = await scan({
      'src/a.tsx': `<Routes><Route path="/shop" element={<Layout />}><Route path=":id" element={<Item />} /></Route></Routes>;
createBrowserRouter([{ path: '/a', element: <A />, children: [{ path: 'b', Component: B }, { index: true, element: <C /> }] }]);
export const menu = [{ path: '/not-a-screen', label: 'x' }, { path: 'user', lazy: true }];`,
    });
    assert.deepEqual(names(scanned, 'route'), ['/a', '/a/b', '/shop', '/shop/:id']);
  });

  test('Vue Router, Angular and Next.js file routes', async () => {
    assert.deepEqual(
      names(
        await scan({
          'src/router.js': `export default [{ path: '/v', component: () => import('./V.vue') }];`,
          'src/app.routes.ts': `export const routes: Routes = [{ path: 'ng', loadChildren: () => import('./m') }];`,
        }),
        'route',
      ),
      ['/ng', '/v'],
    );
    const next = await scan({
      'package.json': pkg(['next']),
      'pages/index.tsx': 'export default function Home() {}',
      'pages/shop/[id].tsx': 'export default function Item() {}',
      'pages/_app.tsx': 'export default function App() {}',
      'app/(site)/docs/[...slug]/page.tsx': 'export default function Docs() {}',
      'app/layout.tsx': 'export default function Layout() {}',
    });
    assert.deepEqual(names(next, 'route'), ['/', '/docs/:slug', '/shop/:id']);
  });
});

describe('testing, delivery and ownership', () => {
  test('test ids, tests, CI and CODEOWNERS', async () => {
    const scanned = await scan({
      'src/A.vue': `<template><button data-testid="pay">ok</button></template>`,
      'src/B.tsx': `<div data-cy="box" data-id="no" />;`,
      'test/a.js': `describe('cart', () => { it('adds', () => {}); });`,
      'e2e/buy.ts': `test('buys', async () => {});`,
      '.github/workflows/ci.yml': 'name: CI\non: [push]\njobs:\n  test: {}\n',
      CODEOWNERS: '# comment\n*  @o/team\n',
    });
    assert.deepEqual(names(scanned, 'testid'), ['box', 'pay']);
    assert.equal(data(scanned, 'test', 'test/a.js')!.level, 'unit');
    assert.equal(data(scanned, 'test', 'e2e/buy.ts')!.level, 'e2e');
    assert.deepEqual(data(scanned, 'pipeline', 'CI'), { triggers: ['push'], jobs: ['test'], scripts: [] });
    assert.deepEqual(data(scanned, 'owner', '*'), { owners: ['@o/team'] });
  });

  test('a pipeline tells which scripts it runs, and when part of it is out of sight', async () => {
    const scripts = {
      ci: 'x',
      test: 'npm run unit',
      unit: 'vitest',
      build: 'vite build',
      e2e: 'playwright test',
    };
    const read = async (steps: string, job = 'steps:') => {
      const { scripts: runs, partial } = data(
        await scan({
          'package.json': pkg([], { scripts }),
          '.github/workflows/ci.yml': `name: CI\non: [push]\njobs:\n  a:\n    ${job}\n${steps}`,
        }),
        'pipeline',
        'CI',
      )!;
      return [...runs, partial ? 'and more' : 'nothing else'];
    };
    const step = (text: string) => `      - ${text}\n`;
    const usual =
      step('uses: actions/checkout@v4') + step('run: npm ci') + step('run: npm test && yarn build');
    const known = ['test', 'unit', 'build'];
    assert.deepEqual(await read(usual), [...known, 'nothing else']);
    assert.deepEqual(await read(usual + step('run: make e2e')), [...known, 'and more']);
    assert.deepEqual(await read(usual + step('uses: cypress-io/github-action@v6')), [...known, 'and more']);
    assert.deepEqual(await read('', 'uses: ./.github/workflows/shared.yml'), ['and more']);
    const other = await scan({ '.circleci/config.yml': 'version: 2.1', '.gitlab-ci.yml': 'test: {}' });
    assert.deepEqual(names(other, 'pipeline'), ['.circleci/config.yml', '.gitlab-ci.yml']);
  });

  test('only bundler configuration and listen() declare ports', async () => {
    const scanned = await scan({
      'vite.config.ts': `export default { server: { port: 5173 } };`,
      'src/db.ts': `export const db = { server: { host, port: 5432 } };`,
      'src/server.ts': `app.listen(process.env.PORT || 4000);`,
      'src/api.ts': `const port = Number(process.env.PORT ?? 4100);\n\ncreateApp().listen(port, () => {});`,
      'src/fast.ts': `app.listen({ port: parseInt(process.env.PORT || '4200', 10), host });`,
      'test/s.ts': `app.listen(9999);`,
    });
    assert.deepEqual(names(scanned, 'port'), ['4000', '4100', '4200', '5173']);
    // The proof is the line that has the number.
    assert.equal(facts(scanned, 'port').find((fact) => fact.name === '4100')!.evidence[0]!.line, 1);
  });
});

describe('files of every shape', () => {
  test('Vue and Svelte components keep line numbers', async () => {
    const scanned = await scan({
      'src/A.vue': `<template><p/></template>\n<script setup lang="ts">\nfetch('/api/a');\n</script>`,
      'src/B.svelte': `<script>\n  localStorage.setItem('k', '1');\n</script>\n<p>x</p>`,
    });
    assert.equal(facts(scanned, 'call')[0]!.evidence[0]!.line, 3);
    assert.deepEqual(names(scanned, 'storage'), ['write k']);
  });

  test('TypeScript path aliases next to glob patterns, and barrel files', async () => {
    const scanned = await scan({
      'tsconfig.json': `{
  // aliases
  "compilerOptions": { "baseUrl": ".", "paths": { "@lib/*": ["./src/lib/*"], }, },
  "include": ["src/**/*.ts"]
}`,
      'src/lib/index.ts': `export * from './http';`,
      'src/lib/http.ts': `export const BASE = '/api';\nexport const get = (p) => fetch(\`\${BASE}\${p}\`);`,
      'src/a.ts': `import { get } from '@lib/index';\nimport { BASE } from '@lib/index';\nget('/users'); fetch(BASE + '/x');`,
    });
    assert.deepEqual(names(scanned, 'call'), ['GET /api/users', 'GET /api/x']);
    assert.deepEqual(names(scanned, 'import'), []);
  });

  test('syntax errors, very long lines, empty and plain folders', async () => {
    const scanned = await scan({
      'src/bad.ts': 'const = ;;; {{{',
      'src/long.js': `const a = '${'x'.repeat(5000)}'; fetch('/api/a');`,
    });
    assert.deepEqual(names(scanned, 'call'), ['GET /api/a']);
    assert.ok(facts(scanned, 'call')[0]!.evidence[0]!.quote.length <= 240);
    assert.equal(scanned.repo.commit, undefined);
    const empty = await scan({});
    assert.deepEqual([empty.facts, empty.repo.files], [[], 0]);
  });

  test('paths in facts use forward slashes', async () => {
    const scanned = await scan({ 'src/deep/er/a.ts': `fetch('/api/a');` });
    assert.equal(facts(scanned, 'call')[0]!.evidence[0]!.file, 'src/deep/er/a.ts');
  });
});

describe('secrets', () => {
  test('no planted value appears anywhere in the result', async () => {
    // Assembled here so that no scanner mistakes this file for a leak.
    const planted = [
      `AKIA${'Q'.repeat(16)}`,
      `ghp_${'a1'.repeat(18)}`,
      `sk-${'b2'.repeat(16)}`,
      'hunter2-hunter2',
      'env-file-value-123',
      'url-password-456',
      'query-token-789',
      'bearer0123456789abcdef',
      'yaml-value-abcdef',
    ];
    const [aws, github, apiKey, password, env, url, query, bearer, yaml] = planted;
    const scanned = await scan({
      'src/a.ts': `export const password = '${password}';
fetch('/api/a?token=${query}', { headers: { Authorization: 'Bearer ${bearer}' } });
export const db = 'postgres://admin:${url}@db/x';
localStorage.setItem('k', '${aws}');`,
      'webpack.config.js': `module.exports = { name: 'a', shared: [], remotes: { c: 'c@https://u:${url}@host/e.js?token=${query}' } };`,
      '.env.example': `API_SECRET=${env}\nAWS=${aws}\nTOKEN_URL=https://login.example.com/oauth\n`,
      '.env': `REAL=${env}`,
      'README.md': `Use \`${github}\` and ${apiKey}.`,
      'package.json': pkg([], { scripts: { dev: `TOKEN=${github} node x` }, description: aws }),
      '.github/workflows/ci.yml': `name: CI\non: push\n# password: ${yaml}\n`,
      'docs/ci.md': `\`\`\`\nDB_PASSWORD: ${yaml}\n\`\`\``,
    });
    const result = JSON.stringify([scanned.repo, scanned.facts, scanned.documents, scanned.tests]);
    for (const value of planted) assert.ok(!result.includes(value!), value);
    assert.ok(result.includes('https://login.example.com/oauth'));
    assert.ok(facts(scanned, 'secret').length >= 4);
  });
});

describe('documents', () => {
  const answers = async (files: Record<string, string>) =>
    Object.fromEntries(facts(await scan(files), 'doc').map((f) => [f.name, f.data.sections]));
  const body = '\n\nText as long as a real answer, and not only a title.\n\n';

  test('a question is answered by a section whose title says so', async () => {
    const found = await answers({
      'README.md': `# root-config${body}## Getting Started${body}## Latest news${body}\`\`\`sh\n# deploy${body}\`\`\`\n## Variables${body}`,
      'docs/guide.md': `# Tests${body}## Our team${body}## Common errors\n\nSee.\n`,
    });
    // `root-config` is a name, `Latest` is no test, and a comment of the shell is no title.
    assert.deepEqual(found, {
      'README.md': {
        purpose: { title: '', line: 1 },
        setup: { title: 'Getting Started', line: 5 },
        config: { title: 'Variables', line: 19 },
      },
      'docs/guide.md': { test: { title: 'Tests', line: 1 }, owner: { title: 'Our team', line: 5 } },
    });
  });

  test('titles in Portuguese are still read', async () => {
    const found = await answers({ 'docs/guia.md': `# Testes${body}## Nosso time${body}## Variáveis${body}` });
    assert.deepEqual(found, {
      'docs/guia.md': {
        test: { title: 'Testes', line: 1 },
        owner: { title: 'Nosso time', line: 5 },
        config: { title: 'Variáveis', line: 9 },
      },
    });
  });

  test('pages written by a tool for each function answer nothing', async () => {
    const found = await answers({ 'docs/api/functions/getConfig.md': `# Configuration${body}` });
    assert.deepEqual(found, { 'docs/api/functions/getConfig.md': {} });
  });
});

test('the version of Node comes from the pipeline only when nothing else tells it', async () => {
  const flow =
    'on: push\njobs:\n  a:\n    steps:\n      - uses: actions/setup-node@v4\n        with:\n          node-version: "20.x" # LTS\n';
  const version = async (files: Record<string, string | object>) =>
    data(await scan({ '.github/workflows/ci.yml': flow, ...files }), 'runtime', 'node')?.version;
  assert.equal(await version({}), '20.x');
  assert.equal(await version({ '.nvmrc': '22' }), '22');
});

test('a package.json that cannot be read is told, and an empty one is not', async () => {
  const noteOf = async (content: string) => (await scan({ 'package.json': content })).note ?? '';
  assert.match(await noteOf('{ "name": "a" "version": 1 }'), /package\.json is not valid JSON/);
  assert.doesNotMatch(await noteOf('{}'), /package\.json/);
});

test('the lock file names the package manager when package.json does not', async () => {
  const runtime = async (files: Record<string, string>) =>
    facts(await scan(files), 'runtime').map((f) => [f.name, f.data.version, f.evidence[0]!.quote]);
  assert.deepEqual(await runtime({ 'yarn.lock': '# yarn lockfile v1\n\nx:', 'package-lock.json': '{}' }), [
    ['yarn', 'the one in yarn.lock', '# yarn lockfile v1'],
  ]);
  assert.deepEqual(await runtime({ 'bun.lockb': '\0\0' }), [['bun', 'the one in bun.lockb', 'bun.lockb']]);
  assert.deepEqual(await runtime({ 'package-lock.json': '{}' }), []);
  const declared = await runtime({ 'package.json': '{"packageManager":"pnpm@9.1.0"}', 'yarn.lock': '' });
  assert.deepEqual(
    declared.map(([name, version]) => [name, version]),
    [['pnpm', '9.1.0']],
  );
});
