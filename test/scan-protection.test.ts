import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { data, facts, pkg, scan } from './fixtures/repo.ts';

const app = (files: Record<string, string>) =>
  scan({
    'package.json': pkg(['react', '@tanstack/react-query', 'swr', 'axios']),
    'webpack.config.js': `module.exports = { name: 'shell', shared: [], remotes: { cart: 'cart@http://x/e.js' } };`,
    ...files,
  });

const guarded = async (files: Record<string, string>) =>
  data(await app(files), 'import', 'cart/Badge')!.guarded;

const handled = async (files: Record<string, string>) =>
  facts(await app(files), 'call').map((fact) => fact.data.handled);

const BADGE = `const Badge = lazy(() => import('cart/Badge'));`;
const BOUNDARY = `export class Catch extends React.Component { componentDidCatch() {} render() { return this.props.children; } }`;

describe('remote modules', () => {
  test('protected by an error boundary, directly or in a parent from another file', async () => {
    const cases: Record<string, string>[] = [
      { 'src/App.jsx': `${BADGE}\nexport const App = () => <ErrorBoundary><Badge /></ErrorBoundary>;` },
      {
        'src/Catch.jsx': BOUNDARY,
        'src/App.jsx': `import { Catch } from './Catch';\n${BADGE}\nexport const App = () => <Catch><Badge /></Catch>;`,
      },
      {
        'src/Header.jsx': `${BADGE}\nexport const Header = () => <Badge />;`,
        'src/App.jsx': `import { Header } from './Header';\nexport const App = () => <ErrorBoundary><Header /></ErrorBoundary>;`,
      },
      { 'src/App.jsx': `${BADGE}\nexport default withErrorBoundary(Badge, { fallback: null });` },
      {
        'src/routes.jsx': `${BADGE}\nexport default createBrowserRouter([{ path: '/', errorElement: <Oops />, children: [{ path: 'c', element: <Badge /> }] }]);`,
      },
      {
        'src/routes.jsx': `${BADGE}\nexport default createBrowserRouter([{ path: '/c', Component: Badge, errorElement: <Oops /> }]);`,
      },
      {
        'src/routes.jsx': `export default [{ path: '/c', ErrorBoundary: Oops, lazy: () => import('cart/Badge') }];`,
      },
      { 'src/App.jsx': `const Badge = lazy(() => import('cart/Badge').catch(() => fallback));` },
      {
        'src/App.jsx': `const Badge = lazy(async () => { try { return await import('cart/Badge'); } catch { return none; } });`,
      },
      { 'src/App.jsx': `const load = () => import('cart/Badge').then(use, ignore);` },
      {
        'src/Badge.jsx': `export default lazy(() => import('cart/Badge'));`,
        'src/App.jsx': `import B from './Badge';\nexport const App = () => <ErrorBoundary><B /></ErrorBoundary>;`,
      },
    ];
    for (const files of cases) assert.equal(await guarded(files), true, JSON.stringify(files));
  });

  test('unprotected: nothing, Suspense only, or one use of two', async () => {
    for (const body of [
      `export const App = () => <Badge />;`,
      `export const App = () => <Suspense fallback={null}><Badge /></Suspense>;`,
      `export const A = () => <ErrorBoundary><Badge /></ErrorBoundary>;\nexport const B = () => <Badge />;`,
    ])
      assert.equal(await guarded({ 'src/App.jsx': `${BADGE}\n${body}` }), false, body);
  });

  test('silent when nobody can tell where it is used, and when the import is only a type', async () => {
    assert.equal(await guarded({ 'src/lazy.js': `export ${BADGE}` }), null);
    const scanned = await app({ 'src/a.ts': `import { type Props } from 'cart/Badge';` });
    assert.equal(data(scanned, 'import', 'cart/Badge'), undefined);
  });
});

const API = `export const getX = () => fetch('/api/x');`;
const use = (body: string) => ({
  'src/api.js': API,
  'src/App.jsx': `import { getX } from './api';\n${body}`,
});

describe('requests: handled', () => {
  test('locally', async () => {
    for (const code of [
      `export async function f() { try { await fetch('/api/x'); } catch {} }`,
      `export const f = () => fetch('/api/x').then(ok).catch(report);`,
      `export const f = () => fetch('/api/x').then(ok, failed);`,
      `export async function f(ids) { try { await Promise.all(ids.map(async (id) => { await fetch('/api/x'); })); } catch {} }`,
      `export const f = () => Promise.allSettled([fetch('/api/x')]);`,
      `export class S { get() { return this.http.get('/api/x').pipe(catchError(() => of([]))); } }`,
      `export class S { get() { this.http.get('/api/x').subscribe({ next: show, error: report }); } }`,
    ])
      assert.deepEqual(await handled({ 'src/a.ts': code }), [true], code);
  });

  test('by the callers', async () => {
    for (const body of [
      `export async function load() { try { await getX(); } catch {} }`,
      `export const App = () => { useEffect(() => { getX().catch(report); }, []); };`,
      `export const App = () => { const { isError } = useQuery({ queryKey: ['x'], queryFn: getX }); return isError; };`,
      `export const App = () => { const m = useMutation({ mutationFn: () => getX(), onError: report }); };`,
      `export const App = () => { const { error } = useSWR('x', getX); return error; };`,
    ])
      assert.deepEqual(await handled(use(body)), [true], body);
  });

  test('through a custom hook whose result is checked by the screen', async () => {
    assert.deepEqual(
      await handled({
        ...use(`export const useX = () => useQuery({ queryKey: ['x'], queryFn: getX });`),
        'src/Screen.jsx': `import { useX } from './App';\nexport const Screen = () => { const { loadError } = useX(); };`,
      }),
      [true],
    );
    const SWR = `import useSWR from 'swr';\n`;
    assert.deepEqual(
      await handled({ 'src/u.js': `${SWR}export const useX = () => useSWR('/api/x', fetcher);` }),
      [null],
    );
    assert.deepEqual(
      await handled({
        'src/u.js': `${SWR}export function useX() { const { data, error } = useSWR('/api/x', openFetch); return { data, error }; }`,
      }),
      [true],
    );
  });

  test('by a global handler', async () => {
    const api = `import axios from 'axios';\nexport const save = () => axios.post('/api/x');\nexport const B = () => <button onClick={save} />;`;
    assert.deepEqual(
      await handled({
        'src/api.jsx': api,
        'src/setup.js': `axios.interceptors.response.use((r) => r, (e) => { toast(e.message); return Promise.reject(e); });`,
      }),
      [true],
    );
    assert.deepEqual(
      await handled({
        'src/api.jsx': api,
        'src/setup.js': `axios.interceptors.response.use((r) => r, (e) => Promise.reject(e));`,
      }),
      [false],
    );
    assert.deepEqual(
      await handled({
        ...use(`export const App = () => { const { data } = useQuery({ queryFn: getX }); };`),
        'src/client.js': `export const client = new QueryClient({ queryCache: new QueryCache({ onError: toast }) });`,
      }),
      [true],
    );
  });

  test('silent when the callers cannot be followed', async () => {
    const cases: Record<string, string>[] = [
      { 'src/api.js': API },
      use(`export const register = () => bus.on('x', getX);`),
      use(`export const save = () => getX();\nexport const App = () => <Form onSave={save} />;`),
    ];
    for (const files of cases) assert.deepEqual(await handled(files), [null], JSON.stringify(files));
  });
});

describe('requests: nobody handles', () => {
  test('a caller without catch, an event handler, an effect and the top level', async () => {
    for (const body of [
      `export const App = () => { useEffect(() => { getX().then(show); }, []); };`,
      `export const App = () => { async function go() { await getX(); } return <Button onClick={go} />; };`,
      `export const App = () => { const go = async () => { await getX(); }; return <form onSubmit={handleSubmit(go)} />; };`,
      `export const App = () => { const { data } = useQuery({ queryFn: getX }); };`,
      `getX().then(boot);`,
    ])
      assert.deepEqual(await handled(use(body)), [false], body);
    assert.deepEqual(
      await handled({ 'src/a.js': `export async function f() { await fetch('/api/x'); }\nf();` }),
      [false],
    );
  });
});

describe('requests gathered before they are awaited', () => {
  test('Promise.all inside try, allSettled, and a catch on the inner function of an effect', async () => {
    for (const code of [
      `export async function f(ids) { const tasks = ids.map((id) => { return fetch('/api/x'); }); await Promise.allSettled(tasks); }`,
      `export async function f(ids) { try { const tasks = ids.map(async (id) => { await fetch('/api/x'); }); await Promise.all(tasks); } catch {} }`,
      `export const useX = () => useEffect(() => { const load = async () => { await fetch('/api/x'); }; load().catch(report); }, []);`,
    ])
      assert.deepEqual(await handled({ 'src/a.js': code }), [true], code);
  });

  test('tests and mocks calling a function say nothing about the product', async () => {
    assert.deepEqual(
      await handled({
        ...use(`export async function load() { try { await getX(); } catch {} }`),
        'src/api.test.js': `import { getX } from './api';\nit('x', async () => { await getX(); });`,
      }),
      [true],
    );
  });
});
