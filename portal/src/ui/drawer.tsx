import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import type { Contract, FactOf, Finding, Recipe } from '../../../src/model.ts';
import { QUESTION_TEXT } from '../../../src/coverage.ts';
import { libraryOf, startOrder } from '../../../src/pages/blocks.ts';
import { count, listed, slug } from '../../../src/text.ts';
import { atlas, contracts, facts, factsOf, findings, named, pages, repos, titleOf } from '../data.ts';
import { go } from '../location.ts';
import { renderText } from '../markdown.ts';
import { formatRoute, type Route } from '../route.ts';
import { KINDS } from '../map/layout.ts';
import { FAILURE_TEXT, resultOf, SEVERITY_TEXT, SIDES, TO_CONFIRM } from '../words.ts';
import { KindName, LineMark, Result, RoleName } from './marks.tsx';
import { closeDetail, Command, ContractLink, DetailLink, pageLink, RepoLink, useChunks } from './parts.tsx';
import { kindOf, Proof } from './proof.tsx';

/** The one place where proof appears, whatever the person clicked and wherever they were. */
export function drawerFor(
  route: Route,
): { key: string; title: string; close: string; body: ReactNode } | undefined {
  const { fact: factId, finding: findingId, repo, contract: contractId } = route.query;
  const close = closeDetail();
  const fact = facts.get(factId ?? '');
  if (fact) return { key: fact.id, title: kindOf(fact), close, body: <FactDetail id={fact.id} /> };
  const finding = findings.get(findingId ?? '');
  if (finding)
    return { key: finding.id, title: finding.title, close, body: <FindingDetail finding={finding} /> };
  if (repo && repos.has(repo))
    return { key: `repo ${repo}`, title: titleOf(repo), close, body: <RepoDetail id={repo} /> };
  const own = route.view === 'contracts' ? contracts.get(route.id) : undefined;
  const contract = contracts.get(contractId ?? '') ?? own;
  if (contract)
    return {
      key: contract.id,
      title: contract.name,
      close: own ? formatRoute('contracts', '', route.query) : close,
      body: <ContractDetail contract={contract} />,
    };
  return undefined;
}

export function Drawer({
  id,
  title,
  close,
  arrived,
  children,
}: {
  id: string;
  title: string;
  close: string;
  /** It came with the address, so nobody clicked and the focus stays where it is. */
  arrived: boolean;
  children: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const opener = useRef<Element | null>(null);
  const still = useRef(arrived);
  useEffect(() => {
    const drawer = heading.current!.closest('aside')!;
    if (!drawer.contains(document.activeElement)) opener.current = document.activeElement;
    if (!still.current) heading.current!.focus();
    still.current = false;
    drawer.scrollTo(0, 0);
  }, [id]);
  useEffect(
    () => () => {
      if (opener.current?.isConnected) (opener.current as HTMLElement).focus({ preventScroll: true });
    },
    [],
  );
  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.querySelector('dialog[open]')) go(close);
    };
    addEventListener('keydown', escape);
    return () => removeEventListener('keydown', escape);
  }, [close]);
  return (
    <aside className="drawer" aria-labelledby="drawer-title">
      <header>
        <h2 id="drawer-title" ref={heading} tabIndex={-1}>
          {title}
        </h2>
        <a className="button button-icon" href={close} aria-label="Close details">
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M4 4l12 12M16 4L4 16" />
          </svg>
        </a>
      </header>
      {children}
    </aside>
  );
}

function FactDetail({ id }: { id: string }) {
  const fact = facts.get(id)!;
  const used = atlas.contracts.filter((contract) => contract.facts.includes(id));
  return (
    <>
      {fact.kind !== 'source' && (
        <p>
          <code>{fact.name}</code>
        </p>
      )}
      {fact.kind === 'doc' && <DocumentAnswers fact={fact} />}
      <Proof fact={fact} />
      {used.length > 0 && (
        <section>
          <h3>Contracts that depend on these lines</h3>
          <ul className="plain-list">
            {used.slice(0, 12).map((contract) => (
              <li key={contract.id}>
                <ContractLink id={contract.id} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

/** Where each answer is, so nobody has to look for it in a long README. */
function DocumentAnswers({ fact }: { fact: FactOf<'doc'> }) {
  const page = libraryOf(atlas, fact.repo, fact.name)?.id;
  const { answers, sections } = fact.data;
  if (!page || !answers.length) return null;
  return (
    <section>
      <h3>What it answers</h3>
      <ul className="plain-list">
        {answers.map((question) => {
          const title = sections?.[question]?.title;
          return (
            <li key={question}>
              {QUESTION_TEXT[question]}{' '}
              <a href={pageLink(page, title ? { section: slug(title) } : {})}>
                {title || 'In the introduction'}
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function FindingDetail({ finding }: { finding: Finding }) {
  const proofs = finding.facts.flatMap((id) => facts.get(id) ?? []);
  return (
    <>
      <p>
        {SEVERITY_TEXT[finding.severity]} severity finding in{' '}
        {finding.repos.slice(0, 6).map((id, i) => (
          <span key={id}>
            {i > 0 && ', '}
            <RepoLink id={id} />
          </span>
        ))}
        {finding.repos.length > 6 && ` and ${finding.repos.length - 6} more`}.
      </p>
      <section>
        <h3>Why it matters</h3>
        <p>{finding.why}</p>
      </section>
      <section>
        <h3>How to fix it</h3>
        <p>{finding.fix}</p>
      </section>
      <section>
        <h3>Proof</h3>
        {proofs.length ? (
          proofs.slice(0, 6).map((fact) => <Proof key={fact.id} fact={fact} limit={2} />)
        ) : (
          <p>
            {/^knowledge/.test(finding.rule)
              ? 'It comes from the change history of the repository, added up and without names.'
              : 'There is no line to show for something missing: nothing was found in the repository.'}
          </p>
        )}
        {proofs.length > 6 && <p>Plus {proofs.length - 6} more excerpts.</p>}
      </section>
      {finding.contract && (
        <section>
          <h3>Affected contract</h3>
          <ContractLink id={finding.contract} />
        </section>
      )}
    </>
  );
}

export const recipesOf = (contract: Contract): Recipe[] =>
  atlas.recipes.filter(
    (recipe) =>
      recipe.contract === contract.id ||
      (contract.kind === 'module' && recipe.repos[0] === contract.from && recipe.repos[1] === contract.to),
  );

function ContractDetail({ contract }: { contract: Contract }) {
  const proofs = contract.facts.flatMap((id) => facts.get(id) ?? []);
  const pieces = proofs.filter((fact) => fact.kind === 'use');
  const [user, provider] = SIDES[contract.kind];
  const key =
    contract.kind === 'api' ? contract.name.replace(/^\S+ /, '').replace(/\/:.*$/, '') : contract.name;
  const tests = atlas.facts.filter(
    (fact) =>
      fact.kind === 'test' &&
      (fact.data.cases.some((name) => name.includes(key)) ||
        fact.evidence.some((e) => e.quote.includes(key))),
  );
  const ways = recipesOf(contract);
  const problems = atlas.findings.filter(
    (finding) =>
      finding.contract === contract.id ||
      (finding.rule !== 'contract-untested' && finding.facts.some((id) => contract.facts.includes(id))),
  );
  const crossed = atlas.journeys.filter((journey) => journey.contracts.includes(contract.id));
  return (
    <>
      <p>
        <KindName kind={contract.kind} />
      </p>
      {contract.certainty === 'candidate' && <p className="note">Link to confirm. {TO_CONFIRM}</p>}
      <section>
        <h3>
          {user}: <RepoLink id={contract.from} />
        </h3>
        {proofs
          .filter((fact) => fact.repo === contract.from && fact.kind !== 'use')
          .map((fact) => (
            <Proof key={fact.id} fact={fact} limit={3} />
          ))}
      </section>
      <section>
        <h3>
          {provider}: {contract.to ? <RepoLink id={contract.to} /> : 'outside this analysis'}
        </h3>
        {contract.to ? (
          proofs
            .filter((fact) => fact.repo === contract.to)
            .map((fact) => <Proof key={fact.id} fact={fact} limit={3} />)
        ) : (
          <p>No repository that was read is on this side. If one exists, include it in the next read.</p>
        )}
      </section>
      {pieces.length > 0 && (
        <section>
          <h3>Parts used</h3>
          <p>Changing a part affects everyone who uses it.</p>
          <ul className="piece-list">
            {pieces.map((fact) => (
              <li key={fact.id}>
                <DetailLink open="fact" id={fact.id}>
                  {fact.data.piece === '*' ? 'The whole package' : <code>{fact.data.piece}</code>}
                </DetailLink>
                <span className="quiet">{alsoUsed(fact)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {crossed.length > 0 && (
        <section>
          <h3>Screens that go through it</h3>
          <ul className="plain-list">
            {crossed.map((journey) => (
              <li key={journey.id}>
                <a href={formatRoute('map', '', { screen: journey.id })}>{journey.title}</a>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h3>Tests that mention this contract</h3>
        {contract.kind === 'package' ? (
          <p>Not applicable: the package is checked when the project is built.</p>
        ) : tests.length ? (
          <ul className="plain-list">
            {tests.map((fact) => (
              <li key={fact.id}>
                <DetailLink open="fact" id={fact.id}>
                  {titleOf(fact.repo)}, {fact.name}
                </DetailLink>
              </li>
            ))}
          </ul>
        ) : (
          <p>
            {contract.tested
              ? 'The name appears inside a test file, but not in the title of any test case.'
              : 'None. If either side changes, nobody is told.'}
          </p>
        )}
      </section>
      {ways.length > 0 && (
        <section>
          <h3>How it can fail</h3>
          <RecipeList recipes={ways} />
        </section>
      )}
      {problems.length > 0 && (
        <section>
          <h3>Findings</h3>
          <FindingList findings={problems} />
        </section>
      )}
    </>
  );
}

/** Everyone who uses the same piece, or the whole package it comes in. */
function alsoUsed({ repo, data }: FactOf<'use'>): string {
  const others = atlas.facts.filter(
    (fact): fact is FactOf<'use'> =>
      fact.kind === 'use' &&
      fact.repo !== repo &&
      fact.data.package === data.package &&
      (fact.data.piece === data.piece || fact.data.piece === '*'),
  );
  const names = [...new Set(others.map((fact) => titleOf(fact.repo)))];
  if (!names.length) return 'Only this repository uses it';
  return `Also used in ${names.length > 4 ? `${names.length} other repositories` : listed(names)}`;
}

export const RecipeList = ({ recipes }: { recipes: Recipe[] }) => (
  <ul className="result-list">
    {recipes.map((recipe) => (
      <li key={recipe.id}>
        <a href={formatRoute('lab', recipe.id)}>{recipe.title}</a>
        <Result {...resultOf(recipe)} />
        <span className="quiet">{FAILURE_TEXT[recipe.failure]}</span>
      </li>
    ))}
  </ul>
);

export const FindingList = ({ findings: list }: { findings: Finding[] }) => (
  <ul className="finding-list">
    {list.map((finding) => (
      <li key={finding.id} data-severity={finding.severity}>
        <span className="severity">{SEVERITY_TEXT[finding.severity]}</span>
        <DetailLink open="finding" id={finding.id}>
          {finding.title}
        </DetailLink>
      </li>
    ))}
  </ul>
);

/** Who is on the other side of the contracts of a repository, with the types of line between them. */
export function neighbours(id: string, side: 'from' | 'to') {
  const other = side === 'from' ? 'to' : 'from';
  const mine = atlas.contracts.filter((contract) => contract[side] === id && contract[other] !== id);
  return [...Map.groupBy(mine, (contract) => contract[other])]
    .map(([repo, list]) => ({
      repo,
      kinds: KINDS.filter((kind) => list.some((c) => c.kind === kind)),
      total: list.length,
    }))
    .sort((a, b) => b.total - a.total);
}

function RepoDetail({ id }: { id: string }) {
  const repo = repos.get(id)!;
  const start = startOrder(atlas).find((step) => step.repo === id);
  const versions = factsOf(id, 'runtime').map((fact) => `${fact.name} ${fact.data.version}`);
  const problems = atlas.findings.filter((finding) => finding.repos.includes(id));
  const users = useMemo(() => neighbours(id, 'to'), [id]);
  const used = useMemo(() => neighbours(id, 'from'), [id]);
  return (
    <>
      <p className="facts-line">
        {named(repo) && <code>{id}</code>}
        <RoleName role={repo.role} />
        {repo.team && <span>Team {repo.team}</span>}
      </p>
      <p>{repo.summary ? renderText(repo.summary) : 'Nobody has written what it is for yet.'}</p>
      <p className="actions">
        {pages.has(`repo-${id}`) && (
          <a className="button button-main" href={pageLink(`repo-${id}`)}>
            Open the page
          </a>
        )}
        <a className="button" href={formatRoute('map', '', { down: id })}>
          What if it goes down?
        </a>
      </p>
      <section>
        <h3>How do I run it?</h3>
        {repo.role === 'library' && !start && (
          <p>It is a library: you do not need to start it to open the screens.</p>
        )}
        {start ? (
          <>
            <Command>{start.command}</Command>
            <p>
              {start.port ? (
                <>
                  Opens at <code>http://localhost:{start.port}</code>.
                </>
              ) : (
                'The code does not give the address.'
              )}{' '}
              {versions.length > 0 && `Requires ${versions.join(', ')}.`}
            </p>
          </>
        ) : (
          repo.role !== 'library' && <p>No start command was found in the code.</p>
        )}
      </section>
      <Neighbours title="Who depends on it" none="No repository that was read depends on it." list={users} />
      <Neighbours title="What it depends on" none="No other repository that was read." list={used} />
      <p>
        <a href={formatRoute('contracts', '', { with: id })}>
          See{' '}
          {count(
            users.concat(used).reduce((sum, n) => sum + n.total, 0),
            'contract',
            'contracts',
          )}
        </a>
      </p>
      {problems.length > 0 && (
        <section>
          <h3>Main findings</h3>
          <FindingList findings={problems.slice(0, 5)} />
          {problems.length > 5 && <p>Plus {problems.length - 5} more on the repository page.</p>}
        </section>
      )}
    </>
  );
}

function Neighbours({
  title,
  none,
  list,
}: {
  title: string;
  none: string;
  list: ReturnType<typeof neighbours>;
}) {
  const [shown, more] = useChunks(list, 8, list.length);
  return (
    <section>
      <h3>{title}</h3>
      {list.length ? (
        <ul className="neighbours">
          {shown.map(({ repo, kinds }) => (
            <li key={repo ?? ''}>
              {repo ? (
                <a href={formatRoute('map', '', { repo })}>{titleOf(repo)}</a>
              ) : (
                'Services outside this analysis'
              )}
              <span>
                {kinds.map((kind) => (
                  <LineMark key={kind} kind={kind} named />
                ))}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p>{none}</p>
      )}
      {more}
    </section>
  );
}
