import { useMemo, useState } from 'react';
import type { Journey } from '../../../src/model.ts';
import { impactOf, whyCalm, type ScreenImpact } from '../../../src/impact.ts';
import { ROLE_TEXT } from '../../../src/pages/blocks.ts';
import { count } from '../../../src/text.ts';
import { atlas, journeys, repos, screens, titleOf } from '../data.ts';
import { go, withQuery } from '../location.ts';
import { Canvas } from '../map/canvas.tsx';
import { KINDS, OUTSIDE, type Kind } from '../map/layout.ts';
import { Network } from '../map/network.tsx';
import { along, around, groupedByDefault, hasDomains, links, mapFor } from '../map/product.ts';
import { breakable } from '../markdown.ts';
import { formatRoute, type Route } from '../route.ts';
import { neighbours } from '../ui/drawer.tsx';
import { KindName, LineMark, Result, ResultMark, RoleMark } from '../ui/marks.tsx';
import { DetailLink, RepoName, Scroll } from '../ui/parts.tsx';
import { isAddress } from '../words.ts';

const used = KINDS.filter((kind) => atlas.contracts.some((contract) => contract.kind === kind));

export function MapView({ route }: { route: Route }) {
  const { screen: chosen, repo, as, domain } = route.query;
  const out = repos.has(route.query.down ?? '') ? route.query.down : undefined;
  const [pointed, setPointed] = useState<string>();
  const without = route.query.without ?? '';
  const hidden = useMemo(() => new Set(without.split(',') as Kind[]), [without]);
  const grouped = hasDomains && (domain ? domain === 'yes' : groupedByDefault);
  const screen = journeys.get(chosen ?? '');
  const asTable = as === 'table';

  const focus = repo ?? (out ? undefined : pointed);
  const lit = useMemo(() => (screen ? along(screen) : focus ? around(focus) : undefined), [screen, focus]);
  const toggle = (kind: Kind) => {
    const next = used.filter((other) => hidden.has(other) !== (other === kind));
    go(withQuery({ without: next.join(',') }), { replace: true });
  };

  return (
    <div className="map-view">
      <section className="map-main" aria-label="Repository map">
        <header className="map-head">
          <div>
            <h1>Map</h1>
            <p>
              {count(atlas.repos.length, 'repository', 'repositories')} and{' '}
              {count(atlas.contracts.length, 'contract', 'contracts')}. Consumers are on the left, providers
              on the right.
            </p>
          </div>
          <nav className="segments" aria-label="View as">
            <a href={withQuery({ as: undefined })} aria-current={!asTable || undefined}>
              Map
            </a>
            <a href={withQuery({ as: 'table' })} aria-current={asTable || undefined}>
              Table
            </a>
          </nav>
        </header>
        <fieldset className="legend">
          <legend className="visually-hidden">Contract types on the map</legend>
          {used.map((kind) => (
            <label key={kind} className="check">
              <input type="checkbox" checked={!hidden.has(kind)} onChange={() => toggle(kind)} />
              <KindName kind={kind} />
            </label>
          ))}
        </fieldset>
        {asTable ? (
          <MapTable hidden={hidden} screen={screen} out={out} />
        ) : (
          <Canvas
            layoutFor={(room) => mapFor(grouped, room)}
            tools={
              hasDomains && (
                <label className="check">
                  <input
                    type="checkbox"
                    checked={grouped}
                    onChange={() => go(withQuery({ domain: grouped ? 'no' : 'yes' }), { replace: true })}
                  />
                  Group by domain
                </label>
              )
            }
          >
            {(layout, scale) => (
              <Network
                layout={layout}
                scale={scale}
                hidden={hidden}
                lit={lit}
                out={out}
                selected={repo}
                label="Repository map. Use the arrow keys to move between them and Enter to open."
                onPoint={setPointed}
                onOpen={(id) =>
                  go(
                    id === OUTSIDE
                      ? formatRoute('contracts', '', { with: OUTSIDE })
                      : withQuery({ repo: id, fact: undefined, finding: undefined }),
                  )
                }
              />
            )}
          </Canvas>
        )}
      </section>
      <section className="map-side" aria-label="Screens and simulation">
        <Outage out={out} />
        <ScreenList screen={screen} out={out} />
      </section>
    </div>
  );
}

function Outage({ out }: { out?: string }) {
  const affected = out ? impactOf(atlas, out).filter((impact) => impact.effect !== 'survived').length : 0;
  return (
    <div className="outage-box" data-active={out ? '' : undefined}>
      <h2>
        <label htmlFor="down">What if it goes down?</label>
      </h2>
      <p>Take a repository down and see what happens to each screen.</p>
      <select
        id="down"
        value={out ?? ''}
        onChange={(event) => go(withQuery({ down: event.target.value, repo: undefined }))}
      >
        <option value="">Choose a repository</option>
        {atlas.repos.map((repo) => (
          <option key={repo.id} value={repo.id}>
            {repo.title}
          </option>
        ))}
      </select>
      <div aria-live="polite">
        {out && (
          <p className="outage-sum">
            Without {titleOf(out)},{' '}
            <strong>
              {affected
                ? `${affected} of ${count(screens.length, 'screen', 'screens')} ${affected === 1 ? 'changes' : 'change'}`
                : 'no screen changes'}
            </strong>
            . {!affected && whyCalm(atlas, out)}
          </p>
        )}
      </div>
      {out && (
        <a className="button" href={withQuery({ down: undefined })}>
          Back to normal
        </a>
      )}
    </div>
  );
}

const MANY = 12;

function ScreenList({ screen, out }: { screen?: Journey; out?: string }) {
  const [text, setText] = useState('');
  const impact = useMemo(
    () => new Map(out ? impactOf(atlas, out).map((item) => [item.journey.id, item]) : []),
    [out],
  );
  const list = out
    ? [...screens].sort((a, b) => order(impact.get(a.id)) - order(impact.get(b.id)))
    : atlas.journeys;
  const found = list.filter((journey) =>
    `${journey.title} ${journey.route}`.toLowerCase().includes(text.trim().toLowerCase()),
  );
  return (
    <div className="screen-list">
      <h2>{out ? 'What happens on each screen' : 'Product screens'}</h2>
      {!out && <p>Pick one to see where it goes.</p>}
      {list.length > MANY && (
        <label className="field">
          <span className="visually-hidden">Filter screens</span>
          <input
            type="search"
            placeholder="Filter screens"
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </label>
      )}
      <ul>
        {found.map((journey) => {
          const current = journey.id === screen?.id;
          return (
            <li key={journey.id}>
              <a
                href={withQuery({ screen: current ? undefined : journey.id })}
                aria-current={current || undefined}
              >
                <strong>{breakable(journey.title)}</strong>
                {!isAddress(journey.title, journey.route) && journey.route !== '*' && (
                  <code>{journey.route}</code>
                )}
                {out && <Impact impact={impact.get(journey.id)} />}
              </a>
            </li>
          );
        })}
      </ul>
      {!found.length && (
        <p className="empty">
          {atlas.journeys.length ? 'No screen with that name.' : 'No screens were found in the code.'}
        </p>
      )}
    </div>
  );
}

const EFFECTS = ['broke', 'unknown', 'degraded', 'survived'];
const order = (impact?: ScreenImpact) => (impact ? EFFECTS.indexOf(impact.effect) : 9);

function Impact({ impact }: { impact?: ScreenImpact }) {
  if (!impact) return <span className="impact">No change: it does not go through that repository.</span>;
  return (
    <span className="impact">
      <Result effect={impact.effect} observed={impact.observed} />
      <span>{impact.because}</span>
      <span className="quiet">{impact.observed ? 'Seen in the lab' : 'Only read from the code'}</span>
    </span>
  );
}

/** Everything the map shows, for who prefers reading or cannot see it. */
function MapTable({ hidden, screen, out }: { hidden: Set<Kind>; screen?: Journey; out?: string }) {
  const rows = atlas.repos.filter((repo) => !screen || screen.repos.includes(repo.id));
  const side = (id: string, which: 'from' | 'to') => {
    const list = neighbours(id, which).flatMap((other) => {
      const kinds = other.kinds.filter((kind) => !hidden.has(kind));
      return kinds.length ? [{ ...other, kinds }] : [];
    });
    if (!list.length) return 'None';
    return (
      <ul className="neighbours">
        {list.map(({ repo, kinds }) => (
          <li key={repo ?? ''}>
            <span>{repo ? titleOf(repo) : 'Outside this analysis'}</span>
            <span>
              {kinds.map((kind) => (
                <LineMark key={kind} kind={kind} named />
              ))}
            </span>
          </li>
        ))}
      </ul>
    );
  };
  return (
    <div className="map-table">
      {screen && (
        <p>
          Only the repositories that <strong>{screen.title}</strong> goes through.{' '}
          <a href={withQuery({ screen: undefined })}>Show all</a>
        </p>
      )}
      <Scroll label="Repositories and links">
        <table>
          <thead>
            <tr>
              <th scope="col">Repository</th>
              <th scope="col">Role</th>
              {hasDomains && <th scope="col">Domain</th>}
              <th scope="col">Uses</th>
              <th scope="col">Used by</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((repo) => (
              <tr key={repo.id}>
                <th scope="row">
                  <DetailLink open="repo" id={repo.id}>
                    <RepoName id={repo.id} />
                  </DetailLink>
                  {repo.id === out && (
                    <span className="with-mark">
                      <ResultMark effect="broke" /> Down
                    </span>
                  )}
                </th>
                <td>
                  <span className="with-mark">
                    <RoleMark role={repo.role} />
                    {ROLE_TEXT[repo.role]}
                  </span>
                </td>
                {hasDomains && <td>{repo.domain ?? 'No domain'}</td>}
                <td>{side(repo.id, 'from')}</td>
                <td>{side(repo.id, 'to')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Scroll>
      {links.length === 0 && <p>No contracts were found between the repositories.</p>}
    </div>
  );
}
