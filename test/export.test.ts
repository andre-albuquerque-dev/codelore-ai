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
  title: `Defeito ${NASTY}`,
  question: `Aguenta?\n${NASTY}`,
  repos: ['loja'],
  journeys: [],
  facts: ['loja/call/GET_/a'],
  route: "/p/:id/o'brien",
  inject,
  steps: [`Abra ${NASTY}`],
  console: consoleSnippet(inject),
  playwright: playwrightSnippet(inject, "/p/:id/o'brien", 'brand'),
  expected: [`Nada ${NASTY}\nquebra`],
  prediction: { survives: null, reason: NASTY },
  mark: 'codigo-de-hoje',
});

const page: Page = {
  id: 'visao-geral',
  section: 'start',
  title: 'Visão <geral> & "tudo"',
  summary: 'Resumo',
  audience: ['dev'],
  body: `Texto com <script>alert(1)</script> e ${NASTY} [[loja/call/GET_/a]].\n\n> citação\n\n{{map}}\n\n{{repos}}\n\n[Simular](recipe:${encodeURIComponent('down:/a b')})`,
  author: 'template',
  status: 'draft',
  basis: {},
};

const atlas: Atlas = {
  version: 1,
  name: 'Loja Teste',
  summary: 'Produto <de> teste',
  generatedAt: '2026-12-01T00:00:00Z',
  repos: [
    {
      id: 'loja',
      title: 'Loja',
      summary: NASTY,
      role: 'shell',
      url: 'https://github.com/exemplo/loja',
      commit: 'abc123',
      folder: 'apps/web/',
      code: '',
      stack: [],
      files: 1,
      lines: 1,
    },
  ],
  coverage: {
    loja: Object.fromEntries(
      ['purpose', 'setup', 'test', 'architecture', 'config', 'deploy', 'owner', 'troubleshooting'].map(
        (q) => [q, { by: 'nobody', facts: [] }],
      ),
    ) as unknown as Atlas['coverage'][string],
  },
  facts: [
    {
      id: 'loja/call/GET_/a',
      kind: 'call',
      repo: 'loja',
      name: 'GET /a',
      data: { method: 'GET', path: '/a', client: 'fetch', handled: false },
      evidence: [{ file: 'src/(a) b.ts', line: 10, endLine: 14, quote: 'fetch("/a")' }],
    },
  ],
  contracts: [],
  journeys: [],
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
  const text = readFileSync(join(folder, 'visao-geral.md'), 'utf8');
  assert.match(text, /Ainda não aprovado por ninguém/);
  assert.match(
    text,
    /\[\^1\]: \[loja src\/\(a\) b\.ts:10\]\(https:\/\/github\.com\/exemplo\/loja\/blob\/abc123\/apps\/web\/src\/%28a%29%20b\.ts#L10-L14\)/,
  );
  assert.doesNotMatch(text, /<script>|\{\{map\}\}|\[\[/);
  assert.match(text, /^> citação$/m);
  assert.match(text, /\[Simular\]\(laboratorio\.md#defeito-down-a-b-\w+\)/);
  assert.match(text, /```mermaid\nflowchart LR\n  n0\["loja"\]/);
  assert.equal(renderPage(atlas, page), text);
  // A second export rewrites its own files. A file of someone else, or one that someone edited, stops it.
  writeFileSync(join(folder, 'visao-geral.md'), text.replaceAll('\n', '\r\n'));
  exportMarkdown(atlas, folder);
  const other = join(temp, 'other');
  exportMarkdown({ ...atlas, pages: [] }, other);
  for (const name of ['visao-geral.md', 'README.md']) {
    writeFileSync(join(other, name), 'meu');
    assert.throws(() => exportMarkdown(atlas, other), new RegExp(name));
    assert.equal(readFileSync(join(other, name), 'utf8'), 'meu');
    rmSync(join(other, name));
  }
});

test('a page that no longer exists leaves the folder, unless someone edited it', () => {
  const folder = join(temp, 'gone');
  const file = join(folder, 'visao-geral.md');
  const without = { ...atlas, pages: [] };
  exportMarkdown(atlas, folder);
  writeFileSync(join(folder, 'notas.md'), 'minhas');
  writeFileSync(file, 'editada');
  assert.throws(() => exportMarkdown(without, folder), /visao-geral\.md/);
  rmSync(file);
  exportMarkdown(atlas, folder);
  exportMarkdown(without, folder);
  assert.deepEqual([existsSync(file), readFileSync(join(folder, 'notas.md'), 'utf8')], [false, 'minhas']);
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

# Loja

<b>Vende</b> luminárias em <sua-cidade>.<script>alert(1)</script><!-- nota --> Use \`<b>\`.

\`\`\`html
<b>exemplo</b> [guia](docs/a.md)
\`\`\`

Veja o [guia](docs/a.md). &#xE000;999&#xE001;
`;
  const document = libraryPage('README.md', readme, { repo: 'loja' });
  assert.equal(document.title, 'Loja');
  assert.equal(document.summary.slice(0, 32), 'Vende luminárias em <sua-cidade>');
  const text = renderPage(atlas, document);
  assert.match(text, /Vende luminárias em &lt;sua-cidade>\.&lt;script>alert\(1\)&lt;\/script> Use `<b>`\./);
  assert.match(text, /^<b>exemplo<\/b> \[guia\]\(docs\/a\.md\)$/m);
  assert.match(
    text,
    /Veja o \[guia\]\(https:\/\/github\.com\/exemplo\/loja\/blob\/abc123\/apps\/web\/docs\/a\.md\)/,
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
  const lab = plan.pages.find((p) => p.key === 'laboratorio')!.body;
  assert.match(lab, /ac:name="expand"/);
  assert.equal(new Set(plan.pages.map((p) => p.title.toLowerCase())).size, plan.pages.length);
});

test('playwright: valid TypeScript strings with awkward names', () => {
  const spec = exportPlaywright(atlas);
  // Types are the only TypeScript in the file: without them it must parse as JavaScript.
  const script = spec
    .replace(/^import .*$/m, '')
    .replace(/: Record<string, string>/, '')
    .replace(/ as (Event & \{ repetido\?: boolean \}|CustomEvent)/g, '')
    .replace(/(\]|target)!/g, '$1');
  assert.doesNotThrow(() => new Function(script));
  assert.match(spec, /serviceWorkers: 'block'/);
  assert.match(spec, /'id': '',/);
  assert.match(spec, /page\.goto\(BASE_URL \+ '\/p\/' \+ PARAMS\['id'\]! \+ '\/o\\'brien'\);/);
  const real = exportPlaywright(atlas, { url: 'https://teste.exemplo.com/loja', examples: { id: 'p1' } });
  assert.match(real, /\?\? 'https:\/\/teste\.exemplo\.com\/loja'\)/);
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
    { key: 'inicio', title: 'Produto', body: '<p>índice</p>' },
    { key: 'a', parent: 'inicio', title: 'A', body: `<p>${text}</p>` },
  ],
});

for (const [kind, user] of [
  ['Cloud', 'qa@exemplo.test'],
  ['Data Center', undefined],
] as const) {
  test(`confluence ${kind}: create, skip, update, conflict, human edit, limits and access`, async () => {
    const fake = await fakeConfluence();
    const env = {
      CONFLUENCE_URL: fake.address,
      CONFLUENCE_SPACE: 'DOC',
      CONFLUENCE_TOKEN: 'segredo-123',
      CONFLUENCE_USER: user,
    };
    const folder = join(temp, kind);
    const run = async (text: string, publish = true) =>
      (await publishConfluence(plan(text), { folder, publish, env })).map((r) => r.action);
    const writes = () => fake.log.filter((line) => !line.startsWith('GET')).length;

    assert.deepEqual(await run('um', false), ['create', 'create']);
    assert.equal(writes(), 0);
    fake.state.limited = 2;
    assert.deepEqual(await run('um'), ['create', 'create']);
    assert.ok(fake.log.every((line) => line.endsWith(user ? 'Basic' : 'Bearer')));
    assert.ok(fake.log.some((line) => line.includes(user ? '/api/v2/pages' : '/rest/api/content')));

    const before = writes();
    assert.deepEqual(await run('um'), ['skip', 'skip']);
    assert.equal(writes(), before);
    assert.deepEqual(await run('dois', false), ['skip', 'update']);
    fake.state.conflicts = 1;
    assert.deepEqual(await run('dois'), ['skip', 'update']);
    assert.equal(fake.pages[1]!.version.number, 2);

    // Renamed by a person: still found by label, and left alone, whatever they wrote about the change.
    const message = 'codelore estava errado, corrigi';
    Object.assign(fake.pages[1]!, { title: 'A renomeada', version: { number: 3, message } });
    const [, edited] = await publishConfluence(plan('três'), { folder, publish: true, env });
    assert.equal(edited!.action, 'blocked');
    assert.match(edited!.reason!, /Alguém editou/);
    assert.equal(fake.pages.length, 2);
    assert.equal(fake.pages[1]!.version.number, 3);
    fake.pages[1]!.version = { number: 4, message: 'Codelore pode atualizar' };
    assert.deepEqual(await run('três'), ['skip', 'update']);

    // A page someone else made with our title is never touched.
    fake.pages.push({ id: '3', title: 'B', version: { number: 1 }, labels: [] });
    const foreign = { pages: [{ key: 'b', title: 'B', body: '<p/>' }] };
    const [theirs] = await publishConfluence(foreign, { folder, publish: true, env });
    assert.equal(theirs!.action, 'blocked');

    fake.state.denied = true;
    await assert.rejects(run('um'), (error: Error) => {
      assert.match(error.message, /401/);
      assert.doesNotMatch(error.message, /segredo-123/);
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
    CONFLUENCE_URL: 'http://intranet.exemplo.test',
    CONFLUENCE_SPACE: 'D',
    CONFLUENCE_TOKEN: 't',
  };
  await assert.rejects(publishConfluence(plan('x'), { folder, env }), /https/);
  env.CONFLUENCE_URL = 'https://ana:senha-da-ana@confluence.invalid';
  await assert.rejects(publishConfluence(plan('x'), { folder, env }), (error: Error) => {
    assert.match(error.message, /Tire o usuário e a senha/);
    return !error.message.includes('senha-da-ana');
  });
});
