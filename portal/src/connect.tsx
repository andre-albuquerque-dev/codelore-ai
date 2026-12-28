import { StrictMode, useCallback, useEffect, useState, type FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import type { AppState } from '../../src/model.ts';
import './styles/tokens.css';
import './styles/base.css';
import './styles/parts.css';
import './styles/connect.css';
import './styles/touch.css';

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function Connect() {
  const [state, setState] = useState<AppState>();
  const [name, setName] = useState('');
  const [sources, setSources] = useState('');
  const [refused, setRefused] = useState('');

  const ask = useCallback(async (path: string, body?: object) => {
    try {
      const response = await fetch(
        path,
        body && {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        },
      );
      const answer = await response.json();
      if (!response.ok) return void setRefused(answer.error);
      setState(answer);
      setRefused('');
      return true;
    } catch {
      setRefused('CodeLore is closed. Start it again in the terminal with: npm start');
    }
  }, []);

  useEffect(() => void ask('/state'), [ask]);
  const busy = state?.busy;
  useEffect(() => {
    if (!busy) return;
    const timer = setInterval(() => ask('/state'), 1000);
    return () => clearInterval(timer);
  }, [busy, ask]);

  if (!state) return <main className="connect">{refused && <Problem text={refused} />}</main>;
  const { repos, found, problems, steps } = state;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (await ask('/connect', { sources, name })) setSources('');
  }

  return (
    <main className="connect">
      <header>
        <p className="brand">CodeLore</p>
        <h1>{repos.length ? state.name : 'Which repositories should CodeLore read?'}</h1>
        {!repos.length && (
          <p className="lead">
            Paste their addresses. CodeLore downloads them, finds how they connect and builds the
            documentation.
          </p>
        )}
      </header>

      <div role="status" className="connect-status">
        {busy ? (
          <>
            <p className="working">{busy}…</p>
            <ul className="plain-list">
              {steps.map(({ source, step }) => (
                <li key={source}>
                  {step}: <code>{source}</code>
                </li>
              ))}
            </ul>
          </>
        ) : (
          found && (
            <>
              <p>
                Found {count(found.contracts, 'connection', 'connections')},{' '}
                {count(found.screens, 'screen', 'screens')} and {count(found.defects, 'defect', 'defects')} to
                simulate in {count(found.repos, 'repository', 'repositories')}. Read on{' '}
                {new Date(found.at).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}.
              </p>
              <div className="actions">
                <a className="button button-main" href="/documentation" target="_blank" rel="noreferrer">
                  Open the documentation
                </a>
                <button className="button" type="button" onClick={() => ask('/update', {})}>
                  Get new commits
                </button>
              </div>
            </>
          )
        )}
      </div>

      {[refused, state.error].map((text) => text && <Problem key={text} text={text} />)}
      {problems.map(({ source, problem }) => (
        <Problem key={source} text={problem!} source={source} />
      ))}

      <form onSubmit={submit}>
        {!repos.length && (
          <label className="field">
            Product name
            <input type="text" value={name} onChange={(event) => setName(event.target.value)} required />
          </label>
        )}
        <label className="field">
          {repos.length ? 'Add repositories' : 'Repository addresses'}
          <span className="quiet" id="sources-help">
            One per line. GitHub, GitHub Enterprise, GitLab, Bitbucket or Azure DevOps. A folder on this
            machine also works.
          </span>
          <textarea
            rows={repos.length ? 3 : 6}
            value={sources}
            onChange={(event) => setSources(event.target.value)}
            placeholder={'https://github.com/owner/name\nC:\\projects\\name'}
            aria-describedby="sources-help"
            spellCheck={false}
            required
          />
        </label>
        <button className={`button ${found ? '' : 'button-main'}`} disabled={!!busy}>
          {repos.length ? 'Add and read' : 'Read the repositories'}
        </button>
        <p className="quiet">
          Private repositories use the Git sign-in this machine already has. The code stays here: no AI and no
          other service receives it in this step.
        </p>
      </form>

      {repos.length > 0 && (
        <section aria-labelledby="repos">
          <h2 id="repos">{count(repos.length, 'repository', 'repositories')}</h2>
          <ul className="connected">
            {repos.map(({ path, name: title, url }) => (
              <li key={path}>
                <div>
                  <strong>{title}</strong>
                  <code>{url ?? path}</code>
                </div>
                {repos.length > 1 && (
                  <button
                    className="button button-small"
                    type="button"
                    disabled={!!busy}
                    aria-label={`Remove ${title}`}
                    onClick={() => ask('/remove', { path })}
                  >
                    Remove
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {found && (
        <section aria-labelledby="next">
          <h2 id="next">Write the explanations</h2>
          <p>
            The map, the setup and the defects come straight from the code. For the pages that explain each
            part, open this folder in the AI assistant your company approved and ask: “document the product”.
          </p>
          <code>{state.folder}</code>
        </section>
      )}
    </main>
  );
}

const Problem = ({ text, source }: { text: string; source?: string }) => (
  <p role="alert" className="note problem">
    {source && <code>{source}</code>}
    {text}
  </p>
);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Connect />
  </StrictMode>,
);
