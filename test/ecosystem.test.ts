import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { impactOf, isAt, neededFor } from '../src/impact.ts';
import type { Atlas, Observation } from '../src/model.ts';
import { resolveBlock } from '../src/pages/blocks.ts';
import { createSearch } from '../src/search.ts';
import { atlasOf, pkg, type Files } from './fixtures/repo.ts';

let atlas: Atlas;

const remote = (name: string, port: number, component: string, body: string): Files => ({
  'package.json': pkg(['react'], { name, scripts: { start: `webpack serve --port ${port}` } }),
  'webpack.config.js': `module.exports = { devServer: { port: ${port} }, plugins: [new ModuleFederationPlugin({
  name: '${name}', filename: 'remoteEntry.js', exposes: { './${component}': './src/${component}.jsx' } })] };`,
  [`src/${component}.jsx`]: body,
});

/** A shell with a menu around every screen, which nothing protects, and a list that an error boundary protects. */
before(async () => {
  atlas = await atlasOf({
    shell: {
      'package.json': pkg(['react', 'react-dom', 'react-router-dom'], {
        scripts: { start: 'webpack serve --port 3000' },
      }),
      'webpack.config.js': `module.exports = { devServer: { port: 3000 }, plugins: [new ModuleFederationPlugin({
  name: 'shell',
  remotes: {
    menu: 'menu@http://localhost:3001/remoteEntry.js',
    list: 'list@http://localhost:3002/remoteEntry.js',
  } })] };`,
      'src/App.jsx': `import { ErrorBoundary } from './ErrorBoundary';
const Menu = lazy(() => import('menu/Menu'));
const List = lazy(() => import('list/List'));
const Home = () => <main data-testid="home"><ErrorBoundary><Suspense><List /></Suspense></ErrorBoundary></main>;
const Item = () => <main data-testid="item"><ErrorBoundary><Suspense><List /></Suspense></ErrorBoundary></main>;
const Account = () => <main data-testid="account" />;
export const App = () => <BrowserRouter><Suspense><Menu /></Suspense><Routes>
  <Route path="/" element={<Home />} />
  <Route path="/item/:id" element={<Item />} />
  <Route path="/account" element={<Account />} />
</Routes></BrowserRouter>;`,
      'src/ErrorBoundary.jsx': `export class ErrorBoundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <p role="alert">This part is not available.</p> : this.props.children; }
}`,
    },
    menu: remote('menu', 3001, 'Menu', `export default () => <nav data-testid="menu" />;`),
    list: remote(
      'list',
      3002,
      'List',
      `export default () => { useEffect(() => { fetch('/api/items'); }, []); return <ul data-testid="list" />; };`,
    ),
  });
});

const observed = (id: string, screen: string, verdict: Observation['verdict'], detail: string): Atlas => {
  assert.ok(
    atlas.recipes.some((recipe) => recipe.id === id),
    id,
  );
  const seen = { verdict, detail, errors: [], url: '/', screen, ranAt: '', mark: '', code: {} };
  return {
    ...atlas,
    recipes: atlas.recipes.map((recipe) => (recipe.id === id ? { ...recipe, observed: seen } : recipe)),
  };
};

test('what surrounds every screen counts for all of them', () => {
  const account = atlas.journeys.find((journey) => journey.route === '/account')!;
  assert.ok(!account.contracts.some((id) => id.includes('menu')));
  assert.ok(neededFor(atlas, account).includes('menu'));

  const effects = (repo: string) =>
    Object.fromEntries(impactOf(atlas, repo).map(({ journey, effect }) => [journey.route, effect]));
  assert.deepEqual(effects('menu'), { '/': 'broke', '/account': 'broke', '/item/:id': 'broke' });
  assert.deepEqual(effects('list'), { '/': 'degraded', '/item/:id': 'degraded' });
});

test('a result of the lab counts only for the screen where it was seen', () => {
  const detail = 'It loses a part and says so.';
  const told = (screen: string) => {
    const impact = impactOf(observed('down:module:list', screen, 'degraded', detail), 'list');
    return ['/', '/item/:id'].map((route) => {
      const one = impact.find(({ journey }) => journey.route === route)!;
      return one.observed ? one.because : /error boundary/.test(one.because) && 'code';
    });
  };
  assert.deepEqual(told('/'), [detail, 'code']);
  assert.deepEqual(told('/item/:id'), ['code', detail]);
});

test('an address is recognised as the screen that opens there', () => {
  for (const [route, url, expected = true] of [
    ['/product/:id', '/product/p1'],
    ['/product/:id', '/#/product/p1'],
    ['/product/:id', '/product', false],
    ['/product/:id?', '/product'],
    ['/:lang?/offers', '/pt/offers'],
    ['/:lang?/offers', '/offers'],
    ['/order/:id(\\\\d+)', '/order/7'],
    ['/crème-brûlée', '/cr%C3%A8me-br%C3%BBl%C3%A9e'],
    ['/files/*', '/files/a/b'],
    ['/', '/'],
    ['/', '/account', false],
  ] as [string, string, boolean?][])
    assert.equal(isAt(route, url), expected, `${route} ${url}`);
});

test('the steps to add a microfrontend point to where the current ones do it', () => {
  const block = resolveBlock(atlas, 'newmodule');
  assert.ok(block?.type === 'table');
  const examples = block.rows.map(([, example]) => example);
  assert.match(examples[1]!, /3000.*3001.*3002/);
  assert.match(examples[2]!, /shell.*webpack\.config\.js:\d+/);
});

test('everyday words and endings do not change what a search finds', () => {
  const search = createSearch(atlas);
  const found = (query: string) => search(query, { limit: 5 }).map((result) => result.id);
  assert.ok(found('account').length);
  assert.deepEqual(found('how is it that we do the account'), found('account'));
  assert.deepEqual(found('accounts'), found('account'));
});
