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
  const { tela = '', com = '', falha = '', resultado = '' } = route.query;
  const [typed, setTyped] = useTypedQuery('q');
  const text = useDeferredValue(typed.trim().toLowerCase());
  const list = useMemo(
    () =>
      sorted.filter(
        (recipe) =>
          (!tela || recipe.journeys.includes(tela)) &&
          (!com || recipe.repos.includes(com)) &&
          (!falha || recipe.failure === falha) &&
          (!resultado || resultKey(recipe) === resultado) &&
          (!text || `${recipe.title} ${recipe.route} ${recipe.repos.join(' ')}`.toLowerCase().includes(text)),
      ),
    [tela, com, falha, resultado, text],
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
        <h1>Laboratório</h1>
        <Empty>
          Nenhum defeito para simular. Eles aparecem quando a leitura encontra contratos entre repositórios.
        </Empty>
      </div>
    );
  return (
    <div className="lab" data-open={recipe ? '' : undefined}>
      <section className="lab-list" aria-label="Defeitos">
        <header>
          <h1>Laboratório</h1>
          <p>Provoque um defeito de propósito e veja como a tela reage. Nenhum servidor é alterado.</p>
        </header>
        <div className="filters">
          <label className="field field-wide">
            Nome do defeito
            <input type="search" value={typed} onChange={(event) => setTyped(event.target.value)} />
          </label>
          {pick(
            'Tela',
            tela,
            'Todas',
            atlas.journeys
              .filter(({ id }) => covered.has(id) || id === tela)
              .map((journey) => [journey.id, journey.title]),
          )}
          {pick(
            'Repositório',
            com,
            'Todos',
            atlas.repos
              .filter(({ id }) => covered.has(id) || id === com)
              .map((repo) => [repo.id, repo.title]),
          )}
          {pick(
            'Falha',
            falha,
            'Todas',
            FAILURES.map((failure) => [failure, FAILURE_TEXT[failure]]),
          )}
          {pick('Resultado', resultado, 'Todos', RESULTS)}
        </div>
        <p className="count" aria-live="polite">
          {count(list.length, 'defeito', 'defeitos')}
        </p>
        <ul>
          {shown.map((item) => (
            <li key={item.id}>
              <a
                href={formatRoute('laboratorio', item.id, route.query)}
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
            Nenhum defeito com esses filtros. <a href={formatRoute('laboratorio')}>Limpar filtros</a>
          </Empty>
        )}
        {more}
      </section>
      <section className="lab-detail" aria-label="Defeito escolhido">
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
  Tela: 'tela',
  Repositório: 'com',
  Falha: 'falha',
  Resultado: 'resultado',
};

function Introduction({ missing }: { missing: string }) {
  const guides = [...pages.values()].filter(
    (page) => page.section === 'tests' || page.id === 'quando-algo-falha',
  );
  return (
    <div className="lab-intro">
      {missing && <Empty>Este defeito não existe mais nesta leitura. Escolha outro na lista.</Empty>}
      <h2>Escolha um defeito na lista</h2>
      <p>
        Os piores vêm primeiro. Cada um traz os passos para provocar na mão, o trecho pronto e o que comparar.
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
        Um sinal preenchido foi visto em um navegador de verdade. Só o contorno é o que o código indica, sem
        ninguém ter rodado.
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
  const [met, toggle] = useTicks(`esperado ${recipe.id}`);
  useEffect(() => {
    // Reached by a click in the list, not by a shared address.
    if (document.activeElement?.closest('.lab-list')) heading.current?.focus();
  }, []);
  const { observed, prediction } = recipe;
  const told: Effect = prediction.survives === null ? 'unknown' : prediction.survives ? 'degraded' : 'broke';
  const proofs = recipe.facts.flatMap((id) => facts.get(id) ?? []);
  return (
    <article>
      <a className="back" href={formatRoute('laboratorio', '', route.query)}>
        Voltar para a lista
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
            <dt>Falha</dt>
            <dd>{FAILURE_TEXT[recipe.failure]}</dd>
          </div>
          <div>
            <dt>Tela</dt>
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
            <dt>Repositórios</dt>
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
              <dt>Contrato</dt>
              <dd>
                <ContractLink id={recipe.contract} />
              </dd>
            </div>
          )}
        </dl>
      </header>
      <section>
        <h3>Como provocar na mão</h3>
        <ol className="numbered">
          {recipe.steps.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ol>
        {recipe.console && <Snippet title="Trecho para o console do navegador" code={recipe.console} />}
      </section>
      <section>
        <h3>Como provocar com Playwright</h3>
        <Snippet title="Dentro de um teste" code={recipe.playwright} />
      </section>
      <section>
        <h3>O que deveria acontecer</h3>
        <p className="quiet">Marque o que você confirmou. As marcas entram no relato.</p>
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
        <h3>Previsto e visto</h3>
        <div className="versus">
          <div>
            <h4>O que o código indica</h4>
            <p>
              <Result effect={told} observed={false} />
            </p>
            <p>{prediction.reason}</p>
          </div>
          <div>
            <h4>O que aconteceu no laboratório</h4>
            {observed ? (
              <>
                <p>
                  <Result effect={observed.verdict} />
                </p>
                <p>{observed.detail}</p>
                {observed.errors.length > 0 && (
                  <details>
                    <summary>{count(observed.errors.length, 'erro no console', 'erros no console')}</summary>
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
                  Rodado em {day(observed.ranAt)}, em <code>{observed.url}</code>.
                </p>
              </>
            ) : (
              <>
                <p>
                  {recipe.missed
                    ? `O laboratório tentou e não conseguiu provocar. ${recipe.missed}`
                    : recipe.outdated
                      ? `O código mudou depois do teste de ${day(recipe.outdated.ranAt)}, e aquele resultado não vale mais.`
                      : 'Ninguém rodou ainda.'}{' '}
                  Com o produto no ar, rode na pasta da documentação:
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
          <h3>Onde está no código</h3>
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
  const draft = `registro ${recipe.id}`;
  const [effect, setEffect] = useState(() => CHOICES.find((choice) => choice === load(draft)));
  const [note, setNote] = useState(() => load(`${draft} nota`) ?? '');
  const [environment, setEnvironment] = useState(() => load('ambiente') ?? '');
  const seen = useDeferredValue({ note, environment });
  return (
    <section className="record">
      <h3>Registrar o que aconteceu</h3>
      <fieldset>
        <legend>Como a tela reagiu?</legend>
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
        Ambiente
        <input
          type="text"
          value={environment}
          onChange={(event) => {
            setEnvironment(event.target.value);
            save('ambiente', event.target.value || undefined);
          }}
        />
        <span className="quiet">Endereço, versão e navegador.</span>
      </label>
      <label className="field">
        Anotação
        <textarea
          rows={4}
          value={note}
          onChange={(event) => {
            setNote(event.target.value);
            save(`${draft} nota`, event.target.value || undefined);
          }}
        />
        <span className="quiet">O que apareceu, em suas palavras.</span>
      </label>
      {effect ? (
        <Snippet
          title="Relato pronto para colar"
          code={defectReport(atlas, recipe, { effect, ...seen, met, day: day(today()) })}
          wrap
        />
      ) : (
        <p className="quiet">
          Escolha como a tela reagiu para montar o relato de {titleOf(recipe.repos[0] ?? '')}.
        </p>
      )}
    </section>
  );
}
