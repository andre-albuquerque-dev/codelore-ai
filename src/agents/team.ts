import { existsSync, readFileSync, rmSync } from 'node:fs';
import { shortHash } from '../hash.ts';
import type { Atlas, Page } from '../model.ts';
import { basisOf, conclusions, proofs } from '../pages/basis.ts';
import type { PlannedPage } from '../pages/plan.ts';
import { savedPage, savePage, textHash, upToDate } from '../pages/store.ts';
import { pool } from '../pool.ts';
import type { Workspace } from '../workspace.ts';
import { claimsOf, parseDraft, type Claim } from './draft.ts';
import { inspectDraft, inspectPage } from './inspect.ts';
import { receivedBy, scopeHash, writeOrder } from './order.ts';
import { readVerdict, reviewOrder } from './review.ts';
import type { Runtime } from './runtime.ts';

/** After this many corrections the page needs a person. Asking a model again stops helping. */
const MAX_ROUNDS = 3;
const FILES = {
  order: 'ordem.md',
  draft: 'rascunho.md',
  fix: 'correcao.md',
  review: 'conferencia.md',
  verdict: 'parecer.json',
  state: 'estado.json',
};

/** Something an agent has to do now. */
interface Task {
  page: string;
  do: 'write' | 'fix' | 'review' | 'sort';
  agent: 'escritor' | 'verificador' | 'arquivista';
  skill?: string;
  read: string[];
  answer: string;
  problems: string[];
}
export type Step =
  | Task
  | { page: string; do: 'saved'; saved: Page }
  | { page: string; do: 'sorted'; documents: number }
  | { page: string; do: 'stopped'; problems: string[] };

export const isTask = (step: Step): step is Task => 'agent' in step;

interface State {
  /** The code the order is about. */
  scope: string;
  /** The version in `docs/` the order asks to improve. */
  base: string;
  rounds: number;
  /** Draft that was already sent back, so running the command twice does not count twice. */
  returned?: string;
  /** What has to change in that draft and code alone cannot see. */
  refused: string[];
  /** Someone already reviewed a draft of this page. */
  reviewed?: boolean;
  /** Sentences that already passed, by text and proof, with the conclusions each one repeats. */
  judged: Record<string, { verdict: 'supported' | 'partial' | 'none'; by: string[] }>;
}

/**
 * Moves one page a step forward and says what is missing. All the state is in files, so the same steps serve a
 * model called by this program, the assistant a company already approved, or a person; and any of them can stop
 * and go on later. Agents only write drafts and opinions: what enters the documentation is decided here, by code.
 */
export function advance(workspace: Workspace, atlas: Atlas, planned: PlannedPage, runtime: string): Step {
  const { page, skill } = planned;
  const path = (name: keyof typeof FILES) => workspace.cache('work', page.id, FILES[name]);
  const read = (name: keyof typeof FILES) =>
    existsSync(path(name)) ? readFileSync(path(name), 'utf8') : undefined;
  // Read again at every step: writing takes minutes, and people work in the meantime.
  const saved = savedPage(workspace, page.id);
  if (saved?.author === 'human')
    return {
      page: page.id,
      do: 'stopped',
      problems: [`Uma pessoa editou docs/${page.id}.md. A IA não escreve por cima do texto dela.`],
    };
  const known = conclusions(atlas, planned);
  const received = receivedBy(workspace, atlas, page, saved?.read);
  const scope = scopeHash(atlas, planned, known, received);
  const base = saved ? textHash(saved) : '';
  const text = read('draft');
  const hash = shortHash(text ?? '');

  let state = workspace.readJson<State>(path('state'));
  let order = read('order');
  const save = () => workspace.write(path('state'), JSON.stringify(state));
  if (!state || !order || state.scope !== scope || state.base !== base) {
    const outdated = text && state && state.base !== base;
    // When only the code changed, a draft in progress is kept: the checks below say what is no longer true in it.
    // A verdict is about a sentence and its proofs, so it outlives the order while the conclusions it used stand.
    const standing = Object.entries(state?.judged ?? {}).filter(([, { by }]) =>
      by.every((line) => known.includes(line)),
    );
    state = { scope, base, rounds: 0, refused: [], judged: Object.fromEntries(standing) };
    if (outdated) {
      state.returned = hash;
      state.refused = [
        `docs/${page.id}.md mudou depois deste rascunho. Comece de novo pela versão atual, que está na ordem.`,
      ];
    }
    order = writeOrder(
      workspace,
      atlas,
      planned,
      saved ? upToDate(workspace, atlas)(saved, planned) : page,
      known,
      received,
    );
    workspace.write(path('order'), order);
    save();
    rmSync(path('verdict'), { force: true });
  }
  const progress = state;
  const writer = { page: page.id, agent: 'escritor', skill, answer: path('draft') } as const;
  if (!text) return { ...writer, do: 'write', read: [path('order')], problems: [] };

  const sendBack = (problems: string[]): Step => {
    if (progress.returned !== hash) {
      progress.rounds++;
      progress.returned = hash;
      save();
    }
    if (progress.rounds > MAX_ROUNDS) return { page: page.id, do: 'stopped', problems };
    workspace.write(
      path('fix'),
      `# Correção: \`${page.id}\`\n\nO rascunho não passou. Corrija só o que está listado e entregue o arquivo inteiro.\n\n${problems.map((p) => `- ${p}`).join('\n')}\n`,
    );
    return { ...writer, do: 'fix', read: [path('order'), path('draft'), path('fix')], problems };
  };

  const draft = parseDraft(text);
  if (typeof draft === 'string') return sendBack([draft]);
  const find = proofs(workspace, atlas);
  const problems = [
    ...inspectPage(draft.body, atlas, (id) => Boolean(find(id)?.fact)),
    ...inspectDraft(draft, {
      order,
      template: page.body,
      conclusions: known,
      says: (id) => find(id)?.says ?? '',
    }),
  ];
  if (problems.length) return sendBack(problems);
  if (progress.returned === hash && progress.refused.length) return sendBack(progress.refused);

  const claims = claimsOf(draft);
  // When the code behind a proof changes, what was said about it has to be read again.
  const key = ({ text, proof }: Claim) =>
    shortHash([text, ...proof.flatMap((id) => [id, find(id)?.mark])].join('\n'));
  const pending = claims.filter((claim) => !progress.judged[key(claim)]);
  if (pending.length) {
    const given = read('verdict');
    const verdict = given === undefined ? '' : readVerdict(given, pending, known, hash);
    if (typeof verdict === 'string') {
      workspace.write(path('review'), reviewOrder(page.id, pending, find, known, hash));
      return {
        page: page.id,
        do: 'review',
        agent: 'verificador',
        read: [path('review')],
        answer: path('verdict'),
        problems: verdict ? [verdict] : [],
      };
    }
    rmSync(path('verdict'), { force: true });
    const refused: string[] = [];
    for (const [i, { verdict: result, by, why }] of verdict.entries()) {
      const claim = pending[i]!;
      if (result === 'unsupported') refused.push(`A prova não sustenta "${claim.text}". ${why}`);
      // An imprecise sentence goes back once. Asking for perfection again and again makes the text worse.
      else if (result === 'partial' && !progress.reviewed)
        refused.push(`Só parte está provada em "${claim.text}". ${why}`);
      else progress.judged[key(claim)] = { verdict: result, by };
    }
    progress.reviewed = true;
    progress.refused = refused.map((problem) => `${problem} Corrija a frase, cite a prova certa ou corte.`);
    save();
    if (refused.length) return sendBack(progress.refused);
  }

  const judged = claims.map((claim) => progress.judged[key(claim)]!);
  const count = (kind: string) => judged.filter(({ verdict }) => verdict === kind).length;
  const written: Page = {
    ...page,
    ...draft,
    author: 'agent',
    status: 'draft',
    basis: basisOf(
      draft.body,
      find,
      judged.flatMap(({ by }) => by),
    ),
    review: {
      runtime,
      rounds: progress.rounds,
      claims: { supported: count('supported'), partial: count('partial') },
    },
    read: received.read,
  };
  savePage(workspace, written);
  // The verdicts stay: when the code changes, only the sentences it touches are read again.
  for (const name of Object.keys(FILES) as (keyof typeof FILES)[])
    if (name !== 'state') rmSync(path(name), { force: true });
  return { page: page.id, do: 'saved', saved: written };
}

/** Calls the model for every step of each job, until it is done or stopped. */
export async function runTeam(
  workspace: Workspace,
  jobs: (() => Step)[],
  runtime: Runtime,
  onStep: (step: Step) => void,
): Promise<Step[]> {
  return pool(jobs, 3, async (next) => {
    for (let turn = 0; ; turn++) {
      const step = next();
      onStep(step);
      if (!isTask(step)) return step;
      // Two answers may come back unreadable; more than that is a model that cannot do the job.
      if (turn > 2 * MAX_ROUNDS + 2) return { page: step.page, do: 'stopped', problems: step.problems };
      const input = step.read.map((file) => readFileSync(file, 'utf8')).join('\n\n---\n\n');
      // The writer already finds the problems in the file it has to read.
      const refused = step.agent === 'escritor' ? undefined : step.problems[0];
      workspace.write(
        step.answer,
        await runtime.ask(
          step.agent,
          step.skill,
          input + (refused ? `\n\nA resposta anterior foi recusada: ${refused}` : ''),
        ),
      );
    }
  });
}
