import { spawn } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { basename, resolve } from 'node:path';
import type { AddressInfo } from 'node:net';
import { buildAtlas } from './atlas.ts';
import { connect, disconnect } from './connect.ts';
import type { AppState, Atlas, Connected } from './model.ts';
import { buildPortal, connectScreen } from './portal.ts';
import { UserError } from './user-error.ts';
import { Workspace } from './workspace.ts';

const PORT = 4747;

/** Serves the screen where people choose the repositories. Only this machine can reach it. */
export async function startApp(root: string, { open = false, port = PORT } = {}) {
  mkdirSync(root, { recursive: true });
  const screen = await connectScreen();
  const app = createApp(root);
  const server = createServer((request, response) => {
    answer(app, screen, request, response).catch((error: unknown) => {
      if (!(error instanceof UserError)) console.error(error);
      send(response, error instanceof UserError ? 400 : 500, {
        error: error instanceof UserError ? error.message : 'Something went wrong. See the terminal.',
      });
    });
  });
  const listen = (on: number) =>
    new Promise<void>((done, fail) => {
      server.once('error', fail);
      server.listen(on, '127.0.0.1', () => {
        server.off('error', fail);
        done();
      });
    });
  await listen(port).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== 'EADDRINUSE' && error.code !== 'EACCES') throw error;
    return listen(0);
  });
  const address = `http://localhost:${(server.address() as AddressInfo).port}`;
  if (open) openBrowser(address);
  return { address, close: () => server.close() };
}

type App = ReturnType<typeof createApp>;

function createApp(root: string) {
  const portal = resolve(root, 'portal', 'index.html');
  const steps = new Map<string, string>();
  let busy: string | null = null;
  let problems: Connected[] = [];
  let error: string | null = null;
  let found = lastFound();

  function workspace(): Workspace | undefined {
    return existsSync(resolve(root, 'codelore.yml')) ? new Workspace(root) : undefined;
  }

  function lastFound(): AppState['found'] {
    try {
      const atlas = workspace()?.readJson<Atlas>(resolve(root, '.codelore', 'atlas.json'));
      return atlas && existsSync(portal) ? summary(atlas) : null;
    } catch {
      return null;
    }
  }

  async function build() {
    const current = workspace();
    if (!current) return;
    busy = 'Reading the code';
    steps.clear();
    const atlas = await buildAtlas(current, ({ title }) => steps.set(title, 'Read'));
    busy = 'Building the documentation';
    current.write(current.cache('atlas.json'), JSON.stringify(atlas));
    await buildPortal(atlas, portal);
    found = summary(atlas);
  }

  return {
    portal,
    state(): AppState {
      let current: Workspace | undefined;
      let broken: string | null = null;
      try {
        current = workspace();
      } catch (problem) {
        if (!(problem instanceof UserError)) throw problem;
        broken = problem.message;
      }
      return {
        name: current?.config.name ?? '',
        folder: root,
        repos: (current?.config.repos ?? []).map(({ path, url, title, id }) => ({
          path,
          url,
          name: title ?? id ?? basename(path),
        })),
        steps: [...steps].map(([source, step]) => ({ source, step })),
        busy,
        problems,
        error: error ?? broken,
        found,
      };
    },
    /** Starts the work and returns at once. The screen follows it through `state`. */
    run(first: string, work: () => Promise<Connected[] | void>) {
      if (busy) throw new UserError('CodeLore is still working on the last request.');
      busy = first;
      problems = [];
      error = null;
      steps.clear();
      void (async () => {
        try {
          const results = (await work()) ?? [];
          problems = results.filter(({ problem }) => problem);
          if (!results.length || problems.length < results.length) await build();
        } catch (problem) {
          if (!(problem instanceof UserError)) console.error(problem);
          error = problem instanceof UserError ? problem.message : 'Something went wrong. See the terminal.';
        } finally {
          busy = null;
          steps.clear();
        }
      })();
    },
    connect: (sources: string[], name?: string) =>
      connect(root, sources, { name, onRepo: (source, step) => steps.set(source, step) }),
    disconnect: (path: string) => disconnect(root, path),
  };
}

const summary = ({ generatedAt, repos, contracts, journeys, recipes }: Atlas) => ({
  at: generatedAt,
  repos: repos.length,
  contracts: contracts.length,
  screens: journeys.length,
  defects: recipes.length,
});

async function answer(app: App, screen: string, request: IncomingMessage, response: ServerResponse) {
  // Another site open in the same browser could send requests here, also under a name that points to this machine.
  const { host = '', origin } = request.headers;
  if (!/^(localhost|127\.0\.0\.1):\d+$/.test(host) || (origin && origin !== `http://${host}`))
    return send(response, 403, { error: 'Open CodeLore at its own address.' });

  const { pathname } = new URL(request.url!, `http://${host}`);
  const route = `${request.method} ${pathname}`;
  if (route === 'GET /') return html(response).end(screen);
  if (route === 'GET /state') return send(response, 200, app.state());
  if (route === 'GET /documentation') {
    if (!existsSync(app.portal)) return html(response, 404).end('There is no documentation yet.');
    response.setHeader('content-length', statSync(app.portal).size);
    return void createReadStream(app.portal).pipe(html(response));
  }
  if (request.method !== 'POST') return send(response, 404, { error: 'Not found.' });
  if (!request.headers['content-type']?.startsWith('application/json'))
    return send(response, 415, { error: 'Send JSON.' });

  const body = await read(request);
  if (pathname === '/connect') {
    const sources = typeof body.sources === 'string' ? body.sources.split(/[\r\n]+/) : [];
    if (!sources.some((source) => source.trim())) throw new UserError('Paste at least one address.');
    const name = typeof body.name === 'string' ? body.name : undefined;
    app.run('Downloading the repositories', () => app.connect(sources, name));
  } else if (pathname === '/update') app.run('Looking for new commits', () => app.connect([]));
  else if (pathname === '/remove') {
    const { path } = body;
    if (typeof path !== 'string') throw new UserError('Say which repository.');
    app.run('Removing the repository', () => app.disconnect(path));
  } else return send(response, 404, { error: 'Not found.' });
  send(response, 202, app.state());
}

async function read(request: IncomingMessage): Promise<Record<string, unknown>> {
  let text = '';
  for await (const chunk of request.setEncoding('utf8')) {
    text += chunk;
    if (text.length > 1 << 20) throw new UserError('That is too much text.');
  }
  try {
    const body: unknown = JSON.parse(text);
    if (body && typeof body === 'object') return body as Record<string, unknown>;
  } catch {
    // Falls through to the same message.
  }
  throw new UserError('Send JSON.');
}

const html = (response: ServerResponse, status = 200) =>
  response.writeHead(status, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
const send = (response: ServerResponse, status: number, body: object) =>
  void response
    .writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' })
    .end(JSON.stringify(body));

/** If the browser does not open, the address is still in the terminal. */
function openBrowser(address: string) {
  const [program, ...args] =
    process.platform === 'win32'
      ? ['rundll32', 'url.dll,FileProtocolHandler', address]
      : [process.platform === 'darwin' ? 'open' : 'xdg-open', address];
  spawn(program!, args, { stdio: 'ignore', detached: true })
    .on('error', () => {})
    .unref();
}
