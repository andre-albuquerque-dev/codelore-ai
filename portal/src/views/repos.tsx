import { useDeferredValue } from 'react';
import { atlas } from '../data.ts';
import { useTypedQuery } from '../location.ts';
import { ROLE_TEXT } from '../../../src/pages/blocks.ts';
import { CoverageMatrix } from '../ui/coverage.tsx';
import { Empty } from '../ui/parts.tsx';

const MANY = 12;

export function Repos() {
  const [typed, setTyped] = useTypedQuery('q');
  const text = useDeferredValue(typed.trim().toLowerCase());
  const list = atlas.repos.filter((repo) =>
    `${repo.title} ${repo.id} ${repo.team ?? ''} ${repo.domain ?? ''} ${ROLE_TEXT[repo.role]}`
      .toLowerCase()
      .includes(text),
  );
  return (
    <div className="column column-wide">
      <header>
        <h1>Repositories</h1>
        <p className="lead">
          Eight questions every newcomer asks, and who answers each one today. Open a repository to read the
          answers.
        </p>
      </header>
      {atlas.repos.length > MANY && (
        <div className="filters">
          <label className="field">
            Name, team or domain
            <input type="search" value={typed} onChange={(event) => setTyped(event.target.value)} />
          </label>
        </div>
      )}
      {list.length ? <CoverageMatrix repos={list} /> : <Empty>No repository with that name.</Empty>}
    </div>
  );
}
