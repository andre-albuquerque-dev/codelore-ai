import { useDeferredValue, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { createSearch, type Result, type ResultKind } from '../../../src/search.ts';
import { slug } from '../../../src/text.ts';
import { atlas, pages } from '../data.ts';
import { go, withQuery } from '../location.ts';
import { homeOf, nameOf } from '../places.ts';
import { formatRoute } from '../route.ts';
import { pageLink } from './parts.tsx';

const GROUPS: Record<ResultKind, string> = {
  page: 'Páginas',
  contract: 'Contratos',
  recipe: 'Defeitos para simular',
  finding: 'Problemas',
  question: 'Perguntas em aberto',
  term: 'Glossário',
  fact: 'No código',
};
const PER_GROUP = 6;

function addressOf(result: Result): string {
  const open = { fato: undefined, problema: undefined, repo: undefined, contrato: undefined };
  switch (result.kind) {
    case 'page':
      return pageLink(result.id, result.section ? { secao: slug(result.section) } : {});
    case 'contract':
      return formatRoute('contratos', result.id);
    case 'recipe':
      return formatRoute('laboratorio', result.id);
    case 'question':
      return formatRoute('painel', '', { pergunta: result.id });
    case 'term':
      return pageLink('glossario');
    case 'finding':
      return withQuery({ ...open, problema: result.id });
    case 'fact':
      return withQuery({ ...open, fato: result.id });
  }
}

/** Two pages may have the same title: a screen and the repository behind it. */
const placeOf = ({ kind, id }: Result) => {
  const page = kind === 'page' ? pages.get(id) : undefined;
  return page && nameOf(homeOf(page));
};

/** What the snippet says beyond the title of its section, without the marks of the source text. */
const tidy = ({ snippet, section }: Result) =>
  (section && snippet.startsWith(section) ? snippet.slice(section.length) : snippet)
    .replace(/(\s|^)-+(?=\s)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Built on the first search, because a product with many repositories has thousands of entries. */
let engine: ReturnType<typeof createSearch> | undefined;

export function Search({ onClose }: { onClose: () => void }) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState('');
  const [state, setState] = useState<'preparing' | 'ready' | 'failed'>(engine ? 'ready' : 'preparing');
  const [cursor, setCursor] = useState(0);
  const wanted = useDeferredValue(query.trim());

  useEffect(() => {
    dialog.current!.showModal();
    if (engine) return;
    // Lets the field appear before the work starts.
    const timer = setTimeout(() => {
      try {
        engine = createSearch(atlas);
        setState('ready');
      } catch (error) {
        console.error(error);
        setState('failed');
      }
    }, 30);
    return () => clearTimeout(timer);
  }, []);

  const groups = useMemo(() => {
    if (state !== 'ready' || wanted.length < 2) return [];
    const found = Map.groupBy(engine!(wanted, { limit: 60 }), (result) => result.kind);
    return [...found].map(([kind, list]) => ({
      kind,
      // A whole page comes before its own sections.
      list: list.toSorted((a, b) => Number(!!a.section) - Number(!!b.section)).slice(0, PER_GROUP),
    }));
  }, [state, wanted]);
  const flat = groups.flatMap((group) => group.list);
  const current = Math.min(cursor, flat.length - 1);

  const open = (result: Result) => {
    // Closing first gives the focus back to where it was, so what opens next knows where to return it.
    dialog.current!.close();
    go(addressOf(result));
    if (result.kind !== 'finding' && result.kind !== 'fact') scrollTo(0, 0);
  };
  const press = (event: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step && flat.length) {
      event.preventDefault();
      const next = (current + step + flat.length) % flat.length;
      setCursor(next);
      document.getElementById(`${id}-${next}`)?.scrollIntoView({ block: 'nearest' });
    }
    if (event.key === 'Enter' && flat[current]) {
      event.preventDefault();
      open(flat[current]);
    }
  };

  return (
    <dialog
      ref={dialog}
      className="search"
      aria-label="Buscar na documentação"
      onClose={onClose}
      onClick={(event) => event.target === dialog.current && dialog.current.close()}
    >
      <div>
        <div className="search-field">
          <input
            type="text"
            role="combobox"
            aria-label="Buscar"
            aria-expanded={flat.length > 0}
            aria-controls={`${id}-list`}
            aria-activedescendant={flat.length ? `${id}-${current}` : undefined}
            aria-autocomplete="list"
            autoComplete="off"
            spellCheck={false}
            autoFocus
            placeholder="Tela, repositório, evento, variável ou uma palavra do dia a dia"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setCursor(0);
            }}
            onKeyDown={press}
          />
          <button type="button" className="button button-small" onClick={() => dialog.current!.close()}>
            Fechar
          </button>
        </div>
        <p className="search-status" role="status">
          {state === 'failed'
            ? 'A busca não abriu com estes dados. Use o menu para chegar às páginas.'
            : state === 'preparing'
              ? 'Preparando a busca.'
              : wanted.length < 2
                ? 'Digite pelo menos duas letras.'
                : flat.length
                  ? `${flat.length === 1 ? '1 resultado' : `${flat.length} resultados`}. Use as setas e Enter.`
                  : 'Nada encontrado. Tente outra palavra ou o nome exato que aparece no código.'}
        </p>
        <div id={`${id}-list`} role="listbox" aria-label="Resultados" className="search-results">
          {groups.map(({ kind, list }) => (
            <div key={kind} role="group" aria-labelledby={`${id}-${kind}`}>
              <h2 id={`${id}-${kind}`} role="presentation">
                {GROUPS[kind]}
              </h2>
              {list.map((result) => {
                const position = flat.indexOf(result);
                return (
                  <div
                    key={`${result.id} ${result.section ?? ''}`}
                    id={`${id}-${position}`}
                    role="option"
                    aria-selected={position === current}
                    onPointerMove={() => setCursor(position)}
                    onClick={() => open(result)}
                  >
                    <strong>{result.title}</strong>
                    {result.section && <span>{result.section}</span>}
                    <em>{placeOf(result)}</em>
                    <p>{tidy(result)}</p>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </dialog>
  );
}
