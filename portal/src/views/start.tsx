import type { ReactNode } from 'react';
import type { Journey } from '../../../src/model.ts';
import { libraryOf } from '../../../src/pages/blocks.ts';
import { count, listed, slug } from '../../../src/text.ts';
import { atlas, factsOf, named, pages, repos, screens, titleOf } from '../data.ts';
import { go } from '../location.ts';
import { renderText } from '../markdown.ts';
import { formatRoute, type Route } from '../route.ts';
import { commandsFor, prepare, type Need } from '../start.ts';
import { useTicks } from '../stored.ts';
import { FindingList } from '../ui/drawer.tsx';
import { Cite, Command, Empty, pageLink, RepoLink, Snippet } from '../ui/parts.tsx';
import { Strip } from '../ui/strip.tsx';
import { VERB } from '../words.ts';

const FEW = 8;

export function Start({ route }: { route: Route }) {
  const journey = screens.find((screen) => screen.id === route.query.tela);
  const running = atlas.repos.filter((repo) => repo.role !== 'library').length;
  return (
    <div className="column">
      <header>
        <h1>Comece aqui</h1>
        <p className="lead">
          Você não precisa rodar {running > 1 ? `os ${running} projetos` : 'tudo'}. Escolha uma tela e prepare
          só o que ela usa.
        </p>
      </header>
      <section>
        <h2 id="escolha">Em que tela você vai trabalhar?</h2>
        {screens.length ? (
          <Choice journey={journey} />
        ) : (
          <Empty>Nenhuma tela foi encontrada no código.</Empty>
        )}
      </section>
      {journey && <Plan key={journey.id} journey={journey} />}
      <Reading title="Para entender o produto" section="start" />
      <Reading title="Para o dia a dia" section="operation" />
    </div>
  );
}

function Choice({ journey }: { journey?: Journey }) {
  if (screens.length > FEW)
    return (
      <select
        aria-labelledby="escolha"
        value={journey?.id ?? ''}
        onChange={(event) => go(formatRoute('comece', '', { tela: event.target.value }))}
      >
        <option value="">Escolha uma tela</option>
        {screens.map((screen) => (
          <option key={screen.id} value={screen.id}>
            {screen.title}
          </option>
        ))}
      </select>
    );
  return (
    <ul className="choices">
      {screens.map((screen) => (
        <li key={screen.id}>
          <a
            href={formatRoute('comece', '', { tela: screen.id })}
            aria-current={screen.id === journey?.id || undefined}
          >
            {screen.title}
          </a>
        </li>
      ))}
    </ul>
  );
}

function Plan({ journey }: { journey: Journey }) {
  const { needs, between, tools, variables, traps } = prepare(atlas, journey);
  const [done, toggle] = useTicks(`preparo ${journey.id}`);
  const host = journey.steps[0]?.repo;
  const port = needs.find((need) => need.repo === host)?.port;
  const byTool = [...Map.groupBy(tools, (tool) => tool.name)];
  const steps = [...byTool.map(([name]) => name), ...needs.map((need) => need.repo), 'abrir'];
  const step = (id: string, title: ReactNode, body: ReactNode) => (
    <li key={id} data-done={done.has(id) || undefined}>
      <label>
        <input type="checkbox" checked={done.has(id)} onChange={() => toggle(id)} />
        <span>
          <span className="visually-hidden">Feito: </span>
          {title}
        </span>
      </label>
      <div>{body}</div>
    </li>
  );
  return (
    <>
      <section>
        <h2>Passos para abrir “{journey.title}”</h2>
        {needs.length > 1 && (
          <Strip journey={{ ...journey, repos: needs.map((need) => need.repo), contracts: between }} />
        )}
        <p aria-live="polite">
          {steps.filter((id) => done.has(id)).length} de {count(steps.length, 'passo feito', 'passos feitos')}
          . O que você marca fica guardado neste navegador.
        </p>
        <ol className="steps">
          {byTool.map(([name, versions]) =>
            step(
              name,
              <>
                Instale {name} {versions.length === 1 && <code>{versions[0]!.version}</code>}
              </>,
              versions.length === 1 ? (
                <p className="quiet">Pedido por {listed(versions[0]!.repos.map(titleOf))}.</p>
              ) : (
                <>
                  <ul className="plain-list">
                    {versions.map(({ version, repos: askers }) => (
                      <li key={version}>
                        <code>{version}</code> para {listed(askers.map(titleOf))}
                      </li>
                    ))}
                  </ul>
                  <p className="quiet">
                    As versões são diferentes. Use um gerenciador de versões para alternar.
                  </p>
                </>
              ),
            ),
          )}
          {needs.map((need) =>
            step(
              need.repo,
              <>
                Rode {titleOf(need.repo)} {named(repos.get(need.repo)!) && <code>{need.repo}</code>}
              </>,
              <NeedStep
                need={need}
                host={need.repo === host}
                names={variables.filter((v) => v.repo === need.repo)}
              />,
            ),
          )}
          {step(
            'abrir',
            `Abra “${journey.title}”`,
            port ? (
              <>
                <Command>{`http://localhost:${port}${journey.route}`}</Command>
                {journey.route.includes(':') && (
                  <p className="quiet">
                    Troque as partes que começam com dois pontos por um valor que exista.
                  </p>
                )}
              </>
            ) : (
              <p className="quiet">
                O código não informa o endereço de {titleOf(host ?? '')}. Veja no terminal.
              </p>
            ),
          )}
        </ol>
      </section>
      <section>
        <h2>Onde as pessoas travam</h2>
        {traps.length ? (
          <FindingList findings={traps} />
        ) : (
          <Empty>Nada conhecido atrapalha o preparo desta tela.</Empty>
        )}
        <p className="quiet">
          Os problemas do produto em si estão no{' '}
          <a href={formatRoute('painel', '', { secao: 'problemas' })}>Painel</a>.
        </p>
      </section>
    </>
  );
}

function NeedStep({
  need,
  host,
  names,
}: {
  need: Need;
  host: boolean;
  names: ReturnType<typeof factsOf<'env'>>;
}) {
  const commands = commandsFor(repos.get(need.repo)!, need);
  const because = need.because.slice(0, 3);
  const written = factsOf(need.repo, 'doc').find((fact) => fact.data.sections?.setup);
  const document = written && libraryOf(atlas, need.repo, written.name);
  return (
    <>
      <p>
        {host
          ? 'É quem monta a tela.'
          : because.map((contract, i) => (
              <span key={contract.id}>
                {i > 0 && (i === because.length - 1 ? ' e ' : ', ')}
                <RepoLink id={contract.from} /> {VERB[contract.kind].toLowerCase()}{' '}
                <code>{contract.name}</code>
              </span>
            ))}
        {!host && because.length > 0 && '.'}
      </p>
      {commands ? (
        <Snippet title="No terminal" code={commands} />
      ) : (
        <p>Nenhum comando para iniciar foi encontrado no código. Pergunte a quem cuida dele.</p>
      )}
      <p className="quiet">
        {need.port ? (
          <>
            Fica em <code>http://localhost:{need.port}</code>.
          </>
        ) : (
          'O código não informa o endereço.'
        )}
        {need.elsewhere &&
          ' Nada no código mostra a tela buscando este módulo na sua máquina. Confira se ela usa a sua versão ou a publicada.'}
        {document && (
          <>
            {' '}
            O time explica em{' '}
            <a href={pageLink(document.id, { secao: slug(written.data.sections!.setup!.title) })}>
              {written.name}
            </a>
            .
          </>
        )}
      </p>
      {names.length > 0 && (
        <ul className="plain-list">
          {names.map((fact) => (
            <li key={fact.id}>
              Variável <code>{fact.name}</code>
              <Cite id={fact.id} />{' '}
              <span className="quiet">
                {fact.data.documented
                  ? 'explicada nos arquivos do projeto'
                  : 'sem explicação em nenhum arquivo'}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Reading({ title, section }: { title: string; section: string }) {
  const list = [...pages.values()].filter((page) => page.section === section);
  if (!list.length) return null;
  return (
    <section>
      <h2>{title}</h2>
      <ul className="reading-list">
        {list.map((page) => (
          <li key={page.id}>
            <a href={pageLink(page.id)}>{page.title}</a>
            <p>{renderText(page.summary)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
