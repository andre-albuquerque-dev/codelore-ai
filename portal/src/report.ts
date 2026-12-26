import type { Atlas, Evidence, Fact, Recipe, Repo } from '../../src/model.ts';
import type { Effect } from '../../src/impact.ts';
import { SEEN } from './words.ts';

/** Address of the quoted lines at the exact commit that was read, when the repository has a web address. */
export function sourceLink(repo: Repo | undefined, { file, line, endLine }: Evidence): string | undefined {
  if (!repo?.url || !repo.commit || !/^https?:\/\//.test(repo.url)) return undefined;
  const path = `${repo.folder ?? ''}${file}`.split('/').map(encodeURIComponent).join('/');
  const lines = endLine > line ? `#L${line}-L${endLine}` : `#L${line}`;
  return `${repo.url.replace(/\/$/, '')}/blob/${repo.commit}/${path}${lines}`;
}

export const place = ({ file, line }: Evidence) => `${file}:${line}`;

export interface Occurrence {
  effect: Effect;
  note: string;
  environment: string;
  /** Positions of the expected results the tester confirmed. */
  met: number[];
  day: string;
}

/** A defect report ready to paste in any tracker that reads Markdown. */
export function defectReport(atlas: Atlas, recipe: Recipe, seen: Occurrence): string {
  const facts = recipe.facts.flatMap((id) => atlas.facts.find((fact) => fact.id === id) ?? []);
  const evidence = facts.map((fact: Fact) => {
    const [proof] = fact.evidence;
    const repo = atlas.repos.find((r) => r.id === fact.repo);
    if (!proof) return `- ${fact.repo}: ${fact.name}`;
    const link = sourceLink(repo, proof);
    const where = `\`${place(proof)}\``;
    const commit = repo?.commit ? `, commit ${repo.commit.slice(0, 7)}` : '';
    return `- ${fact.repo}: ${link ? `[${where}](${link})` : where}${commit}`;
  });
  return [
    `# ${recipe.title}: ${SEEN[seen.effect].toLowerCase()}`,
    [
      `- Ambiente: ${seen.environment.trim() || 'não informado'}`,
      `- Tela: ${recipe.route}`,
      `- Repositórios: ${recipe.repos.join(', ')}`,
      `- Data: ${seen.day}`,
    ].join('\n'),
    `## Passos\n\n${recipe.steps.map((step, i) => `${i + 1}. ${step}`).join('\n')}`,
    recipe.console ? `Trecho para o console:\n\n\`\`\`js\n${recipe.console}\n\`\`\`` : '',
    `## O que deveria acontecer\n\n${recipe.expected.map((item, i) => `- [${seen.met.includes(i) ? 'x' : ' '}] ${item}`).join('\n')}`,
    `## O que aconteceu\n\n**${SEEN[seen.effect]}.** ${seen.note.trim() || 'Sem anotação.'}`,
    evidence.length ? `## Onde está no código\n\n${evidence.join('\n')}` : '',
  ]
    .filter(Boolean)
    .join('\n\n')
    .concat('\n');
}
