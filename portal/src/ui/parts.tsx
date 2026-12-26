import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type ReactNode,
  type RefObject,
} from 'react';
import { atlas, contracts, facts, named, pages, repos, titleOf } from '../data.ts';
import { addressOf } from '../links.ts';
import { useRoute, withQuery } from '../location.ts';
import { formatRoute, type Query } from '../route.ts';
import { CONTRACT_TEXT } from '../../../src/pages/blocks.ts';
import { whereIs } from '../../../src/text.ts';
import { LineMark } from './marks.tsx';

/** What the drawer can show. Only one at a time, so opening one closes the other. */
export type Detail = 'fato' | 'problema' | 'repo' | 'contrato';
const CLOSED: Query = { fato: undefined, problema: undefined, repo: undefined, contrato: undefined };
export const closeDetail = () => withQuery(CLOSED);

export function DetailLink({
  open,
  id,
  className,
  label,
  children,
}: {
  open: Detail;
  id: string;
  className?: string;
  label?: string;
  children: ReactNode;
}) {
  const route = useRoute();
  return (
    <a
      className={className}
      href={formatRoute(route.view, route.id, { ...route.query, ...CLOSED, [open]: id })}
      aria-current={route.query[open] === id || undefined}
      aria-label={label}
      data-detail=""
    >
      {children}
    </a>
  );
}

/** Discreet marker that opens the proof of what was just said. In running text it is a number, like a footnote. */
export function Cite({ id, number }: { id: string; number?: number }) {
  const fact = facts.get(id);
  if (!fact) return null;
  const [proof] = fact.evidence;
  return (
    <DetailLink
      open="fato"
      id={id}
      className={number ? 'cite cite-number' : 'cite'}
      label={`Ver a prova${number ? ` ${number}` : ''} em ${proof ? whereIs(proof) : fact.repo}`}
    >
      {number ?? (
        <svg viewBox="0 0 12 12" aria-hidden="true">
          <path d="M4.5 1.5L1 6l3.5 4.5M7.5 1.5L11 6l-3.5 4.5" />
        </svg>
      )}
    </DetailLink>
  );
}

export const pageLink = (id: string, query?: Query) =>
  addressOf(pages.get(id) ?? { id, section: 'start' }, query);

export function RepoLink({ id, children }: { id: string; children?: ReactNode }) {
  const page = `repo-${id}`;
  return pages.has(page) ? <a href={pageLink(page)}>{children ?? titleOf(id)}</a> : (children ?? titleOf(id));
}

/** Name people use and, when it is different, the folder name programmers use. */
export function RepoName({ id }: { id: string }) {
  const repo = repos.get(id);
  return (
    <span className="repo-name">
      <strong>{titleOf(id)}</strong>
      {repo && named(repo) && <code>{id}</code>}
    </span>
  );
}

export function ContractLink({ id }: { id: string }) {
  const contract = contracts.get(id);
  if (!contract) return null;
  return (
    <a className="contract-link" href={formatRoute('contratos', id)}>
      <LineMark kind={contract.kind} />
      <span>
        {CONTRACT_TEXT[contract.kind]} <code>{contract.name}</code>
      </span>
    </a>
  );
}

export function CopyButton({ text, label = 'Copiar' }: { text: string; label?: string }) {
  const [state, setState] = useState<'idle' | 'done' | 'failed'>('idle');
  useEffect(() => {
    if (state === 'idle') return;
    const timer = setTimeout(() => setState('idle'), 2500);
    return () => clearTimeout(timer);
  }, [state]);
  return (
    <button
      type="button"
      className="button button-small"
      onClick={async () => setState((await copy(text)) ? 'done' : 'failed')}
    >
      <span aria-live="polite">{{ idle: label, done: 'Copiado', failed: 'Copie com Ctrl+C' }[state]}</span>
    </button>
  );
}

/** Pages served without https have no clipboard API, so there is an older way in reserve. */
async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.className = 'visually-hidden';
    const holder = document.querySelector('dialog[open]') ?? document.body;
    holder.append(area);
    const focused = document.activeElement;
    area.select();
    const copied = document.execCommand('copy');
    area.remove();
    if (focused instanceof HTMLElement) focused.focus();
    return copied;
  }
}

/** Code to take away: the text, its name and a button. */
export function Snippet({ title, code, wrap }: { title: string; code: string; wrap?: boolean }) {
  return (
    <figure className="snippet">
      <figcaption>
        {title} <CopyButton text={code} />
      </figcaption>
      <Scroll as="pre" label={title} data-wrap={wrap || undefined}>
        <code>{code}</code>
      </Scroll>
    </figure>
  );
}

/** One command to type in a terminal. */
export const Command = ({ children }: { children: string }) => (
  <span className="command">
    <code>{children}</code>
    <CopyButton text={children} />
  </span>
);

/** Something that may be wider than its place. It is a stop for the keyboard only when there is more to see. */
export function Scroll({
  as: Tag = 'div',
  label,
  children,
  ...rest
}: { as?: 'div' | 'pre'; label: string; children: ReactNode } & HTMLAttributes<HTMLElement>) {
  const area = useRef<HTMLElement>(null);
  const [wide, setWide] = useState(false);
  useLayoutEffect(() => {
    const element = area.current!;
    const observer = new ResizeObserver(() => setWide(element.scrollWidth > element.clientWidth + 1));
    observer.observe(element);
    for (const child of element.children) observer.observe(child);
    return () => observer.disconnect();
  }, []);
  return (
    <Tag
      ref={area as RefObject<HTMLDivElement & HTMLPreElement>}
      className={Tag === 'div' ? 'scroll' : undefined}
      {...rest}
      {...(wide && { tabIndex: 0, role: 'group', 'aria-label': label })}
    >
      {children}
    </Tag>
  );
}

export const Empty = ({ children }: { children: ReactNode }) => <p className="empty">{children}</p>;

/**
 * Long lists start short. Nothing is hidden: the count says how much there is, and a button brings more. A new list
 * starts over, so the caller keeps the same one between renders.
 */
export function useChunks<T>(items: T[], size: number, step = size): [T[], ReactNode] {
  const [shown, setShown] = useState(size);
  const first = useRef(items);
  if (first.current !== items) {
    first.current = items;
    if (shown !== size) setShown(size);
  }
  const rest = items.length - shown;
  return [
    items.slice(0, shown),
    rest > 0 && (
      <p className="more">
        Mostrando {shown} de {items.length}.{' '}
        <button type="button" className="button" onClick={() => setShown(shown + step)}>
          Mostrar mais {Math.min(step, rest)}
        </button>
      </p>
    ),
  ];
}

export const productName = atlas.name;
