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
        <li key={question.id} id={`question-${question.id}`}>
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
            Answered by {question.answeredBy ?? 'someone on the team'}
            {question.answeredAt && `, ${day(question.answeredAt)}`}.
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
              Answer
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
  const [by, setBy] = useState(() => load('who') ?? '');
  const ready = answer.trim() && by.trim();
  return (
    <div className="answer-form">
      <label htmlFor={`${id}-answer`}>Answer</label>
      <textarea
        id={`${id}-answer`}
        rows={3}
        autoFocus
        value={answer}
        onChange={(e) => setAnswer(e.target.value)}
      />
      <label htmlFor={`${id}-by`}>Your name</label>
      <input
        id={`${id}-by`}
        type="text"
        autoComplete="name"
        value={by}
        onChange={(event) => {
          setBy(event.target.value);
          save('who', event.target.value || undefined);
        }}
      />
      {ready ? (
        <>
          <p>
            Paste this line into <code>answers.yml</code> in the documentation folder. It shows up here after
            the next read.
          </p>
          <Snippet title="answers.yml" code={answerLine(question.id, answer, by, today())} wrap />
        </>
      ) : (
        <p className="quiet">Fill in both fields to get the line for the answers file.</p>
      )}
    </div>
  );
}
