import assert from 'node:assert/strict';
import { test } from 'node:test';
import { impactOf, whyCalm } from '../src/impact.ts';
import type { Atlas } from '../src/model.ts';
import { resolveBlock } from '../src/pages/blocks.ts';
import { atlasOf, pkg, type Files } from './fixtures/repo.ts';

const rows = (atlas: Atlas, name: string, target?: string) => {
  const block = resolveBlock(atlas, name, target);
  return block?.type === 'table' ? block.rows : [];
};
const recipe = (atlas: Atlas, id: string) => atlas.recipes.find((r) => r.id === id);
const React = (routes: Record<string, string>): string =>
  `${Object.entries(routes)
    .map(([, name]) => `import ${name} from './${name}';`)
    .join('\n')}
export const App = () => <Routes>${Object.entries(routes)
    .map(([path, name]) => `<Route path="${path}" element={<${name} />} />`)
    .join('')}</Routes>;\n`;

/** A Vue application that single-spa mounts. */
const application = (name: string, files: Files = {}): Files => ({
  'package.json': pkg(['vue', 'single-spa-vue'], { name, scripts: { serve: 'vue-cli-service serve' } }),
  'src/main.js': `import App from './App.vue';
const lifecycles = singleSpaVue({ createApp, appOptions: { render: () => h(App) } });
export const { bootstrap, mount, unmount } = lifecycles;`,
  'src/App.vue': '<template><p data-testid="x">x</p></template>',
  ...files,
});

test('a product with single-spa and Vue is told in its own words', async () => {
  const atlas = await atlasOf({
    shell: {
      'package.json': pkg(['single-spa', 'single-spa-layout'], { scripts: { start: 'webpack --port 9000' } }),
      'webpack.config.js': `module.exports = () => singleSpaDefaults({ orgName: 'store', projectName: 'shell' });`,
      'src/index.ejs': `<script type="systemjs-importmap">
{ "imports": { "@store/shell": "//localhost:9000/store-shell.js" } }
</script>`,
      'src/layout.html': `<single-spa-router>
<!-- <application name="@store/legacy"></application> -->
<application name="@store/menu"></application>
<route path="orders"><application name="@store/orders"></application></route>
</single-spa-router>`,
    },
    menu: application('@store/menu'),
    orders: application('@store/orders', {
      'src/App.vue': `<template><p data-testid="list">x</p></template>
<script setup>fetch('https://api.public.example/v1/days'); fetch('/api/orders');</script>`,
    }),
  });

  const steps = rows(atlas, 'newmodule').map((row) => row.join(' '));
  assert.ok(!steps.some((step) => step.includes('index.ejs')), 'the shell itself is no example');
  assert.match(steps.join('\n'), /which addresses it shows up on\. .*layout\.html:4/);
  assert.deepEqual(
    rows(atlas, 'setup').map((row) => row.at(-1)),
    [
      'The code does not say which port. Check the terminal',
      'The code does not say which port. Check the terminal',
      '`http://localhost:9000`',
    ],
  );

  const screen = atlas.pages.find(
    ({ section, title }) => section === 'features' && title.toLowerCase().includes('orders'),
  )!;
  assert.match(screen.body, /shell opens this address.*, and the screen comes from orders/);
  assert.doesNotMatch(screen.body, /For the whole screen to work,[^.]*orders[^.]*to be running/);

  const down = recipe(atlas, 'down:module:@store/orders')!;
  assert.equal(down.prediction.survives, null);
  assert.match(down.prediction.reason, /single-spa keeps the other applications/);
  assert.ok(!recipe(atlas, 'down:module:@store/legacy'));
  assert.doesNotMatch(JSON.stringify([atlas.recipes, atlas.findings]), /error boundary|Suspense/);

  // Nobody signs in to a public service of somebody else.
  const kinds = (name: string) =>
    atlas.recipes.filter(({ id }) => id.endsWith(name)).map(({ failure }) => failure);
  assert.ok(kinds('GET /api/orders').includes('expired'));
  assert.ok(kinds('/v1/days').includes('error') && !kinds('/v1/days').includes('expired'));
});

test('a module without protection in Vue does not ask for an error boundary', async () => {
  const atlas = await atlasOf({
    shell: {
      'package.json': pkg(['vue']),
      'webpack.config.js': `module.exports = { name: 'shell', remotes: { cart: 'cart@http://x/e.js' } };`,
      'src/main.js': `import App from './App.vue'; createApp(App).mount('#app');`,
      'src/App.vue': `<template><Cart /></template>
<script setup>import Cart from 'cart/Cart';</script>`,
    },
    cart: {
      'package.json': pkg(['vue']),
      'webpack.config.js': `module.exports = { name: 'cart', exposes: { './Cart': './src/Cart.vue' } };`,
      'src/Cart.vue': '<template><p>x</p></template>',
    },
  });
  const told = JSON.stringify([atlas.recipes, atlas.findings]);
  assert.match(told, /error handling/);
  assert.doesNotMatch(told, /error boundary|Suspense/);
});

test('a value of the browser: who reads it depends on who writes it, and the test starts where it is written', async () => {
  const atlas = await atlasOf({
    entry: {
      'package.json': pkg(['react', 'react-router-dom']),
      'src/App.jsx': React({ '/login': 'Login' }),
      'src/Login.jsx': `export default () => <button data-testid="login" onClick={() => localStorage.setItem('store.session', '1')} />;`,
    },
    account: {
      'package.json': pkg(['react', 'react-router-dom']),
      'src/App.jsx': React({ '/account': 'Account' }),
      'src/Account.jsx': `export default () => <p data-testid="name">{localStorage.getItem('store.session')}</p>;`,
      'src/loose.js': `export const load = () => fetch('/api/loose');`,
    },
  });
  const [lost, ...others] = impactOf(atlas, 'entry').filter(({ journey }) => journey.route === '/account');
  assert.match(
    lost!.because,
    /^The screen reads store\.session, which only exists in the browser after entry writes it\./,
  );
  assert.deepEqual(others, []);
  assert.deepEqual(
    impactOf(atlas, 'account').map(({ journey }) => journey.route),
    ['/account'],
    'signing in does not depend on who reads the session',
  );
  const [first] = recipe(atlas, 'missing:store.session')!.steps;
  assert.match(first!, /^Open \/login, do the action that saves store\.session .* and go to \/account\.$/);
  // Nobody is sent to an address that was never found.
  const loose = atlas.recipes.find(({ id }) => id === 'error:GET /api/loose')!;
  assert.match(loose.steps[0]!, /^Open the screen that uses GET \/api\/loose\.$/);
});

test('no screen changes: found but harmless, copied, or never found are three answers', async () => {
  const { contracts, ...rest } = await atlasOf({ a: { 'a.js': '' }, b: { 'b.js': '' } });
  const calm = (kind?: 'package' | 'api') =>
    whyCalm(
      {
        ...rest,
        contracts: kind
          ? [{ id: 'x', kind, name: 'x', from: 'a', to: 'b', certainty: 'exact', facts: [], tested: false }]
          : contracts,
      },
      'b',
    );
  assert.match(calm(), /^No connection was found in the code, so there is no telling/);
  assert.match(calm('package'), /Users copy the code/);
  assert.match(calm('api'), /do not go through any of the screens that were read/);
});

test('commands, test names and documents show exactly as they were written', async () => {
  const atlas = await atlasOf({
    store: {
      'package.json': pkg([], { scripts: { build: 'VERSION=`git describe --tags` vite build' } }),
      'README.md':
        '# Store\n\n## How to run\n\nInstall Node and run the start command at the root of the project.\n',
      'src/a.test.js': "test('sum [1](page:repo-store) and `x`', () => {});",
    },
  });
  assert.equal(rows(atlas, 'commands', 'store')[0]!.at(-1), '`` VERSION=`git describe --tags` vite build ``');
  assert.ok(JSON.stringify(rows(atlas, 'tests', 'store')).includes(String.raw`sum \\[1\\](page:repo-store)`));
  const [document] = rows(atlas, 'documents', 'store');
  assert.match(document!.join(' '), /How do I run it\? \(How to run\)/);
});
