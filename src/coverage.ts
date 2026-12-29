import {
  QUESTIONS,
  type Answer,
  type Contract,
  type Fact,
  type FactKind,
  type Finding,
  type OpenQuestion,
  type Question,
  type Recipe,
  type Repo,
} from './model.ts';
import { pointers } from './pages/blocks.ts';

/** How each of the eight questions reads for a person. */
export const QUESTION_TEXT: Record<Question, string> = {
  purpose: 'What is it for?',
  setup: 'How do I run it?',
  test: 'How do I test it?',
  architecture: 'What does it talk to?',
  config: 'What do I configure?',
  deploy: 'How does it ship?',
  owner: 'Who owns it?',
  troubleshooting: 'What do I do when it fails?',
};

/**
 * Says who answers each question about a repository today: its own documents, the code read by CodeLore,
 * a person who filled the gap, or nobody.
 */
export function measureCoverage(
  repo: Repo,
  facts: Fact[],
  contracts: Contract[],
  recipes: Recipe[],
  questions: OpenQuestion[],
): Record<Question, Answer> {
  const own = facts.filter((fact) => fact.repo === repo.id);
  const ids = (...kinds: FactKind[]) =>
    own.filter((fact) => kinds.includes(fact.kind)).map((fact) => fact.id);
  const docs = own.filter((fact) => fact.kind === 'doc');
  const linked = contracts.filter((c) => c.from === repo.id || c.to === repo.id).flatMap((c) => c.facts);
  const run = own
    .filter((fact) => fact.kind === 'command' && /dev|build/.test(fact.data.purpose))
    .map((fact) => fact.id);
  const found: Record<Question, string[] | boolean> = {
    purpose: repo.summary !== '',
    setup: run.length ? [...run, ...ids('runtime', 'port')] : false,
    test: ids('test'),
    architecture: linked,
    // Reading no variable at all is also an answer: there is nothing to configure.
    config: ids('env').length ? ids('env') : true,
    deploy: ids('pipeline'),
    owner: repo.team ? true : ids('owner'),
    troubleshooting: recipes
      .filter((recipe) => recipe.repos.includes(repo.id))
      .flatMap((recipe) => recipe.facts),
  };
  const answer = (question: Question): Answer => {
    const documents = docs.filter((fact) => fact.data.answers.includes(question)).map((fact) => fact.id);
    if (documents.length) return { by: 'docs', facts: documents };
    const inCode = found[question];
    if (inCode === true || (Array.isArray(inCode) && inCode.length))
      return { by: 'code', facts: inCode === true ? [] : [...new Set(inCode)] };
    const person = questions.some((q) => q.repo === repo.id && q.about === question && q.answer);
    return { by: person ? 'person' : 'nobody', facts: [] };
  };
  return Object.fromEntries(QUESTIONS.map((question) => [question, answer(question)])) as Record<
    Question,
    Answer
  >;
}

/**
 * What the code cannot tell. Few on purpose: the people who know are the busiest ones, so each repository
 * gets only the questions whose answer nobody can deduce.
 */
export function askPeople(repos: Repo[], facts: Fact[], findings: Finding[]): OpenQuestion[] {
  const questions: OpenQuestion[] = [];
  const ask = (
    repo: string,
    id: string,
    question: string,
    because: string,
    proof: string[],
    about?: Question,
  ) => questions.push({ id: `${repo}:${id}`, repo, question, because, facts: proof, about });
  for (const { id, summary, role } of repos) {
    const has = (rule: string) =>
      findings.some((finding) => finding.rule === rule && finding.repos.includes(id));
    if (!summary)
      ask(
        id,
        'purpose',
        `In one sentence, what is ${id} for and who uses it?`,
        'No file in the repository says what it is for.',
        [],
        'purpose',
      );
    if (
      /^(shell|microfrontend)$/.test(role) &&
      !pointers({ facts }, id).length &&
      facts.some((fact) => fact.repo === id && fact.kind === 'command' && fact.data.purpose === 'dev')
    )
      ask(
        id,
        'alone',
        `How do you run ${id} alone, pointing at a test environment?`,
        'The code does not show where to change the addresses it uses.',
        [],
      );
    if (has('repo-without-owner'))
      ask(
        id,
        'owner',
        `Which team owns ${id}, and in which channel do you reach them?`,
        'The repository has no CODEOWNERS file and no team listed.',
        [],
        'owner',
      );
    if (!facts.some((fact) => fact.repo === id && fact.kind === 'pipeline'))
      ask(
        id,
        'deploy',
        `How does a change in ${id} get to production?`,
        'No deployment pipeline was found in the repository.',
        [],
        'deploy',
      );
    if (has('knowledge-concentrated') || has('knowledge-lost'))
      ask(
        id,
        'rule',
        `What rule in ${id} is known only to people who worked on it?`,
        'Only a few people know this repository.',
        [],
      );
  }
  for (const finding of findings) {
    const repo = finding.repos[0]!;
    if (finding.rule === 'env-undocumented')
      ask(
        repo,
        `env:${finding.about}`,
        `What is ${finding.about} for, and where does its value come from in each environment?`,
        finding.title,
        finding.facts,
      );
    if (finding.rule === 'expose-orphan')
      ask(
        repo,
        `use:${finding.about}`,
        `Does any system outside this analysis still use ${finding.about}?`,
        finding.title,
        finding.facts,
      );
    if (finding.rule === 'event-without-publisher')
      ask(
        repo,
        `event:${finding.about}`,
        `Who should publish ${finding.about}?`,
        finding.title,
        finding.facts,
      );
    if (finding.rule === 'event-without-listener')
      ask(
        repo,
        `event:${finding.about}`,
        `Who should react to ${finding.about}?`,
        finding.title,
        finding.facts,
      );
  }
  return questions;
}
