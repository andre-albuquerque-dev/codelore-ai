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
  loja: {
    'package.json': JSON.stringify({ name: 'loja', scripts: { start: 'vite --port 3100' } }),
    'README.md': '# Loja\n\nVende luminárias.\n',
  },
};
const VTT = `WEBVTT

00:00:01.000 --> 00:00:03.000
<v Marina Souza>Vamos falar do frete. Rafael, dá para ser grátis acima de 200?</v>

00:00:04.000 --> 00:00:06.000
<v Rafael Lima>Dá. Eu entrego na sexta.</v>

00:00:07.000 --> 00:00:09.000
<v Marina Souza>Fechado, frete grátis acima de 200.</v>
`;

const run = async (own: Workspace, only: string[] = []) => {
  const atlas = await buildAtlas(own);
  const work = workLeft(own, atlas, { only, runtime: 'teste' });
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
          draft: /Rascunho: `(\w+)`/.exec(order)![1],
          claims: [...order.matchAll(/^(c\d+) \((sem prova)?/gm)].map(([, id, unproven]) => ({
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
  const file = own.path('..', 'Planning da sprint 3 - 2026-03-05.vtt');
  writeFileSync(file, VTT);
  const [added] = await addFiles(own, [file]);
  assert.equal(added!.file, '2026-03-05-planning-da-sprint-3.md');
  const saved = readFileSync(own.path('acervo', added!.file!), 'utf8');
  assert.doesNotMatch(saved, /Marina|Rafael/, 'who spoke is not saved');
  const [again] = await addFiles(own, [file]);
  assert.match(again!.note, /Já estava aqui/);

  const { atlas, work, about } = await run(own);
  const id = 'reuniao-2026-03-05-planning-da-sprint-3';
  assert.deepEqual(about, [id], 'meetings go first, alone');
  assert.match(checkHealth(atlas).report, /Reuniões ainda sem resumo[\s\S]*Planning da sprint 3/);
  assert.doesNotMatch(
    JSON.stringify(atlas),
    /Eu entrego na sexta/,
    'the talk stays out of what is published',
  );

  const line = saved.split('\n').findIndex((one) => one.includes('Fechado')) + 1;
  const cited = `[[acervo/source/${added!.file}#L${line}]]`;
  const claims = claimsOf({
    title: 'Planning',
    summary: 'O frete.',
    body: 'Ficou grátis. Vale para o [Carrinho](page:a) e a [Loja](page:b).\n\nVale para o [Carrinho](page:a) de quem paga.',
  }).map(({ text }) => text);
  assert.deepEqual(claims, ['Planning', 'O frete.', 'Ficou grátis.', 'Vale para o Carrinho de quem paga.']);
  const page = finish(
    work[0]!.next,
    `---\ntitle: "Planning da sprint 3"\nsummary: "O frete grátis."\n---\n\n## O que foi decidido\n\n- O time decidiu dar frete grátis acima de 200. ${cited} Vale para a [Loja](page:repo-loja).\n`,
  );
  assert.equal(page.do, 'saved');

  const after = await run(own);
  const target = after.atlas.pages.find((one) => one.id === 'repo-loja')!;
  assert.ok(after.about.includes('repo-loja'));
  assert.equal(target.waiting, undefined, 'a page nobody wrote waits for nothing in particular');
  const planned = planPages(after.atlas).find((one) => one.page.id === 'repo-loja')!;
  advance(own, after.atlas, planned, 'teste');
  const order = readFileSync(own.cache('work', 'repo-loja', 'ordem.md'), 'utf8');
  assert.match(order, /Resumo: O time decidiu dar frete grátis acima de 200/);
  assert.match(order, /Fechado, frete grátis/);
  assert.doesNotMatch(order, /Eu entrego na sexta/, 'only the lines the summary used');

  const meeting = after.atlas.pages.find((one) => one.id === id)!;
  assert.match(renderPage(after.atlas, meeting), /Planning da sprint 3, 05\/03\/2026, aos 0:07/);
});

test('a document goes to the pages someone chose, and each written page tells what it has not read', async () => {
  const own = workspaceOf(REPO, {
    'acervo/acesso.md': '# Guia de acesso\n\nPeça a VPN no canal #acessos.\n',
  });
  const first = await run(own);
  assert.equal(first.about[0], 'destinos.yml');
  assert.match(checkHealth(first.atlas).report, /sem destino[\s\S]*Guia de acesso/);
  const answer = (pages: string[]) => {
    const step = first.work[0]!.next();
    assert.ok(isTask(step));
    writeFileSync(step.answer, JSON.stringify({ documents: [{ id: 'd1', pages }] }));
    return first.work[0]!.next();
  };
  const refused = answer(['../../segredo']);
  assert.ok(isTask(refused));
  assert.match(refused.problems[0]!, /não existem/);
  assert.equal(answer(['repo-loja']).do, 'sorted');
  assert.match(readFileSync(own.path('destinos.yml'), 'utf8'), /acesso\.md: \[ ?repo-loja ?\]/);

  const write = async () => {
    const { atlas, work } = await run(own, ['repo-loja']);
    const planned = planPages(atlas).find((one) => one.page.id === 'repo-loja')!;
    const blocks = planned.page.body.split('\n').filter((line) => line.startsWith('{{'));
    return finish(
      work[0]!.next,
      `---\ntitle: "Loja"\nsummary: "Vende luminárias."\n---\n\nPeça a VPN no canal \`#acessos\`. [[acervo/source/acesso.md#L3]]\n\n## Dados\n\n${blocks.join('\n\n')}\n`,
    );
  };
  assert.equal((await write()).do, 'saved');
  const pageNow = async () => (await run(own)).atlas.pages.find(({ id }) => id === 'repo-loja')!;
  assert.equal((await pageNow()).waiting, undefined);

  own.write(own.path('acervo', 'novo.md'), '# Horários\n\nA loja atualiza às 7h.\n');
  own.addDestinations({ 'novo.md': ['repo-loja'] });
  assert.deepEqual((await pageNow()).waiting, ['novo.md']);
  assert.match(checkHealth((await run(own)).atlas).report, /ainda não considera[\s\S]*Horários/);
});
