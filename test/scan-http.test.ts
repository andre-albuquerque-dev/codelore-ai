import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { ecosystem, names, pkg, scan } from './fixtures/repo.ts';

const calls = async (files: Record<string, string>) =>
  names(await scan({ 'package.json': pkg(['axios', '@angular/core', 'ofetch']), ...files }), 'call');
const endpoints = async (files: Record<string, string>) => names(await scan(files), 'endpoint');

describe('requests', () => {
  test('fetch, axios with baseURL, constants, templates, URL objects and query strings', async () => {
    assert.deepEqual(
      await calls({
        'src/api.ts': `import axios from 'axios';
const BASE = process.env.API_URL;
const PATHS = { users: '/api/users' } as const;
const client = axios.create({ baseURL: '/api' });
export const a = () => fetch(\`\${BASE}/api/orders/\${id}?page=1\`, { method: 'post' });
export const b = () => client.get('products');
export const c = () => fetch(PATHS.users + '/' + userId);
export const d = () => { const url = new URL('/api/search', BASE); return fetch(url.toString()); };
export const e = () => axios({ url: '/api/ping', method: 'delete' });
export const f = () => axios.request({ url: '/api/pong' });
export const g = () => window.fetch('https://pay.example.com/v1/pay');`,
      }),
      [
        'DELETE /api/ping',
        'GET /api/pong',
        'GET /api/products',
        'GET /api/search',
        'GET /api/users/:userId',
        'GET https://pay.example.com/v1/pay',
        'POST /api/orders/:id',
      ],
    );
  });

  test('wrapper functions, wrapper classes and Angular HttpClient', async () => {
    assert.deepEqual(
      await calls({
        'src/http.ts': `export const get = (path) => fetch(\`\${API}\${path}\`);
export class Api { post(path) { return fetch(this.base + path, { method: 'POST' }); } }
export const apiClient = new Api();`,
        'src/a.ts': `import { get, apiClient } from './http';
get('/api/a');
apiClient.post('/api/b');`,
        'src/s.ts': `export class S { list() { return this.http.get<User[]>('/api/users'); } }`,
      }),
      ['GET /api/a', 'GET /api/users', 'POST /api/b'],
    );
  });

  test('a wrapper that catches covers its callers', async () => {
    const scanned = await scan({
      'src/http.js': `export async function get(path) { try { return await fetch(API + path); } catch { return null; } }`,
      'src/a.js': `import { get } from './http';\nget('/api/a');`,
    });
    assert.equal(scanned.facts.find((f) => f.kind === 'call')!.data.handled, true);
  });

  test('look-alikes are not requests', async () => {
    assert.deepEqual(
      await calls({
        'src/a.ts': `const apiCache = new Map();
apiCache.delete('users');
new Map().get('x');
httpHeaders.get('content-type');
request.get('host');
formData.get('name');
searchParams.get('q');
const api = new URLSearchParams(location.search); api.get('page');
router.get('/users', (req, res) => res.json([]));`,
        'src/mocks/handlers.ts': `fetch('/api/fake');`,
        'src/a.test.ts': `fetch('/api/fake');`,
      }),
      [],
    );
  });

  test('the key of SWR is a request only when it is an address', async () => {
    assert.deepEqual(
      await calls({
        'src/a.jsx': `import useSWR from 'swr';
export const useOrders = () => useSWR('/api/orders', get);
export const useSettings = () => useSWR('settings', load);`,
      }),
      ['GET /api/orders'],
    );
  });

  test('a method only known at runtime is not guessed', async () => {
    assert.deepEqual(
      await calls({
        'src/a.ts': `export const a = (method) => fetch('/api/a', { method });
export const b = (options) => fetch('/api/b', options);`,
      }),
      [],
    );
  });
});

describe('servers', () => {
  test('Express routers mounted with prefixes in other files, chains and all', async () => {
    assert.deepEqual(
      await endpoints({
        'src/app.js': `const routes = require('./routes');\nconst app = express();\napp.use('/api', routes);`,
        'src/routes.js': `const router = express.Router();
router.use('/users', require('./users'));
router.route('/orders').get(list).post(create);
router.all('/health', ok);
module.exports = router;`,
        'src/users.js': `const router = express.Router();\nrouter.get('/:id', show);\nmodule.exports = router;`,
      }),
      ['ALL /api/health', 'GET /api/orders', 'GET /api/users/:id', 'POST /api/orders'],
    );
  });

  test('Fastify, NestJS and OpenAPI in JSON and YAML', async () => {
    assert.deepEqual(
      await endpoints({
        'src/app.ts': `import items from './items';\nfastify.register(items, { prefix: '/v1' });\nfastify.route({ method: 'PUT', url: '/x', handler });`,
        'src/items.ts': `export default async function (fastify) { fastify.get('/items', { schema }, list); }`,
        'src/users.controller.ts': `@Controller('users') export class Users { @Get(':id') one() {} @Post() add() {} }`,
        'openapi.json': JSON.stringify({ servers: [{ url: '/api' }], paths: { '/a/{id}': { get: {} } } }),
        'docs/swagger.yaml': `paths:\n  /b:\n    delete: {}\n`,
      }),
      ['DELETE /b', 'GET /api/a/:id', 'GET /users/:id', 'GET /v1/items', 'POST /users', 'PUT /x'],
    );
  });

  test('Next.js API routes', async () => {
    assert.deepEqual(
      await endpoints({
        'package.json': JSON.stringify(pkg(['next'])),
        'pages/api/users/[id].ts': `export default function h(req, res) { if (req.method === 'DELETE') {} }`,
        'pages/api/ping.ts': `export default (req, res) => res.end();`,
        'src/app/api/orders/route.ts': `export async function GET() {}\nexport const POST = async () => {};`,
      }),
      ['ALL /api/ping', 'DELETE /api/users/:id', 'GET /api/orders', 'POST /api/orders'],
    );
  });
});

describe('matching across repositories', () => {
  const api = {
    'src/s.js': `app.get('/api/users/:id', h);\napp.all('/api/health', h);\napp.get('/api/files/:name', h);`,
  };

  test('parameters, any-method routes and partly known segments', async () => {
    const { rules, contracts } = await ecosystem({
      api,
      web: {
        'src/a.js': `fetch('/api/users/' + id); fetch('/api/health', { method: 'HEAD' }); fetch(\`/api/files/report-\${id}\`);
fetch(\`/\${resource}/\${id}\`); fetch('https://other.example.com/x'); fetch('/api/gone');`,
      },
    });
    assert.deepEqual(rules('call-without-endpoint'), ['GET /api/gone']);
    assert.equal(contracts.filter((c) => c.to === 'api').length, 3);
  });
});
