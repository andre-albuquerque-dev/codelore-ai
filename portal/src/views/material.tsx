import type { Material } from '../../../src/model.ts';
import { count } from '../../../src/text.ts';
import { atlas, pages, repos, usedIn } from '../data.ts';
import { renderText } from '../markdown.ts';
import { Command, Empty, pageLink } from '../ui/parts.tsx';
import { day } from '../words.ts';

const newest = (kind: Material['kind']) =>
  atlas.material
    .filter((one) => one.kind === kind)
    .toSorted((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
const meetings = newest('meeting');
const documents = newest('document');
const own = [...pages.values()].filter((page) => page.section === 'library' && page.source?.repo);

/** What people said and wrote, apart from what the code shows, and where the documentation used it. */
export function MaterialView() {
  return (
    <div className="column">
      <header>
        <h1>Meetings and documents</h1>
        <p className="lead">
          What the team agreed on and wrote down, each with its date. What the product does today is on the
          other pages, with proof in the code.
        </p>
      </header>
      <section>
        <h2>Meetings</h2>
        {meetings.length ? (
          <ul className="reading-list">
            {meetings.map((one) => (
              <Item key={one.file} material={one} />
            ))}
          </ul>
        ) : (
          <Empty>
            No meetings yet. Download the transcript from Teams and run the command at the end of this page.
          </Empty>
        )}
      </section>
      <section>
        <h2>Standalone documents</h2>
        {documents.length ? (
          <ul className="reading-list">
            {documents.map((one) => (
              <Item key={one.file} material={one} />
            ))}
          </ul>
        ) : (
          <Empty>None yet. They can be Word, PDF, PowerPoint, Excel, text files or Confluence pages.</Empty>
        )}
      </section>
      <section>
        <h2>Documents from the repositories</h2>
        {own.length ? (
          <ul className="reading-list">
            {own.map((page) => (
              <li key={page.id}>
                <a href={pageLink(page.id)}>{page.title}</a>
                <p>
                  <code>
                    {repos.has(page.source!.repo!) ? `${page.source!.repo}/` : ''}
                    {page.source!.file}
                  </code>
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>No documents were found in the repositories.</Empty>
        )}
      </section>
      <section>
        <h2>Add another</h2>
        <p>
          Send it on the screen that opens with <code>npm start</code>, or run this in the documentation
          folder, with the path of a file or a folder. Meetings can be in English or in Portuguese. Passwords
          and the names of people who spoke in a meeting are removed from the text.
        </p>
        <Command>{'codelore add "Planning.docx"'}</Command>
      </section>
    </div>
  );
}

function Item({ material: { file, title, date, kind, page: id } }: { material: Material }) {
  const page = pages.get(id);
  const written = kind === 'meeting' && page?.author !== 'template';
  return (
    <li>
      <a href={pageLink(id)}>{written ? page!.title : title}</a>
      {written && <p>{renderText(page!.summary)}</p>}
      <p>
        {date ? `${day(date)}. ` : ''}
        {kind === 'meeting' && !written && 'No summary yet. '}
        <UsedIn file={file} />
      </p>
    </li>
  );
}

/** The pages that tell something from it, so nobody has to believe it was used. */
export function UsedIn({ file }: { file: string }) {
  const used = usedIn(file);
  if (!used.length) return <>No page uses it yet.</>;
  return (
    <>
      Used in {count(used.length, 'page', 'pages')}:{' '}
      {used.map((page, i) => (
        <span key={page.id}>
          {i > 0 && ', '}
          <a href={pageLink(page.id)}>{page.title}</a>
        </span>
      ))}
      .
    </>
  );
}
