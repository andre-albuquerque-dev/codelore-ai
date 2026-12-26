import type { Evidence, Fact, FactKind } from '../../../src/model.ts';
import { repos, titleOf } from '../data.ts';
import { place, sourceLink } from '../report.ts';
import { Scroll } from './parts.tsx';

export const FACT_TEXT: Record<FactKind, string> = {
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
  const link = sourceLink(repos.get(repo), proof);
  const where = <code>{place(proof)}</code>;
  return (
    <figure className="quote">
      <figcaption>
        <span>{titleOf(repo)}</span>
        {link ? (
          <a
            href={link}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Abrir ${place(proof)} no repositório`}
          >
            {where}
          </a>
        ) : (
          where
        )}
      </figcaption>
      <Scroll as="pre" label={`Linhas de ${place(proof)}`}>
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
