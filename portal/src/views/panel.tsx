import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Exam, Severity } from '../../../src/model.ts';
import { impactOf, whyCalm, type Effect } from '../../../src/impact.ts';
import { count, listed } from '../../../src/text.ts';
import { duration, minutesToPayOff, type Investment } from '../breakeven.ts';
import { atlas, screens, titleOf } from '../data.ts';
import { addressOf } from '../links.ts';
import { useRoute, withQuery } from '../location.ts';
import { KINDS } from '../map/layout.ts';
import { homeOf, nameOf } from '../places.ts';
import { formatRoute } from '../route.ts';
import { countAnswers } from '../start.ts';
import { CoverageMatrix } from '../ui/coverage.tsx';
import { FindingList } from '../ui/drawer.tsx';
import { KindName, Result, ResultMark } from '../ui/marks.tsx';
import { Command, Empty, RepoLink, RepoName, Scroll, useChunks } from '../ui/parts.tsx';
import { QuestionList } from '../ui/question.tsx';
import { day, percent, SEEN } from '../words.ts';

const SECTIONS: [string, string, () => ReactNode][] = [
  ['answers', 'What is documented', Answers],
  ...(atlas.exam
    ? [['exam', 'Does the documentation answer?', ExamResult] as [string, string, () => ReactNode]]
    : []),
  ['impact', 'If this repository goes down', Impact],
  ['knowledge', 'How much depends on a few people', Knowledge],
  ['tests', 'Tests and simulated defects', Tests],
  ['findings', 'Findings', Problems],
  ['questions', 'What only a person can answer', People],
  ['payoff', 'When the tool pays for itself', BreakEven],
];

export function Panel() {
  const { section, question } = useRoute().query;
  useEffect(() => {
    const target = question ? `question-${question}` : section;
    if (target) document.getElementById(target)?.scrollIntoView();
  }, [section, question]);
  return (
    <div className="reading panel" data-outline="">
      <header>
        <h1>Dashboard</h1>
        <p className="lead">What is documented, where the risk is and what is still to be decided.</p>
      </header>
      <nav className="outline" aria-labelledby="outline-title">
        <h2 id="outline-title">On this page</h2>
        <ul>
          {SECTIONS.map(([id, title]) => (
            <li key={id}>
              <a href={withQuery({ section: id, question: undefined })}>{title}</a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="panel-body">
        {SECTIONS.map(([id, title, Body]) => (
          <section key={id} id={id} aria-labelledby={`${id}-title`}>
            <h2 id={`${id}-title`}>{title}</h2>
            <Body />
          </section>
        ))}
      </div>
    </div>
  );
}

function Answers() {
  const { total, written, answered, open } = countAnswers(atlas);
  return (
    <>
      <p className="statement">
        Of the {total} basic questions about{' '}
        {atlas.repos.length === 1 ? 'the repository' : 'the repositories'}, <strong>{written}</strong> had a
        written answer. Now <strong>{answered}</strong> have one, written or read from the code.
      </p>
      <p>
        {open
          ? `${open === 1 ? '1 is left, and it needs' : `${open} are left, and they need`} someone on the team.`
          : 'Every one has an answer.'}
      </p>
      <Freshness />
      <CoverageMatrix repos={atlas.repos} />
    </>
  );
}

const SHOWN = 6;

/** Whether what was written still matches the code. */
function Freshness() {
  const written = atlas.pages.filter((page) => page.author !== 'template' && page.section !== 'library');
  const stale = written.filter((page) => page.status === 'stale');
  if (!written.length) return null;
  if (!stale.length)
    return <p>{count(written.length, 'written page', 'written pages')}, up to date with the code.</p>;
  return (
    <div className="page-state">
      <p className="with-mark">
        <ResultMark effect="degraded" />
        Pages to review because the code changed: {stale.length} of {written.length}.
      </p>
      <ul>
        {stale.slice(0, SHOWN).map((page) => (
          <li key={page.id}>
            <a href={addressOf(page)}>{page.title}</a>, in {nameOf(homeOf(page))}
          </li>
        ))}
        {stale.length > SHOWN && <li>Plus {stale.length - SHOWN} more.</li>}
      </ul>
    </div>
  );
}

function ExamResult() {
  const exam = atlas.exam as Exam;
  const questions = exam.questions.toSorted((a, b) => Number(a.after) - Number(b.after));
  const right = (when: 'before' | 'after') => questions.filter((item) => item[when]).length;
  const missing = questions.length - right('after');
  const mark = (ok: boolean) => (
    <span className="with-mark">
      <span className="yes-no" data-yes={ok || undefined} aria-hidden="true" />
      {ok ? 'Answered' : 'Not answered'}
    </span>
  );
  return (
    <>
      <p className="statement">
        A reader who saw only documents answered <strong>{right('before')}</strong> of {questions.length} team
        questions with the existing ones and <strong>{right('after')}</strong> with this documentation.
      </p>
      <p>
        {missing
          ? `${missing === 1 ? '1 is still unanswered. It comes' : `${missing} are still unanswered. They come`} first in the list.`
          : 'Every one has an answer.'}{' '}
        Measured on {day(exam.ranAt)}. Pages may have changed since.
      </p>
      <Scroll label="Team questions and results">
        <table>
          <thead>
            <tr>
              <th scope="col">Team question</th>
              <th scope="col">Existing documents</th>
              <th scope="col">This documentation</th>
            </tr>
          </thead>
          <tbody>
            {questions.map((item) => (
              <tr key={item.question}>
                <th scope="row">{item.question}</th>
                <td>{mark(item.before)}</td>
                <td>{mark(item.after)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Scroll>
    </>
  );
}

const WIDE = 10;

function Impact() {
  const rows = useMemo(
    () =>
      atlas.repos.map((repo) => ({
        repo,
        impact: new Map(impactOf(atlas, repo.id).map((item) => [item.journey.id, item])),
      })),
    [],
  );
  const reached = rows.filter((row) => row.impact.size > 0);
  const calm = Map.groupBy(
    rows.filter((row) => !row.impact.size),
    (row) => whyCalm(atlas, row.repo.id),
  );
  const total = (row: (typeof rows)[number], effect: Effect) =>
    [...row.impact.values()].filter((item) => item.effect === effect).length;
  if (!reached.length) return <Empty>No screen that was read depends on another repository to open.</Empty>;
  return (
    <>
      <p>
        What happens to each screen when a repository goes down. A filled sign was seen in the lab. An outline
        is what the code suggests.
      </p>
      <Scroll label="Effect on each screen when a repository goes down">
        <table>
          <thead>
            <tr>
              <th scope="col">If this goes down</th>
              {screens.length <= WIDE
                ? screens.map((screen) => (
                    <th key={screen.id} scope="col">
                      {screen.title}
                    </th>
                  ))
                : [
                    'Screens that break',
                    'Screens that warn',
                    'Screens that survive',
                    'Screens not simulated',
                  ].map((title) => (
                    <th key={title} scope="col">
                      {title}
                    </th>
                  ))}
            </tr>
          </thead>
          <tbody>
            {reached.map((row) => (
              <tr key={row.repo.id}>
                <th scope="row">
                  <a href={formatRoute('map', '', { down: row.repo.id })}>
                    <RepoName id={row.repo.id} />
                  </a>
                </th>
                {screens.length <= WIDE
                  ? screens.map((screen) => {
                      const item = row.impact.get(screen.id);
                      return (
                        <td key={screen.id}>
                          {item ? <Result {...item} /> : <span className="quiet">No change</span>}
                        </td>
                      );
                    })
                  : (['broke', 'degraded', 'survived', 'unknown'] as Effect[]).map((effect) => (
                      <td key={effect}>{total(row, effect)}</td>
                    ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Scroll>
      {[...calm].map(([why, same]) => (
        <p key={why} className="quiet">
          {same.length > 8
            ? `${same.length} other repositories`
            : listed(same.map((row) => titleOf(row.repo.id)))}{' '}
          {same.length === 1 ? 'changes' : 'change'} no screen. {why}
        </p>
      ))}
    </>
  );
}

/** The most fragile first. */
const known = atlas.repos
  .filter((repo) => repo.knowledge)
  .toSorted(
    (a, b) =>
      a.knowledge!.truckFactor - b.knowledge!.truckFactor ||
      b.knowledge!.orphanShare - a.knowledge!.orphanShare,
  );

function Knowledge() {
  const [shown, more] = useChunks(known, 20);
  if (!known.length)
    return <Empty>The change history was not available during the read, so this cannot be calculated.</Empty>;
  const fragile = known.filter((repo) => repo.knowledge!.truckFactor <= 1).length;
  return (
    <>
      <p className="statement">
        In <strong>{fragile}</strong> of {count(known.length, 'repository', 'repositories')}, one person
        leaving is enough to leave most of the code with nobody who knows it.
      </p>
      <p>The numbers come from the change history, added up per repository. CodeLore keeps no names.</p>
      <Scroll label="Knowledge concentration by repository">
        <table>
          <thead>
            <tr>
              <th scope="col">Repository</th>
              <th scope="col">People active in the last year</th>
              <th scope="col">Changes in the last year made by one person</th>
              <th scope="col">Departures that leave most code without an author</th>
              <th scope="col">Code whose authors stopped a year ago</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((repo) => {
              const { people, truckFactor, orphanShare, topShare, commitsLastYear } = repo.knowledge!;
              return (
                <tr key={repo.id}>
                  <th scope="row">
                    <RepoLink id={repo.id}>
                      <RepoName id={repo.id} />
                    </RepoLink>
                  </th>
                  <td>{people || 'Nobody'}</td>
                  <td>
                    {commitsLastYear ? <Share value={topShare} /> : <span className="quiet">No changes</span>}
                  </td>
                  <td>{truckFactor}</td>
                  <td>
                    <Share value={orphanShare} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Scroll>
      {more}
    </>
  );
}

const Share = ({ value }: { value: number }) => (
  <span className="share">
    <span aria-hidden="true">
      <i style={{ inlineSize: percent(value) }} />
    </span>
    {percent(value)}
  </span>
);

function Tests() {
  const testable = atlas.contracts.filter((contract) => contract.kind !== 'package' && contract.to);
  const untested = testable.filter((contract) => !contract.tested);
  const kinds = KINDS.filter((kind) => testable.some((contract) => contract.kind === kind));
  const ran = atlas.recipes.filter((recipe) => recipe.observed);
  const missed = atlas.recipes.filter((recipe) => recipe.missed).length;
  const seen = (['broke', 'degraded', 'survived'] as Effect[])
    .map((effect) => ({ effect, total: ran.filter(({ observed }) => observed!.verdict === effect).length }))
    .filter((item) => item.total > 0);
  return (
    <>
      {testable.length ? (
        <>
          <p className="statement">
            <strong>{untested.length}</strong> of {count(testable.length, 'contract', 'contracts')} between
            repositories {untested.length === 1 ? 'does' : 'do'} not appear in any test.
          </p>
          <p>
            This is where one team's change can break another team's screen without warning.{' '}
            <a href={formatRoute('contracts', '', { test: 'without' })}>See the untested contracts</a>
          </p>
          <Scroll label="Tested and untested contracts, by type">
            <table className="narrow">
              <thead>
                <tr>
                  <th scope="col">Type</th>
                  <th scope="col">Tested</th>
                  <th scope="col">Untested</th>
                </tr>
              </thead>
              <tbody>
                {kinds.map((kind) => {
                  const own = testable.filter((contract) => contract.kind === kind);
                  const covered = own.filter((contract) => contract.tested).length;
                  return (
                    <tr key={kind}>
                      <th scope="row">
                        <KindName kind={kind} />
                      </th>
                      <td>{covered}</td>
                      <td>{own.length - covered}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Scroll>
        </>
      ) : (
        <Empty>No contract between the repositories that were read needs its own test.</Empty>
      )}
      <h3 className="next-part">Simulated defects</h3>
      {ran.length ? (
        <>
          <p>
            {ran.length === atlas.recipes.length ? 'All' : `${ran.length} of`}{' '}
            {count(atlas.recipes.length, 'defect has', 'defects have')} been triggered in a real browser.
          </p>
          <div className="tally">
            <div aria-hidden="true">
              {seen.map(({ effect, total }) => (
                <i key={effect} className={`result-${effect}`} style={{ flexGrow: total }} />
              ))}
            </div>
            <ul>
              {seen.map(({ effect, total }) => (
                <li key={effect}>
                  <a className="with-mark" href={formatRoute('lab', '', { result: effect })}>
                    <ResultMark effect={effect} />
                    {SEEN[effect]}: {total}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </>
      ) : (
        <>
          <p>
            {atlas.recipes.length
              ? `${count(atlas.recipes.length, 'defect is', 'defects are')} ready to simulate, but none has been triggered yet. With the product running, run:`
              : 'There are no defects to simulate yet.'}
          </p>
          {atlas.recipes.length > 0 && <Command>codelore lab</Command>}
        </>
      )}
      {missed > 0 && (
        <p className="quiet">
          For {count(missed, 'defect', 'defects')}, the lab tried and did not reach the point that fails. The
          reason is on each defect's page.
        </p>
      )}
    </>
  );
}

const GROUPS: [Severity, string, string][] = [
  [
    'high',
    'High',
    'They take a screen down, lose data or leave a repository with nobody who knows how to look after it.',
  ],
  ['medium', 'Medium', 'They slow the team down or hide a failure until someone runs into it.'],
  ['low', 'Low', 'Leftovers you can clean up when there is time.'],
];

function Problems() {
  if (!atlas.findings.length) return <Empty>No findings.</Empty>;
  return GROUPS.map(([severity, title, meaning]) => (
    <ProblemGroup key={severity} severity={severity} title={title} meaning={meaning} />
  ));
}

function ProblemGroup({ severity, title, meaning }: { severity: Severity; title: string; meaning: string }) {
  const own = useMemo(() => atlas.findings.filter((finding) => finding.severity === severity), [severity]);
  const [shown, more] = useChunks(own, 12);
  if (!own.length) return null;
  return (
    <div className="problem-group">
      <h3>
        {title}: {own.length}
      </h3>
      <p className="quiet">{meaning}</p>
      <FindingList findings={shown} />
      {more}
    </div>
  );
}

function People() {
  const list = useMemo(
    () => atlas.questions.toSorted((a, b) => Number(Boolean(a.answer)) - Number(Boolean(b.answer))),
    [],
  );
  const asked = useRoute().query.question;
  // A question reached from the search must be on screen, however far down it is.
  const [shown, more] = useChunks(list, asked ? list.length : 10);
  const open = list.filter((question) => !question.answer).length;
  if (!list.length) return <Empty>No open questions.</Empty>;
  return (
    <>
      <p>
        {open
          ? `${count(open, 'question is', 'questions are')} waiting for an answer the code does not have. Whoever knows answers once, and the answer becomes documentation.`
          : 'Every question has been answered.'}
      </p>
      <QuestionList questions={shown} />
      {more}
    </>
  );
}

const FIELDS: [keyof Investment, string, string][] = [
  ['people', 'People who could use it', 'people'],
  ['adoption', 'Share of them who will really use it', '%'],
  ['weeks', 'Working weeks per year', 'weeks'],
  ['setupHours', 'Hours to set it up', 'hours'],
  ['weeklyHours', 'Hours per week to maintain it', 'hours'],
];

function BreakEven() {
  const [typed, setTyped] = useState<Partial<Record<keyof Investment, string>>>({});
  const input = Object.fromEntries(
    FIELDS.map(([key]) => {
      const text = (typed[key] ?? '').trim().replaceAll(',', '');
      return [key, text === '' ? undefined : Number(text)];
    }),
  ) as Partial<Investment>;
  const minutes = minutesToPayOff(input);
  const complete = FIELDS.every(([key]) => (typed[key] ?? '').trim());
  return (
    <>
      <p>
        Enter your team's numbers. The result shows how much time each person needs to save for the effort to
        be worth it.
      </p>
      <div className="break-even">
        <div>
          {FIELDS.map(([key, title, unit]) => (
            <label key={key} className="field">
              {title}
              <span className="with-unit">
                <input
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  value={typed[key] ?? ''}
                  onChange={(event) => setTyped({ ...typed, [key]: event.target.value })}
                />
                <span aria-hidden="true">{unit}</span>
              </span>
            </label>
          ))}
        </div>
        <div aria-live="polite">
          {minutes === undefined ? (
            <p className="quiet">
              {complete
                ? 'Check the numbers: people, share who use it (up to 100) and weeks (up to 53) must be greater than zero.'
                : 'The result shows up once all five fields are filled in.'}
            </p>
          ) : (
            <>
              <p className="statement">
                Each person needs to save <strong>{duration(minutes)}</strong> per week.
              </p>
              <p>
                Below that, the tool costs more than it returns in the first year. Only measuring with the
                team can tell whether that time is reached.
              </p>
            </>
          )}
        </div>
      </div>
    </>
  );
}
