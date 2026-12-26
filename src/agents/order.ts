import { randomBytes } from 'node:crypto';
import { posix } from 'node:path';
import { stringify } from 'yaml';
import { MEETING } from '../acervo.ts';
import { factHash, shortHash } from '../hash.ts';
import { ACERVO, isConclusion, type Atlas, type Audience, type Fact, type Page } from '../model.ts';
import { BLOCK_LINE } from '../pages/blocks.ts';
import { citationsIn } from '../pages/cite.ts';
import type { Excerpt } from '../pages/material.ts';
import type { PlannedPage } from '../pages/plan.ts';
import { createSearch } from '../search.ts';
import { count, listed, nameOf } from '../text.ts';
import type { Workspace } from '../workspace.ts';

/** Room for each part of an order, in characters. Together they stay far below what current models read well. */
const ROOM = {
  conclusions: 24_000,
  facts: 40_000,
  received: 30_000,
  /** One of the received. */
  document: 12_000,
  documents: 9_000,
  code: 60_000,
};
/** Facts that point to code worth reading. The others point to configuration, tests or text. */
const CODE_FACTS = /^(expose|route|import|mount|call|endpoint|publish|subscribe|storage|flag|testid)$/;
const AUDIENCE_TEXT: Record<Audience, string> = {
  dev: 'quem programa',
  qa: 'quem testa',
  manager: 'quem decide',
};

/** What the page is about. When it changes, the order has to be written again. */
export const scopeHash = (atlas: Atlas, planned: PlannedPage, conclusions: string[], { read }: Received) => {
  const wanted = new Set(planned.facts);
  const facts = atlas.facts.filter((fact) => wanted.has(fact.id)).map((fact) => fact.id + factHash(fact));
  return shortHash([...facts, ...conclusions, ...Object.keys(read)].join('\n'));
};

/** What people sent about a page, ready to be read. */
export interface Received {
  text: string;
  /** Marks of what the page read before and of what is in the text now, with the file each one came from. */
  read: Record<string, string>;
  /** Something the page had not read. */
  isNew: boolean;
}

/** What the page has not read yet comes first, and then the most recent. */
export function receivedBy(
  workspace: Workspace,
  atlas: Atlas,
  page: Page,
  before: Page['read'] = {},
): Received {
  const note = ({ file }: Excerpt) => workspace.notes.get(file)!;
  const isNew = ({ mark }: Excerpt) => !(mark in before);
  const excerpts = (workspace.excerpts.get(page.id) ?? []).toSorted(
    (a, b) => Number(isNew(b)) - Number(isNew(a)) || (note(b).date ?? '').localeCompare(note(a).date ?? ''),
  );
  const meeting = page.section === 'meetings';
  const kept = new Set(excerpts.filter((one) => !isNew(one)));
  let text = '';
  let above = '';
  for (const excerpt of excerpts) {
    const { kind, body, start } = note(excerpt);
    const heading = `### ${nameOf(note(excerpt))} (${kind === 'meeting' ? 'reunião' : 'documento'}${isNew(excerpt) ? ', novo' : ''})\nArquivo: ${ACERVO}/source/${excerpt.file}`;
    const long = !excerpt.said && !meeting && body.length > ROOM.document;
    const parts = long ? partsAbout(atlas, page, body, start) : excerpt.lines;
    const lines = body.split('\n');
    const shown = [
      heading === above ? '' : heading,
      excerpt.said && `Resumo: ${excerpt.said}`,
      long && 'O documento é longo. Aqui estão as partes que mais têm a ver com esta página.',
      ...parts.map(({ from, to }) =>
        numbered(lines.slice(from - start, to - start + 1), from, meeting ? MEETING : ROOM.document),
      ),
    ]
      .filter(Boolean)
      .join('\n');
    // What does not fit is not marked as read, so it comes in the next order.
    if (text && text.length + shown.length > ROOM.received) break;
    text += `\n\n${shown}`;
    kept.add(excerpt);
    above = heading;
  }
  return {
    text,
    read: Object.fromEntries([...kept].map(({ mark, file }) => [mark, file])),
    isNew: excerpts.some(isNew),
  };
}

/** The parts of a long document that have to do with the page, in the order they have in the file. */
function partsAbout(atlas: Atlas, page: Page, body: string, start: number) {
  const lines = body.split('\n');
  const cuts = lines.flatMap((line, i) => (!i || /^##\s/.test(line) ? i : []));
  const parts = cuts.map((from, i) => ({ from, to: (cuts[i + 1] ?? lines.length) - 1 }));
  const textOf = ({ from, to }: { from: number; to: number }) => lines.slice(from, to + 1).join('\n');
  const found = createSearch({
    ...atlas,
    pages: parts.map((part, i) => ({ ...page, id: `${i}`, title: '', summary: '', body: textOf(part) })),
    contracts: [],
    recipes: [],
    findings: [],
    questions: [],
    facts: [],
  })(`${page.title} ${page.summary}`, { kinds: ['page'], limit: parts.length });
  let used = 0;
  return [...new Set([...found.map(({ id }) => parts[Number(id)]!), ...parts])]
    .filter((part) => {
      const size = textOf(part).length;
      if (used && used + size > ROOM.document) return false;
      used += size;
      return true;
    })
    .toSorted((a, b) => a.from - b.from)
    .map(({ from, to }) => ({ from: from + start, to: to + start }));
}

/** Pages that may take in what people send. */
export const homes = (atlas: Atlas) =>
  atlas.pages.filter(({ section, id }) => !/^(library|meetings)$/.test(section) && id !== 'glossario');
/** What each one is, in one line, for whoever has to choose. */
export const pageList = (atlas: Atlas) =>
  homes(atlas)
    .map(({ id, title, summary }) => `- page:${id} ${title}. ${summary}`)
    .join('\n');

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
  received: Received,
): string {
  const { page, skill, repos } = planned;
  const meeting = page.section === 'meetings';
  // A newer template may show data that did not exist when the page was written.
  const missing = page.body
    .split('\n')
    .filter((line) => BLOCK_LINE.test(line) && !current.body.includes(line));
  const changed = (current.changed ?? []).map((id) => (isConclusion(id) ? current.basis[id]! : `[[${id}]]`));
  const blocks = ' Mantenha todas as linhas de bloco (`{{...}}`)';
  const now =
    current.author === 'template'
      ? meeting
        ? ['Ainda sem o resumo. Escreva a página inteira.']
        : [`Montada por código, sem explicação.${blocks}, na ordem que fizer mais sentido.`]
      : [
          changed.length && !meeting && 'O código mudou desde que esta página foi escrita.',
          received.isNew && !meeting && 'Chegou material que ela ainda não considera, marcado como novo.',
          (changed.length || received.isNew) && meeting && 'O texto da reunião mudou depois deste resumo.',
          `Corrija o que deixou de ser verdade, inclua o que falta e preserve o resto.${meeting ? '' : `${blocks}.`}`,
        ];
  return [
    '# Ordem de escrita',
    `- Página: \`${page.id}\`\n- Habilidade: \`${skill}\`\n- Leitores: ${listed(page.audience.map((a) => AUDIENCE_TEXT[a]))}${meeting ? '' : `\n- Repositórios: ${listed(repos)}`}`,
    `## Versão atual\n\n${now.filter(Boolean).join(' ')}`,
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
    ...(meeting
      ? [
          '## O que foi dito\n\nCada fala tem o número da linha. Cite as linhas que provam cada item, entre colchetes duplos: `[[acervo/source/arquivo.md#L10-L14]]`. No máximo 60 linhas por citação.',
          fenced('reuniao', received.text),
          '## Páginas da documentação\n\nTermine cada item com o link da página que precisa saber dele, como `[Carrinho](page:tela-loja-carrinho)`. É assim que o item chega a quem escreve aquela página. Se nenhuma combina, deixe sem link.',
          fenced('paginas', pageList(atlas)),
          ...(atlas.glossary.length
            ? [
                '## Palavras do time\n\nA transcrição erra nomes. Escreva como o time escreve.',
                fenced(
                  'palavras',
                  atlas.glossary
                    .map(({ term, meaning, aliases }) => `- ${[term, ...aliases].join(', ')}: ${meaning}`)
                    .join('\n'),
                ),
              ]
            : []),
        ]
      : product()),
  ].join('\n\n');

  function product() {
    return [
      '## O que a análise já concluiu\n\nConclusões tiradas por código, do cruzamento de todos os repositórios. Pode afirmar o que está aqui.',
      fenced('conclusoes', withinRoom(conclusions.map((line) => `- ${line}`))),
      '## Fatos que você pode citar\n\nCite com o identificador entre colchetes duplos, exatamente como aparece aqui.',
      fenced('fatos', facts(atlas, [...new Set([...citationsIn(current.body), ...planned.facts])])),
      ...(received.text
        ? [
            '## Reuniões e documentos sobre esta página\n\nMostram o que foi combinado ou escrito naquele dia, não o que o produto faz hoje. Siga a parte "Reuniões e documentos" do seu papel. Cite as linhas: `[[acervo/source/arquivo.md#L10-L14]]`.',
            fenced('acervo', received.text),
          ]
        : []),
      '## O que as pessoas já escreveram\n\nPode estar desatualizado. Se contradiz o código, vale o código. Para repetir algo daqui, cite as linhas, como no código.',
      fenced('documentos', documents(workspace, atlas, planned, Object.values(received.read))),
      '## Código\n\nPara explicar um comportamento, cite as linhas: `[[repositorio/source/caminho/do/arquivo.ts#L10-L24]]`. No máximo 60 linhas por citação, e só as que provam a frase.',
      fenced('codigo', code(workspace, atlas, planned)),
    ];
  }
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
function documents(
  workspace: Workspace,
  atlas: Atlas,
  { page, repos, journeys }: PlannedPage,
  shown: string[],
): string {
  const library = atlas.pages.filter(
    ({ section, source }) => section === 'library' && (source!.repo || !shown.includes(source!.file)),
  );
  const own = repos.length === 1 ? library.filter((p) => p.source?.repo === repos[0]) : [];
  // What other teams wrote about their own repositories would only take the room of what is about this one.
  const others = own.length ? library.filter((p) => !p.source?.repo) : library;
  const names = atlas.journeys.filter((j) => journeys.includes(j.id)).flatMap((j) => j.contracts);
  const query = [page.title, page.summary, ...names].join(' ');
  const found = createSearch({ ...atlas, pages: others })(query, { kinds: ['page'], limit: 12 });
  const chosen = new Set([...own, ...found.flatMap((hit) => library.find((p) => p.id === hit.id) ?? [])]);
  return fit(
    [...chosen].slice(0, 5).map(({ source }) => {
      const { repo = ACERVO, file } = source!;
      const text = workspace.sources
        .get(repo)!
        .get(file)!
        // Hidden from people, so it is hidden from the model too. The lines keep their numbers.
        .replace(/<!--[\s\S]*?-->/g, (comment) => comment.replace(/[^\n]/g, ''));
      return `### ${repo}/source/${file}\n${numbered(text.split('\n'), 1, 3_000)}`;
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

/** `room`: how much of the text fits. A table of a spreadsheet has long lines, and code has not. */
function numbered(lines: string[], first = 1, room = Infinity): string {
  const width = room === Infinity ? 240 : 1_000;
  let used = 0;
  const end = lines.findIndex((line) => (used += Math.min(line.length, width) + 1) > room);
  const kept = end < 0 ? lines : lines.slice(0, Math.max(end, 1));
  const left = lines.length - kept.length;
  return (
    kept.map((line, i) => `${String(first + i).padStart(4)}| ${line.slice(0, width)}`).join('\n') +
    (left ? `\n(${count(left, 'linha a mais não coube', 'linhas a mais não couberam')} nesta ordem)` : '')
  );
}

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
