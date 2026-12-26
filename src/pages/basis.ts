/** What the text of a page may rest on: facts, defects of the lab and conclusions of the analysis. */
import { factHash, shortHash } from '../hash.ts';
import { gravity } from '../impact.ts';
import {
  ANALYSIS,
  type Atlas,
  type Contract,
  type Fact,
  type FactOf,
  type Page,
  type Recipe,
} from '../model.ts';
import { listed, whereIs } from '../text.ts';
import type { Workspace } from '../workspace.ts';
import { CONTRACT_TEXT, ROLE_TEXT } from './blocks.ts';
import { findSource } from './cite.ts';
import { piecesOf } from './markdown.ts';
import { UNDESCRIBED, UNWRITTEN, type PlannedPage } from './plan.ts';

export interface Proof {
  /** Where it is today. Lines of code move, and then this is not the id that was cited. */
  id: string;
  /** Changes when what it proves changes. */
  mark: string;
  /** What it says, without where it is: a line number proves no quantity. */
  says: string;
  /** What a reviewer reads. */
  shown: string;
  fact?: Fact;
}

/** `mark` is the one of the day the proof was cited, to follow lines that moved. */
export type Find = (id: string, mark?: string) => Proof | undefined;

/** Finds what a citation points to. */
export function proofs(workspace: Workspace, atlas: Atlas): Find {
  const facts = new Map(atlas.facts.map((fact) => [fact.id, fact]));
  const recipes = new Map(atlas.recipes.map((recipe) => [`recipe:${recipe.id}`, recipe]));
  return (id, mark) => {
    const recipe = recipes.get(id);
    if (recipe) {
      const says = recipeText(recipe);
      return { id, mark: shortHash(says), says, shown: `defeito ${says}` };
    }
    const source = findSource(workspace, id, mark);
    const fact = source?.fact ?? facts.get(id);
    if (!fact) return undefined;
    const about = fact.kind === 'source' ? '' : `${fact.name} ${JSON.stringify(fact.data)}`;
    const quotes = fact.evidence.slice(0, 3);
    return {
      id: fact.id,
      mark: source?.mark ?? factHash(fact),
      says: [about, ...quotes.map((e) => `${e.place ?? ''}\n${e.quote}`)].join('\n'),
      shown: [
        about && `${fact.kind} ${about}`,
        ...quotes.map((e) => `${fact.repo}/${whereIs(e)}\n${e.quote.replace(/^/gm, '    ')}`),
      ].join('\n'),
      fact,
    };
  };
}

/** What is known about a defect. It proves what a page says the lab saw. */
const recipeText = (r: Recipe) =>
  `${r.title}. ${r.observed ? `Visto no laboratório em ${r.observed.url}: ${r.observed.detail}` : `O código indica: ${r.prediction.reason}`} Esperado: ${r.expected.join(' ')}`;

/** Every proof a reader finds in the text. */
export const citedIn = (body: string) => [...new Set(piecesOf(body).flatMap(({ proof }) => proof))];

/** What a text rests on today. `lines` are the conclusions it repeats. */
export const basisOf = (body: string, find: Find, lines: string[]): Page['basis'] =>
  Object.fromEntries([
    ...citedIn(body).flatMap((id) => {
      const proof = find(id);
      return proof ? [[id, proof.mark]] : [];
    }),
    ...lines.map((line) => [ANALYSIS + shortHash(line), line]),
  ]);

const LASTS: Record<FactOf<'storage'>['data']['area'], string> = {
  localStorage: 'continua no navegador depois de fechar a aba ou o próprio navegador',
  sessionStorage: 'some quando a aba é fechada',
  cookie: 'dura até a data escolhida por quem o criou',
};

/** What code concluded by crossing all the repositories, one per line. True without a citation. */
export function conclusions(atlas: Atlas, { page, facts, repos, journeys }: PlannedPage): string[] {
  const scope = new Set(facts);
  const everywhere = repos.length === atlas.repos.length && !journeys.length;
  const mine = (list: string[]) => list.some((id) => scope.has(id));
  const names = new Set(repos);
  const recipes = atlas.recipes.filter((r) =>
    journeys.length ? r.journeys.some((j) => journeys.includes(j)) : r.repos.some((repo) => names.has(repo)),
  );
  const contracts = atlas.contracts.filter((c) =>
    journeys.length
      ? atlas.journeys.some((j) => journeys.includes(j.id) && j.contracts.includes(c.id))
      : mine(c.facts),
  );
  // What a README says about itself is not a conclusion. Whoever repeats it has to cite it.
  const unproven = new Set([
    UNDESCRIBED,
    UNWRITTEN,
    ...atlas.repos.filter((repo) => !repo.told).flatMap(({ summary }) => summary.split('\n')),
  ]);
  return [
    // The first version of every page is written by code, so its sentences are conclusions too.
    ...page.body.split('\n').filter((line) => /^[-\d.]*\s*[\p{L}*]/u.test(line) && !unproven.has(line)),
    ...worstFirst(recipes, contracts),
    ...atlas.repos
      .filter((repo) => names.has(repo.id))
      .map(
        (repo) =>
          `Repositório ${repo.id} (${repo.title}): ${ROLE_TEXT[repo.role].toLowerCase()}${repo.domain ? `, área ${repo.domain}` : ''}${repo.team ? `, time ${repo.team}` : ''}.${repo.told ? ` ${repo.summary}` : ''}`,
      ),
    ...contracts.map(
      (c) =>
        `${CONTRACT_TEXT[c.kind]} ${c.name}: de ${c.from} para ${c.to ?? 'fora da análise'}.${c.kind === 'package' ? '' : c.tested ? ' Aparece em teste.' : ' Não aparece em nenhum teste.'}`,
    ),
    ...new Set(
      atlas.facts.flatMap((f) =>
        f.kind === 'storage' && scope.has(f.id)
          ? `${f.data.key} fica em ${f.data.area}, que ${LASTS[f.data.area]}.`
          : [],
      ),
    ),
    ...atlas.findings
      .filter((f) => (everywhere ? mine(f.facts) : mine(f.facts) && f.repos.some((repo) => names.has(repo))))
      .map((f) => `Problema: ${f.title}. ${f.why} Correção sugerida: ${f.fix}`),
    ...recipes.map((r) => `Defeito \`recipe:${encodeURIComponent(r.id)}\`: ${recipeText(r)}`),
    ...atlas.questions
      .filter((q) => q.answer && names.has(q.repo))
      .map((q) => `Resposta de uma pessoa: ${q.question} ${q.answer}`),
  ].map((line) => line.replace(/\s+/g, ' ').trim());
}

/** Which failures matter most, by rule and not by opinion: losing everything, then losing something in silence. */
function worstFirst(recipes: Recipe[], contracts: Contract[]): string[] {
  const broke = recipes.filter((r) => r.observed?.verdict === 'broke');
  const groups = [
    'a página inteira fica em branco',
    'no lugar do conteúdo aparece um erro ou outra tela',
    'algo se perde e a tela não avisa',
  ].map((what, i) => [broke.filter((r) => gravity(r.observed!.detail) === i), what] as const);
  const untested = contracts.filter(
    (c) =>
      c.kind !== 'package' &&
      !c.tested &&
      broke.some(
        (r) => r.contract === c.id || (c.kind === 'module' && r.repos[1] === c.to && r.repos[0] === c.from),
      ),
  );
  return [
    ...groups
      .filter(([list]) => list.length)
      .map(([list, what], i) => `Gravidade ${i + 1}: ${what}. ${list.map((r) => r.title).join('; ')}.`),
    ...(untested.length
      ? [
          `Os contratos mais urgentes para testar, porque quebraram no laboratório e não aparecem em nenhum teste: ${listed(untested.map((c) => c.name))}.`,
        ]
      : []),
  ];
}
