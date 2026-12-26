import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { traceJourneys } from '../src/journeys.ts';
import { ecosystem, pkg, type Files } from './fixtures/repo.ts';

/** Every screen, with what it shows: `/pedidos` → `['menu/testid/sair', …]`. */
async function screens(repos: Record<string, Files>): Promise<Record<string, string[]>> {
  const { scans, contracts } = await ecosystem(repos);
  const journeys = traceJourneys(scans, contracts);
  return Object.fromEntries(
    journeys.map((j) => [j.id, [...new Set(j.steps.flatMap((step) => step.facts))].sort()]),
  );
}

/** What a screen shows, without the technical doors between the repositories. */
const shows = (found: Record<string, string[]>, id: string) =>
  found[id]?.filter((fact) => /\/(testid|call|subscribe)\//.test(fact));

const button = (id: string) => `() => <button data-testid="${id}" />`;

/** A React application that single-spa mounts. */
const application = (name: string, files: Files): Files => ({
  'package.json': pkg(['react', 'react-router-dom', 'single-spa-react'], { name }),
  [`src/${name.replace('@', '').replace('/', '-')}.jsx`]: `import Root from './Root';
const lifecycles = singleSpaReact({ React, ReactDOM, rootComponent: Root });
export const { bootstrap, mount, unmount } = lifecycles;`,
  ...files,
});

test('a screen is followed through imports and contracts into the other repository', async () => {
  const found = await screens({
    shell: {
      'webpack.config.js': `module.exports = { name: 'shell', shared: [], remotes: { cart: 'cart@http://x/e.js' } };`,
      'src/App.jsx': `const Cart = lazy(() => import('cart/Cart'));
export const App = () => <Routes><Route path="/cart" element={<Cart />} /></Routes>;`,
    },
    cart: {
      'webpack.config.js': `module.exports = { name: 'cart', exposes: { './Cart': './src/Cart' } };`,
      'src/Cart.jsx': `import { send } from './api';\nexport default () => <button data-testid="pay" onClick={send} />;`,
      'src/api.js': `export const send = () => fetch('/api/orders', { method: 'POST' });\nexport const other = () => fetch('/api/other');`,
    },
  });
  assert.deepEqual(shows(found, 'shell:/cart'), ['cart/call/POST_/api/orders', 'cart/testid/pay']);
});

test('a type with the same name does not hide the component', async () => {
  for (const type of [
    'interface App { a: 1 }',
    'export type App = { a: 1 };',
    'declare namespace App { const a: 1 }',
  ]) {
    const found = await screens({
      shell: {
        'src/Home.tsx': `export default ${button('home')};`,
        'src/App.tsx': `import Home from './Home';
export const App = () => <Routes><Route path="/" element={<Home />} /></Routes>;
${type}`,
      },
    });
    assert.deepEqual(shows(found, 'shell:/'), ['shell/testid/home'], type);
  }
});

describe('single-spa', () => {
  const orders = application('@loja/pedidos', {
    'src/Root.jsx': `import List from './List'; import Order from './Order';
export default () => <BrowserRouter><Alerts /><Routes>
  <Route path="/pedidos" element={<List />} />
  <Route path="/pedidos/:id" element={<Order />} />
</Routes></BrowserRouter>;
const Alerts = ${button('alerts')};`,
    'src/List.jsx': `export default ${button('list')};`,
    'src/Order.jsx': `export default ${button('order')};`,
  });
  const menu = application('@loja/menu', { 'src/Root.jsx': `export default ${button('menu')};` });
  const help = application('@loja/ajuda', { 'src/Root.jsx': `export default ${button('help')};` });

  const expected = {
    'root:/pedidos': ['pedidos/testid/alerts', 'pedidos/testid/list'],
    'root:/pedidos/:id': ['pedidos/testid/alerts', 'pedidos/testid/order'],
    'root:/ajuda': ['ajuda/testid/help'],
    'root:*': ['menu/testid/menu'],
  };
  const check = (found: Record<string, string[]>) => {
    assert.deepEqual(Object.keys(found).sort(), Object.keys(expected).sort());
    for (const [id, facts] of Object.entries(expected)) assert.deepEqual(shows(found, id), facts, id);
  };

  test('the layout says what is on every page, and the routes of an application are screens of the shell', async () => {
    const layout = `<single-spa-router>
  <!-- <application name="@loja/antiga"></application> -->
  <application name="@loja/menu"></application>
  <route path="pedidos"><application name="@loja/pedidos"></application></route>
  <route path="/ajuda/"><application name="@loja/ajuda"></application></route>
</single-spa-router>`;
    check(await screens({ root: { 'src/layout.html': layout }, pedidos: orders, menu, ajuda: help }));
  });

  test('the same product, written with registerApplication', async () => {
    const root = {
      'src/index.js': `import { registerApplication, start } from 'single-spa';
registerApplication({ name: '@loja/menu', app: () => System.import('@loja/menu'), activeWhen: ['/'] });
registerApplication('@loja/pedidos', () => System.import('@loja/pedidos'), (location) => location.pathname.startsWith('/pedidos'));
registerApplication({ name: '@loja/ajuda', app: () => System.import('@loja/ajuda'), activeWhen: '/ajuda' });
start();`,
    };
    check(await screens({ root, pedidos: orders, menu, ajuda: help }));
  });

  test('when an application is on: everywhere, at the exact home, everywhere but one address, unknown', async () => {
    const { scans } = await ecosystem({
      root: {
        'src/index.js': `import { registerApplication } from 'single-spa';
const load = () => null;
const onOrders = (location) => location.pathname.startsWith('/pedidos');
registerApplication({ name: 'always', app: load, activeWhen: () => true });
registerApplication({ name: 'home', app: load, activeWhen: (location) => location.pathname === '/' });
registerApplication({ name: 'exact', app: load, activeWhen: pathToActiveWhen('/', true) });
registerApplication({ name: 'not-login', app: load, activeWhen: (location) => !location.pathname.startsWith('/login') });
registerApplication({ name: 'hash', app: load, activeWhen: (location) => location.hash.startsWith('#/conta') });
registerApplication({ name: 'named', app: load, activeWhen: onOrders });
registerApplication({ name: 'unknown', app: load, activeWhen: (location) => allowed(location) });`,
      },
    });
    const when = Object.fromEntries(
      scans[0]!.facts.flatMap((f) => (f.kind === 'mount' ? [[f.name, f.data.activeWhen]] : [])),
    );
    assert.deepEqual(when, {
      always: [],
      home: ['/'],
      exact: ['/'],
      'not-login': [],
      hash: ['/conta'],
      named: ['/pedidos'],
      unknown: null,
    });
  });
});

describe('module federation', () => {
  const shell = (app: string): Files => ({
    'webpack.config.js': `module.exports = { name: 'shell', shared: [], remotes: { orders: 'orders@http://x/e.js' } };`,
    'src/index.jsx': `import('./bootstrap');`,
    'src/bootstrap.jsx': `import { App } from './App';\nimport './session';\ncreateRoot(document.body).render(<App />);`,
    'src/session.js': `window.addEventListener('session:end', () => {});`,
    'src/App.jsx': app,
  });
  const orders = {
    'webpack.config.js': `module.exports = { name: 'orders', exposes: { './App': './src/App' } };`,
    'src/App.jsx': `export default () => <><nav data-testid="tabs" /><Routes>
  <Route index element={<List />} />
  <Route path=":id" element={<Order />} />
</Routes></>;
const List = ${button('list')};
const Order = ${button('order')};`,
  };

  test('an address handed over to another repository becomes one screen for each route there', async () => {
    const found = await screens({
      shell: shell(`const Orders = lazy(() => import('orders/App'));
export const App = () => <><Header /><Routes>
  <Route path="/" element={<Home />} />
  <Route path="/pedidos/*" element={<Orders />} />
</Routes></>;
const Header = ${button('header')};
const Home = ${button('home')};`),
      orders,
    });
    assert.deepEqual(Object.keys(found), ['shell:/', 'shell:/pedidos', 'shell:/pedidos/:id', 'shell:*']);
    assert.deepEqual(shows(found, 'shell:/'), ['shell/testid/home']);
    assert.deepEqual(shows(found, 'shell:/pedidos'), ['orders/testid/list', 'orders/testid/tabs']);
    assert.deepEqual(shows(found, 'shell:/pedidos/:id'), ['orders/testid/order', 'orders/testid/tabs']);
    // The header and a file that is imported only for what it does.
    assert.deepEqual(shows(found, 'shell:*'), ['shell/subscribe/session:end', 'shell/testid/header']);
  });

  test('routes that another repository has for itself do not become screens of a page that only shows a piece', async () => {
    const found = await screens({
      shell: shell(`const Orders = lazy(() => import('orders/App'));
export const App = () => <Routes><Route path="/painel" element={<Orders />} /></Routes>;`),
      orders,
    });
    assert.deepEqual(
      Object.keys(found).filter((id) => id.startsWith('shell')),
      ['shell:/painel', 'shell:*'],
    );
    const everything = ['orders/testid/list', 'orders/testid/order', 'orders/testid/tabs'];
    assert.deepEqual(shows(found, 'shell:/painel'), everything);
  });
});

describe('routes of one repository', () => {
  const app = (files: Files): Record<string, Files> => ({
    app: { 'src/main.jsx': `import App from './App';\ncreateRoot(document.body).render(<App />);`, ...files },
  });

  test('a layout around some addresses is part of each one, and around all of them it is the frame', async () => {
    const found = await screens(
      app({
        'src/App.jsx': `export default () => <Routes>
  <Route element={<Frame />}>
    <Route path="/" element={<Home />} />
    <Route path="/conta" element={<Account />}>
      <Route index element={<Data />} />
      <Route path="senha" element={<Password />} />
    </Route>
  </Route>
</Routes>;
const Frame = ${button('frame')};
const Home = ${button('home')};
const Account = ${button('account')};
const Data = ${button('data')};
const Password = ${button('password')};`,
      }),
    );
    assert.deepEqual(shows(found, 'app:/'), ['app/testid/home']);
    assert.deepEqual(shows(found, 'app:/conta'), ['app/testid/account', 'app/testid/data']);
    assert.deepEqual(shows(found, 'app:/conta/senha'), ['app/testid/account', 'app/testid/password']);
    assert.deepEqual(shows(found, 'app:*'), ['app/testid/frame']);
  });

  test('React Router 5: the screen goes inside the route, and routes inside it repeat how the address begins', async () => {
    const found = await screens(
      app({
        'src/App.jsx': `import Orders from './Orders';
export default () => <Switch>
  <Route exact path="/"><Home /></Route>
  <Route path="/pedidos"><Orders /></Route>
</Switch>;
const Home = ${button('home')};`,
        'src/Orders.jsx': `export default () => { const match = useRouteMatch(); return <Switch>
  <Route path="/pedidos/:id"><Order /></Route>
  <Route path="/pedidos"><List /></Route>
</Switch>; };
const List = ${button('list')};
const Order = ${button('order')};`,
      }),
    );
    assert.deepEqual(Object.keys(found).sort(), ['app:/', 'app:/pedidos', 'app:/pedidos/:id']);
    assert.deepEqual(shows(found, 'app:/pedidos'), ['app/testid/list']);
    assert.deepEqual(shows(found, 'app:/pedidos/:id'), ['app/testid/order']);
  });

  test('routes gathered from several files keep the address they are put under', async () => {
    const found = await screens({
      app: {
        'src/main.js': `import App from './App.vue';\nimport router from './router';\ncreateApp(App).use(router).mount('#app');`,
        'src/App.vue': `<template><Bar /><router-view /></template>\n<script setup>\nimport Bar from './Bar.vue';\n</script>`,
        'src/Bar.vue': `<template><i /></template>\n<script setup>\nwindow.addEventListener('session:end', () => {});\n</script>`,
        'src/router.js': `import { orders } from './orders/routes';
export default createRouter({ routes: [
  { path: '/', component: () => import('./Home.vue') },
  { path: '/pedidos', children: orders },
] });`,
        'src/orders/routes.js': `export const orders = [
  { path: '', component: () => import('./List.vue') },
  { path: ':id', component: () => import('./Order.vue') },
];`,
        'src/Home.vue': `<script setup>\nfetch('/api/home');\n</script>`,
        'src/orders/List.vue': `<script setup>\nfetch('/api/orders');\n</script>`,
        'src/orders/Order.vue': `<script setup>\nfetch('/api/order');\n</script>`,
      },
    });
    assert.deepEqual(shows(found, 'app:/'), ['app/call/GET_/api/home']);
    assert.deepEqual(shows(found, 'app:/pedidos'), ['app/call/GET_/api/orders']);
    assert.deepEqual(shows(found, 'app:/pedidos/:id'), ['app/call/GET_/api/order']);
    assert.deepEqual(shows(found, 'app:*'), ['app/subscribe/session:end']);
    assert.equal(Object.keys(found).length, 4);
  });

  test('a file that hands over many parts: only the one with the addresses surrounds the screens', async () => {
    const found = await screens({
      app: {
        'src/index.js': `export const root = getAsyncLifecycle(() => import('./Root'), options);
export const card = getAsyncLifecycle(() => import('./Card'), options);`,
        'src/Root.jsx': `export default () => <><Title /><Routes><Route path="/fila" element={<Queue />} /></Routes></>;
const Title = ${button('title')};
const Queue = ${button('queue')};`,
        'src/Card.jsx': `export default ${button('card')};`,
      },
    });
    assert.deepEqual(shows(found, 'app:/fila'), ['app/testid/queue']);
    assert.deepEqual(shows(found, 'app:*'), ['app/testid/title']);
  });
});
