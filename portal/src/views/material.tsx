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
        <h1>Reuniões e documentos</h1>
        <p className="lead">
          O que o time combinou e escreveu, cada coisa com a sua data. O que o produto faz hoje está nas
          outras páginas, com prova no código.
        </p>
      </header>
      <section>
        <h2>Reuniões</h2>
        {meetings.length ? (
          <ul className="reading-list">
            {meetings.map((one) => (
              <Item key={one.file} material={one} />
            ))}
          </ul>
        ) : (
          <Empty>
            Nenhuma reunião ainda. Baixe a transcrição no Teams e rode o comando do fim desta página.
          </Empty>
        )}
      </section>
      <section>
        <h2>Documentos soltos</h2>
        {documents.length ? (
          <ul className="reading-list">
            {documents.map((one) => (
              <Item key={one.file} material={one} />
            ))}
          </ul>
        ) : (
          <Empty>Nenhum ainda. Podem ser Word, PDF, PowerPoint, Excel, texto ou páginas do Confluence.</Empty>
        )}
      </section>
      <section>
        <h2>Documentos dos repositórios</h2>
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
          <Empty>Nenhum documento foi encontrado nos repositórios.</Empty>
        )}
      </section>
      <section>
        <h2>Trazer mais um</h2>
        <p>
          Rode na pasta da documentação, com o caminho do arquivo ou de uma pasta. A senha e o nome de quem
          falou na reunião saem do texto.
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
      <a href={pageLink(id)}>{title}</a>
      {written && <p>{renderText(page!.summary)}</p>}
      <p>
        {date ? `${day(date)}. ` : ''}
        {kind === 'meeting' && !written && 'Ainda sem resumo. '}
        <UsedIn file={file} />
      </p>
    </li>
  );
}

/** The pages that tell something from it, so nobody has to believe it was used. */
export function UsedIn({ file }: { file: string }) {
  const used = usedIn(file);
  if (!used.length) return <>Nenhuma página usa ainda.</>;
  return (
    <>
      Usado em {count(used.length, 'página', 'páginas')}:{' '}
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
