import assert from 'node:assert/strict';
import { test } from 'node:test';
import { majorRange, rangesMeet } from '../src/findings.ts';
import { ecosystem, pkg, type Files } from './fixtures/repo.ts';

test('version ranges', () => {
  assert.deepEqual(majorRange('>=18 <21'), [18, 20]);
  assert.ok(rangesMeet('18 - 20', '19.x'));
  assert.ok(rangesMeet('^17 || ^18', '18.3.1'));
  assert.ok(!rangesMeet('^17.0.2', '^18.0.0'));
});

test('events: nothing is claimed about libraries, postMessage, dynamic or forwarded names', async () => {
  const { rules } = await ecosystem({
    app: {
      'src/a.js': `window.addEventListener('single-spa:routing-event', f);
window.addEventListener('slotted', f);
window.addEventListener('cart:ready', f);
window.dispatchEvent(new CustomEvent(\`cart:\${kind}\`));
window.addEventListener('session:expired', f);
parent.postMessage({ type: 'resize-me' }, origin);
eventBus.emit('used-by-hook');
useEventListener('used-by-hook', f);
eventBus.emit('lost:event');`,
    },
  });
  assert.deepEqual(rules('event-without-publisher'), ['session:expired']);
  assert.deepEqual(rules('event-without-listener'), ['lost:event']);
});

test('a storage key that something unknown may write is not reported', async () => {
  const read = `localStorage.getItem('k'); sessionStorage.getItem('s');`;
  assert.deepEqual((await ecosystem({ a: { 'src/a.js': read } })).rules('storage-read-never-written'), [
    'k',
    's',
  ]);
  const { rules } = await ecosystem({
    a: { 'src/a.js': `${read} useStorage('k'); sessionStorage.setItem(name, 1);` },
  });
  assert.deepEqual(rules('storage-read-never-written'), []);
});

test('exposed modules: silent without any consumer, or when names are only known at runtime', async () => {
  const cart = {
    'webpack.config.js': `module.exports = { name: 'cart', exposes: { './A': './a.js', './B': './b.js' } };`,
  };
  const shell = (code: string) => ({
    'webpack.config.js': `module.exports = { name: 'shell', shared: [], remotes: { cart: 'cart@http://x/e.js' } };`,
    'src/a.js': code,
  });
  assert.deepEqual((await ecosystem({ cart })).rules('expose-orphan'), []);
  const used = await ecosystem({ cart, shell: shell(`import('cart/A');`) });
  assert.deepEqual(used.rules('expose-orphan'), ['cart/B']);
  const dynamic = await ecosystem({ cart, shell: shell(`import('cart/A'); loadRemote(name);`) });
  assert.deepEqual(dynamic.rules('expose-orphan'), []);
});

test('a missing expose is only claimed when the whole list was read', async () => {
  const shell = {
    'webpack.config.js': `module.exports = { name: 'shell', shared: [], remotes: { cart: 'cart@http://x/e.js' } };`,
    'src/a.js': `import('cart/Gone');`,
  };
  const exposing = (list: string) => ({
    'webpack.config.js': `module.exports = { name: 'cart', exposes: ${list} };`,
  });
  const whole = await ecosystem({ shell, cart: exposing(`{ './A': './a.js' }`) });
  assert.deepEqual(whole.rules('expose-missing'), ['cart/Gone']);
  const partial = await ecosystem({ shell, cart: exposing(`{ './A': './a.js', ...generated() }`) });
  assert.deepEqual(partial.rules('expose-missing'), []);
});

test('broken references: scripts of any package count, and flags are not scripts', async () => {
  const { rules } = await ecosystem({
    app: {
      'package.json': pkg([], { scripts: { dev: 'x' } }),
      'packages/a/package.json': { scripts: { seed: 'y' } },
      'README.md': 'Rode `npm run seed`, `yarn run --cwd a dev` e depois `npm run gone`.',
    },
  });
  assert.deepEqual(rules('doc-broken-reference'), ['npm run gone']);
});

test('a test the pipeline leaves out is reported only when the whole pipeline can be read', async () => {
  const app = (run: string) => ({
    'package.json': pkg([], {
      scripts: { test: 'vitest run', e2e: 'playwright test', 'test:watch': 'vitest' },
    }),
    '.github/workflows/ci.yml': `name: CI\non: [push]\njobs:\n  a:\n    steps:\n      - run: ${run}\n`,
  });
  const outside = async (run: string) => (await ecosystem({ app: app(run) })).rules('test-outside-pipeline');
  assert.deepEqual(await outside('npm test'), ['e2e']);
  assert.deepEqual(await outside('npm test && npm run e2e'), []);
  assert.deepEqual(await outside('npm test && make rest'), []);
  assert.deepEqual((await ecosystem({ app: { 'package.json': pkg() } })).rules('test-outside-pipeline'), []);
});

test('an example .env is reported only when nothing could load the real one', async () => {
  const ignored = async (rest: Files, dependencies: string[] = []) =>
    (
      await ecosystem({
        api: {
          'package.json': pkg(dependencies),
          '.env.example': 'PORT=4000',
          '.gitignore': '.env',
          ...rest,
        },
      })
    ).rules('env-file-ignored');
  const code = { 'src/a.js': 'listen(process.env.PORT)', 'README.md': 'cp .env.example .env' };
  assert.deepEqual(await ignored(code), ['api']);
  assert.deepEqual(await ignored(code, ['vite']), []);
  assert.deepEqual(await ignored(code, ['dotenv']), []);
  assert.deepEqual(await ignored({ Makefile: 'include .env' }), []);
  assert.deepEqual(await ignored({ 'docker-compose.yml': 'services: {}' }), []);
  assert.deepEqual(await ignored({ 'run.sh': 'node --env-file .env.local a.js' }), []);
  assert.deepEqual(await ignored({ '.envrc': 'dotenv' }), []);
});

test('a module looked for on a port its repository does not use', async () => {
  const wrong = async (port: string) =>
    (
      await ecosystem({
        shell: {
          'webpack.config.js': `module.exports = { name: 'shell', shared: [], remotes: { cart: 'cart@http://localhost:3003/e.js' } };`,
          'src/a.js': `import('cart/A');`,
        },
        cart: {
          'webpack.config.js': `module.exports = { name: 'cart', exposes: { './A': './a.js' }, ${port} };`,
        },
      })
    ).rules('remote-port-mismatch');
  assert.deepEqual(await wrong('devServer: { port: 3002 }'), ['cart']);
  assert.deepEqual(await wrong('devServer: { port: 3003 }'), []);
  assert.deepEqual(await wrong('devServer: {}'), []);
});
