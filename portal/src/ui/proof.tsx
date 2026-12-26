import type { Evidence, Fact, FactKind } from '../../../src/model.ts';
import { materials, repos, titleOf } from '../data.ts';
import { whereIs } from '../../../src/text.ts';
import { sourceLink } from '../report.ts';
import { pageLink, Scroll } from './parts.tsx';

const FACT_TEXT: Record<FactKind, string> = {
  command: 'Comando',
  runtime: 'Versão exigida',
  dependency: 'Dependência',
  use: 'Parte compartilhada',
  port: 'Porta',
  container: 'Nome entre os repositórios',
  expose: 'Módulo publicado',
  remote: 'Módulo de que depende',
  mount: 'Microfrontend montado',
  import: 'Carregamento de módulo',
  shared: 'Biblioteca compartilhada',
  route: 'Endereço de tela',
  call: 'Chamada de API',
  endpoint: 'Endereço de API',
  publish: 'Aviso publicado',
  subscribe: 'Aviso escutado',
  storage: 'Dado no navegador',
  env: 'Variável de ambiente',
  flag: 'Funcionalidade opcional',
  test: 'Teste',
  testid: 'Elemento de teste',
  pipeline: 'Esteira de publicação',
  owner: 'Responsáveis',
  doc: 'Documento',
  secret: 'Credencial exposta',
  source: 'Trecho do código',
};

export function kindOf({ kind, evidence: [proof] }: Fact): string {
  if (!proof?.place) return FACT_TEXT[kind];
  return materials.get(proof.file)?.kind === 'meeting' ? 'O que foi dito' : 'Trecho do documento';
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
            aria-label={`Abrir ${whereIs(proof)} no repositório`}
          >
            {where}
          </a>
        ) : (
          where
        )}
      </figcaption>
      <Scroll as="pre" label={`Linhas de ${whereIs(proof)}`}>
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
