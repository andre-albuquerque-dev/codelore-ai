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
      <Scroll label="Quem responde cada pergunta, por repositório">
        <table className="matrix">
          <thead>
            <tr>
              <th scope="col">Repositório</th>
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
      <dt>Documento</dt>
      <dd>alguém escreveu, no próprio repositório</dd>
    </div>
    <div data-answer="person">
      <dt>Pessoa</dt>
      <dd>alguém respondeu à pergunta do CodeLore</dd>
    </div>
    <div data-answer="code">
      <dt>Código</dt>
      <dd>ninguém escreveu, o CodeLore encontrou</dd>
    </div>
    <div data-answer="nobody">
      <dt>Ninguém</dt>
      <dd>ainda sem resposta</dd>
    </div>
  </dl>
);

function Cell({ answer }: { answer: Answer }) {
  const text = ANSWER_TEXT[answer.by];
  return (
    <td data-answer={answer.by}>
      {answer.facts[0] ? (
        <DetailLink open="fato" id={answer.facts[0]} label={`${text}, ver a prova`}>
          {text}
        </DetailLink>
      ) : (
        <span>{text}</span>
      )}
    </td>
  );
}
