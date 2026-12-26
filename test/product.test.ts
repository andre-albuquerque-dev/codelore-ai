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
    casca: {
      'package.json': pkg(['single-spa', 'single-spa-layout'], { scripts: { start: 'webpack --port 9000' } }),
      'webpack.config.js': `module.exports = () => singleSpaDefaults({ orgName: 'loja', projectName: 'casca' });`,
      'src/index.ejs': `<script type="systemjs-importmap">
{ "imports": { "@loja/casca": "//localhost:9000/loja-casca.js" } }
</script>`,
      'src/layout.html': `<single-spa-router>
<!-- <application name="@loja/antigo"></application> -->
<application name="@loja/menu"></application>
<route path="pedidos"><application name="@loja/pedidos"></application></route>
</single-spa-router>`,
    },
    menu: application('@loja/menu'),
    pedidos: application('@loja/pedidos', {
      'src/App.vue': `<template><p data-testid="lista">x</p></template>
<script setup>fetch('https://api.publica.example/v1/dias'); fetch('/api/pedidos');</script>`,
    }),
  });

  const steps = rows(atlas, 'newmodule').map((row) => row.join(' '));
  assert.ok(!steps.some((step) => step.includes('index.ejs')), 'the shell itself is no example');
  assert.match(steps.join('\n'), /em que endereços ele aparece\. .*layout\.html:4/);
  assert.deepEqual(
    rows(atlas, 'setup').map((row) => row.at(-1)),
    [
      'O código não informa a porta. Veja no terminal',
      'O código não informa a porta. Veja no terminal',
      '`http://localhost:9000`',
    ],
  );

  const screen = atlas.pages.find(({ title }) => title.toLowerCase().includes('pedidos'))!;
  assert.match(screen.body, /Quem abre este endereço é o casca.*, e a tela vem do pedidos/);
  assert.doesNotMatch(screen.body, /no ar:[^.]*pedidos/);

  const down = recipe(atlas, 'down:module:@loja/pedidos')!;
  assert.equal(down.prediction.survives, null);
  assert.match(down.prediction.reason, /single-spa mantém as outras/);
  assert.ok(!recipe(atlas, 'down:module:@loja/antigo'));
  assert.doesNotMatch(JSON.stringify([atlas.recipes, atlas.findings]), /error boundary|Suspense/);

  // Nobody signs in to a public service of somebody else.
  const kinds = (name: string) =>
    atlas.recipes.filter(({ id }) => id.endsWith(name)).map(({ failure }) => failure);
  assert.ok(kinds('GET /api/pedidos').includes('expired'));
  assert.ok(kinds('/v1/dias').includes('error') && !kinds('/v1/dias').includes('expired'));
});

test('a module without protection in Vue does not ask for an error boundary', async () => {
  const atlas = await atlasOf({
    casca: {
      'package.json': pkg(['vue']),
      'webpack.config.js': `module.exports = { name: 'casca', remotes: { carrinho: 'carrinho@http://x/e.js' } };`,
      'src/main.js': `import App from './App.vue'; createApp(App).mount('#app');`,
      'src/App.vue': `<template><Carrinho /></template>
<script setup>import Carrinho from 'carrinho/Carrinho';</script>`,
    },
    carrinho: {
      'package.json': pkg(['vue']),
      'webpack.config.js': `module.exports = { name: 'carrinho', exposes: { './Carrinho': './src/Carrinho.vue' } };`,
      'src/Carrinho.vue': '<template><p>x</p></template>',
    },
  });
  const told = JSON.stringify([atlas.recipes, atlas.findings]);
  assert.match(told, /tratamento de erro/);
  assert.doesNotMatch(told, /error boundary|Suspense/);
});

test('a value of the browser: who reads it depends on who writes it, and the test starts where it is written', async () => {
  const atlas = await atlasOf({
    entrada: {
      'package.json': pkg(['react', 'react-router-dom']),
      'src/App.jsx': React({ '/entrar': 'Entrar' }),
      'src/Entrar.jsx': `export default () => <button data-testid="entrar" onClick={() => localStorage.setItem('loja.sessao', '1')} />;`,
    },
    conta: {
      'package.json': pkg(['react', 'react-router-dom']),
      'src/App.jsx': React({ '/conta': 'Conta' }),
      'src/Conta.jsx': `export default () => <p data-testid="nome">{localStorage.getItem('loja.sessao')}</p>;`,
      'src/solto.js': `export const carregar = () => fetch('/api/solta');`,
    },
  });
  const [lost, ...others] = impactOf(atlas, 'entrada').filter(({ journey }) => journey.route === '/conta');
  assert.match(
    lost!.because,
    /^A tela lê loja\.sessao, que só existe no navegador depois que entrada grava\./,
  );
  assert.deepEqual(others, []);
  assert.deepEqual(
    impactOf(atlas, 'conta').map(({ journey }) => journey.route),
    ['/conta'],
    'signing in does not depend on who reads the session',
  );
  const [first] = recipe(atlas, 'missing:loja.sessao')!.steps;
  assert.match(first!, /^Abra \/entrar, faça a ação que grava loja\.sessao .* e vá para \/conta\.$/);
  // Nobody is sent to an address that was never found.
  const loose = atlas.recipes.find(({ id }) => id === 'error:GET /api/solta')!;
  assert.match(loose.steps[0]!, /^Abra a tela que usa GET \/api\/solta\.$/);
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
  assert.match(calm(), /^Nenhuma ligação foi encontrada no código, então não dá para dizer/);
  assert.match(calm('package'), /copiado por quem usa/);
  assert.match(calm('api'), /não passam por nenhuma das telas lidas/);
});

test('commands, test names and documents show exactly as they were written', async () => {
  const atlas = await atlasOf({
    loja: {
      'package.json': pkg([], { scripts: { build: 'VERSAO=`git describe --tags` vite build' } }),
      'README.md': '# Loja\n\n## Como rodar\n\nInstale o Node e rode o comando start na raiz do projeto.\n',
      'src/a.test.js': "test('soma [1](page:repo-loja) e `x`', () => {});",
    },
  });
  assert.equal(rows(atlas, 'commands', 'loja')[0]!.at(-1), '`` VERSAO=`git describe --tags` vite build ``');
  assert.ok(JSON.stringify(rows(atlas, 'tests', 'loja')).includes(String.raw`soma \\[1\\](page:repo-loja)`));
  const [document] = rows(atlas, 'documents', 'loja');
  assert.match(document!.join(' '), /Como rodar\? \(Como rodar\)/);
});
