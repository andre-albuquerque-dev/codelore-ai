import { inspectPage } from './agents/inspect.ts';
import { isConclusion, type Atlas, type Page } from './model.ts';
import { citationsIn } from './pages/cite.ts';
import { count, day, listed, nameOf } from './text.ts';

export interface Health {
  /** Pages whose code changed after they were written. */
  stale: Page[];
  broken: { page: Page; problems: string[] }[];
  /** Markdown, ready for a terminal, a pull request or an issue. */
  report: string;
}

/** The guardian: says if the documentation still matches the code. It uses no AI, so it can run on every change. */
export function checkHealth(atlas: Atlas): Health {
  const facts = new Set(atlas.facts.map((fact) => fact.id));
  const written = atlas.pages.filter((page) => page.author !== 'template' && page.section !== 'library');
  const stale = written.filter((page) => page.status === 'stale');
  const titleOf = new Map(atlas.material.map((one) => [one.file, nameOf(one)]));
  const waiting = written.filter((page) => page.waiting);
  const unsorted = atlas.material.filter((one) => one.unsorted);
  const unwritten = atlas.pages.filter(
    ({ section, author }) => section === 'meetings' && author === 'template',
  );
  const broken = written
    .map((page) => {
      const problems = inspectPage(page.body, atlas, (id) => facts.has(id));
      // Without the mark of the day it was cited, nobody would ever know that the proof changed.
      const loose = citationsIn(page.body).filter((id) => facts.has(id) && !(id in page.basis));
      if (loose.length)
        problems.push(
          `Nobody confirmed ${listed(loose.map((id) => `[[${id}]]`))}. Check it and run: codelore approve ${page.id} --by "Name"`,
        );
      return { page, problems };
    })
    .filter(({ problems }) => problems.length);
  const show = ({ basis }: Page, id: string) => (isConclusion(id) ? `"${basis[id]}"` : `\`${id}\``);
  const old = atlas.recipes.filter((recipe) => recipe.outdated ?? recipe.caution).length;

  const answers = Object.values(atlas.coverage).flatMap((coverage) =>
    Object.values(coverage).map(({ by }) => by),
  );
  const by = (who: string) => answers.filter((x) => x === who).length;
  const claims = written.reduce((sum, { review }) => sum + (review?.claims.supported ?? 0), 0);
  const right = (when: 'before' | 'after') =>
    atlas.exam!.questions.filter((question) => question[when]).length;
  const list = (title: string, items: string[]) => (items.length ? [`## ${title}`, items.join('\n')] : []);
  const report = [
    `# Documentation health: ${atlas.name}`,
    [
      `- Basic questions answered: ${answers.length - by('nobody')} of ${answers.length}. In documents: ${by('docs')}. Read from code: ${by('code')}. Given by people: ${by('person')}.`,
      ...(written.length
        ? [
            `- Written pages: ${written.length}, with ${count(claims, 'proven claim', 'proven claims')}. Approved by someone on the team: ${written.filter((page) => page.approval).length}.`,
            `- Pages up to date with the code: ${written.length - stale.length} of ${written.length}.`,
          ]
        : [
            '- Written pages: none. The portal shows the ones built from the code. To write: `codelore write`.',
          ]),
      ...(old
        ? [
            `- Lab results from before the last code change: ${old} of ${atlas.recipes.length}. To update: \`codelore lab\`.`,
          ]
        : []),
      ...(atlas.exam
        ? [
            `- Team questions the documentation answers: ${right('after')} of ${atlas.exam.questions.length}, on ${day(atlas.exam.ranAt)}. With the earlier documents: ${right('before')}.`,
          ]
        : []),
    ].join('\n'),
    ...list(
      'The code changed and the page did not',
      stale.map(
        (page) =>
          `- **${page.title}** (\`${page.id}\`): ${page
            .changed!.slice(0, 5)
            .map((id) => show(page, id))
            .join(', ')}${page.changed!.length > 5 ? ` and ${page.changed!.length - 5} more` : ''}`,
      ),
    ),
    ...list(
      'Pages with defects',
      broken.map(
        ({ page, problems }) =>
          `- **${page.title}** (\`${page.id}\`)\n${problems.map((p) => `  - ${p}`).join('\n')}`,
      ),
    ),
    ...list(
      'New material the page does not cover yet',
      waiting.map(
        (page) =>
          `- **${page.title}** (\`${page.id}\`): ${listed(page.waiting!.map((file) => titleOf.get(file)!))}`,
      ),
    ),
    ...list(
      'Meetings with no summary yet',
      unwritten.map(({ id, title }) => `- **${title}** (\`${id}\`)`),
    ),
    ...list(
      'Documents not assigned to a page yet',
      unsorted.map((one) => `- **${nameOf(one)}** (\`material/${one.file}\`)`),
    ),
    stale.length || waiting.length || unwritten.length || unsorted.length
      ? 'To update: `codelore write`. If the page is still right: `codelore approve <page> --by "Name"`.'
      : '',
  ];
  return { stale, broken, report: `${report.filter(Boolean).join('\n\n')}\n` };
}
