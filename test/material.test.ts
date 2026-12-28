import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { test } from 'node:test';
import { claimsOf } from '../src/agents/draft.ts';
import { advance, isTask, type Step } from '../src/agents/team.ts';
import { workLeft } from '../src/agents/work.ts';
import { buildAtlas } from '../src/atlas.ts';
import { checkHealth } from '../src/check.ts';
import { renderPage } from '../src/export/markdown.ts';
import { addFiles } from '../src/intake/add.ts';
import { planPages } from '../src/pages/plan.ts';
import type { Workspace } from '../src/workspace.ts';
import { workspaceOf } from './fixtures/repo.ts';

const REPO = {
  store: {
    'package.json': JSON.stringify({ name: 'store', scripts: { start: 'vite --port 3100' } }),
    'README.md': '# Store\n\nSells lamps.\n',
  },
};
const VTT = `WEBVTT

00:00:01.000 --> 00:00:03.000
<v Marina Souza>Let's talk about shipping. Rafael, can it be free above 200?</v>

00:00:04.000 --> 00:00:06.000
<v Rafael Lima>It can. I will ship it on Friday.</v>

00:00:07.000 --> 00:00:09.000
<v Marina Souza>Agreed, free shipping above 200.</v>
`;

const run = async (own: Workspace, only: string[] = []) => {
  const atlas = await buildAtlas(own);
  const work = workLeft(own, atlas, { only, runtime: 'test' });
  return { atlas, work, about: work.map(({ about }) => about) };
};
/** Plays every agent: the writer delivers `text`, and the reviewer agrees with everything. */
function finish(next: () => Step, text: string): Step {
  for (let turn = 0; turn < 6; turn++) {
    const step = next();
    if (!isTask(step)) return step;
    const order = readFileSync(step.read[0]!, 'utf8');
    if (step.do !== 'review') writeFileSync(step.answer, text);
    else
      writeFileSync(
        step.answer,
        JSON.stringify({
          draft: /Draft: `(\w+)`/.exec(order)![1],
          claims: [...order.matchAll(/^(c\d+) \((no proof)?/gm)].map(([, id, unproven]) => ({
            id,
            verdict: unproven ? 'none' : 'supported',
          })),
        }),
      );
    if (step.do === 'fix') assert.fail(step.problems.join('\n'));
  }
  assert.fail('it never ended');
}

test('a meeting becomes a page, and what it decided reaches the page it is about', async () => {
  const own = workspaceOf(REPO);
  const file = own.path('..', 'Sprint 3 planning - 2026-03-05.vtt');
  writeFileSync(file, VTT);
  const [added] = await addFiles(own, [file]);
  assert.equal(added!.file, '2026-03-05-sprint-3-planning.md');
  const saved = readFileSync(own.path('material', added!.file!), 'utf8');
  assert.doesNotMatch(saved, /Marina|Rafael/, 'who spoke is not saved');
  const [again] = await addFiles(own, [file]);
  assert.match(again!.note, /Already here/);

  const { atlas, work, about } = await run(own);
  const id = 'meeting-2026-03-05-sprint-3-planning';
  assert.deepEqual(about, [id], 'meetings go first, alone');
  assert.match(checkHealth(atlas).report, /Meetings with no summary yet[\s\S]*Sprint 3 planning/);
  assert.doesNotMatch(
    JSON.stringify(atlas),
    /I will ship it on Friday/,
    'the talk stays out of what is published',
  );

  const line = saved.split('\n').findIndex((one) => one.includes('Agreed')) + 1;
  const cited = `[[material/source/${added!.file}#L${line}]]`;
  const claims = claimsOf({
    title: 'Planning',
    summary: 'Shipping.',
    body: 'It is free. Applies to [Cart](page:a) and the [Store](page:b).\n\nApplies to [Cart](page:a) for paying customers.',
  }).map(({ text }) => text);
  assert.deepEqual(claims, ['Planning', 'Shipping.', 'It is free.', 'Applies to Cart for paying customers.']);
  const page = finish(
    work[0]!.next,
    `---\ntitle: "Sprint 3 planning"\nsummary: "Free shipping."\n---\n\n## What was decided\n\n- The team decided to offer free shipping above 200. ${cited} Applies to [Store](page:repo-store).\n`,
  );
  assert.equal(page.do, 'saved');

  const after = await run(own);
  const target = after.atlas.pages.find((one) => one.id === 'repo-store')!;
  assert.ok(after.about.includes('repo-store'));
  assert.equal(target.waiting, undefined, 'a page nobody wrote waits for nothing in particular');
  const planned = planPages(after.atlas).find((one) => one.page.id === 'repo-store')!;
  advance(own, after.atlas, planned, 'teste');
  const order = readFileSync(own.cache('work', 'repo-store', 'order.md'), 'utf8');
  assert.match(order, /Summary: The team decided to offer free shipping above 200/);
  assert.match(order, /Agreed, free shipping/);
  assert.doesNotMatch(order, /I will ship it on Friday/, 'only the lines the summary used');

  const meeting = after.atlas.pages.find((one) => one.id === id)!;
  assert.match(renderPage(after.atlas, meeting), /Sprint 3 planning, Mar 5, 2026, at 0:07/);
});

test('a document goes to the pages someone chose, and each written page tells what it has not read', async () => {
  const own = workspaceOf(REPO, {
    'material/access.md': '# Access guide\n\nAsk for the VPN in the #access channel.\n',
  });
  const first = await run(own);
  assert.equal(first.about[0], 'destinations.yml');
  assert.match(checkHealth(first.atlas).report, /not assigned to a page yet[\s\S]*Access guide/);
  const answer = (pages: string[]) => {
    const step = first.work[0]!.next();
    assert.ok(isTask(step));
    writeFileSync(step.answer, JSON.stringify({ documents: [{ id: 'd1', pages }] }));
    return first.work[0]!.next();
  };
  const refused = answer(['../../secret']);
  assert.ok(isTask(refused));
  assert.match(refused.problems[0]!, /do not exist/);
  assert.equal(answer(['repo-store']).do, 'sorted');
  assert.match(readFileSync(own.path('destinations.yml'), 'utf8'), /access\.md: \[ ?repo-store ?\]/);

  const write = async () => {
    const { atlas, work } = await run(own, ['repo-store']);
    const planned = planPages(atlas).find((one) => one.page.id === 'repo-store')!;
    const blocks = planned.page.body.split('\n').filter((line) => line.startsWith('{{'));
    return finish(
      work[0]!.next,
      `---\ntitle: "Store"\nsummary: "Sells lamps."\n---\n\nAsk for the VPN in the \`#access\` channel. [[material/source/access.md#L3]]\n\n## Data\n\n${blocks.join('\n\n')}\n`,
    );
  };
  assert.equal((await write()).do, 'saved');
  const pageNow = async () => (await run(own)).atlas.pages.find(({ id }) => id === 'repo-store')!;
  assert.equal((await pageNow()).waiting, undefined);

  own.write(own.path('material', 'new.md'), '# Hours\n\nThe store updates at 7.\n');
  own.addDestinations({ 'new.md': ['repo-store'] });
  assert.deepEqual((await pageNow()).waiting, ['new.md']);
  assert.match(checkHealth((await run(own)).atlas).report, /does not cover yet[\s\S]*Hours/);
});
