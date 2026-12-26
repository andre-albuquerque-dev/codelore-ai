// Builds the four frontends once and serves the whole demo from this single process.
import { rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { rspack } from '@rspack/core';
import express from 'express';

const root = path.dirname(fileURLToPath(import.meta.url));
const ecosystem = path.join(root, 'ecosystem');
const out = path.join(root, 'out');

const FRONTENDS = [
  { repo: 'aurora-shell', port: 3000 },
  { repo: 'aurora-catalog', port: 3001 },
  { repo: 'aurora-cart', port: 3002 },
  // The port the shell expects. The repository itself says 3002 (planted flaw).
  { repo: 'aurora-account', port: 3003 },
];
const API_PORT = 4000;

async function build(repo) {
  const context = path.join(ecosystem, repo);
  const { default: config } = await import(pathToFileURL(path.join(context, 'rspack.config.mjs')).href);
  const compiler = rspack({
    ...config,
    context,
    mode: 'development',
    devtool: false,
    output: { ...config.output, path: path.join(out, repo), clean: true },
    resolve: {
      ...config.resolve,
      // In a real setup @aurora/ui comes from a package registry.
      alias: { '@aurora/ui': path.join(ecosystem, 'aurora-ui', 'src', 'index.ts') },
    },
    plugins: config.plugins.map((plugin) =>
      plugin instanceof rspack.HtmlRspackPlugin
        ? new rspack.HtmlRspackPlugin({ template: path.join(context, 'public', 'index.html') })
        : plugin,
    ),
  });

  await new Promise((resolve, reject) => {
    compiler.run((error, stats) => {
      const failure = error ?? (stats.hasErrors() ? new Error(stats.toString('errors-only')) : null);
      compiler.close(() => (failure ? reject(failure) : resolve()));
    });
  });
}

function listen(app, port) {
  return new Promise((resolve, reject) => {
    const server = app.listen(port, '127.0.0.1', (error) => (error ? reject(error) : resolve(server)));
  });
}

function staticSite(repo) {
  const directory = path.join(out, repo);
  const app = express();
  app.use((_request, response, next) => {
    response.set({ 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' });
    next();
  });
  app.use(express.static(directory));
  if (repo === 'aurora-shell') {
    app.get('/{*path}', (_request, response) => response.sendFile('index.html', { root: directory }));
  }
  return app;
}

await rm(out, { recursive: true, force: true });
for (const { repo } of FRONTENDS) {
  console.log(`construindo ${repo}…`);
  await build(repo);
}

const { createApp } = await import(pathToFileURL(path.join(ecosystem, 'aurora-api', 'src', 'app.ts')).href);
const servers = [await listen(createApp(), API_PORT)];
for (const { repo, port } of FRONTENDS) servers.push(await listen(staticSite(repo), port));

console.log('Loja Aurora pronta em http://localhost:3000  (Ctrl+C para encerrar)');

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    for (const server of servers) {
      server.close();
      server.closeAllConnections();
    }
  });
}
