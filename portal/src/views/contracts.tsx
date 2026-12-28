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
  const { without = '', with: partner = '', test } = route.query;
  const [typed, setTyped] = useTypedQuery('q');
  const text = useDeferredValue(typed.trim().toLowerCase());
  const hidden = useMemo(() => new Set(without.split(',') as Kind[]), [without]);
  const list = useMemo(
    () =>
      atlas.contracts.filter(
        (contract) =>
          !hidden.has(contract.kind) &&
          (!partner || contract.from === partner || (contract.to ?? OUTSIDE) === partner) &&
          (test !== 'without' || (testable(contract) && !contract.tested)) &&
          (!text || contract.name.toLowerCase().includes(text)),
      ),
    [hidden, partner, test, text],
  );
  const [shown, more] = useChunks(list, 120);
  const toggle = (kind: Kind) =>
    go(withQuery({ without: present.filter((other) => hidden.has(other) !== (other === kind)).join(',') }), {
      replace: true,
    });

  return (
    <div className="column column-wide">
      <header>
        <h1>Contracts</h1>
        <p className="lead">
          A contract is a link between two repositories. When one side changes, the other feels it.{' '}
          <a href={pageLink('how-parts-connect')}>See what each type means</a>
        </p>
      </header>
      <div className="filters">
        <fieldset className="legend">
          <legend className="visually-hidden">Contract types</legend>
          {present.map((kind) => (
            <label key={kind} className="check">
              <input type="checkbox" checked={!hidden.has(kind)} onChange={() => toggle(kind)} />
              <KindName kind={kind} />
            </label>
          ))}
        </fieldset>
        <label className="field">
          Contract name
          <input type="search" value={typed} onChange={(event) => setTyped(event.target.value)} />
        </label>
        <label className="field">
          Repository
          <select
            value={partner}
            onChange={(event) => go(withQuery({ with: event.target.value }), { replace: true })}
          >
            <option value="">All</option>
            {atlas.repos.map((repo) => (
              <option key={repo.id} value={repo.id}>
                {repo.title}
              </option>
            ))}
            {outside && <option value={OUTSIDE}>Outside this analysis</option>}
          </select>
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={test === 'without'}
            onChange={(event) =>
              go(withQuery({ test: event.target.checked ? 'without' : '' }), { replace: true })
            }
          />
          Only untested
        </label>
      </div>
      <p aria-live="polite" className="count">
        {count(list.length, 'contract', 'contracts')}
      </p>
      {list.some((contract) => contract.certainty === 'candidate') && (
        <p className="quiet">“To confirm”: {TO_CONFIRM}</p>
      )}
      {list.length ? (
        <Scroll label="Contract list">
          <table className="rows">
            <thead>
              <tr>
                <th scope="col">Contract</th>
                <th scope="col">Type</th>
                <th scope="col">From</th>
                <th scope="col">To</th>
                <th scope="col">Tested</th>
                <th scope="col">Findings</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((contract) => (
                <tr key={contract.id} data-current={contract.id === route.id || undefined}>
                  <th scope="row">
                    <a
                      href={formatRoute('contracts', contract.id, {
                        ...route.query,
                        fact: undefined,
                        finding: undefined,
                      })}
                      aria-current={contract.id === route.id || undefined}
                    >
                      <code>{breakable(contract.name)}</code>
                    </a>
                    {contract.certainty === 'candidate' && <span className="quiet"> to confirm</span>}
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
                      'Outside this analysis'
                    )}
                  </td>
                  <td>{!testable(contract) ? 'Not applicable' : contract.tested ? 'Yes' : 'No'}</td>
                  <td>{problems.get(contract.id) ?? 'None'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Scroll>
      ) : (
        <Empty>
          No contracts match these filters. <a href={formatRoute('contracts')}>Clear filters</a>
        </Empty>
      )}
      {more}
    </div>
  );
}
