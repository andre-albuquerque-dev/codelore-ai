import { useEffect, useMemo, type ReactNode } from 'react';
import { isConclusion, type Page } from '../../../src/model.ts';
import { resolveBlock } from '../../../src/pages/blocks.ts';
import { count, listed, nameOf } from '../../../src/text.ts';
import { atlas, facts, materials, pages, recipes, repos } from '../data.ts';
import { PageBlock } from '../blocks.tsx';
import { openable } from '../links.ts';
import { withQuery } from '../location.ts';
import { renderInline, renderMarkdown, renderText, type Handlers } from '../markdown.ts';
import { formatRoute, type Route } from '../route.ts';
import { ResultMark } from '../ui/marks.tsx';
import { Cite, Command, DetailLink, pageLink, Scroll } from '../ui/parts.tsx';
import { kindOf } from '../ui/proof.tsx';
import { day } from '../words.ts';
import { UsedIn } from './material.tsx';

/** Citations are numbered in the order they are read. A block the tool does not know leaves only a warning. */
export function handlersFor(source?: Page['source']): Handlers {
  const numbers = new Map<string, number>();
  const handlers: Handlers = {
    link: (href) => openable(href, pages, source),
    citation(id) {
      // A document that already existed may use these marks for something else. Its words stay.
      if (source) return ` [[${id}]]`;
      if (!facts.has(id)) return null;
      if (!numbers.has(id)) numbers.set(id, numbers.size + 1);
      return <Cite id={id} number={numbers.get(id)} />;
    },
    block(name, target) {
      const line = `{{${[name, target].filter(Boolean).join(' ')}}}`;
      if (source) return <p>{line}</p>;
      const block = resolveBlock(atlas, name, target);
      if (!block) {
        console.warn(`The page asks for a block that does not exist: ${line}`);
        return null;
      }
      // Tables are drawn later than the text around them, and the numbers must follow the reading order.
      if (block.type === 'table') renderInline(block.rows.flat().join(' '), handlers);
      return <PageBlock block={block} handlers={handlers} />;
    },
    wide: (tag, label, child) => (
      <Scroll as={tag} label={label}>
        {child}
      </Scroll>
    ),
  };
  return handlers;
}

export function PageView({ route }: { route: Route }) {
  const page = pages.get(route.id);
  if (!page)
    return (
      <div className="reading">
        <header>
          <h1>Page not found</h1>
          <p>
            The address may come from an older read. Search for the name, or go back to the{' '}
            <a href={formatRoute('map')}>map</a>.
          </p>
        </header>
      </div>
    );
  return <Reading page={page} section={route.query.section} />;
}

const LONG = 3;

function Reading({ page, section }: { page: Page; section?: string }) {
  const { content, headings } = useMemo(() => {
    const handlers = handlersFor(page.source);
    return renderMarkdown(page.body, handlers);
  }, [page]);
  const summary = useMemo(() => renderInline(page.summary, handlersFor(page.source)), [page]);
  const outline = headings.filter((heading) => heading.level === 2);
  useEffect(() => {
    if (!section) return;
    const heading = document.getElementById(section);
    heading?.scrollIntoView();
    heading?.focus({ preventScroll: true });
  }, [section]);
  return (
    <div className="reading" data-outline={outline.length >= LONG || undefined}>
      <header>
        <h1>{page.title}</h1>
        {page.summary && <p className="lead">{summary}</p>}
        <State page={page} />
        <Shortcuts page={page} />
        <Guides page={page} />
      </header>
      {outline.length >= LONG && (
        <nav className="outline" aria-labelledby="outline-title">
          <h2 id="outline-title">On this page</h2>
          <ul>
            {outline.map((heading) => (
              <li key={heading.id}>
                <a href={withQuery({ section: heading.id })}>{heading.text}</a>
              </li>
            ))}
          </ul>
        </nav>
      )}
      <article className="prose">{content}</article>
      <footer>
        <h2>How to change this page</h2>
        {page.section === 'library' ? (
          <p>
            The text comes from the file <code>{page.source?.file}</code>
            {page.source?.repo ? (
              <>
                {' '}
                in the repository <code>{page.source.repo}</code>
              </>
            ) : (
              ', in the documentation folder'
            )}
            . Change the file and run a new read.
          </p>
        ) : (
          <>
            <p>
              Run this command in the documentation folder. It creates a file with this text for you to edit,
              and your version is never overwritten.
            </p>
            <Command>{`codelore edit ${page.id}`}</Command>
          </>
        )}
      </footer>
    </div>
  );
}

/** Who wrote the page and how far it can be trusted, in words. */
function State({ page }: { page: Page }) {
  const parts: ReactNode[] = [];
  const meeting = page.section === 'meetings';
  const own = atlas.material.find((one) => one.page === page.id);
  const news = page.waiting?.flatMap((file) => materials.get(file) ?? []).map(nameOf) ?? [];
  if (page.section === 'library')
    parts.push(
      `Written by people on the team${own?.date ? `, dated ${day(own.date)}` : ''}. Not checked against the code.`,
    );
  else if (page.author === 'template' && meeting) parts.push('No summary yet.');
  else if (page.author === 'template') parts.push('Built from the code.');
  else if (page.author === 'human') parts.push('Edited by a person.');
  else if (page.review) {
    const { supported, partial } = page.review.claims;
    parts.push(
      `${meeting ? 'Summary written by AI and checked against what was said' : 'Written by AI and checked against the code'}: ${count(supported, 'proven claim', 'proven claims')}${partial ? `, ${partial} partly proven` : ''}.`,
    );
  } else parts.push('Written by AI.');
  if (page.approval) parts.push(`Approved by ${page.approval.by} on ${day(page.approval.at)}.`);
  return (
    <div className="page-state">
      <p>{parts.join(' ')}</p>
      {own && (
        <p>
          <UsedIn file={own.file} />
        </p>
      )}
      {news.length > 0 && !meeting && (
        <p className="with-mark">
          <ResultMark effect="degraded" />
          New material that this page does not cover yet: {listed(news)}.
        </p>
      )}
      {page.status === 'stale' && (
        <>
          <p className="with-mark">
            <ResultMark effect="degraded" />
            {meeting ? 'The meeting record' : 'The code'} changed since the last review. Check before you
            trust the text.
          </p>
          <details>
            <summary>See what changed</summary>
            <ul>
              {page.changed?.map((id) => (
                <li key={id}>
                  <Changed id={id} was={page.basis[id]!} />
                </li>
              ))}
            </ul>
          </details>
        </>
      )}
    </div>
  );
}

/** Something the text rests on that is no longer as it was. */
function Changed({ id, was }: { id: string; was: string }) {
  if (isConclusion(id)) return <>No longer true: {renderText(was)}</>;
  const recipe = recipes.get(id.replace(/^recipe:/, ''));
  if (recipe) return <a href={formatRoute('lab', recipe.id)}>{recipe.title}</a>;
  const fact = facts.get(id);
  if (!fact)
    return (
      <>
        <code>{id}</code> is no longer in the code
      </>
    );
  return (
    <DetailLink open="fact" id={id}>
      {kindOf(fact)}: <code>{fact.name}</code>
    </DetailLink>
  );
}

const GUIDES = [
  ['repo', 'Onboarding'],
  ['setup', 'Setup'],
  ['tests', 'Tests'],
] as const;
const repoOf = (page: Page) =>
  page.section === 'repos' ? repos.get(page.id.replace(/^(repo|setup|tests)-/, '')) : undefined;

/** The three guides every repository has. */
function Guides({ page }: { page: Page }) {
  const repo = repoOf(page);
  if (!repo) return null;
  return (
    <nav className="guides" aria-label={`Guides of ${repo.title}`}>
      <ul>
        {GUIDES.map(([kind, name]) => {
          const id = `${kind}-${repo.id}`;
          return (
            <li key={kind}>
              <a href={pageLink(id)} aria-current={id === page.id ? 'page' : undefined}>
                {name}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** From reading to doing: the same subject in the other destinations. */
function Shortcuts({ page }: { page: Page }) {
  const journey = atlas.journeys.find((other) => other.page === page.id);
  const repo = repoOf(page);
  if (journey)
    return (
      <p className="actions">
        <a className="button" href={formatRoute('map', '', { screen: journey.id })}>
          See on the map
        </a>
        {journey.route !== '*' && (
          <a className="button" href={formatRoute('start', '', { screen: journey.id })}>
            Set up your machine
          </a>
        )}
        {atlas.recipes.some((recipe) => recipe.journeys.includes(journey.id)) && (
          <a className="button" href={formatRoute('lab', '', { screen: journey.id })}>
            Simulate defects
          </a>
        )}
      </p>
    );
  if (!repo) return null;
  return (
    <p className="actions">
      <a className="button" href={formatRoute('map', '', { repo: repo.id })}>
        See on the map
      </a>
      <a className="button" href={formatRoute('map', '', { down: repo.id })}>
        What if it goes down?
      </a>
      <a className="button" href={formatRoute('contracts', '', { with: repo.id })}>
        See contracts
      </a>
    </p>
  );
}
