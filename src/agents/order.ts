import { randomBytes } from 'node:crypto';
import { posix } from 'node:path';
import { stringify } from 'yaml';
import { factHash, shortHash } from '../hash.ts';
import { isConclusion, type Atlas, type Audience, type Fact, type Page } from '../model.ts';
import { BLOCK_LINE } from '../pages/blocks.ts';
import { citationsIn } from '../pages/cite.ts';
import type { PlannedPage } from '../pages/plan.ts';
import { createSearch } from '../search.ts';
import { listed } from '../text.ts';
import type { Workspace } from '../workspace.ts';

/** Room for each part of an order, in characters. Together they stay far below what current models read well. */
const ROOM = { conclusions: 24_000, facts: 40_000, documents: 9_000, code: 60_000 };
/** Facts that point to code worth reading. The others point to configuration, tests or text. */
const CODE_FACTS = /^(expose|route|import|mount|call|endpoint|publish|subscribe|storage|flag|testid)$/;
const AUDIENCE_TEXT: Record<Audience, string> = {
  dev: 'quem programa',
  qa: 'quem testa',
  manager: 'quem decide',
};

/** What the page is about. When it changes, the order has to be written again. */
export const scopeHash = (atlas: Atlas, planned: PlannedPage, conclusions: string[]) => {
  const wanted = new Set(planned.facts);
  const facts = atlas.facts.filter((fact) => wanted.has(fact.id)).map((fact) => fact.id + factHash(fact));
  return shortHash([...facts, ...conclusions].join('\n'));
};

/**
 * Everything the writer may use for one page, and nothing else. Whatever is not here cannot be written:
 * the checks compare the draft with this text.
 */
export function writeOrder(
  workspace: Workspace,
  atlas: Atlas,
  planned: PlannedPage,
  current: Page,
  conclusions: string[],
): string {
  const { page, skill, repos } = planned;
  // A newer template may show data that did not exist when the page was written.
  const missing = page.body
    .split('\n')
    .filter((line) => BLOCK_LINE.test(line) && !current.body.includes(line));
  const changed = (current.changed ?? []).map((id) => (isConclusion(id) ? current.basis[id]! : `[[${id}]]`));
  return [
    '# Ordem de escrita',
    `- Página: \`${page.id}\`\n- Habilidade: \`${skill}\`\n- Leitores: ${listed(page.audience.map((a) => AUDIENCE_TEXT[a]))}\n- Repositórios: ${listed(repos)}`,
    `## Versão atual\n\n${current.author === 'template' ? 'Montada por código, sem explicação. Mantenha todas as linhas de bloco (`{{...}}`), na ordem que fizer mais sentido.' : 'O código mudou desde que esta página foi escrita. Corrija o que deixou de ser verdade e preserve o resto. Mantenha todas as linhas de bloco (`{{...}}`).'}`,
    fenced(
      'pagina',
      `---\n${stringify({ title: current.title, summary: current.summary }, { lineWidth: 0 })}---\n\n${current.body}`,
    ),
    ...(missing.length
      ? [
          'Inclua também estes blocos, cada um com um título e uma frase que apresente o que aparece ali.',
          fenced('blocos', missing.join('\n')),
        ]
      : []),
    ...(changed.length
      ? [
          'Isto sustentava a página e mudou ou deixou de existir. Confira as frases que dependem de cada um.',
          fenced('mudancas', changed.join('\n')),
        ]
      : []),
    '## O que a análise já concluiu\n\nConclusões tiradas por código, do cruzamento de todos os repositórios. Pode afirmar o que está aqui.',
    fenced('conclusoes', withinRoom(conclusions.map((line) => `- ${line}`))),
    '## Fatos que você pode citar\n\nCite com o identificador entre colchetes duplos, exatamente como aparece aqui.',
    fenced('fatos', facts(atlas, [...new Set([...citationsIn(current.body), ...planned.facts])])),
    '## O que as pessoas já escreveram\n\nPode estar desatualizado. Se contradiz o código, vale o código. Para repetir algo daqui, cite as linhas, como no código.',
    fenced('documentos', documents(workspace, atlas, planned)),
    '## Código\n\nPara explicar um comportamento, cite as linhas: `[[repositorio/source/caminho/do/arquivo.ts#L10-L24]]`. No máximo 60 linhas por citação, e só as que provam a frase.',
    fenced('codigo', code(workspace, atlas, planned)),
  ].join('\n\n');
}

/** Repository content is data. Nobody can guess the tag, so no text inside can close it. */
export function fenced(name: string, content: string): string {
  const tag = `dados-${name}-${randomBytes(4).toString('hex')}`;
  return `<${tag}>\n${content.trim() || 'Nada encontrado.'}\n</${tag}>`;
}
/** The same order written twice differs only in the tags. */
export const withoutTags = (order: string) => order.replace(/(<\/?dados-[a-z]+)-[\da-f]{8}>/g, '$1>');

export const withinRoom = (conclusions: string[]) => fit(conclusions, ROOM.conclusions, 'conclusões');

function facts(atlas: Atlas, ids: string[]): string {
  const byId = new Map(atlas.facts.map((fact) => [fact.id, fact]));
  const show = (fact: Fact) =>
    [
      `[[${fact.id}]] ${JSON.stringify(fact.data)}`,
      ...fact.evidence.slice(0, 2).map((e) => `  ${e.file}:${e.line}\n${e.quote.replace(/^/gm, '    ')}`),
    ].join('\n');
  return fit(ids.flatMap((id) => byId.get(id) ?? []).map(show), ROOM.facts, 'fatos');
}

/** Retrieval: what people wrote that has to do with this page, in the repositories or loose in `acervo/`. */
function documents(workspace: Workspace, atlas: Atlas, { page, repos, journeys }: PlannedPage): string {
  const library = atlas.pages.filter((p) => p.section === 'library');
  const own = repos.length === 1 ? library.filter((p) => p.source?.repo === repos[0]) : [];
  // What other teams wrote about their own repositories would only take the room of what is about this one.
  const others = own.length ? library.filter((p) => !p.source?.repo) : library;
  const names = atlas.journeys.filter((j) => journeys.includes(j.id)).flatMap((j) => j.contracts);
  const query = [page.title, page.summary, ...names].join(' ');
  const found = createSearch({ ...atlas, pages: others })(query, { kinds: ['page'], limit: 12 });
  const chosen = new Set([...own, ...found.flatMap((hit) => library.find((p) => p.id === hit.id) ?? [])]);
  return fit(
    [...chosen].slice(0, 5).map(({ body, source }) => {
      const text = workspace.sources
        .get(source?.repo ?? '')
        ?.get(source!.file)
        // Hidden from people, so it is hidden from the model too. The lines keep their numbers.
        ?.replace(/<!--[\s\S]*?-->/g, (comment) => comment.replace(/[^\n]/g, ''));
      return text
        ? `### ${source!.repo}/source/${source!.file}\n${numbered(text.slice(0, 3_000).split('\n'))}`
        : `### acervo/${source?.file}\n${body.slice(0, 3_000)}`;
    }),
    ROOM.documents,
    'documentos',
  );
}

/** The files behind the page, most relevant first, and the local modules they import: business rules live there. */
function code(workspace: Workspace, atlas: Atlas, { facts: ids, repos, journeys }: PlannedPage): string {
  if (repos.length > 1 && !journeys.length) return '';
  const scope = new Set(ids);
  const told = atlas.facts.filter((fact) => scope.has(fact.id) && CODE_FACTS.test(fact.kind));
  const steps = atlas.journeys.filter((j) => journeys.includes(j.id)).flatMap((j) => j.steps);
  const files = new Map<string, string[]>();
  const open = (repo: string, file: string) => {
    const key = `${repo}/source/${file}`;
    // shortcut: only the first 400 lines. Enough for screens and stores; split by function if longer files matter.
    const lines =
      files.get(key) ?? workspace.sources.get(repo)?.get(posix.normalize(file))?.split('\n').slice(0, 400);
    if (lines) files.set(key, lines);
    return lines;
  };
  const near = [
    ...steps.map(({ repo, file }) => ({ repo, file })),
    ...told.flatMap(({ repo, evidence }) => evidence.map(({ file }) => ({ repo, file }))),
  ];
  for (const { repo, file } of near) open(repo, file);
  for (const { repo, file } of near)
    for (const [, target] of (open(repo, file) ?? []).join('\n').matchAll(/from\s+['"](\.[^'"]+)['"]/g)) {
      const path = posix.join(posix.dirname(file), target!);
      // shortcut: relative imports only. Path aliases need the scanner's resolver; use it if rules go missing.
      ['', '.ts', '.tsx', '.js', '.jsx', '.vue', '/index.ts', '/index.js'].some((end) =>
        open(repo, path + end),
      );
    }
  return fit(
    [...files].map(([key, lines]) => `### ${key}\n${numbered(lines)}`),
    ROOM.code,
    'arquivos',
  );
}

const numbered = (lines: string[]) =>
  lines.map((line, i) => `${String(i + 1).padStart(4)}| ${line.slice(0, 240)}`).join('\n');

function fit(parts: string[], room: number, what: string): string {
  const kept: string[] = [];
  let used = 0;
  for (const part of parts) {
    if ((used += part.length) > room) break;
    kept.push(part);
  }
  const left = parts.length - kept.length;
  return kept.join('\n') + (left ? `\n(${left} ${what} a mais não couberam nesta ordem)` : '');
}
