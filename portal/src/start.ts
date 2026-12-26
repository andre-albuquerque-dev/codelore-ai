import type { Atlas, Contract, FactOf, Finding, Journey, Question, Repo } from '../../src/model.ts';
import { neededFor } from '../../src/impact.ts';
import { startOrder } from '../../src/pages/blocks.ts';

export interface Need {
  repo: string;
  install?: string;
  command?: string;
  port?: number;
  /** Contracts that make this repository necessary for the screen. Empty for the one that builds the screen. */
  because: Contract[];
  /** It is a module, and the code does not show anyone loading it from the address it has on this machine. */
  elsewhere: boolean;
}

export interface Preparation {
  needs: Need[];
  /** The contracts between the repositories to run. */
  between: string[];
  tools: { name: string; version: string; repos: string[] }[];
  variables: FactOf<'env'>[];
  traps: Finding[];
}

/** Problems that stop someone who is preparing the machine. */
const TRAPS =
  /^(port-conflict|remote-port-mismatch|runtime-mismatch|env-undocumented|env-file-ignored|doc-broken-reference|repo-without-setup)$/;

/** Everything needed to open one screen, and nothing else. */
export function prepare(atlas: Atlas, journey: Journey): Preparation {
  const [first, ...others] = neededFor(atlas, journey);
  const repos = new Set([first!, ...others]);
  // What surrounds every screen is needed too: without it the page may not even open.
  const frame = atlas.journeys.find((j) => j.route === '*' && j.steps[0]?.repo === first);
  const crossed = new Set([...journey.contracts, ...(frame?.contracts ?? [])]);
  const contracts = atlas.contracts.filter((contract) => crossed.has(contract.id));
  const order = startOrder(atlas).filter((step) => repos.has(step.repo));
  const missing = [...repos].filter((id) => {
    const repo = atlas.repos.find((r) => r.id === id);
    return repo && repo.role !== 'library' && !order.some((step) => step.repo === id);
  });
  const steps: Omit<Need, 'because' | 'elsewhere'>[] = [...missing.map((repo) => ({ repo })), ...order];
  const loadedFrom = new Map(atlas.facts.flatMap((f) => (f.kind === 'remote' ? [[f.id, f.data.url]] : [])));
  const needs = steps.map((step) => {
    const because = step.repo === first ? [] : contracts.filter((contract) => contract.to === step.repo);
    const modules = because.filter((contract) => contract.kind === 'module');
    const here = new RegExp(`//(localhost|127\\.0\\.0\\.1):${step.port}\\b`);
    const isHere = modules.some(({ facts }) => facts.some((id) => here.test(loadedFrom.get(id) ?? '')));
    return { ...step, because, elsewhere: modules.length > 0 && !isHere };
  });
  const running = new Set(needs.map((need) => need.repo));

  const own = atlas.facts.filter((fact) => needs.some((need) => need.repo === fact.repo));
  const tools = Map.groupBy(
    own.filter((fact) => fact.kind === 'runtime'),
    (fact) => `${fact.name} ${fact.data.version}`,
  );
  return {
    needs,
    between: contracts.filter((c) => running.has(c.from) && running.has(c.to ?? '')).map((c) => c.id),
    tools: [...tools.values()].map((facts) => ({
      name: facts[0]!.name,
      version: facts[0]!.data.version,
      repos: facts.map((fact) => fact.repo),
    })),
    variables: own.filter((fact) => fact.kind === 'env'),
    traps: atlas.findings.filter(
      (finding) =>
        TRAPS.test(finding.rule) && finding.repos.some((id) => needs.some((need) => need.repo === id)),
    ),
  };
}

/** What to type in a terminal, from an empty folder to the project running. */
export function commandsFor({ id, url, folder = '' }: Repo, { install, command }: Need): string | undefined {
  if (!command) return undefined;
  const place = url ? `${url.split('/').at(-1)}/${folder}`.replace(/\/$/, '') : id;
  return [url && `git clone ${url}`, `cd ${place}`, install, command].filter(Boolean).join('\n');
}

/** How many of the basic questions had a written answer before, and how many have one now. */
export function countAnswers(atlas: Atlas, question?: Question) {
  const answers = Object.values(atlas.coverage).flatMap((row) =>
    question ? [row[question]] : Object.values(row),
  );
  const by = (who: string) => answers.filter((answer) => answer.by === who).length;
  return {
    total: answers.length,
    written: by('docs'),
    answered: answers.length - by('nobody'),
    open: by('nobody'),
  };
}
