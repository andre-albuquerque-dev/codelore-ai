import { existsSync, readFileSync, rmSync } from 'node:fs';
import { z } from 'zod';
import { renderPage } from '../export/markdown.ts';
import type { Atlas, Exam, Page } from '../model.ts';
import { createSearch } from '../search.ts';
import { escapeRegExp } from '../text.ts';
import { UserError, type Workspace } from '../workspace.ts';
import { fenced, withoutTags } from './order.ts';

const Answers = z.object({
  answers: z.array(z.object({ id: z.string(), found: z.boolean(), answer: z.string().default('') })),
});

export type ExamStep =
  { do: 'answer'; orders: { read: string; answer: string; problem?: string }[] } | { do: 'done'; exam: Exam };

/**
 * Measures whether the documentation answers what people really ask. The questions come from the team, the reader
 * sees only excerpts found by the search, and code compares the answers with what the team expected.
 */
export function advanceExam(workspace: Workspace, atlas: Atlas, runtime: string): ExamStep {
  const { questions } = workspace;
  if (!questions.length)
    throw new UserError(
      'Crie perguntas.yml com dúvidas reais do time e o que a resposta certa precisa citar:\n\n- question: Em que porta a API responde?\n  must: ["4000"]',
    );

  const read = (side: 'antes' | 'depois', pages: Page[]) => {
    const order = examOrder(atlas, pages, questions);
    const paths = {
      read: workspace.cache('work', 'prova', `${side}.md`),
      answer: workspace.cache('work', 'prova', `${side}.json`),
    };
    // Another set of documents or questions asks for other answers.
    if (!existsSync(paths.read) || withoutTags(readFileSync(paths.read, 'utf8')) !== withoutTags(order)) {
      rmSync(paths.answer, { force: true });
      workspace.write(paths.read, order);
    }
    if (!existsSync(paths.answer)) return { ...paths, right: undefined };
    const given = readAnswers(readFileSync(paths.answer, 'utf8'));
    if (typeof given === 'string') return { ...paths, right: undefined, problem: given };
    return {
      ...paths,
      right: new Set(questions.filter((q) => isRight(given.get(q.id), q.must)).map((q) => q.id)),
    };
  };
  const before = read(
    'antes',
    atlas.pages.filter((page) => page.section === 'library'),
  );
  const after = read('depois', atlas.pages);
  if (!before.right || !after.right)
    return {
      do: 'answer',
      orders: [before, after].filter((side) => !side.right).map(({ right: _, ...order }) => order),
    };

  const exam: Exam = {
    ranAt: new Date().toISOString(),
    runtime,
    questions: questions.map(({ id, question, mark }) => ({
      question,
      mark,
      before: before.right!.has(id),
      after: after.right!.has(id),
    })),
  };
  workspace.write(workspace.path('prova.json'), `${JSON.stringify(exam, null, 2)}\n`);
  return { do: 'done', exam };
}

function examOrder(atlas: Atlas, pages: Page[], questions: { id: string; question: string }[]): string {
  // The reader gets what a person would read: tables and routes in place of the block lines.
  const parts = pages.flatMap((page) =>
    (page.section === 'library' ? page.body : renderPage(atlas, page))
      .split(/^(?=##\s)/m)
      .filter((text) => text.trim())
      .map((text, i): Page => ({
        ...page,
        id: `${page.id}~${i}`,
        title: `${page.source ? `${page.source.repo ?? 'acervo'}/${page.source.file}` : page.title}`,
        body: text.slice(0, 4_000),
      })),
  );
  const search = createSearch({
    ...atlas,
    pages: parts,
    contracts: [],
    recipes: [],
    findings: [],
    questions: [],
    facts: [],
  });
  const found = new Set(
    questions.flatMap(({ question }) => search(question, { limit: 6 }).map((hit) => hit.id)),
  );
  const excerpts = parts
    .filter((part) => found.has(part.id))
    .map((part) => `### ${part.title} (${part.id.split('~')[0]})\n${part.body.trim()}`);
  return [
    '# Ordem de leitura',
    'Responda às perguntas usando só os trechos abaixo.',
    `## Trechos da documentação`,
    fenced('trechos', excerpts.join('\n\n')),
    '## Perguntas',
    fenced('perguntas', questions.map(({ id, question }) => `${id}: ${question}`).join('\n')),
  ].join('\n\n');
}

function readAnswers(text: string): Map<string, string> | string {
  try {
    const parsed = Answers.safeParse(JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)));
    if (!parsed.success) return `O JSON não segue o formato pedido: ${z.prettifyError(parsed.error)}`;
    return new Map(parsed.data.answers.flatMap(({ id, found, answer }) => (found ? [[id, answer]] : [])));
  } catch {
    return 'A resposta não é um JSON válido.';
  }
}

const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f`*_]/g, '')
    .replace(/\s+/g, ' ')
    .toLowerCase();

/** `4000` must not be found inside `14000`, nor `cart` inside `cartão`. `remov*` accepts any ending. */
export function isRight(answer: string | undefined, must: string[]): boolean {
  if (!answer) return false;
  const text = fold(answer);
  const has = (part: string) =>
    new RegExp(
      `(?<![\\p{L}\\d])${escapeRegExp(fold(part.trim()))}${part.trim().endsWith('*') ? '' : '(?![\\p{L}\\d])'}`,
      'u',
    ).test(text);
  return must.every((part) => part.split('|').some(has));
}
