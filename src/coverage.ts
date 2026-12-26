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

/** How each of the eight questions reads for a person. */
export const QUESTION_TEXT: Record<Question, string> = {
  purpose: 'Para que serve?',
  setup: 'Como rodar?',
  test: 'Como testar?',
  architecture: 'Com quem conversa?',
  config: 'O que configurar?',
  deploy: 'Como é publicado?',
  owner: 'Quem responde por ele?',
  troubleshooting: 'O que fazer quando falha?',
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
  for (const { id, summary } of repos) {
    const has = (rule: string) =>
      findings.some((finding) => finding.rule === rule && finding.repos.includes(id));
    if (!summary)
      ask(
        id,
        'purpose',
        `Em uma frase, para que serve o ${id} e quem usa?`,
        'Nenhum arquivo do repositório explica o propósito dele.',
        [],
        'purpose',
      );
    if (has('repo-without-owner'))
      ask(
        id,
        'owner',
        `Qual time responde pelo ${id} e em qual canal ele atende?`,
        'O repositório não tem CODEOWNERS nem time informado.',
        [],
        'owner',
      );
    if (!facts.some((fact) => fact.repo === id && fact.kind === 'pipeline'))
      ask(
        id,
        'deploy',
        `Como uma mudança do ${id} chega à produção?`,
        'Nenhuma esteira de publicação foi encontrada no repositório.',
        [],
        'deploy',
      );
    if (has('knowledge-concentrated') || has('knowledge-lost'))
      ask(
        id,
        'rule',
        `Que regra do ${id} só quem trabalhou nele conhece?`,
        'Poucas pessoas concentram o conhecimento deste repositório.',
        [],
      );
  }
  for (const finding of findings) {
    const repo = finding.repos[0]!;
    if (finding.rule === 'env-undocumented')
      ask(
        repo,
        `env:${finding.about}`,
        `Para que serve ${finding.about} e de onde vem o valor em cada ambiente?`,
        finding.title,
        finding.facts,
      );
    if (finding.rule === 'expose-orphan')
      ask(
        repo,
        `use:${finding.about}`,
        `${finding.about} ainda é usado por algum sistema fora desta análise?`,
        finding.title,
        finding.facts,
      );
    if (finding.rule === 'event-without-publisher')
      ask(
        repo,
        `event:${finding.about}`,
        `Quem deveria publicar ${finding.about}?`,
        finding.title,
        finding.facts,
      );
    if (finding.rule === 'event-without-listener')
      ask(
        repo,
        `event:${finding.about}`,
        `Quem deveria reagir a ${finding.about}?`,
        finding.title,
        finding.facts,
      );
  }
  return questions;
}
