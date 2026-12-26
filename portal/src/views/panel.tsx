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
  ['respostas', 'O que está documentado', Answers],
  ...(atlas.exam
    ? [['prova', 'A documentação responde?', ExamResult] as [string, string, () => ReactNode]]
    : []),
  ['impacto', 'Se este repositório cair', Impact],
  ['conhecimento', 'Quanto depende de poucas pessoas', Knowledge],
  ['testes', 'Testes e defeitos simulados', Tests],
  ['problemas', 'Problemas encontrados', Problems],
  ['perguntas', 'O que só uma pessoa pode responder', People],
  ['conta', 'Quando a ferramenta se paga', BreakEven],
];

export function Panel() {
  const { secao, pergunta } = useRoute().query;
  useEffect(() => {
    const target = pergunta ? `pergunta-${pergunta}` : secao;
    if (target) document.getElementById(target)?.scrollIntoView();
  }, [secao, pergunta]);
  return (
    <div className="reading panel" data-outline="">
      <header>
        <h1>Painel</h1>
        <p className="lead">O que está documentado, onde está o risco e o que falta decidir.</p>
      </header>
      <nav className="outline" aria-labelledby="outline-title">
        <h2 id="outline-title">Nesta página</h2>
        <ul>
          {SECTIONS.map(([id, title]) => (
            <li key={id}>
              <a href={withQuery({ secao: id, pergunta: undefined })}>{title}</a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="panel-body">
        {SECTIONS.map(([id, title, Body]) => (
          <section key={id} id={id} aria-labelledby={`${id}-titulo`}>
            <h2 id={`${id}-titulo`}>{title}</h2>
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
        Das {total} perguntas básicas sobre{' '}
        {count(atlas.repos.length, 'repositório', 'os repositórios').replace(/^\d+ os/, 'os')},{' '}
        <strong>{written}</strong> tinham resposta escrita. Agora <strong>{answered}</strong> têm resposta,
        escrita ou lida no código.
      </p>
      <p>
        {open
          ? `${open === 1 ? 'Falta 1, que depende' : `Faltam ${open}, que dependem`} de uma pessoa do time.`
          : 'Nenhuma ficou sem resposta.'}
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
    return <p>{count(written.length, 'página escrita', 'páginas escritas')}, em dia com o código.</p>;
  return (
    <div className="page-state">
      <p className="with-mark">
        <ResultMark effect="degraded" />
        Páginas para revisar, porque o código mudou: {stale.length} de {written.length}.
      </p>
      <ul>
        {stale.slice(0, SHOWN).map((page) => (
          <li key={page.id}>
            <a href={addressOf(page)}>{page.title}</a>, em {nameOf(homeOf(page))}
          </li>
        ))}
        {stale.length > SHOWN && <li>E mais {stale.length - SHOWN}.</li>}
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
      {ok ? 'Respondeu' : 'Não respondeu'}
    </span>
  );
  return (
    <>
      <p className="statement">
        Um leitor que só viu documentos respondeu <strong>{right('before')}</strong> de {questions.length}{' '}
        perguntas do time com os que já existiam e <strong>{right('after')}</strong> com esta documentação.
      </p>
      <p>
        {missing
          ? `${missing === 1 ? 'Uma continua' : `${missing} continuam`} sem resposta. Elas vêm primeiro na lista.`
          : 'Nenhuma ficou sem resposta.'}{' '}
        Medido em {day(exam.ranAt)}. As páginas podem ter mudado depois.
      </p>
      <Scroll label="Perguntas do time e resultado">
        <table>
          <thead>
            <tr>
              <th scope="col">Pergunta do time</th>
              <th scope="col">Documentos que já existiam</th>
              <th scope="col">Esta documentação</th>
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
  if (!reached.length) return <Empty>Nenhuma tela lida depende de outro repositório para abrir.</Empty>;
  return (
    <>
      <p>
        O que acontece com cada tela quando um repositório sai do ar. Sinal preenchido foi visto no
        laboratório. Só o contorno é o que o código indica.
      </p>
      <Scroll label="Efeito em cada tela quando um repositório cai">
        <table>
          <thead>
            <tr>
              <th scope="col">Se cair</th>
              {screens.length <= WIDE
                ? screens.map((screen) => (
                    <th key={screen.id} scope="col">
                      {screen.title}
                    </th>
                  ))
                : ['Telas que quebram', 'Telas que avisam', 'Telas que resistem', 'Telas sem simulação'].map(
                    (title) => (
                      <th key={title} scope="col">
                        {title}
                      </th>
                    ),
                  )}
            </tr>
          </thead>
          <tbody>
            {reached.map((row) => (
              <tr key={row.repo.id}>
                <th scope="row">
                  <a href={formatRoute('mapa', '', { fora: row.repo.id })}>
                    <RepoName id={row.repo.id} />
                  </a>
                </th>
                {screens.length <= WIDE
                  ? screens.map((screen) => {
                      const item = row.impact.get(screen.id);
                      return (
                        <td key={screen.id}>
                          {item ? <Result {...item} /> : <span className="quiet">Não muda</span>}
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
            ? `Outros ${same.length} repositórios`
            : listed(same.map((row) => titleOf(row.repo.id)))}{' '}
          não {same.length === 1 ? 'muda' : 'mudam'} nenhuma tela. {why}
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
    return (
      <Empty>O histórico de mudanças não estava disponível na leitura, então não há como calcular.</Empty>
    );
  const fragile = known.filter((repo) => repo.knowledge!.truckFactor <= 1).length;
  return (
    <>
      <p className="statement">
        Em <strong>{fragile}</strong> de {count(known.length, 'repositório', 'repositórios')}, basta uma
        pessoa sair para a maior parte do código ficar sem quem o conheça.
      </p>
      <p>Os números vêm do histórico de mudanças, somados por repositório. O CodeLore não guarda nomes.</p>
      <Scroll label="Concentração de conhecimento por repositório">
        <table>
          <thead>
            <tr>
              <th scope="col">Repositório</th>
              <th scope="col">Pessoas ativas no último ano</th>
              <th scope="col">Mudanças do último ano feitas por uma só pessoa</th>
              <th scope="col">Saídas que deixam a maior parte sem autor</th>
              <th scope="col">Código cujos autores pararam há um ano</th>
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
                  <td>{people || 'Ninguém'}</td>
                  <td>
                    {commitsLastYear ? (
                      <Share value={topShare} />
                    ) : (
                      <span className="quiet">Sem mudanças</span>
                    )}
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
            <strong>{untested.length}</strong> de {count(testable.length, 'contrato', 'contratos')} entre
            repositórios não {untested.length === 1 ? 'aparece' : 'aparecem'} em nenhum teste.
          </p>
          <p>
            É onde a mudança de um time pode quebrar a tela de outro sem aviso.{' '}
            <a href={formatRoute('contratos', '', { teste: 'sem' })}>Ver os contratos sem teste</a>
          </p>
          <Scroll label="Contratos com e sem teste, por tipo">
            <table className="narrow">
              <thead>
                <tr>
                  <th scope="col">Tipo</th>
                  <th scope="col">Com teste</th>
                  <th scope="col">Sem teste</th>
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
        <Empty>Nenhum contrato entre os repositórios lidos precisa de teste próprio.</Empty>
      )}
      <h3 className="next-part">Defeitos simulados</h3>
      {ran.length ? (
        <>
          <p>
            {ran.length === atlas.recipes.length ? 'Todos os' : `${ran.length} dos`} {atlas.recipes.length}{' '}
            defeitos já foram provocados em um navegador de verdade.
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
                  <a className="with-mark" href={formatRoute('laboratorio', '', { resultado: effect })}>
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
              ? `Há ${count(atlas.recipes.length, 'defeito pronto', 'defeitos prontos')} para simular, mas nenhum foi provocado ainda. Com o produto no ar, rode:`
              : 'Ainda não há defeitos para simular.'}
          </p>
          {atlas.recipes.length > 0 && <Command>codelore lab</Command>}
        </>
      )}
      {missed > 0 && (
        <p className="quiet">
          Em {count(missed, 'defeito', 'defeitos')} o laboratório tentou e não chegou ao ponto que falha. O
          motivo está na página de cada um.
        </p>
      )}
    </>
  );
}

const GROUPS: [Severity, string, string][] = [
  [
    'high',
    'Graves',
    'Derrubam uma tela, perdem dados ou deixam o repositório sem ninguém que saiba cuidar dele.',
  ],
  ['medium', 'Médios', 'Atrasam o time ou escondem uma falha até alguém tropeçar nela.'],
  ['low', 'Leves', 'Sobras que podem ser limpas com calma.'],
];

function Problems() {
  if (!atlas.findings.length) return <Empty>Nenhum problema foi encontrado.</Empty>;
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
  const asked = useRoute().query.pergunta;
  // A question reached from the search must be on screen, however far down it is.
  const [shown, more] = useChunks(list, asked ? list.length : 10);
  const open = list.filter((question) => !question.answer).length;
  if (!list.length) return <Empty>Nenhuma pergunta em aberto.</Empty>;
  return (
    <>
      <p>
        {open
          ? `${count(open, 'pergunta espera', 'perguntas esperam')} uma resposta que o código não tem. Quem souber responde uma vez, e a resposta vira documentação.`
          : 'Todas as perguntas foram respondidas.'}
      </p>
      <QuestionList questions={shown} />
      {more}
    </>
  );
}

const FIELDS: [keyof Investment, string, string][] = [
  ['people', 'Pessoas que podem usar', 'pessoas'],
  ['adoption', 'Parte delas que vai usar de verdade', '%'],
  ['weeks', 'Semanas de trabalho por ano', 'semanas'],
  ['setupHours', 'Horas para implantar', 'horas'],
  ['weeklyHours', 'Horas por semana para manter', 'horas'],
];

function BreakEven() {
  const [typed, setTyped] = useState<Partial<Record<keyof Investment, string>>>({});
  const input = Object.fromEntries(
    FIELDS.map(([key]) => {
      const text = (typed[key] ?? '').trim().replace(',', '.');
      return [key, text === '' ? undefined : Number(text)];
    }),
  ) as Partial<Investment>;
  const minutes = minutesToPayOff(input);
  const complete = FIELDS.every(([key]) => (typed[key] ?? '').trim());
  return (
    <>
      <p>
        Preencha com os números do seu time. A conta mostra quanto tempo cada pessoa precisa poupar para o
        esforço valer a pena.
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
                ? 'Confira os números: pessoas, parte que usa (até 100) e semanas (até 53) precisam ser maiores que zero.'
                : 'O resultado aparece quando os cinco campos estiverem preenchidos.'}
            </p>
          ) : (
            <>
              <p className="statement">
                Cada pessoa precisa poupar <strong>{duration(minutes)}</strong> por semana.
              </p>
              <p>
                Abaixo disso, a ferramenta custa mais do que devolve no primeiro ano. Só medindo com o time dá
                para saber se esse tempo é alcançado.
              </p>
            </>
          )}
        </div>
      </div>
    </>
  );
}
