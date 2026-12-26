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
  const { tela, repo, ver, dominio } = route.query;
  const out = repos.has(route.query.fora ?? '') ? route.query.fora : undefined;
  const [pointed, setPointed] = useState<string>();
  const sem = route.query.sem ?? '';
  const hidden = useMemo(() => new Set(sem.split(',') as Kind[]), [sem]);
  const grouped = hasDomains && (dominio ? dominio === 'sim' : groupedByDefault);
  const screen = journeys.get(tela ?? '');
  const asTable = ver === 'tabela';

  const focus = repo ?? (out ? undefined : pointed);
  const lit = useMemo(() => (screen ? along(screen) : focus ? around(focus) : undefined), [screen, focus]);
  const toggle = (kind: Kind) => {
    const next = used.filter((other) => hidden.has(other) !== (other === kind));
    go(withQuery({ sem: next.join(',') }), { replace: true });
  };

  return (
    <div className="map-view">
      <section className="map-main" aria-label="Mapa dos repositórios">
        <header className="map-head">
          <div>
            <h1>Mapa</h1>
            <p>
              {count(atlas.repos.length, 'repositório', 'repositórios')} e{' '}
              {count(atlas.contracts.length, 'contrato', 'contratos')}. Quem usa fica à esquerda, quem fornece
              fica à direita.
            </p>
          </div>
          <nav className="segments" aria-label="Forma de ver">
            <a href={withQuery({ ver: undefined })} aria-current={!asTable || undefined}>
              Mapa
            </a>
            <a href={withQuery({ ver: 'tabela' })} aria-current={asTable || undefined}>
              Tabela
            </a>
          </nav>
        </header>
        <fieldset className="legend">
          <legend className="visually-hidden">Tipos de contrato no mapa</legend>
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
                    onChange={() => go(withQuery({ dominio: grouped ? 'nao' : 'sim' }), { replace: true })}
                  />
                  Separar por domínio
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
                label="Mapa dos repositórios. Use as setas para andar entre eles e Enter para abrir."
                onPoint={setPointed}
                onOpen={(id) =>
                  go(
                    id === OUTSIDE
                      ? formatRoute('contratos', '', { com: OUTSIDE })
                      : withQuery({ repo: id, fato: undefined, problema: undefined }),
                  )
                }
              />
            )}
          </Canvas>
        )}
      </section>
      <section className="map-side" aria-label="Telas e simulação">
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
        <label htmlFor="fora">E se cair?</label>
      </h2>
      <p>Tire um repositório do ar e veja o que acontece com cada tela.</p>
      <select
        id="fora"
        value={out ?? ''}
        onChange={(event) => go(withQuery({ fora: event.target.value, repo: undefined }))}
      >
        <option value="">Escolha um repositório</option>
        {atlas.repos.map((repo) => (
          <option key={repo.id} value={repo.id}>
            {repo.title}
          </option>
        ))}
      </select>
      <div aria-live="polite">
        {out && (
          <p className="outage-sum">
            Sem {titleOf(out)},{' '}
            <strong>
              {affected
                ? `${affected} de ${count(screens.length, 'tela muda', 'telas mudam')}`
                : 'nenhuma tela muda'}
            </strong>
            . {!affected && whyCalm(atlas, out)}
          </p>
        )}
      </div>
      {out && (
        <a className="button" href={withQuery({ fora: undefined })}>
          Voltar ao normal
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
      <h2>{out ? 'O que acontece em cada tela' : 'Telas do produto'}</h2>
      {!out && <p>Escolha uma para ver por onde ela passa.</p>}
      {list.length > MANY && (
        <label className="field">
          <span className="visually-hidden">Filtrar telas</span>
          <input
            type="search"
            placeholder="Filtrar telas"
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
                href={withQuery({ tela: current ? undefined : journey.id })}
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
          {atlas.journeys.length ? 'Nenhuma tela com esse nome.' : 'Nenhuma tela foi encontrada no código.'}
        </p>
      )}
    </div>
  );
}

const EFFECTS = ['broke', 'unknown', 'degraded', 'survived'];
const order = (impact?: ScreenImpact) => (impact ? EFFECTS.indexOf(impact.effect) : 9);

function Impact({ impact }: { impact?: ScreenImpact }) {
  if (!impact) return <span className="impact">Continua igual: não passa por ele.</span>;
  return (
    <span className="impact">
      <Result effect={impact.effect} observed={impact.observed} />
      <span>{impact.because}</span>
      <span className="quiet">{impact.observed ? 'Visto no laboratório' : 'Só lido no código'}</span>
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
    if (!list.length) return 'Nenhum';
    return (
      <ul className="neighbours">
        {list.map(({ repo, kinds }) => (
          <li key={repo ?? ''}>
            <span>{repo ? titleOf(repo) : 'Fora da análise'}</span>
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
          Só os repositórios por onde passa <strong>{screen.title}</strong>.{' '}
          <a href={withQuery({ tela: undefined })}>Mostrar todos</a>
        </p>
      )}
      <Scroll label="Repositórios e ligações">
        <table>
          <thead>
            <tr>
              <th scope="col">Repositório</th>
              <th scope="col">Papel</th>
              {hasDomains && <th scope="col">Domínio</th>}
              <th scope="col">Usa</th>
              <th scope="col">É usado por</th>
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
                      <ResultMark effect="broke" /> Fora do ar
                    </span>
                  )}
                </th>
                <td>
                  <span className="with-mark">
                    <RoleMark role={repo.role} />
                    {ROLE_TEXT[repo.role]}
                  </span>
                </td>
                {hasDomains && <td>{repo.domain ?? 'Sem domínio'}</td>}
                <td>{side(repo.id, 'from')}</td>
                <td>{side(repo.id, 'to')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Scroll>
      {links.length === 0 && <p>Nenhum contrato foi encontrado entre os repositórios.</p>}
    </div>
  );
}
