import { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { Failure, Recipe } from '../../../src/model.ts';
import type { Effect } from '../../../src/impact.ts';
import { count } from '../../../src/text.ts';
import { atlas, facts, journeys, pages, recipes, titleOf } from '../data.ts';
import { go, useTypedQuery, withQuery } from '../location.ts';
import { renderText } from '../markdown.ts';
import { defectReport } from '../report.ts';
import { formatRoute, type Route } from '../route.ts';
import { load, save, useTicks } from '../stored.ts';
import { Result, ResultMark } from '../ui/marks.tsx';
import { Command, ContractLink, Empty, pageLink, RepoLink, Snippet, useChunks } from '../ui/parts.tsx';
import { Proof } from '../ui/proof.tsx';
import { today } from '../ui/question.tsx';
import { day, EXPECTED, FAILURE_TEXT, isAddress, MEANING, resultOf, SEEN } from '../words.ts';

const ORDER: Effect[] = ['broke', 'degraded', 'unknown', 'survived'];
/** Worst first, and what was seen before what is only expected. */
const rank = (recipe: Recipe) => {
  const { effect, observed } = resultOf(recipe);
  return ORDER.indexOf(effect) * 2 + (observed ? 0 : 1);
};
const sorted = atlas.recipes.toSorted((a, b) => rank(a) - rank(b));
const resultKey = (recipe: Recipe) => {
  const { effect, observed } = resultOf(recipe);
  return observed ? effect : `previsto-${effect}`;
};
const RESULTS: [string, string][] = [
  ...ORDER.map((effect): [string, string] => [effect, SEEN[effect]]),
  ...ORDER.map((effect): [string, string] => [`previsto-${effect}`, EXPECTED[effect]]),
].filter(([key]) => sorted.some((recipe) => resultKey(recipe) === key));
const FAILURES = (Object.keys(FAILURE_TEXT) as Failure[]).filter((failure) =>
  sorted.some((recipe) => recipe.failure === failure),
);

/** Screens and repositories with something to simulate. A filter never offers an empty list. */
const covered = new Set(sorted.flatMap((recipe) => [...recipe.journeys, ...recipe.repos]));

export function Lab({ route }: { route: Route }) {
  const { screen = '', with: partner = '', failure = '', result = '' } = route.query;
  const [typed, setTyped] = useTypedQuery('q');
  const text = useDeferredValue(typed.trim().toLowerCase());
  const list = useMemo(
    () =>
      sorted.filter(
        (recipe) =>
          (!screen || recipe.journeys.includes(screen)) &&
          (!partner || recipe.repos.includes(partner)) &&
          (!failure || recipe.failure === failure) &&
          (!result || resultKey(recipe) === result) &&
          (!text || `${recipe.title} ${recipe.route} ${recipe.repos.join(' ')}`.toLowerCase().includes(text)),
      ),
    [screen, partner, failure, result, text],
  );
  const [shown, more] = useChunks(list, 60);
  const recipe = recipes.get(route.id);
  const pick = (name: string, value: string, all: string, options: [string, string][]) => (
    <label className="field">
      {name}
      <select
        value={value}
        onChange={(event) => go(withQuery({ [KEYS[name]!]: event.target.value }), { replace: true })}
      >
        <option value="">{all}</option>
        {options.map(([key, title]) => (
          <option key={key} value={key}>
            {title}
          </option>
        ))}
      </select>
    </label>
  );

  if (!atlas.recipes.length)
    return (
      <div className="column">
        <h1>Lab</h1>
        <Empty>No defects to simulate. They appear when the read finds contracts between repositories.</Empty>
      </div>
    );
  return (
    <div className="lab" data-open={recipe ? '' : undefined}>
      <section className="lab-list" aria-label="Defects">
        <header>
          <h1>Lab</h1>
          <p>Trigger a defect on purpose and watch how the screen reacts. No server is changed.</p>
        </header>
        <div className="filters">
          <label className="field field-wide">
            Defect name
            <input type="search" value={typed} onChange={(event) => setTyped(event.target.value)} />
          </label>
          {pick(
            'Screen',
            screen,
            'All',
            atlas.journeys
              .filter(({ id }) => covered.has(id) || id === screen)
              .map((journey) => [journey.id, journey.title]),
          )}
          {pick(
            'Repository',
            partner,
            'All',
            atlas.repos
              .filter(({ id }) => covered.has(id) || id === partner)
              .map((repo) => [repo.id, repo.title]),
          )}
          {pick(
            'Failure',
            failure,
            'All',
            FAILURES.map((kind) => [kind, FAILURE_TEXT[kind]]),
          )}
          {pick('Result', result, 'All', RESULTS)}
        </div>
        <p className="count" aria-live="polite">
          {count(list.length, 'defect', 'defects')}
        </p>
        <ul>
          {shown.map((item) => (
            <li key={item.id}>
              <a
                href={formatRoute('lab', item.id, route.query)}
                aria-current={item.id === recipe?.id || undefined}
              >
                <strong>{item.title}</strong>
                <span>
                  <Result {...resultOf(item)} />
                  <code>{item.route}</code>
                </span>
              </a>
            </li>
          ))}
        </ul>
        {!list.length && (
          <Empty>
            No defects match these filters. <a href={formatRoute('lab')}>Clear filters</a>
          </Empty>
        )}
        {more}
      </section>
      <section className="lab-detail" aria-label="Selected defect">
        {recipe ? (
          <Detail key={recipe.id} recipe={recipe} route={route} />
        ) : (
          <Introduction missing={route.id} />
        )}
      </section>
    </div>
  );
}

const KEYS: Record<string, string> = {
  Screen: 'screen',
  Repository: 'with',
  Failure: 'failure',
  Result: 'result',
};

function Introduction({ missing }: { missing: string }) {
  const guides = [...pages.values()].filter(
    (page) => page.section === 'tests' || page.id === 'when-something-fails',
  );
  return (
    <div className="lab-intro">
      {missing && <Empty>This defect no longer exists in this read. Pick another one from the list.</Empty>}
      <h2>Pick a defect from the list</h2>
      <p>
        The worst ones come first. Each has the steps to trigger it by hand, a ready snippet and what to
        compare.
      </p>
      <dl className="result-key">
        {(['broke', 'degraded', 'survived', 'unknown'] as Effect[]).map((effect) => (
          <div key={effect}>
            <dt>
              <Result effect={effect} />
            </dt>
            <dd>{MEANING[effect]}</dd>
          </div>
        ))}
      </dl>
      <p>
        A filled sign was seen in a real browser. An outline is what the code suggests, and nobody has run it.
      </p>
      <ul className="reading-list">
        {guides.map((page) => (
          <li key={page.id}>
            <a href={pageLink(page.id)}>{page.title}</a>
            <p>{renderText(page.summary)}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Detail({ recipe, route }: { recipe: Recipe; route: Route }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [met, toggle] = useTicks(`expected ${recipe.id}`);
  useEffect(() => {
    // Reached by a click in the list, not by a shared address.
    if (document.activeElement?.closest('.lab-list')) heading.current?.focus();
  }, []);
  const { observed, prediction } = recipe;
  const told: Effect = prediction.survives === null ? 'unknown' : prediction.survives ? 'degraded' : 'broke';
  const proofs = recipe.facts.flatMap((id) => facts.get(id) ?? []);
  return (
    <article>
      <a className="back" href={formatRoute('lab', '', route.query)}>
        Back to the list
      </a>
      <header>
        <h2 ref={heading} tabIndex={-1}>
          {recipe.title}
        </h2>
        <p className="lead">{recipe.question}</p>
        <div className="verdict">
          <Result {...resultOf(recipe)} />
          <p>{observed ? observed.detail : prediction.reason}</p>
        </div>
        {recipe.caution && (
          <div className="page-state">
            <p className="with-mark">
              <ResultMark effect="degraded" />
              {recipe.caution}
            </p>
            <Command>{runOnly(recipe)}</Command>
          </div>
        )}
        <dl className="facts-list">
          <div>
            <dt>Failure</dt>
            <dd>{FAILURE_TEXT[recipe.failure]}</dd>
          </div>
          <div>
            <dt>Screen</dt>
            <dd>
              {recipe.journeys
                .flatMap((id) => journeys.get(id) ?? [])
                .slice(0, 3)
                .map((journey, i) => (
                  <span key={journey.id}>
                    {i > 0 && ', '}
                    {isAddress(journey.title, journey.route) || journey.route === '*' ? (
                      journey.title
                    ) : (
                      <>
                        {journey.title} <code>{journey.route}</code>
                      </>
                    )}
                  </span>
                ))}
              {!recipe.journeys.length && <code>{recipe.route}</code>}
            </dd>
          </div>
          <div>
            <dt>Repositories</dt>
            <dd>
              {recipe.repos.map((id, i) => (
                <span key={id}>
                  {i > 0 && ', '}
                  <RepoLink id={id} />
                </span>
              ))}
            </dd>
          </div>
          {recipe.contract && (
            <div>
              <dt>Contract</dt>
              <dd>
                <ContractLink id={recipe.contract} />
              </dd>
            </div>
          )}
        </dl>
      </header>
      <section>
        <h3>How to trigger it by hand</h3>
        <ol className="numbered">
          {recipe.steps.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ol>
        {recipe.console && <Snippet title="Browser console snippet" code={recipe.console} />}
      </section>
      <section>
        <h3>How to trigger it with Playwright</h3>
        <Snippet title="Inside a test" code={recipe.playwright} />
      </section>
      <section>
        <h3>What should happen</h3>
        <p className="quiet">Check what you confirmed. The checks go into the report.</p>
        <ul className="ticks">
          {recipe.expected.map((item, i) => (
            <li key={i}>
              <label className="check">
                <input type="checkbox" checked={met.has(String(i))} onChange={() => toggle(String(i))} />
                {item}
              </label>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h3>Expected and seen</h3>
        <div className="versus">
          <div>
            <h4>What the code suggests</h4>
            <p>
              <Result effect={told} observed={false} />
            </p>
            <p>{prediction.reason}</p>
          </div>
          <div>
            <h4>What happened in the lab</h4>
            {observed ? (
              <>
                <p>
                  <Result effect={observed.verdict} />
                </p>
                <p>{observed.detail}</p>
                {observed.errors.length > 0 && (
                  <details>
                    <summary>{count(observed.errors.length, 'console error', 'console errors')}</summary>
                    <ul>
                      {observed.errors.map((error, i) => (
                        <li key={i}>
                          <code>{error}</code>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
                <p className="quiet">
                  Run on {day(observed.ranAt)}, at <code>{observed.url}</code>.
                </p>
              </>
            ) : (
              <>
                <p>
                  {recipe.missed
                    ? `The lab tried and could not trigger it. ${recipe.missed}`
                    : recipe.outdated
                      ? `The code changed after the ${day(recipe.outdated.ranAt)} run, so that result no longer counts.`
                      : 'Nobody has run it yet.'}{' '}
                  With the product running, run this in the documentation folder:
                </p>
                <Command>{runOnly(recipe)}</Command>
              </>
            )}
          </div>
        </div>
      </section>
      <Record recipe={recipe} met={[...met].map(Number)} />
      {proofs.length > 0 && (
        <section>
          <h3>Where it is in the code</h3>
          {proofs.map((fact) => (
            <Proof key={fact.id} fact={fact} limit={1} />
          ))}
        </section>
      )}
    </article>
  );
}

/**
 * Names come from the repositories and this line is pasted in a terminal, where `$(…)` would run. `--only` takes a part
 * of the id, so it stops at the first character that a terminal could read as something else.
 */
const runOnly = ({ id }: Recipe) => `codelore lab --only "${/^[\p{L}\p{N}_:./@ -]*/u.exec(id)![0].trim()}"`;

const CHOICES: Effect[] = ['broke', 'degraded', 'survived'];

function Record({ recipe, met }: { recipe: Recipe; met: number[] }) {
  const id = useId();
  const draft = `record ${recipe.id}`;
  const [effect, setEffect] = useState(() => CHOICES.find((choice) => choice === load(draft)));
  const [note, setNote] = useState(() => load(`${draft} note`) ?? '');
  const [environment, setEnvironment] = useState(() => load('environment') ?? '');
  const seen = useDeferredValue({ note, environment });
  return (
    <section className="record">
      <h3>Record what happened</h3>
      <fieldset>
        <legend>How did the screen react?</legend>
        {CHOICES.map((choice) => (
          <label key={choice} className="option">
            <input
              type="radio"
              name={`${id}-effect`}
              checked={effect === choice}
              onChange={() => {
                setEffect(choice);
                save(draft, choice);
              }}
            />
            <ResultMark effect={choice} />
            <span>
              <strong>{SEEN[choice]}</strong> {MEANING[choice]}
            </span>
          </label>
        ))}
      </fieldset>
      <label className="field">
        Environment
        <input
          type="text"
          value={environment}
          onChange={(event) => {
            setEnvironment(event.target.value);
            save('environment', event.target.value || undefined);
          }}
        />
        <span className="quiet">Address, version and browser.</span>
      </label>
      <label className="field">
        Notes
        <textarea
          rows={4}
          value={note}
          onChange={(event) => {
            setNote(event.target.value);
            save(`${draft} note`, event.target.value || undefined);
          }}
        />
        <span className="quiet">What showed up, in your own words.</span>
      </label>
      {effect ? (
        <Snippet
          title="Report ready to paste"
          code={defectReport(atlas, recipe, { effect, ...seen, met, day: day(today()) })}
          wrap
        />
      ) : (
        <p className="quiet">
          Choose how the screen reacted to build the report for {titleOf(recipe.repos[0] ?? '')}.
        </p>
      )}
    </section>
  );
}
