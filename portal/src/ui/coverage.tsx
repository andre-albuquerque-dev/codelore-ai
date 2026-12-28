import type { Answer, Repo } from '../../../src/model.ts';
import { QUESTIONS } from '../../../src/model.ts';
import { QUESTION_TEXT } from '../../../src/coverage.ts';
import { atlas } from '../data.ts';
import { ANSWER_TEXT } from '../words.ts';
import { DetailLink, RepoLink, RepoName, Scroll } from './parts.tsx';

/** Who answers each of the eight questions. The darker the cell, the closer the answer is to being written down. */
export function CoverageMatrix({ repos }: { repos: Repo[] }) {
  return (
    <>
      <AnswerKey />
      <Scroll label="Who answers each question, by repository">
        <table className="matrix">
          <thead>
            <tr>
              <th scope="col">Repository</th>
              {QUESTIONS.map((question) => (
                <th key={question} scope="col">
                  {QUESTION_TEXT[question]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {repos.map((repo) => (
              <tr key={repo.id}>
                <th scope="row">
                  <RepoLink id={repo.id}>
                    <RepoName id={repo.id} />
                  </RepoLink>
                </th>
                {QUESTIONS.map((question) => (
                  <Cell key={question} answer={atlas.coverage[repo.id]![question]} />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Scroll>
    </>
  );
}

const AnswerKey = () => (
  <dl className="answer-key">
    <div data-answer="docs">
      <dt>Document</dt>
      <dd>someone wrote it, in the repository itself</dd>
    </div>
    <div data-answer="person">
      <dt>Person</dt>
      <dd>someone answered CodeLore's question</dd>
    </div>
    <div data-answer="code">
      <dt>Code</dt>
      <dd>nobody wrote it, CodeLore found it</dd>
    </div>
    <div data-answer="nobody">
      <dt>Nobody</dt>
      <dd>no answer yet</dd>
    </div>
  </dl>
);

function Cell({ answer }: { answer: Answer }) {
  const text = ANSWER_TEXT[answer.by];
  return (
    <td data-answer={answer.by}>
      {answer.facts[0] ? (
        <DetailLink open="fact" id={answer.facts[0]} label={`${text}, see the proof`}>
          {text}
        </DetailLink>
      ) : (
        <span>{text}</span>
      )}
    </td>
  );
}
