import type { Evidence, Fact, FactKind } from '../../../src/model.ts';
import { materials, repos, titleOf } from '../data.ts';
import { whereIs } from '../../../src/text.ts';
import { sourceLink } from '../report.ts';
import { pageLink, Scroll } from './parts.tsx';

const FACT_TEXT: Record<FactKind, string> = {
  command: 'Command',
  runtime: 'Required version',
  dependency: 'Dependency',
  use: 'Shared part',
  target: 'Address used in development',
  port: 'Port',
  container: 'Name across repositories',
  expose: 'Published module',
  remote: 'Module it depends on',
  mount: 'Mounted microfrontend',
  import: 'Module load',
  shared: 'Shared library',
  route: 'Screen address',
  call: 'API call',
  endpoint: 'API endpoint',
  publish: 'Published event',
  subscribe: 'Received event',
  storage: 'Browser storage',
  env: 'Environment variable',
  flag: 'Optional feature',
  test: 'Test',
  testid: 'Test element',
  pipeline: 'Release pipeline',
  owner: 'Owners',
  doc: 'Document',
  secret: 'Exposed credential',
  source: 'Code excerpt',
};

export function kindOf({ kind, evidence: [proof] }: Fact): string {
  if (!proof?.place) return FACT_TEXT[kind];
  return materials.get(proof.file)?.kind === 'meeting' ? 'What was said' : 'Document excerpt';
}

/** The literal lines behind a statement, and the way to them in the repository. */
export function Proof({ fact, limit = Infinity }: { fact: Fact; limit?: number }) {
  return (
    <>
      {fact.evidence.slice(0, limit).map((proof) => (
        <Quote key={`${proof.file}:${proof.line}`} repo={fact.repo} proof={proof} />
      ))}
    </>
  );
}

function Quote({ repo, proof }: { repo: string; proof: Evidence }) {
  if (proof.place) return <Said proof={proof} />;
  const link = sourceLink(repos.get(repo), proof);
  const where = <code>{whereIs(proof)}</code>;
  return (
    <figure className="quote">
      <figcaption>
        <span>{titleOf(repo)}</span>
        {link ? (
          <a
            href={link}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open ${whereIs(proof)} in the repository`}
          >
            {where}
          </a>
        ) : (
          where
        )}
      </figcaption>
      <Scroll as="pre" label={`Lines of ${whereIs(proof)}`}>
        <code>
          {proof.quote.split('\n').map((line, i) => (
            <span key={i} data-line={proof.line + i}>
              {line}
              {'\n'}
            </span>
          ))}
        </code>
      </Scroll>
    </figure>
  );
}

/** Words of people, and not code: they flow with the width, and the number of the line says nothing. */
function Said({ proof }: { proof: Evidence }) {
  const from = materials.get(proof.file);
  return (
    <figure className="quote">
      <figcaption>{from ? <a href={pageLink(from.page)}>{proof.place}</a> : proof.place}</figcaption>
      <blockquote>{proof.quote.trim()}</blockquote>
    </figure>
  );
}
