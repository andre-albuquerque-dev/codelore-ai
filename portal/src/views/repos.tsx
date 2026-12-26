import { useDeferredValue } from 'react';
import { atlas, pages, repos } from '../data.ts';
import { useTypedQuery } from '../location.ts';
import { ROLE_TEXT } from '../../../src/pages/blocks.ts';
import { CoverageMatrix } from '../ui/coverage.tsx';
import { Empty, pageLink } from '../ui/parts.tsx';

const library = [...pages.values()].filter((page) => page.section === 'library');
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
        <h1>Repositórios</h1>
        <p className="lead">
          Oito perguntas que qualquer pessoa faz ao chegar, e quem responde cada uma hoje. Abra um repositório
          para ler as respostas.
        </p>
      </header>
      {atlas.repos.length > MANY && (
        <div className="filters">
          <label className="field">
            Nome, time ou domínio
            <input type="search" value={typed} onChange={(event) => setTyped(event.target.value)} />
          </label>
        </div>
      )}
      {list.length ? <CoverageMatrix repos={list} /> : <Empty>Nenhum repositório com esse nome.</Empty>}
      <section>
        <h2>Documentos que já existiam</h2>
        <p>
          Foram escritos por pessoas do time, antes do CodeLore. O conteúdo não foi conferido com o código.
        </p>
        {library.length ? (
          <ul className="reading-list">
            {library.map((page) => (
              <li key={page.id}>
                <a href={pageLink(page.id)}>{page.title}</a>
                <p>
                  <code>
                    {page.source?.repo && repos.has(page.source.repo) ? `${page.source.repo}/` : ''}
                    {page.source?.file}
                  </code>
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>
            Nenhum documento foi encontrado. Para incluir um, informe a pasta dele no{' '}
            <code>codelore.yml</code>.
          </Empty>
        )}
      </section>
    </div>
  );
}
