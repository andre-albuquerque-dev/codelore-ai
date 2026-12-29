import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { parse } from 'yaml';
import { answerLine } from '../portal/src/answers.ts';
import { duration, minutesToPayOff } from '../portal/src/breakeven.ts';
import { openable } from '../portal/src/links.ts';
import { crowded, fitScale } from '../portal/src/map/frame.ts';
import { layoutMap, planMap, type Link, type Station } from '../portal/src/map/layout.ts';
import { renderMarkdown } from '../portal/src/markdown.ts';
import { claimsOf } from '../src/agents/draft.ts';
import { defectReport } from '../portal/src/report.ts';
import { formatRoute, parseRoute } from '../portal/src/route.ts';
import { commandsFor, prepare } from '../portal/src/start.ts';
import type { Atlas, Contract, Fact, Page, Recipe, Repo } from '../src/model.ts';
import { buildPortal } from '../src/portal.ts';

const temp = mkdtempSync(join(tmpdir(), 'codelore-portal-'));
after(() => rmSync(temp, { recursive: true, force: true }));

const repo = (id: string, role: Repo['role'], rest: Partial<Repo> = {}): Repo => ({
  id,
  title: id,
  summary: '',
  role,
  code: '',
  stack: [],
  files: 1,
  lines: 1,
  ...rest,
});
const line = { file: 'src/a.ts', line: 10, endLine: 12, quote: 'a\nb\nc' };
const start = (id: string): Fact => ({
  id: `${id}/command/start`,
  kind: 'command',
  repo: id,
  name: 'start',
  data: { run: 'node .', purpose: 'dev' },
  evidence: [line],
});
const contract = (kind: Contract['kind'], from: string, to: string | null, name: string): Contract => ({
  id: `${kind}:${from}>${to ?? '?'}:${name}`,
  kind,
  name,
  from,
  to,
  certainty: 'exact',
  facts: [],
  tested: false,
});
const page = (id: string, section: Page['section'], rest: Partial<Page> = {}): Page => ({
  id,
  section,
  title: id,
  summary: '',
  audience: [],
  body: '',
  author: 'template',
  status: 'draft',
  basis: {},
  ...rest,
});

const cart = contract('module', 'shell', 'cart', 'cart/Cart');
const orders = contract('api', 'cart', 'api', 'POST /orders');
const recipe: Recipe = {
  id: 'error:POST /orders',
  failure: 'error',
  title: 'POST /orders returns a 500 error',
  question: 'Can the user tell what happened?',
  repos: ['cart', 'api'],
  contract: orders.id,
  journeys: ['shell:/cart'],
  facts: ['cart/command/start'],
  route: '/cart',
  inject: { type: 'request', url: '/orders', reply: 'abort' },
  steps: ['Open the screen.', 'Send the order.'],
  console: 'window.fetch = broken;',
  playwright: '',
  expected: ['Warns about the failure.', 'The button works again.'],
  prediction: { survives: false, reason: '' },
  mark: 'todays-code',
};
const HOSTILE = '</script><script>alert(1)</script><img src=x onerror=alert(1)><!--';
const atlas: Atlas = {
  version: 1,
  name: `Store ${HOSTILE}`,
  summary: HOSTILE,
  generatedAt: '2026-12-01T12:00:00Z',
  repos: [
    repo('shell', 'shell'),
    repo('catalog', 'microfrontend'),
    repo('cart', 'microfrontend', {
      url: 'https://github.com/example/store',
      commit: 'abc1234def',
      folder: 'apps/cart/',
    }),
    repo('api', 'service'),
  ],
  coverage: {},
  facts: ['shell', 'catalog', 'cart', 'api'].map(start),
  contracts: [cart, orders, contract('module', 'shell', 'catalog', 'catalog/List')],
  journeys: [
    {
      id: 'shell:/cart',
      page: 'screen-shell-cart',
      title: 'Cart',
      route: '/cart',
      repos: ['shell', 'cart', 'api'],
      contracts: [cart.id, orders.id],
      steps: [
        { repo: 'shell', file: 'a.ts', facts: [] },
        { repo: 'cart', file: 'b.ts', via: cart.id, facts: [] },
        { repo: 'api', file: 'c.ts', via: orders.id, facts: [] },
      ],
    },
  ],
  features: [],
  changes: [],
  findings: ['remote-port-mismatch', 'env-file-ignored', 'contract-untested'].map((rule) => ({
    id: `${rule}:api`,
    rule,
    severity: 'medium',
    about: 'api',
    title: rule,
    why: '',
    fix: '',
    repos: ['api'],
    facts: [],
  })),
  recipes: [recipe],
  questions: [],
  material: [],
  glossary: [],
  pages: [page('overview', 'start', { body: HOSTILE, title: HOSTILE })],
};

test('every address survives the trip, and a broken one opens the map', () => {
  for (const id of ['event:a>b:cart:add', 'error:POST /api/orders/:id?x=1#y', 'screen 100% çã'])
    assert.deepEqual(parseRoute(formatRoute('contracts', id, { fact: id, empty: undefined })), {
      view: 'contracts',
      id,
      query: { fact: id },
    });
  assert.equal(parseRoute('#/nothing/x').view, 'map');
  assert.equal(parseRoute('').view, 'map');
  assert.equal(parseRoute('#/page/%E0%A4%A').id, '%E0%A4%A');
});

test('text of a page never becomes markup', () => {
  const pages = new Map([['repo-api', page('repo-api', 'repos')]]);
  const body = `<img src=x onerror="alert(1)"> <script>alert(1)</script>

<iframe src="https://example.com"></iframe>

[a](javascript:alert(1)) [b](JaVaScRiPt:alert(1)) [c](data:text/html,x) [d](&#106;avascript:alert(1)) [e](//example.com) [f](vbscript:x)

![portrait](https://example.com/tracker.png)

| <img src=x onerror=alert(1)> | [g](javascript:alert(1)) |
| --- | --- |
| <b>x</b> | \`<img>\` |

[ok](https://example.com/a) [page](page:repo-api) [map](view:map) [defect](recipe:${encodeURIComponent(recipe.id)}) [missing](page:nothing)`;
  const { content } = renderMarkdown(body, {
    link: (href) => openable(href, pages),
    citation: () => null,
    block: () => null,
    wide: (_tag, _label, child) => child,
  });
  const html = renderToStaticMarkup(createElement('div', null, content));
  assert.doesNotMatch(html, /<(img|script|iframe|b)\b/i);
  assert.deepEqual(
    [...html.matchAll(/href="([^"]*)"/g)].map(([, href]) => href),
    ['https://example.com/a', '#/repos/repo-api', '#/map', '#/lab/error:POST%20/orders'],
  );
  assert.match(html, /portrait/);
});

test('every word a reader sees was in a sentence somebody checked', () => {
  const body = `A *strong* opening with a [shortcut](view:map).
## Heading stuck to the text
Text below the heading.
{{map}}
Text below the block.

Old style heading
---

> A quote from someone,
in two lines.

- Item
  - Inside item

    Paragraph of the item

1. Step with \`code\`

| Cause | Effect |
| --- | --- |
| Outage | Blank screen |

![Portrait](https://example.com/x.png "tooltip")

[Gone]: https://example.com "Hidden"
`;
  const { content } = renderMarkdown(body, {
    link: () => undefined,
    citation: () => null,
    block: () => null,
    wide: (_tag, _label, child) => child,
  });
  const words = (text: string) => new Set(text.match(/\p{L}+/gu));
  const seen = words(renderToStaticMarkup(createElement('div', null, content)).replace(/<[^>]*>/g, ' '));
  const claims = claimsOf({ title: 'Page', summary: 'Summary of the page.', body });
  assert.ok(seen.has('Inside') && seen.has('Blank') && seen.has('Portrait'));
  assert.deepEqual([...seen.difference(words(claims.map(({ text }) => text).join(' ')))], []);
  assert.ok(claims.some(({ text }) => text === 'Outage: Blank screen'));
});

test('a page opens only known addresses, whatever the Markdown library lets through', () => {
  const source = { repo: 'api', file: 'docs/a.md' };
  for (const href of [
    'javascript:alert(1)',
    'JaVaScRiPt:alert(1)',
    ' javascript:alert(1)',
    'data:text/html,x',
    'vbscript:x',
    'file:///etc/passwd',
    'blob:https://example.com/x',
    '//example.com',
    'view:nothing',
    'https://',
  ])
    for (const from of [undefined, source]) assert.equal(openable(href, new Map(), from), undefined, href);
  assert.deepEqual(openable('https://example.com', new Map()), {
    href: 'https://example.com',
    external: true,
  });
});

test('documents of the library reach each other, and nothing outside', () => {
  const target = { source: { repo: 'api', file: 'docs/b.md' } };
  const pages = new Map([['material-api-docs-b-md', page('material-api-docs-b-md', 'library', target)]]);
  const source = { repo: 'api', file: 'docs/a.md' };
  assert.equal(openable('b.md', pages, source)?.href, '#/page/material-api-docs-b-md');
  assert.equal(openable('../secret.md', pages, source), undefined);
  assert.equal(openable('b.md', pages), undefined);
});

test('citations and blocks reach their handlers, except inside code', () => {
  const seen: string[] = [];
  const { headings } = renderMarkdown(
    'Uses port [[api/port/4000]].\n\n{{map}}\n\n{{journey shell:/cart}}\n\n```\n{{map}}\n```\n\n## How to run\n\n## How to run',
    {
      link: () => undefined,
      citation: (id) => void seen.push(`fact ${id}`),
      block: (name, target) => void seen.push(`block ${name} ${target ?? ''}`.trim()),
      wide: (_tag, _label, child) => child,
    },
  );
  assert.deepEqual(seen, ['fact api/port/4000', 'block map', 'block journey shell:/cart']);
  assert.deepEqual(
    headings.map((heading) => heading.id),
    ['how-to-run', 'how-to-run-2'],
  );
});

test('the portal is one file that asks the network for nothing and runs nothing from the data', async () => {
  const file = join(temp, 'sub', 'index.html');
  await buildPortal(atlas, file);
  const html = readFileSync(file, 'utf8');
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  assert.equal(scripts.length, 2);
  assert.deepEqual(JSON.parse(scripts[0]![2]!), atlas);
  assert.doesNotMatch(html.replace(scripts[1]![0], ''), /<img|onerror=alert\(1\)></i);
  const policy = /http-equiv="Content-Security-Policy" content="([^"]*)"/.exec(html)![1]!;
  assert.match(policy, /default-src 'none'/);
  assert.doesNotMatch(policy, /connect-src|unsafe|https?:/);
  assert.doesNotMatch(html, /<link\b|<script[^>]+src=|@import|url\(\s*["']?https?:/i);
});

test('the break-even needs every number and never guesses one', () => {
  const full = { people: 20, adoption: 50, weeks: 40, setupHours: 40, weeklyHours: 1 };
  assert.equal(minutesToPayOff(full), 12);
  assert.equal(minutesToPayOff({ ...full, people: undefined }), undefined);
  assert.equal(minutesToPayOff({ ...full, adoption: 0 }), undefined);
  assert.equal(minutesToPayOff({ ...full, adoption: 120 }), undefined);
  assert.equal(duration(125), '2 hours and 5 minutes');
  assert.equal(duration(0.5), '30 seconds');
});

test('an answer becomes one valid line of YAML', () => {
  const text = 'Team "Payments":\n channel #help';
  assert.deepEqual(parse(answerLine('owner:api', text, "Ana d'Ávila", '2026-12-25')), {
    'owner:api': { answer: 'Team "Payments": channel #help', by: "Ana d'Ávila", at: '2026-12-25' },
  });
});

test('the defect report carries steps, what was confirmed and the lines at the exact commit', () => {
  const report = defectReport(atlas, recipe, {
    effect: 'broke',
    note: 'It froze.',
    environment: 'staging',
    met: [1],
    day: 'Dec 25, 2026',
  });
  assert.match(report, /^# POST \/orders returns a 500 error: broke\n/);
  assert.match(report, /1\. Open the screen\.\n2\. Send the order\./);
  assert.match(report, /- \[ \] Warns about the failure\.\n- \[x\] The button works again\./);
  assert.match(
    report,
    /\[`src\/a\.ts:10`\]\(https:\/\/github\.com\/example\/store\/blob\/abc1234def\/apps\/cart\/src\/a\.ts#L10-L12\)/,
  );
});

test('preparing a screen asks only for what it uses, in the order that works', () => {
  const { needs, traps } = prepare(atlas, atlas.journeys[0]!);
  assert.deepEqual(
    needs.map((need) => need.repo),
    ['api', 'cart', 'shell'],
  );
  assert.deepEqual(
    traps.map((finding) => finding.rule),
    ['remote-port-mismatch', 'env-file-ignored'],
  );
  // The product declares the address of the cart at another port, so nothing proves that it loads the local one.
  assert.deepEqual(
    needs.filter((need) => need.elsewhere).map((need) => need.repo),
    ['cart'],
  );
  assert.equal(
    commandsFor(atlas.repos[2]!, needs[1]!),
    'git clone https://github.com/example/store\ncd store/apps/cart\nnpm install\nnpm run start',
  );
});

test('on the map whoever uses is on the left, cycles included, and names never cover each other', () => {
  const stations: Station[] = ['shell', 'a', 'b', 'api', 'alone'].map((id) => ({
    id,
    title: `Repository ${id}`,
    role: id === 'shell' ? 'shell' : 'other',
  }));
  const links: Link[] = [
    ['shell', 'a'],
    ['shell', 'b'],
    ['a', 'b'],
    ['b', 'a'],
    ['a', 'api'],
    ['b', 'api'],
  ].map(([from, to]) => ({ contract: `api:${from}>${to}:x`, kind: 'api', from: from!, to: to! }));
  const map = layoutMap(stations, links);
  const x = (id: string) => map.stations.find((station) => station.id === id)!.x;
  assert.equal(map.stations.length, stations.length);
  assert.ok(x('shell') < x('a') && x('a') < x('api') && x('b') < x('api'));
  for (const link of links) assert.ok(map.routes.get(link.contract)!.length > 0, link.contract);

  const phone = { width: 340, height: 420 };
  const narrow = planMap(stations, links)({ rows: 14, columns: 1 });
  const scale = fitScale(narrow, phone);
  assert.ok(crowded(narrow, scale * 0.4, new Set(['b'])).size > 0, 'too small for every name');
  assert.ok(!crowded(narrow, scale * 0.4, new Set(['b'])).has('b'), 'the chosen one keeps its name');
  assert.equal(crowded(narrow, 1).size, 0);
});
