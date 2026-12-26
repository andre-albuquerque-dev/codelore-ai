import { inspectPage } from './agents/inspect.ts';
import { isConclusion, type Atlas, type Page } from './model.ts';
import { citationsIn } from './pages/cite.ts';
import { count, listed, nameOf } from './text.ts';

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
          `Ninguém confirmou ${listed(loose.map((id) => `[[${id}]]`))}. Confira e rode: codelore approve ${page.id} --by "Nome"`,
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
    `# Saúde da documentação: ${atlas.name}`,
    [
      `- Perguntas básicas com resposta: ${answers.length - by('nobody')} de ${answers.length}. Em documentos: ${by('docs')}. Lidas do código: ${by('code')}. Dadas por pessoas: ${by('person')}.`,
      ...(written.length
        ? [
            `- Páginas escritas: ${written.length}, com ${count(claims, 'afirmação provada', 'afirmações provadas')}. Aprovadas por alguém do time: ${written.filter((page) => page.approval).length}.`,
            `- Páginas em dia com o código: ${written.length - stale.length} de ${written.length}.`,
          ]
        : [
            '- Páginas escritas: nenhuma. O portal mostra as que são montadas do código. Para escrever: `codelore write`.',
          ]),
      ...(old
        ? [
            `- Resultados do laboratório de antes da última mudança no código: ${old} de ${atlas.recipes.length}. Para atualizar: \`codelore lab\`.`,
          ]
        : []),
      ...(atlas.exam
        ? [
            `- Perguntas do time que a documentação responde: ${right('after')} de ${atlas.exam.questions.length}, em ${new Date(atlas.exam.ranAt).toLocaleDateString('pt-BR')}. Com os documentos de antes: ${right('before')}.`,
          ]
        : []),
    ].join('\n'),
    ...list(
      'O código mudou e a página não',
      stale.map(
        (page) =>
          `- **${page.title}** (\`${page.id}\`): ${page
            .changed!.slice(0, 5)
            .map((id) => show(page, id))
            .join(', ')}${page.changed!.length > 5 ? ` e mais ${page.changed!.length - 5}` : ''}`,
      ),
    ),
    ...list(
      'Páginas com defeito',
      broken.map(
        ({ page, problems }) =>
          `- **${page.title}** (\`${page.id}\`)\n${problems.map((p) => `  - ${p}`).join('\n')}`,
      ),
    ),
    ...list(
      'Chegou material que a página ainda não considera',
      waiting.map(
        (page) =>
          `- **${page.title}** (\`${page.id}\`): ${listed(page.waiting!.map((file) => titleOf.get(file)!))}`,
      ),
    ),
    ...list(
      'Reuniões ainda sem resumo',
      unwritten.map(({ id, title }) => `- **${title}** (\`${id}\`)`),
    ),
    ...list(
      'Documentos ainda sem destino',
      unsorted.map((one) => `- **${nameOf(one)}** (\`acervo/${one.file}\`)`),
    ),
    stale.length || waiting.length || unwritten.length || unsorted.length
      ? 'Para atualizar: `codelore write`. Se a página ainda está certa: `codelore approve <página> --by "Nome"`.'
      : '',
  ];
  return { stale, broken, report: `${report.filter(Boolean).join('\n\n')}\n` };
}
