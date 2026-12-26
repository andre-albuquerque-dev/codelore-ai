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
import { Cite, Command, DetailLink, Scroll } from '../ui/parts.tsx';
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
        console.warn(`A página pede um bloco que não existe: ${line}`);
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
          <h1>Página não encontrada</h1>
          <p>
            O endereço pode ser de uma leitura antiga. Procure pelo nome na busca ou volte para o{' '}
            <a href={formatRoute('mapa')}>mapa</a>.
          </p>
        </header>
      </div>
    );
  return <Reading page={page} section={route.query.secao} />;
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
      </header>
      {outline.length >= LONG && (
        <nav className="outline" aria-labelledby="outline-title">
          <h2 id="outline-title">Nesta página</h2>
          <ul>
            {outline.map((heading) => (
              <li key={heading.id}>
                <a href={withQuery({ secao: heading.id })}>{heading.text}</a>
              </li>
            ))}
          </ul>
        </nav>
      )}
      <article className="prose">{content}</article>
      <footer>
        <h2>Como mudar esta página</h2>
        {page.section === 'library' ? (
          <p>
            O texto vem do arquivo <code>{page.source?.file}</code>
            {page.source?.repo ? (
              <>
                {' '}
                do repositório <code>{page.source.repo}</code>
              </>
            ) : (
              ', na pasta da documentação'
            )}
            . Mude o arquivo e leia tudo de novo.
          </p>
        ) : (
          <>
            <p>
              Rode o comando na pasta da documentação. Ele cria um arquivo com este texto para você editar, e
              a sua versão nunca é sobrescrita.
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
      `Escrito por pessoas do time${own?.date ? `, com data de ${day(own.date)}` : ''}. O conteúdo não foi conferido com o código.`,
    );
  else if (page.author === 'template' && meeting) parts.push('Ainda sem resumo.');
  else if (page.author === 'template') parts.push('Montada a partir do código.');
  else if (page.author === 'human') parts.push('Editada por uma pessoa.');
  else if (page.review) {
    const { supported, partial } = page.review.claims;
    parts.push(
      `${meeting ? 'Resumo escrito por IA e conferido com o que foi dito' : 'Escrita por IA e conferida com o código'}: ${count(supported, 'afirmação confirmada', 'afirmações confirmadas')}${partial ? `, ${partial} em parte` : ''}.`,
    );
  } else parts.push('Escrita por IA.');
  if (page.approval) parts.push(`Validada por ${page.approval.by} em ${day(page.approval.at)}.`);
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
          Chegou material que esta página ainda não considera: {listed(news)}.
        </p>
      )}
      {page.status === 'stale' && (
        <>
          <p className="with-mark">
            <ResultMark effect="degraded" />
            {meeting ? 'O registro da reunião' : 'O código'} mudou desde a última revisão. Confira antes de
            confiar no texto.
          </p>
          <details>
            <summary>Ver o que mudou</summary>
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
  if (isConclusion(id)) return <>Deixou de valer: {renderText(was)}</>;
  const recipe = recipes.get(id.replace(/^recipe:/, ''));
  if (recipe) return <a href={formatRoute('laboratorio', recipe.id)}>{recipe.title}</a>;
  const fact = facts.get(id);
  if (!fact)
    return (
      <>
        <code>{id}</code> não existe mais no código
      </>
    );
  return (
    <DetailLink open="fato" id={id}>
      {kindOf(fact)}: <code>{fact.name}</code>
    </DetailLink>
  );
}

/** From reading to doing: the same subject in the other destinations. */
function Shortcuts({ page }: { page: Page }) {
  const journey = atlas.journeys.find((other) => other.page === page.id);
  const repo = page.section === 'repos' ? repos.get(page.id.replace(/^repo-/, '')) : undefined;
  if (journey)
    return (
      <p className="actions">
        <a className="button" href={formatRoute('mapa', '', { tela: journey.id })}>
          Ver no mapa
        </a>
        {journey.route !== '*' && (
          <a className="button" href={formatRoute('comece', '', { tela: journey.id })}>
            Preparar a máquina
          </a>
        )}
        {atlas.recipes.some((recipe) => recipe.journeys.includes(journey.id)) && (
          <a className="button" href={formatRoute('laboratorio', '', { tela: journey.id })}>
            Simular defeitos
          </a>
        )}
      </p>
    );
  if (!repo) return null;
  return (
    <p className="actions">
      <a className="button" href={formatRoute('mapa', '', { repo: repo.id })}>
        Ver no mapa
      </a>
      <a className="button" href={formatRoute('mapa', '', { fora: repo.id })}>
        E se cair?
      </a>
      <a className="button" href={formatRoute('contratos', '', { com: repo.id })}>
        Ver contratos
      </a>
    </p>
  );
}
