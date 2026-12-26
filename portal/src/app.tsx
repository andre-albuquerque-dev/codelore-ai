import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { atlas, pages } from './data.ts';
import { savedScroll, useRoute } from './location.ts';
import { DESTINATIONS, homeOf, nameOf } from './places.ts';
import { formatRoute, type Route } from './route.ts';
import { useTheme, type Theme } from './theme.ts';
import { Drawer, drawerFor } from './ui/drawer.tsx';
import { Search } from './ui/search.tsx';
import { Contracts } from './views/contracts.tsx';
import { Lab } from './views/lab.tsx';
import { MapView } from './views/map.tsx';
import { MaterialView } from './views/material.tsx';
import { PageView } from './views/page.tsx';
import { Panel } from './views/panel.tsx';
import { Repos } from './views/repos.tsx';
import { Screens } from './views/screens.tsx';
import { Start } from './views/start.tsx';

export function App() {
  const route = useRoute();
  const main = useRef<HTMLElement>(null);
  const [menu, setMenu] = useState(false);
  const [searching, setSearching] = useState(false);
  const page = pages.get(route.id);
  const place = route.view === 'pagina' ? (page ? homeOf(page) : 'mapa') : route.view;
  const drawer = drawerFor(route);
  const covered = useMedia('(max-width: 78rem)') && drawer !== undefined;

  // Selecting something inside a view is not a new page, so it neither scrolls nor moves the focus.
  const address = page ? page.id : route.view;
  const arrived = useRef<string>(undefined);
  useEffect(() => {
    const first = arrived.current === undefined;
    document.title = `${page?.title ?? nameOf(route.view) ?? 'Mapa'} | ${atlas.name}`;
    if (arrived.current === address) return;
    arrived.current = address;
    if (first) return;
    setMenu(false);
    main.current?.focus({ preventScroll: true });
    // A new page starts at the top, unless its address names a part of it.
    const { secao, pergunta } = route.query;
    const height = savedScroll() ?? (secao || pergunta ? undefined : 0);
    if (height !== undefined) scrollTo(0, height);
  }, [route, address, page]);

  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'k' || !(event.ctrlKey || event.metaKey)) return;
      event.preventDefault();
      setSearching(true);
    };
    addEventListener('keydown', shortcut);
    return () => removeEventListener('keydown', shortcut);
  }, []);

  return (
    <div className="app">
      <button type="button" className="skip button button-main" onClick={() => main.current?.focus()}>
        Ir para o conteúdo
      </button>
      <header className="sign" data-open={menu || undefined} inert={covered}>
        <a className="product" href={formatRoute('mapa')}>
          {atlas.name}
        </a>
        <button
          type="button"
          className="find"
          aria-keyshortcuts="Control+K"
          onClick={() => setSearching(true)}
        >
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M13 13l5 5M14.5 8a6.5 6.5 0 11-13 0 6.5 6.5 0 0113 0z" />
          </svg>
          <span>Buscar</span>
          <kbd>Ctrl K</kbd>
        </button>
        <button
          type="button"
          className="menu"
          aria-expanded={menu}
          aria-controls="destinos"
          onClick={() => setMenu(!menu)}
        >
          {menu ? 'Fechar' : 'Menu'}
        </button>
        <div className="sign-body" id="destinos">
          <nav aria-label="Principal">
            <ul>
              {DESTINATIONS.map(([view, name]) => (
                <li key={view}>
                  <a href={formatRoute(view)} aria-current={place === view ? 'page' : undefined}>
                    <span>{name}</span>
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <ThemeSwitch />
          <p className="read-at">
            Código lido em{' '}
            {new Date(atlas.generatedAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
          </p>
        </div>
      </header>
      <main ref={main} tabIndex={-1} inert={covered} data-view={page ? 'pagina' : route.view}>
        {show(route)}
      </main>
      {drawer && (
        <Drawer
          key="drawer"
          title={drawer.title}
          id={drawer.key}
          close={drawer.close}
          arrived={arrived.current === undefined}
        >
          {drawer.body}
        </Drawer>
      )}
      {searching && <Search onClose={() => setSearching(false)} />}
    </div>
  );
}

function show(route: Route): ReactNode {
  switch (route.view) {
    case 'mapa':
      return <MapView route={route} />;
    case 'comece':
      return <Start route={route} />;
    case 'telas':
      return route.id ? <PageView key={route.id} route={route} /> : <Screens />;
    case 'contratos':
      return <Contracts route={route} />;
    case 'repositorios':
      return route.id ? <PageView key={route.id} route={route} /> : <Repos />;
    case 'acervo':
      return <MaterialView />;
    case 'laboratorio':
      return <Lab route={route} />;
    case 'painel':
      return <Panel />;
    case 'pagina':
      return <PageView key={route.id} route={route} />;
  }
}

const THEMES: [Theme, string][] = [
  ['system', 'Sistema'],
  ['light', 'Claro'],
  ['dark', 'Escuro'],
];

function ThemeSwitch() {
  const [theme, setTheme] = useTheme();
  return (
    <fieldset className="switch">
      <legend className="visually-hidden">Cores da tela</legend>
      {THEMES.map(([value, name]) => (
        <label key={value}>
          <input type="radio" name="tema" checked={theme === value} onChange={() => setTheme(value)} />
          <span>{name}</span>
        </label>
      ))}
    </fieldset>
  );
}

export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (listener) => {
      const media = matchMedia(query);
      media.addEventListener('change', listener);
      return () => media.removeEventListener('change', listener);
    },
    () => matchMedia(query).matches,
  );
}
