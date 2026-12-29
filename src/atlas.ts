import { cpus } from 'node:os';
import { measureCoverage, askPeople } from './coverage.ts';
import { readChanges } from './changes.ts';
import { findFeatures, isAbout, wordsIn } from './features.ts';
import { findProblems } from './findings.ts';
import { measureKnowledge } from './git.ts';
import { traceJourneys } from './journeys.ts';
import { writeRecipes } from './lab/recipes.ts';
import { linkRepos } from './link.ts';
import { shortHash } from './hash.ts';
import type { Atlas, Exam, LabResult, Repo } from './model.ts';
import { addresses, tellApart } from './names.ts';
import { libraryPage } from './pages/library.ts';
import { findExcerpts, markWaiting } from './pages/material.ts';
import { mergePages, savedPages } from './pages/store.ts';
import { pool } from './pool.ts';
import { scanRepo } from './scan/index.ts';
import { listed, slug } from './text.ts';
import type { Workspace } from './workspace.ts';

/** Reads every repository and joins them. Uses no AI and no network. */
export async function buildAtlas(
  workspace: Workspace,
  onRepo: (repo: Repo, note?: string) => void = () => {},
): Promise<Atlas> {
  const { config } = workspace;
  const scans = await pool(config.repos, Math.min(4, cpus().length), async ({ path, provides, ...about }) => {
    const root = workspace.path(path);
    const scan = await scanRepo({ ...about, root, skip: workspace.inside(root) });
    scan.provides.push(...provides);
    workspace.sources.set(scan.repo.id, scan.files);
    onRepo(scan.repo, scan.note);
    return scan;
  });

  const lastSeen = new Map<string, number>();
  for (const { history } of scans)
    for (const [author, at] of history?.lastSeen ?? [])
      lastSeen.set(author, Math.max(at, lastSeen.get(author) ?? 0));
  for (const scan of scans)
    if (scan.history) scan.repo.knowledge = measureKnowledge(scan.history, scan.sourceFiles, lastSeen);

  const contracts = linkRepos(scans);
  const facts = scans.flatMap((scan) => scan.facts);
  const journeys = traceJourneys(scans, contracts);
  // The page written for a screen or a repository also names it in every list.
  const saved = savedPages(workspace);
  const named = new Map(saved.map((page) => [page.id, page]));
  for (const journey of journeys) journey.title = named.get(journey.page)?.title ?? journey.title;
  for (const { repo } of scans) repo.summary ||= named.get(`repo-${repo.id}`)?.summary ?? '';
  const repos = scans.map((scan) => scan.repo);
  const first = (item: { repos: string[] }) => repos.find(({ id }) => id === item.repos[0])!.title;
  tellApart(journeys, first);
  tellApart(journeys, ({ route }) => route);
  const findings = findProblems(scans, contracts);
  const observed = workspace.readJson<Record<string, LabResult>>(workspace.path('lab.json')) ?? {};
  const recipes = writeRecipes(facts, contracts, journeys, config.lab.remotes).map((recipe) => {
    const seen = observed[recipe.id];
    if (seen?.mark !== recipe.mark) return { ...recipe, outdated: seen };
    const { verdict } = seen;
    if (verdict === 'not-reached') return { ...recipe, missed: seen.detail };
    const since = repos.filter(({ id, code }) => recipe.repos.includes(id) && seen.code?.[id] !== code);
    if (since.length)
      recipe.caution = `The code of ${listed(since.map(({ title }) => title))} changed after this result. Run the lab again to confirm.`;
    return { ...recipe, observed: { ...seen, verdict } };
  });
  tellApart(recipes, first);
  const features = findFeatures(scans, contracts, journeys, config);
  for (const feature of features) feature.summary ||= named.get(feature.id)?.summary ?? '';
  const answers = workspace.answers;
  const questions = askPeople(repos, facts, findings).map((question) => {
    const given = answers[question.id];
    return given
      ? { ...question, answer: given.answer, answeredBy: given.by, answeredAt: given.at }
      : question;
  });
  const exam = workspace.readJson<Exam>(workspace.path('exam.json'));
  const asked = new Set(workspace.questions.map(({ mark }) => mark));
  const atlas: Atlas = {
    version: 1,
    name: config.name,
    summary: config.summary,
    generatedAt: new Date().toISOString(),
    repos,
    coverage: Object.fromEntries(
      repos.map((repo) => [repo.id, measureCoverage(repo, facts, contracts, recipes, questions)]),
    ),
    facts,
    contracts,
    journeys,
    features,
    changes: readChanges(scans, features),
    findings,
    recipes,
    questions,
    glossary: config.glossary,
    material: [],
    pages: [],
    exam: exam && { ...exam, questions: exam.questions.filter(({ mark }) => asked.has(mark)) },
  };
  await workspace.readMaterial();
  const notes = [...workspace.notes.values()];
  for (const { file, title, body } of notes) {
    const [name, said] = [wordsIn(title), wordsIn(body)];
    for (const feature of features) if (isAbout(feature, name, said)) feature.material.push(file);
  }
  const library = [
    ...scans.flatMap(({ repo, documents }) =>
      documents.map(({ file, text }) => libraryPage(file, text, { repo: repo.id })),
    ),
    ...notes
      .filter(({ kind }) => kind === 'document')
      .map(({ file, body, title }) => libraryPage(file, body, { name: title })),
  ];
  const address = addresses();
  for (const page of library)
    page.id = address(page.id, `-${shortHash(JSON.stringify(page.source)).slice(0, 4)}`);
  const read = new Map(library.map(({ id, source }) => [source!.repo ? '' : source!.file, id]));
  const { destinations } = workspace;
  atlas.material = notes.map(({ file, kind, title, date }) => ({
    file,
    kind,
    title,
    date,
    page: read.get(file) ?? address(`meeting-${slug(file.replace(/\.\w+$/, ''))}`, '-'),
    ...(kind === 'document' && !(file in destinations) && { unsorted: true as const }),
  }));
  // The library comes in before the other pages, because their tables point to it.
  atlas.pages.push(...library);
  atlas.pages = [...mergePages(workspace, atlas, saved), ...library];
  workspace.excerpts = findExcerpts(workspace, atlas);
  markWaiting(workspace, atlas);
  return atlas;
}
