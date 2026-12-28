import type { ReactNode } from 'react';
import type { Journey } from '../../../src/model.ts';
import { libraryOf } from '../../../src/pages/blocks.ts';
import { count, listed, slug } from '../../../src/text.ts';
import { atlas, factsOf, named, pages, repos, screens, titleOf } from '../data.ts';
import { go } from '../location.ts';
import { renderText } from '../markdown.ts';
import { formatRoute, type Route } from '../route.ts';
import { commandsFor, prepare, type Need } from '../start.ts';
import { useTicks } from '../stored.ts';
import { FindingList } from '../ui/drawer.tsx';
import { Cite, Command, Empty, pageLink, RepoLink, Snippet } from '../ui/parts.tsx';
import { Strip } from '../ui/strip.tsx';
import { VERB } from '../words.ts';

const FEW = 8;

export function Start({ route }: { route: Route }) {
  const journey = screens.find((screen) => screen.id === route.query.screen);
  const running = atlas.repos.filter((repo) => repo.role !== 'library').length;
  return (
    <div className="column">
      <header>
        <h1>Start here</h1>
        <p className="lead">
          You do not need to run {running > 1 ? `all ${running} projects` : 'everything'}. Pick a screen and
          set up only what it uses.
        </p>
      </header>
      <section>
        <h2 id="choice">Which screen will you work on?</h2>
        {screens.length ? <Choice journey={journey} /> : <Empty>No screens were found in the code.</Empty>}
      </section>
      {journey && <Plan key={journey.id} journey={journey} />}
      <Reading title="To understand the product" section="start" />
      <Reading title="For daily work" section="operation" />
    </div>
  );
}

function Choice({ journey }: { journey?: Journey }) {
  if (screens.length > FEW)
    return (
      <select
        aria-labelledby="choice"
        value={journey?.id ?? ''}
        onChange={(event) => go(formatRoute('start', '', { screen: event.target.value }))}
      >
        <option value="">Choose a screen</option>
        {screens.map((screen) => (
          <option key={screen.id} value={screen.id}>
            {screen.title}
          </option>
        ))}
      </select>
    );
  return (
    <ul className="choices">
      {screens.map((screen) => (
        <li key={screen.id}>
          <a
            href={formatRoute('start', '', { screen: screen.id })}
            aria-current={screen.id === journey?.id || undefined}
          >
            {screen.title}
          </a>
        </li>
      ))}
    </ul>
  );
}

function Plan({ journey }: { journey: Journey }) {
  const { needs, between, tools, variables, traps } = prepare(atlas, journey);
  const [done, toggle] = useTicks(`setup ${journey.id}`);
  const host = journey.steps[0]?.repo;
  const port = needs.find((need) => need.repo === host)?.port;
  const byTool = [...Map.groupBy(tools, (tool) => tool.name)];
  const steps = [...byTool.map(([name]) => name), ...needs.map((need) => need.repo), 'open'];
  const step = (id: string, title: ReactNode, body: ReactNode) => (
    <li key={id} data-done={done.has(id) || undefined}>
      <label>
        <input type="checkbox" checked={done.has(id)} onChange={() => toggle(id)} />
        <span>
          <span className="visually-hidden">Done: </span>
          {title}
        </span>
      </label>
      <div>{body}</div>
    </li>
  );
  return (
    <>
      <section>
        <h2>Steps to open “{journey.title}”</h2>
        {needs.length > 1 && (
          <Strip journey={{ ...journey, repos: needs.map((need) => need.repo), contracts: between }} />
        )}
        <p aria-live="polite">
          {steps.filter((id) => done.has(id)).length} of {count(steps.length, 'step done', 'steps done')}.
          What you check off is saved in this browser.
        </p>
        <ol className="steps">
          {byTool.map(([name, versions]) =>
            step(
              name,
              <>
                Install {name} {versions.length === 1 && <code>{versions[0]!.version}</code>}
              </>,
              versions.length === 1 ? (
                <p className="quiet">Required by {listed(versions[0]!.repos.map(titleOf))}.</p>
              ) : (
                <>
                  <ul className="plain-list">
                    {versions.map(({ version, repos: askers }) => (
                      <li key={version}>
                        <code>{version}</code> for {listed(askers.map(titleOf))}
                      </li>
                    ))}
                  </ul>
                  <p className="quiet">The versions differ. Use a version manager to switch between them.</p>
                </>
              ),
            ),
          )}
          {needs.map((need) =>
            step(
              need.repo,
              <>
                Run {titleOf(need.repo)} {named(repos.get(need.repo)!) && <code>{need.repo}</code>}
              </>,
              <NeedStep
                need={need}
                host={need.repo === host}
                names={variables.filter((v) => v.repo === need.repo)}
              />,
            ),
          )}
          {step(
            'open',
            `Open “${journey.title}”`,
            port ? (
              <>
                <Command>{`http://localhost:${port}${journey.route}`}</Command>
                {journey.route.includes(':') && (
                  <p className="quiet">Replace the parts that start with a colon with a value that exists.</p>
                )}
              </>
            ) : (
              <p className="quiet">
                The code does not give the address of {titleOf(host ?? '')}. Check the terminal.
              </p>
            ),
          )}
        </ol>
      </section>
      <section>
        <h2>Where people get stuck</h2>
        {traps.length ? (
          <FindingList findings={traps} />
        ) : (
          <Empty>Nothing known gets in the way of setting up this screen.</Empty>
        )}
        <p className="quiet">
          Findings about the product itself are on the{' '}
          <a href={formatRoute('dashboard', '', { section: 'findings' })}>Dashboard</a>.
        </p>
      </section>
    </>
  );
}

function NeedStep({
  need,
  host,
  names,
}: {
  need: Need;
  host: boolean;
  names: ReturnType<typeof factsOf<'env'>>;
}) {
  const commands = commandsFor(repos.get(need.repo)!, need);
  const because = need.because.slice(0, 3);
  const written = factsOf(need.repo, 'doc').find((fact) => fact.data.sections?.setup);
  const document = written && libraryOf(atlas, need.repo, written.name);
  return (
    <>
      <p>
        {host
          ? 'This one builds the screen.'
          : because.map((contract, i) => (
              <span key={contract.id}>
                {i > 0 && (i === because.length - 1 ? ' and ' : ', ')}
                <RepoLink id={contract.from} /> {VERB[contract.kind].toLowerCase()}{' '}
                <code>{contract.name}</code>
              </span>
            ))}
        {!host && because.length > 0 && '.'}
      </p>
      {commands ? (
        <Snippet title="In the terminal" code={commands} />
      ) : (
        <p>No start command was found in the code. Ask whoever looks after it.</p>
      )}
      <p className="quiet">
        {need.port ? (
          <>
            Runs at <code>http://localhost:{need.port}</code>.
          </>
        ) : (
          'The code does not give the address.'
        )}
        {need.elsewhere &&
          ' Nothing in the code shows the screen loading this module from your machine. Check whether it uses your version or the published one.'}
        {document && (
          <>
            {' '}
            The team explains it in{' '}
            <a href={pageLink(document.id, { section: slug(written.data.sections!.setup!.title) })}>
              {written.name}
            </a>
            .
          </>
        )}
      </p>
      {names.length > 0 && (
        <ul className="plain-list">
          {names.map((fact) => (
            <li key={fact.id}>
              Variable <code>{fact.name}</code>
              <Cite id={fact.id} />{' '}
              <span className="quiet">
                {fact.data.documented ? 'explained in the project files' : 'not explained in any file'}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Reading({ title, section }: { title: string; section: string }) {
  const list = [...pages.values()].filter((page) => page.section === section);
  if (!list.length) return null;
  return (
    <section>
      <h2>{title}</h2>
      <ul className="reading-list">
        {list.map((page) => (
          <li key={page.id}>
            <a href={pageLink(page.id)}>{page.title}</a>
            <p>{renderText(page.summary)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
