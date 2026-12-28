import {
  MATERIAL,
  type Atlas,
  type Fact,
  type FactKind,
  type FactOf,
  type Journey,
  type Repo,
} from '../../src/model.ts';

const element = document.getElementById('atlas')!;
export const atlas = JSON.parse(element.textContent) as Atlas;
// The parsed copy is enough. The text can be several megabytes.
element.textContent = '';

const index = <T>(items: T[], key: (item: T) => string) => new Map(items.map((item) => [key(item), item]));
const id = (item: { id: string }) => item.id;

export const repos = index(atlas.repos, id);
export const facts = index(atlas.facts, id);
export const contracts = index(atlas.contracts, id);
export const findings = index(atlas.findings, id);
export const recipes = index(atlas.recipes, id);
export const pages = index(atlas.pages, id);
export const journeys = index(atlas.journeys, id);

/** The product's screens, without what surrounds all of them. */
export const screens: Journey[] = atlas.journeys.filter((journey) => journey.route !== '*');

export const materials = index(atlas.material, ({ file }) => file);
/** The pages that cite this meeting or document, without the one that tells the meeting. */
export const usedIn = (file: string) =>
  atlas.pages.filter(
    ({ section, basis }) =>
      section !== 'meetings' && Object.keys(basis).some((id) => id.startsWith(`${MATERIAL}/source/${file}#`)),
  );

export const titleOf = (repo: string) => repos.get(repo)?.title ?? repo;
export const named = (repo: Repo) => repo.title !== repo.id;

const byRepo = Map.groupBy(atlas.facts, (fact) => fact.repo);
export const factsOf = <K extends FactKind>(repo: string, kind: K): FactOf<K>[] =>
  (byRepo.get(repo) ?? []).filter((fact: Fact): fact is FactOf<K> => fact.kind === kind);
