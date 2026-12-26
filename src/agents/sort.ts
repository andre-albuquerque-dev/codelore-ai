import { existsSync, readFileSync, rmSync } from 'node:fs';
import { z } from 'zod';
import type { Atlas, Material } from '../model.ts';
import { count, nameOf } from '../text.ts';
import type { Workspace } from '../workspace.ts';
import { readAnswer } from './answer.ts';
import { fenced, homes, pageList, withoutTags } from './order.ts';
import type { Step } from './team.ts';

/** In one order. A model that reads too many documents at once starts to skip some. */
const DOCUMENTS = 30;
const PAGES = 4;
const Answer = z.object({
  documents: z.array(z.object({ id: z.string(), pages: z.array(z.string()) })),
});

/**
 * Sends each document people brought to the pages it is about, so that who writes them reads it. An agent suggests,
 * code checks that the pages exist, and a person can correct `destinos.yml`.
 */
export function sortDocuments(workspace: Workspace, atlas: Atlas, sorted = 0): Step {
  const step = { page: 'destinos.yml' };
  const pending = atlas.material
    .filter(({ file, unsorted }) => unsorted && !(file in workspace.destinations))
    .slice(0, DOCUMENTS);
  if (!pending.length) return { ...step, do: 'sorted', documents: sorted };
  const read = workspace.cache('work', 'destinos', 'ordem.md');
  const answer = workspace.cache('work', 'destinos', 'destinos.json');
  const order = sortOrder(workspace, atlas, pending);
  // An answer about other documents does not count.
  if (!existsSync(read) || withoutTags(readFileSync(read, 'utf8')) !== withoutTags(order)) {
    rmSync(answer, { force: true });
    workspace.write(read, order);
  }
  const ask = (problems: string[]): Step => ({
    ...step,
    do: 'sort',
    agent: 'arquivista',
    read: [read],
    answer,
    problems,
  });
  if (!existsSync(answer)) return ask([]);
  const given = readDestinations(readFileSync(answer, 'utf8'), pending, atlas);
  if (typeof given === 'string') return ask([given]);
  workspace.addDestinations(given);
  for (const file of [read, answer]) rmSync(file, { force: true });
  return sortDocuments(workspace, atlas, sorted + pending.length);
}

function sortOrder(workspace: Workspace, atlas: Atlas, documents: Material[]): string {
  const about = (material: Material, i: number) => {
    const { body } = workspace.notes.get(material.file)!;
    const headings = body.match(/^##\s.+$/gm) ?? [];
    return [
      `### d${i + 1}: ${nameOf(material)}`,
      headings.length > 1 && `Partes: ${headings.slice(0, 40).join(' ').replaceAll('## ', '| ')}`,
      body.trim().slice(0, 1_500),
    ]
      .filter(Boolean)
      .join('\n');
  };
  return [
    '# Ordem de triagem',
    `${count(documents.length, 'documento', 'documentos')} para dar destino. De cada um, aqui está o começo.`,
    '## Páginas da documentação',
    fenced('paginas', pageList(atlas)),
    '## Documentos',
    fenced('documentos', documents.map(about).join('\n\n')),
  ].join('\n\n');
}

function readDestinations(
  text: string,
  documents: Material[],
  atlas: Atlas,
): Record<string, string[]> | string {
  const answer = readAnswer(Answer, text);
  if (typeof answer === 'string') return answer;
  const given = new Map(answer.documents.map(({ id, pages }) => [id, pages]));
  const missing = documents.map((_, i) => `d${i + 1}`).filter((id) => !given.has(id));
  if (missing.length)
    return `Faltou dar destino a: ${missing.join(', ')}. Se nenhuma página combina, responda [].`;
  const pages = new Set(homes(atlas).map(({ id }) => id));
  const unknown = [...given.values()].flat().filter((id) => !pages.has(id));
  if (unknown.length)
    return `Estas páginas não existem: ${unknown.join(', ')}. Use os nomes da lista, sem o "page:".`;
  const many = [...given].filter(([, list]) => list.length > PAGES).map(([id]) => id);
  if (many.length)
    return `No máximo ${PAGES} páginas por documento. Escolha as principais de: ${many.join(', ')}.`;
  return Object.fromEntries(documents.map(({ file }, i) => [file, given.get(`d${i + 1}`)!]));
}
