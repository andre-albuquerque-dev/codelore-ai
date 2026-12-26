import { useDeferredValue, useMemo } from 'react';
import type { Contract } from '../../../src/model.ts';
import { count } from '../../../src/text.ts';
import { atlas, titleOf } from '../data.ts';
import { go, useTypedQuery, withQuery } from '../location.ts';
import { KINDS, OUTSIDE, type Kind } from '../map/layout.ts';
import { breakable } from '../markdown.ts';
import { formatRoute, type Route } from '../route.ts';
import { KindName } from '../ui/marks.tsx';
import { Empty, pageLink, RepoLink, Scroll, useChunks } from '../ui/parts.tsx';
import { TO_CONFIRM } from '../words.ts';

const present = KINDS.filter((kind) => atlas.contracts.some((contract) => contract.kind === kind));
const outside = atlas.contracts.some((contract) => !contract.to);
const testable = (contract: Contract) => contract.kind !== 'package';

const problems = new Map<string, number>();
for (const finding of atlas.findings) {
  if (finding.rule === 'contract-untested') continue;
  for (const contract of atlas.contracts)
    if (finding.contract === contract.id || finding.facts.some((id) => contract.facts.includes(id)))
      problems.set(contract.id, (problems.get(contract.id) ?? 0) + 1);
}

export function Contracts({ route }: { route: Route }) {
  const { sem = '', com = '', teste } = route.query;
  const [typed, setTyped] = useTypedQuery('q');
  const text = useDeferredValue(typed.trim().toLowerCase());
  const hidden = useMemo(() => new Set(sem.split(',') as Kind[]), [sem]);
  const list = useMemo(
    () =>
      atlas.contracts.filter(
        (contract) =>
          !hidden.has(contract.kind) &&
          (!com || contract.from === com || (contract.to ?? OUTSIDE) === com) &&
          (teste !== 'sem' || (testable(contract) && !contract.tested)) &&
          (!text || contract.name.toLowerCase().includes(text)),
      ),
    [hidden, com, teste, text],
  );
  const [shown, more] = useChunks(list, 120);
  const toggle = (kind: Kind) =>
    go(withQuery({ sem: present.filter((other) => hidden.has(other) !== (other === kind)).join(',') }), {
      replace: true,
    });

  return (
    <div className="column column-wide">
      <header>
        <h1>Contratos</h1>
        <p className="lead">
          Um contrato é uma ligação entre dois repositórios. Se um lado muda, o outro sente.{' '}
          <a href={pageLink('como-as-partes-conversam')}>Entenda cada tipo</a>
        </p>
      </header>
      <div className="filters">
        <fieldset className="legend">
          <legend className="visually-hidden">Tipos de contrato</legend>
          {present.map((kind) => (
            <label key={kind} className="check">
              <input type="checkbox" checked={!hidden.has(kind)} onChange={() => toggle(kind)} />
              <KindName kind={kind} />
            </label>
          ))}
        </fieldset>
        <label className="field">
          Nome do contrato
          <input type="search" value={typed} onChange={(event) => setTyped(event.target.value)} />
        </label>
        <label className="field">
          Repositório
          <select
            value={com}
            onChange={(event) => go(withQuery({ com: event.target.value }), { replace: true })}
          >
            <option value="">Todos</option>
            {atlas.repos.map((repo) => (
              <option key={repo.id} value={repo.id}>
                {repo.title}
              </option>
            ))}
            {outside && <option value={OUTSIDE}>Fora da análise</option>}
          </select>
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={teste === 'sem'}
            onChange={(event) =>
              go(withQuery({ teste: event.target.checked ? 'sem' : '' }), { replace: true })
            }
          />
          Só sem teste
        </label>
      </div>
      <p aria-live="polite" className="count">
        {count(list.length, 'contrato', 'contratos')}
      </p>
      {list.some((contract) => contract.certainty === 'candidate') && (
        <p className="quiet">“A confirmar”: {TO_CONFIRM}</p>
      )}
      {list.length ? (
        <Scroll label="Lista de contratos">
          <table className="rows">
            <thead>
              <tr>
                <th scope="col">Contrato</th>
                <th scope="col">Tipo</th>
                <th scope="col">De</th>
                <th scope="col">Para</th>
                <th scope="col">Tem teste</th>
                <th scope="col">Problemas</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((contract) => (
                <tr key={contract.id} data-current={contract.id === route.id || undefined}>
                  <th scope="row">
                    <a
                      href={formatRoute('contratos', contract.id, {
                        ...route.query,
                        fato: undefined,
                        problema: undefined,
                      })}
                      aria-current={contract.id === route.id || undefined}
                    >
                      <code>{breakable(contract.name)}</code>
                    </a>
                    {contract.certainty === 'candidate' && <span className="quiet"> a confirmar</span>}
                  </th>
                  <td>
                    <KindName kind={contract.kind} />
                  </td>
                  <td>
                    <RepoLink id={contract.from} />
                  </td>
                  <td>
                    {contract.to ? (
                      <RepoLink id={contract.to}>{titleOf(contract.to)}</RepoLink>
                    ) : (
                      'Fora da análise'
                    )}
                  </td>
                  <td>{!testable(contract) ? 'Não se aplica' : contract.tested ? 'Sim' : 'Não'}</td>
                  <td>{problems.get(contract.id) ?? 'Nenhum'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Scroll>
      ) : (
        <Empty>
          Nenhum contrato com esses filtros. <a href={formatRoute('contratos')}>Limpar filtros</a>
        </Empty>
      )}
      {more}
    </div>
  );
}
