import { useDeferredValue } from 'react';
import { count, listed } from '../../../src/text.ts';
import { atlas, titleOf } from '../data.ts';
import { useTypedQuery } from '../location.ts';
import { Empty, pageLink } from '../ui/parts.tsx';
import { day } from '../words.ts';

const list = atlas.features.map((feature) => {
  const changes = atlas.changes.filter(({ features }) => features.includes(feature.id));
  return { ...feature, news: changes.filter(({ kind }) => kind !== 'upkeep').length, last: changes[0]?.at };
});

/** What the product does, whatever the repository. */
export function Features() {
  const [typed, setTyped] = useTypedQuery('q');
  const text = useDeferredValue(typed.trim().toLowerCase());
  const shown = list.filter(({ name, repos }) =>
    `${name} ${repos.join(' ')} ${repos.map(titleOf).join(' ')}`.toLowerCase().includes(text),
  );
  return (
    <div className="column">
      <header>
        <h1>Features</h1>
        <p className="lead">
          What the product does, found by the names the repositories share. Each page joins the code, the
          tests, the changes and the meetings.
        </p>
      </header>
      {list.length > 8 && (
        <div className="filters">
          <label className="field">
            Name or repository
            <input type="search" value={typed} onChange={(event) => setTyped(event.target.value)} />
          </label>
        </div>
      )}
      {shown.length ? (
        <ul className="reading-list">
          {shown.map(({ id, name, summary, repos, journeys, news, last, material }) => (
            <li key={id}>
              <a href={pageLink(id)}>{name}</a>
              {summary && <p>{summary}</p>}
              <p>
                In {listed(repos.map(titleOf))}
                {journeys.length > 0 && `, on ${count(journeys.length, 'screen', 'screens')}`}.{' '}
                {last ? `${count(news, 'recent change', 'recent changes')}, the last on ${day(last)}.` : ''}
                {material.length > 0 &&
                  ` Mentioned in ${count(material.length, 'meeting or document', 'meetings or documents')}.`}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>
          {list.length
            ? 'No feature with that name.'
            : 'No name repeats enough in the code to be a feature. Name the ones you know in codelore.yml.'}
        </Empty>
      )}
    </div>
  );
}
