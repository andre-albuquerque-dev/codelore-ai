import { useId, useState } from 'react';
import type { OpenQuestion } from '../../../src/model.ts';
import { answerLine } from '../answers.ts';
import { titleOf } from '../data.ts';
import { load, save } from '../stored.ts';
import { day } from '../words.ts';
import { Cite, Snippet } from './parts.tsx';

export const today = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
};

export function QuestionList({ questions }: { questions: OpenQuestion[] }) {
  return (
    <ul className="question-list">
      {questions.map((question) => (
        <li key={question.id} id={`pergunta-${question.id}`}>
          <Question question={question} />
        </li>
      ))}
    </ul>
  );
}

function Question({ question }: { question: OpenQuestion }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <p>
        <strong>{question.question}</strong>
        {question.facts.slice(0, 2).map((id) => (
          <Cite key={id} id={id} />
        ))}
      </p>
      {question.answer ? (
        <p>
          {question.answer}{' '}
          <span className="quiet">
            Resposta de {question.answeredBy ?? 'uma pessoa do time'}
            {question.answeredAt && `, em ${day(question.answeredAt)}`}.
          </span>
        </p>
      ) : (
        <>
          <p className="quiet">
            {titleOf(question.repo)}. {question.because}
          </p>
          {open ? (
            <AnswerForm question={question} />
          ) : (
            <button type="button" className="button button-small" onClick={() => setOpen(true)}>
              Responder
              <span className="visually-hidden">: {question.question}</span>
            </button>
          )}
        </>
      )}
    </>
  );
}

function AnswerForm({ question }: { question: OpenQuestion }) {
  const id = useId();
  const [answer, setAnswer] = useState('');
  const [by, setBy] = useState(() => load('quem') ?? '');
  const ready = answer.trim() && by.trim();
  return (
    <div className="answer-form">
      <label htmlFor={`${id}-answer`}>Resposta</label>
      <textarea
        id={`${id}-answer`}
        rows={3}
        autoFocus
        value={answer}
        onChange={(e) => setAnswer(e.target.value)}
      />
      <label htmlFor={`${id}-by`}>Quem responde</label>
      <input
        id={`${id}-by`}
        type="text"
        autoComplete="name"
        value={by}
        onChange={(event) => {
          setBy(event.target.value);
          save('quem', event.target.value || undefined);
        }}
      />
      {ready ? (
        <>
          <p>
            Cole esta linha no arquivo <code>respostas.yml</code> da pasta da documentação. Na próxima
            leitura, ela aparece aqui.
          </p>
          <Snippet title="respostas.yml" code={answerLine(question.id, answer, by, today())} wrap />
        </>
      ) : (
        <p className="quiet">Preencha os dois campos para gerar a linha que vai no arquivo de respostas.</p>
      )}
    </div>
  );
}
