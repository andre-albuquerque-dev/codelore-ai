import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { data, ecosystem, facts, names, pkg, scan } from './fixtures/repo.ts';

const remotes = async (files: Record<string, string>) => {
  const scanned = await scan(files);
  return Object.fromEntries(
    names(scanned, 'remote').map((name) => [name, data(scanned, 'remote', name)!.container]),
  );
};

describe('Module Federation options', () => {
  test('webpack CommonJS', async () => {
    const scanned = await scan({
      'webpack.config.js': `const { ModuleFederationPlugin } = require('webpack').container;
module.exports = { devServer: { port: 3001 }, plugins: [new ModuleFederationPlugin({
  name: 'catalog', filename: 'remoteEntry.js',
  exposes: { './Product': './src/Product' },
  remotes: { cart: 'cart@http://localhost:3002/remoteEntry.js' },
  shared: { react: { singleton: true, requiredVersion: '^18.0.0' } },
})] };`,
      'src/Product.jsx': 'export default () => null;',
    });
    assert.deepEqual(names(scanned, 'container'), ['catalog']);
    assert.equal(data(scanned, 'expose', './Product')!.target, 'src/Product.jsx');
    assert.equal(data(scanned, 'remote', 'cart')!.url, 'http://localhost:3002/remoteEntry.js');
    assert.deepEqual(data(scanned, 'shared', 'react'), { singleton: true, version: '^18.0.0' });
    assert.deepEqual(names(scanned, 'port'), ['3001']);
  });

  test('enhanced, rspack, rsbuild and both Vite plugins', async () => {
    for (const code of [
      `import { ModuleFederationPlugin } from '@module-federation/enhanced/webpack';
       export default { plugins: [new ModuleFederationPlugin({ name: 'host', remotes: { cart: 'cart@http://x/mf-manifest.json' } })] };`,
      `const rspack = require('@rspack/core');
       module.exports = { plugins: [new rspack.container.ModuleFederationPlugin({ name: 'host', remotes: { cart: 'cart@http://x/e.js' } })] };`,
      `import { pluginModuleFederation } from '@module-federation/rsbuild-plugin';
       export default { plugins: [pluginModuleFederation({ name: 'host', remotes: { cart: 'cart@http://x/e.js' } })] };`,
      `import federation from '@originjs/vite-plugin-federation';
       export default { plugins: [federation({ name: 'host', remotes: { cart: 'http://x/assets/remoteEntry.js' } })] };`,
      `import { federation } from '@module-federation/vite';
       export default { plugins: [federation({ name: 'host', remotes: { cart: { type: 'module', name: 'cart', entry: 'http://x/e.js' } } })] };`,
    ])
      assert.deepEqual(await remotes({ 'vite.config.mjs': code }), { cart: 'cart' }, code);
  });

  test('remotes as array, promise, environment and helper function', async () => {
    assert.deepEqual(
      await remotes({
        'webpack.config.js': `const remote = (name) => \`\${name}@\${process.env.CDN}/remoteEntry.js\`;
module.exports = { name: 'host', shared: [], remotes: {
  cart: \`cart@\${process.env.CART_URL}/remoteEntry.js\`,
  account: remote('account'),
  lazy: \`promise new Promise((resolve) => { script.src = 'http://user@host/e.js'; })\`,
} };`,
      }),
      { account: 'account', cart: 'cart', lazy: 'lazy' },
    );
    assert.deepEqual(
      await remotes({
        'webpack.config.js': `module.exports = { name: 'host', remotes: ['cart@http://x/e.js'], shared: [] };`,
      }),
      { cart: 'cart' },
    );
  });

  test('options and shared libraries spread from another file, the last key winning', async () => {
    const scanned = await scan({
      'webpack.config.js': `const base = require('./base');
const deps = require('./package.json').dependencies;
new ModuleFederationPlugin({ ...base, name: 'cart', exposes: { './Cart': './src/Cart' },
  shared: { ...deps, ...base.shared, react: { singleton: true } } });`,
      'base.js': `module.exports = { remotes: { ui: 'ui@http://x/e.js' }, shared: { react: { singleton: false } } };`,
      'package.json': pkg(['react']),
    });
    assert.deepEqual(names(scanned, 'remote'), ['ui']);
    assert.equal(data(scanned, 'shared', 'react')!.singleton, true);
  });

  test('a singleton that cannot be read is not reported as missing', async () => {
    const { rules } = await ecosystem({
      app: {
        'webpack.config.js': `module.exports = { name: 'a', remotes: {}, shared: {
  react: { singleton: isProduction },
  'react-dom': { ...defaults, singleton: flags.single },
  vue: { singleton: false },
} };`,
      },
    });
    assert.deepEqual(rules('shared-not-singleton'), ['vue']);
  });

  test('the originjs plugin has no singleton option to miss', async () => {
    const { rules } = await ecosystem({
      app: {
        'vite.config.js': `import federation from '@originjs/vite-plugin-federation';
export default { plugins: [federation({ name: 'a', remotes: {}, shared: ['vue'] })] };`,
      },
    });
    assert.deepEqual(rules('shared-not-singleton'), []);
  });

  test('runtime API: init, createInstance, registerRemotes and loadRemote', async () => {
    const scanned = await scan({
      'src/boot.ts': `import { init, createInstance, registerRemotes, loadRemote } from '@module-federation/runtime';
init({ name: 'host', remotes: [{ name: 'cart', entry: 'http://x/a.json' }] });
createInstance({ name: 'host', remotes: [{ name: 'shop', alias: 'store', entry: 'http://x/b.json' }] });
registerRemotes([{ name: 'account', entry: 'http://x/c.json' }]);
export const badge = () => loadRemote('cart/Badge');`,
      'package.json': pkg(['@module-federation/runtime']),
    });
    assert.deepEqual(names(scanned, 'remote'), ['account', 'cart', 'store']);
    assert.deepEqual(names(scanned, 'import'), ['cart/Badge']);
  });

  test('objects that only look like federation options', async () => {
    const scanned = await scan({
      'src/a.ts': `export const form = { name: 'user', shared: true };
export const git = { remotes: ['origin'] };`,
    });
    assert.deepEqual([...names(scanned, 'container'), ...names(scanned, 'remote')], []);
  });
});

describe('Native Federation and Angular', () => {
  test('withNativeFederation, the manifest and both forms of loadRemoteModule', async () => {
    const scanned = await scan({
      'federation.config.js': `const { withNativeFederation, shareAll } = require('@angular-architects/native-federation/config');
module.exports = withNativeFederation({ name: 'shell',
  exposes: { './Widget': './src/widget.ts' },
  shared: { ...shareAll({ singleton: true }) } });`,
      'public/federation.manifest.json': { cart: 'http://localhost:4201/remoteEntry.json' },
      'src/widget.ts': 'export class Widget {}',
      'package.json': pkg(['@angular-architects/native-federation']),
      'src/routes.ts': `import { loadRemoteModule } from '@angular-architects/native-federation';
export const routes = [
  { path: 'cart', loadComponent: () => loadRemoteModule('cart', './Badge').then((m) => m.Badge) },
  { path: 'pay', loadChildren: () => loadRemoteModule({ remoteName: 'pay', exposedModule: './Module' }) },
];`,
    });
    assert.deepEqual(names(scanned, 'container'), ['shell']);
    assert.equal(data(scanned, 'container', 'shell')!.tech, 'native-federation');
    assert.deepEqual(names(scanned, 'remote'), ['cart']);
    assert.deepEqual(names(scanned, 'import'), ['cart/Badge', 'pay/Module']);
    assert.deepEqual(names(scanned, 'route'), ['/cart', '/pay']);
  });

  test('a lazy route that fails is not announced as a blank screen', async () => {
    const { rules } = await ecosystem({
      shell: {
        'package.json': pkg(['@angular/core']),
        'federation.manifest.json': { cart: 'http://x/e.json' },
        'src/routes.ts': `export const routes = [{ path: 'cart', loadComponent: () => loadRemoteModule('cart', './Badge') }];`,
      },
      cart: {
        'federation.config.js': `module.exports = withNativeFederation({ name: 'cart', exposes: { './Badge': './b.ts' } });`,
      },
    });
    assert.deepEqual(rules('remote-unguarded'), []);
  });
});

describe('single-spa and import maps', () => {
  test('both signatures of registerApplication, and loading is not static', async () => {
    const scanned = await scan({
      'src/root.ts': `import { registerApplication } from 'single-spa';
registerApplication({ name: '@o/nav', app: () => System.import('@o/nav'), activeWhen: ['/'] });
registerApplication('@o/cart', () => System.import('@o/cart'), (location) => location.pathname.startsWith('/cart'));`,
    });
    assert.deepEqual(names(scanned, 'mount'), ['@o/cart', '@o/nav']);
    for (const name of names(scanned, 'import'))
      assert.deepEqual(data(scanned, 'import', name), {
        container: name,
        module: '.',
        lazy: true,
        guarded: true,
      });
  });

  test('layout, import maps in html, ejs and json', async () => {
    const scanned = await scan({
      'src/layout.html': `<single-spa-router><route path="cart"><application name="@o/cart"></application></route></single-spa-router>`,
      'index.ejs': `<script type="systemjs-importmap">
<% if (isLocal) { %>
{ "imports": { "@o/nav": "http://x/nav.js" } }
<% } %>
</script>`,
      'import-map.json': { imports: { '@o/cart': 'http://x/cart.js' } },
    });
    assert.deepEqual(data(scanned, 'mount', '@o/cart')!.activeWhen, ['/cart']);
    assert.deepEqual(names(scanned, 'remote'), ['@o/cart', '@o/nav']);
  });

  test('a layout: everywhere, only at the exact address, and what is left in comments', async () => {
    const scanned = await scan({
      'src/layout.html': `<single-spa-router>
<!-- <route path="old"><application name="@o/old"></application></route> -->
<application name="@o/menu"></application>
<route path="/" exact><application name="@o/home"></application></route>
<route path="/cart/"><application name="@o/cart"></application><application name="@o/menu"></application></route>
<route default><application name="@o/lost"></application></route>
</single-spa-router>`,
    });
    const on = Object.fromEntries(facts(scanned, 'mount').map((f) => [f.name, f.data.activeWhen]));
    assert.deepEqual(on, { '@o/menu': [], '@o/home': ['/'], '@o/cart': ['/cart'], '@o/lost': ['/*'] });
  });

  test('singleSpaDefaults names the application', async () => {
    const scanned = await scan({
      'webpack.config.js': `module.exports = () => singleSpaDefaults({ orgName: 'o', projectName: 'cart' });`,
      'src/o-cart.js': 'export const bootstrap = 1;',
    });
    assert.deepEqual(names(scanned, 'container'), ['@o/cart']);
  });

  test('a public library in an import map is not a module nobody publishes', async () => {
    const { contracts } = await ecosystem({
      root: {
        'import-map.json': { imports: { react: 'https://cdn/react.js', '@o/cart': 'http://x/cart.js' } },
        'src/index.js': `import React from 'react';`,
      },
      cart: { 'webpack.config.js': `singleSpaDefaults({ orgName: 'o', projectName: 'cart' });` },
    });
    assert.deepEqual(
      contracts.map((c) => c.name),
      ['@o/cart'],
    );
  });
});
