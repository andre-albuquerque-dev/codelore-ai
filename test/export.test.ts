import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { planConfluence, publishConfluence, type ConfluencePlan } from '../src/export/confluence.ts';
import { exportMarkdown, renderPage } from '../src/export/markdown.ts';
import { exportPlaywright } from '../src/export/playwright.ts';
import { consoleSnippet, playwrightSnippet } from '../src/lab/snippets.ts';
import type { Atlas, Page, Recipe } from '../src/model.ts';
import { libraryPage } from '../src/pages/library.ts';

const NASTY = `x'"\`]]><b>&{{}}|\\/` + '\u0007';
const temp = mkdtempSync(join(tmpdir(), 'codelore-export-'));
after(() => rmSync(temp, { recursive: true, force: true }));

const recipe = (id: string, inject: Recipe['inject']): Recipe => ({
  id,
  failure: 'down',
  title: `Defect ${NASTY}`,
  question: `Does it hold?\n${NASTY}`,
  repos: ['store'],
  journeys: [],
  facts: ['store/call/GET_/a'],
  route: "/p/:id/o'brien",
  inject,
  steps: [`Open ${NASTY}`],
  console: consoleSnippet(inject),
  playwright: playwrightSnippet(inject, "/p/:id/o'brien", 'brand'),
  expected: [`Nothing ${NASTY}\nbreaks`],
  prediction: { survives: null, reason: NASTY },
  mark: 'todays-code',
});

const page: Page = {
  id: 'overview',
  section: 'start',
  title: 'Over<view> & "all"',
  summary: 'Summary',
  audience: ['dev'],
  body: `Text with <script>alert(1)</script> and ${NASTY} [[store/call/GET_/a]].\n\n> quote\n\n{{map}}\n\n{{repos}}\n\n[Simulate](recipe:${encodeURIComponent('down:/a b')})`,
  author: 'template',
  status: 'draft',
  basis: {},
};

const atlas: Atlas = {
  version: 1,
  name: 'Test Store',
  summary: 'Product <for> testing',
  generatedAt: '2026-12-01T00:00:00Z',
  repos: [
    {
      id: 'store',
      title: 'Store',
      summary: NASTY,
      role: 'shell',
      url: 'https://github.com/example/store',
      commit: 'abc123',
      folder: 'apps/web/',
      code: '',
      stack: [],
      files: 1,
      lines: 1,
    },
  ],
  coverage: {
    store: Object.fromEntries(
      ['purpose', 'setup', 'test', 'architecture', 'config', 'deploy', 'owner', 'troubleshooting'].map(
        (q) => [q, { by: 'nobody', facts: [] }],
      ),
    ) as unknown as Atlas['coverage'][string],
  },
  facts: [
    {
      id: 'store/call/GET_/a',
      kind: 'call',
      repo: 'store',
      name: 'GET /a',
      data: { method: 'GET', path: '/a', client: 'fetch', handled: false },
      evidence: [{ file: 'src/(a) b.ts', line: 10, endLine: 14, quote: 'fetch("/a")' }],
    },
  ],
  contracts: [],
  journeys: [],
  features: [],
  changes: [],
  findings: [],
  recipes: [
    recipe('down:/a b', { type: 'request', url: '^http://x/', reply: { status: 500, body: NASTY } }),
    recipe('drop', { type: 'event', name: NASTY, how: 'repeat' }),
    recipe('store', { type: 'storage', area: 'localStorage', key: NASTY, value: null }),
  ],
  questions: [],
  material: [],
  glossary: [],
  pages: [page],
};

test('markdown: links, proof at the exact commit, no HTML from repositories', () => {
  const folder = join(temp, 'md');
  const files = exportMarkdown(atlas, folder);
  assert.ok(files.every((file) => existsSync(file)));
  const text = readFileSync(join(folder, 'overview.md'), 'utf8');
  assert.match(text, /Nobody has approved it yet/);
  assert.match(
    text,
    /\[\^1\]: \[store src\/\(a\) b\.ts:10\]\(https:\/\/github\.com\/example\/store\/blob\/abc123\/apps\/web\/src\/%28a%29%20b\.ts#L10-L14\)/,
  );
  assert.doesNotMatch(text, /<script>|\{\{map\}\}|\[\[/);
  assert.match(text, /^> quote$/m);
  assert.match(text, /\[Simulate\]\(lab\.md#defect-down-a-b-\w+\)/);
  assert.match(text, /```mermaid\nflowchart LR\n  n0\["store"\]/);
  assert.equal(renderPage(atlas, page), text);
  // A second export rewrites its own files. A file of someone else, or one that someone edited, stops it.
  writeFileSync(join(folder, 'overview.md'), text.replaceAll('\n', '\r\n'));
  exportMarkdown(atlas, folder);
  const other = join(temp, 'other');
  exportMarkdown({ ...atlas, pages: [] }, other);
  for (const name of ['overview.md', 'README.md']) {
    writeFileSync(join(other, name), 'mine');
    assert.throws(() => exportMarkdown(atlas, other), new RegExp(name));
    assert.equal(readFileSync(join(other, name), 'utf8'), 'mine');
    rmSync(join(other, name));
  }
});

test('a page that no longer exists leaves the folder, unless someone edited it', () => {
  const folder = join(temp, 'gone');
  const file = join(folder, 'overview.md');
  const without = { ...atlas, pages: [] };
  exportMarkdown(atlas, folder);
  writeFileSync(join(folder, 'notes.md'), 'mine');
  writeFileSync(file, 'edited');
  assert.throws(() => exportMarkdown(without, folder), /overview\.md/);
  rmSync(file);
  exportMarkdown(atlas, folder);
  exportMarkdown(without, folder);
  assert.deepEqual([existsSync(file), readFileSync(join(folder, 'notes.md'), 'utf8')], [false, 'mine']);
});

test('a generated test without the address of the module never passes in silence', () => {
  const module = (url: string | null) =>
    exportPlaywright({
      ...atlas,
      recipes: [recipe('down:module:x', { type: 'request', url, method: undefined, reply: 'abort' })],
    });
  assert.match(module(null), /test\.fixme\(true, /);
  assert.doesNotMatch(module('^http://localhost:3002/'), /test\.fixme/);
});

test('a document that already existed keeps its words and its code, never its HTML', () => {
  const readme = `<p align="center"><img src="logo.png"></p>

# Store

<b>Sells</b> lamps in <your-city>.<script>alert(1)</script><!-- note --> Use \`<b>\`.

\`\`\`html
<b>example</b> [guide](docs/a.md)
\`\`\`

See the [guide](docs/a.md). &#xE000;999&#xE001;
`;
  const document = libraryPage('README.md', readme, { repo: 'store' });
  assert.equal(document.title, 'Store');
  assert.equal(document.summary.slice(0, 26), 'Sells lamps in <your-city>');
  const text = renderPage(atlas, document);
  assert.match(text, /Sells lamps in &lt;your-city>\.&lt;script>alert\(1\)&lt;\/script> Use `<b>`\./);
  assert.match(text, /^<b>example<\/b> \[guide\]\(docs\/a\.md\)$/m);
  assert.match(
    text,
    /See the \[guide\]\(https:\/\/github\.com\/example\/store\/blob\/abc123\/apps\/web\/docs\/a\.md\)/,
  );
  for (const { body } of planConfluence({ ...atlas, pages: [document] }).pages) wellFormed(body);
});

/** Every tag closes in order, and no `<` or `&` is loose. */
function wellFormed(xhtml: string) {
  const open: string[] = [];
  const rest = xhtml
    .replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, '')
    .replace(/<(\/?)([\w:-]+)(?:\s+[\w:-]+="[^"<]*")*\s*(\/?)>/g, (_, closing, name, empty) => {
      if (closing) assert.equal(open.pop(), name);
      else if (!empty) open.push(name);
      return '';
    });
  assert.deepEqual(open, []);
  assert.doesNotMatch(rest, /<|&(?!(amp|lt|gt|quot);)|[\u0000-\u0008\uE000-\uF8FF]/);
}

test('confluence: every page is well-formed with hostile text', () => {
  const plan = planConfluence(atlas);
  for (const { body } of plan.pages) wellFormed(body);
  const lab = plan.pages.find((p) => p.key === 'lab')!.body;
  assert.match(lab, /ac:name="expand"/);
  assert.equal(new Set(plan.pages.map((p) => p.title.toLowerCase())).size, plan.pages.length);
});

test('playwright: valid TypeScript strings with awkward names', () => {
  const spec = exportPlaywright(atlas);
  // Types are the only TypeScript in the file: without them it must parse as JavaScript.
  const script = spec
    .replace(/^import .*$/m, '')
    .replace(/: Record<string, string>/, '')
    .replace(/ as (Event & \{ repeated\?: boolean \}|CustomEvent)/g, '')
    .replace(/(\]|target)!/g, '$1');
  assert.doesNotThrow(() => new Function(script));
  assert.match(spec, /serviceWorkers: 'block'/);
  assert.match(spec, /'id': '',/);
  assert.match(spec, /page\.goto\(BASE_URL \+ '\/p\/' \+ PARAMS\['id'\]! \+ '\/o\\'brien'\);/);
  const real = exportPlaywright(atlas, { url: 'https://test.example.com/store', examples: { id: 'p1' } });
  assert.match(real, /\?\? 'https:\/\/test\.example\.com\/store'\)/);
  assert.match(real, /'id': 'p1',/);
  assert.match(spec, /\(2\)'/);
});

interface Stored {
  id: string;
  title: string;
  version: { number: number; message?: string };
  labels: string[];
  property?: { id: string; value: unknown; version: { number: number } };
}

/** Enough of both Confluence APIs to publish against. */
async function fakeConfluence() {
  const pages: Stored[] = [];
  const log: string[] = [];
  const state = { limited: 0, conflicts: 0, denied: false };
  const server = createServer(async (req, res) => {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const body = raw ? JSON.parse(raw) : undefined;
    const url = new URL(req.url!, 'http://x');
    const path = url.pathname;
    const send = (status: number, data: unknown = {}, headers: Record<string, string> = {}) => {
      res.writeHead(status, { 'content-type': 'application/json', ...headers });
      res.end(JSON.stringify(data));
    };
    log.push(`${req.method} ${path} ${req.headers.authorization!.split(' ')[0]}`);
    if (state.denied) return send(401, { message: req.headers.authorization });
    if (state.limited > 0) return (state.limited--, send(429, {}, { 'retry-after': '0' }));
    if (path === '/api/v2/spaces') return send(200, { results: [{ id: '77' }] });
    if (path === '/rest/api/content/search') {
      const label = /label="([^"]+)"/.exec(url.searchParams.get('cql')!)![1]!;
      return send(200, { results: pages.filter((p) => p.labels.includes(label)) });
    }
    const listing = path === '/api/v2/pages' || path === '/rest/api/content';
    if (listing && req.method === 'GET')
      return send(200, { results: pages.filter((p) => p.title === url.searchParams.get('title')) });
    if (listing) {
      const created = { id: String(pages.length + 1), title: body.title, version: { number: 1 }, labels: [] };
      pages.push(created);
      return send(200, created);
    }
    const [, id, rest = ''] = /(?:pages|content)\/(\d+)(\/.*)?$/.exec(path)!;
    const found = pages[Number(id) - 1]!;
    if (rest === '/label') return (found.labels.push(body[0].name), send(200));
    if (rest.startsWith('/propert')) {
      if (req.method === 'GET')
        return path.startsWith('/api/v2')
          ? send(200, { results: found.property ? [found.property] : [] })
          : send(found.property ? 200 : 404, found.property);
      found.property = { id: '9', value: body.value, version: body.version ?? { number: 1 } };
      return send(200, found.property);
    }
    if (state.conflicts > 0) return (state.conflicts--, send(409));
    if (body.version.number !== found.version.number + 1) return send(409);
    Object.assign(found, { title: body.title, version: body.version });
    send(200, found);
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  after(() => server.close());
  const address = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  return { address, pages, log, state };
}

const plan = (text: string): ConfluencePlan => ({
  pages: [
    { key: 'home', title: 'Product', body: '<p>index</p>' },
    { key: 'a', parent: 'home', title: 'A', body: `<p>${text}</p>` },
  ],
});

for (const [kind, user] of [
  ['Cloud', 'qa@example.test'],
  ['Data Center', undefined],
] as const) {
  test(`confluence ${kind}: create, skip, update, conflict, human edit, limits and access`, async () => {
    const fake = await fakeConfluence();
    const env = {
      CONFLUENCE_URL: fake.address,
      CONFLUENCE_SPACE: 'DOC',
      CONFLUENCE_TOKEN: 'secret-123',
      CONFLUENCE_USER: user,
    };
    const folder = join(temp, kind);
    const run = async (text: string, publish = true) =>
      (await publishConfluence(plan(text), { folder, publish, env })).map((r) => r.action);
    const writes = () => fake.log.filter((line) => !line.startsWith('GET')).length;

    assert.deepEqual(await run('one', false), ['create', 'create']);
    assert.equal(writes(), 0);
    fake.state.limited = 2;
    assert.deepEqual(await run('one'), ['create', 'create']);
    assert.ok(fake.log.every((line) => line.endsWith(user ? 'Basic' : 'Bearer')));
    assert.ok(fake.log.some((line) => line.includes(user ? '/api/v2/pages' : '/rest/api/content')));

    const before = writes();
    assert.deepEqual(await run('one'), ['skip', 'skip']);
    assert.equal(writes(), before);
    assert.deepEqual(await run('two', false), ['skip', 'update']);
    fake.state.conflicts = 1;
    assert.deepEqual(await run('two'), ['skip', 'update']);
    assert.equal(fake.pages[1]!.version.number, 2);

    // Renamed by a person: still found by label, and left alone, whatever they wrote about the change.
    const message = 'codelore was wrong, I fixed it';
    Object.assign(fake.pages[1]!, { title: 'A renamed', version: { number: 3, message } });
    const [, edited] = await publishConfluence(plan('three'), { folder, publish: true, env });
    assert.equal(edited!.action, 'blocked');
    assert.match(edited!.reason!, /Someone edited/);
    assert.equal(fake.pages.length, 2);
    assert.equal(fake.pages[1]!.version.number, 3);
    fake.pages[1]!.version = { number: 4, message: 'Codelore pode atualizar' };
    assert.deepEqual(await run('three'), ['skip', 'update']);
    fake.pages[1]!.version = { number: fake.pages[1]!.version.number + 1, message: 'Codelore can update' };
    assert.deepEqual(await run('four'), ['skip', 'update']);

    // A page someone else made with our title is never touched.
    fake.pages.push({ id: '3', title: 'B', version: { number: 1 }, labels: [] });
    const foreign = { pages: [{ key: 'b', title: 'B', body: '<p/>' }] };
    const [theirs] = await publishConfluence(foreign, { folder, publish: true, env });
    assert.equal(theirs!.action, 'blocked');

    fake.state.denied = true;
    await assert.rejects(run('one'), (error: Error) => {
      assert.match(error.message, /401/);
      assert.doesNotMatch(error.message, /secret-123/);
      return true;
    });
  });
}

test('confluence: needs https and credentials to publish; dry run writes the files', async () => {
  const folder = join(temp, 'dry');
  const results = await publishConfluence(plan('x'), { folder, env: {} });
  assert.equal(results.length, 2);
  assert.ok(existsSync(join(folder, 'a.xhtml')));
  await assert.rejects(publishConfluence(plan('x'), { folder, publish: true, env: {} }), /CONFLUENCE_URL/);
  const env = {
    CONFLUENCE_URL: 'http://intranet.example.test',
    CONFLUENCE_SPACE: 'D',
    CONFLUENCE_TOKEN: 't',
  };
  await assert.rejects(publishConfluence(plan('x'), { folder, env }), /https/);
  env.CONFLUENCE_URL = 'https://@ana:ana-password@@confluence.invalid';
  await assert.rejects(publishConfluence(plan('x'), { folder, env }), (error: Error) => {
    assert.match(error.message, /Remove the user name and password/);
    return !error.message.includes('ana-password');
  });
});
