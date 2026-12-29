import { existsSync } from 'node:fs';
import { basename, join } from 'node:path';
import type { Node } from '@babel/types';
import { readRepo } from '../files.ts';
import { headInfo, isShallow, readHistory, type History } from '../git.ts';
import { shortHash } from '../hash.ts';
import type { Fact, Repo, RepoRole } from '../model.ts';
import { calleeName, isScript, keyOf, Project, property, walk, type Module } from './ast.ts';
import { Collector } from './collector.ts';
import { firstParagraph, scanDocs } from './docs.ts';
import { scanLanguages } from './languages.ts';
import { parseJson, scanManifest } from './manifest.ts';
import { CONFIG_FILE, scanSource, scanTemplates, TEST_FILE, type SourceScan } from './source.ts';

/** What a person may say about a repository that the code does not show. */
export interface RepoSource {
  root: string;
  /** Folder of the documentation itself, when it lives inside this repository. */
  skip?: string;
  id?: string;
  title?: string;
  summary?: string;
  role?: RepoRole;
  domain?: string;
  team?: string;
}

export interface ScannedRepo extends SourceScan {
  repo: Repo;
  /** What a person should know about how it was read. */
  note?: string;
  /** Everything that was read, by path, without secrets. Citations can only point here. */
  files: Map<string, string>;
  packageName?: string;
  /** Other names this repository answers to, told by a person. */
  provides: string[];
  facts: Fact[];
  places: Collector['places'];
  project: Project;
  history?: History;
  sourceFiles: string[];
  /** Text of the test files, to know which contracts some test mentions. */
  tests: string;
  /** Markdown the repository already has, shown as it is in the library. */
  documents: { file: string; text: string }[];
  /** Something here could load a `.env` file. `false` only when every file was read and none does. */
  loadsEnvFile: boolean;
}

/** They read `.env` on their own. */
const ENV_READER =
  /^(next|nuxt|vite|astro|gatsby|parcel|react-scripts|expo|nx|lerna|wrangler|firebase-functions|prisma|@prisma\/client|@vue\/cli-service|@rsbuild\/core|@nestjs\/config|@remix-run\/dev|@sveltejs\/kit)$/;
/** They mention `.env` without loading it: the example, documents, ignore lists and lock files. */
const ENV_BYSTANDER =
  /(^|\/)\.env(\.[\w-]+)*$|\.(md|mdx|markdown)$|ignore$|(^|\/)(package-lock\.json|npm-shrinkwrap\.json|pnpm-lock\.yaml|[\w-]+\.lock)$/i;
const ENV_LOADER = /dotenv|env-cmd|env[-_]?file|loadEnv|(^|[\s'"`/=(])\.env\b/im;

export async function scanRepo(source: RepoSource): Promise<ScannedRepo> {
  const [{ files, secrets, underGit }, history, head] = await Promise.all([
    readRepo(source.root, source.skip),
    readHistory(source.root),
    headInfo(source.root),
  ]);
  const id = source.id ?? basename(source.root);
  const facts = new Collector(id, files);
  const manifest = scanManifest(files, facts, source.root);
  const project = new Project(files, pathAliases(files));
  const found = scanSource(project, facts, manifest.dependencies, manifest.name ?? id);
  const other = scanLanguages(files, facts, (path) => existsSync(join(source.root, path)));
  scanTemplates(files, facts);
  scanPorts(project, files, facts);
  scanDocs(files, facts, history);
  // Test files are full of invented passwords, so only formats that are certainly credentials count there.
  for (const { path, line, level } of secrets)
    if (level === 'certain' || !TEST_FILE.test(path))
      facts.add('secret', `${path}:${line}`, { level }, path, line);

  const sourceFiles = [...files.keys()].filter(
    (path) => isScript(path) || /\.(css|scss|less|html|erb|java|cs|py|go|rb|php|kt)$/.test(path),
  );
  project.release();
  const readme = [...files].find(([path]) => /^readme\.(md|mdx|markdown)$/i.test(path))?.[1] ?? '';
  return {
    repo: {
      id,
      title: source.title ?? id,
      summary: source.summary ?? manifest.description ?? firstParagraph(readme),
      told: Boolean(source.summary),
      role: source.role ?? guessRole(facts, manifest.isPackage || other.isPackage),
      domain: source.domain,
      team: source.team,
      ...head,
      code: shortHash(
        sourceFiles
          .filter((path) => !TEST_FILE.test(path))
          .sort()
          .map((path) => `${path}\n${files.get(path)}`)
          .concat(facts.all('dependency').map((fact) => `${fact.name}@${fact.data.version}`))
          .join('\n'),
      ),
      stack: [...manifest.stack, ...other.stack],
      files: files.size,
      lines: sourceFiles.reduce((sum, path) => sum + files.get(path)!.split('\n').length, 0),
    },
    note:
      [
        !underGit
          ? 'no git here, so every file in the folder was read'
          : (await isShallow(source.root)) &&
            'shallow clone, so nothing about who knows the code. To get it, run: git fetch --unshallow',
        manifest.broken && 'package.json is not valid JSON, so its commands and dependencies were left out',
      ]
        .filter(Boolean)
        .join('; ') || undefined,
    files,
    packageName: manifest.name ?? other.name,
    provides: [],
    facts: facts.facts,
    places: facts.places,
    project,
    ...found,
    history,
    sourceFiles,
    documents: facts.all('doc').map((fact) => ({ file: fact.name, text: files.get(fact.name) ?? '' })),
    loadsEnvFile:
      Boolean(head.folder) ||
      existsSync(join(source.root, '.envrc')) ||
      [...manifest.dependencies].some((name) => ENV_READER.test(name)) ||
      facts.all('runtime').some((fact) => fact.name === 'bun') ||
      facts
        .all('dependency')
        .some((fact) => /dotenv|decouple|pydantic-settings|environ|laravel/i.test(fact.name)) ||
      [...files].some(
        ([path, text]) =>
          /(^|\/)(docker-)?compose[\w.-]*\.ya?ml$/.test(path) ||
          (!ENV_BYSTANDER.test(path) && ENV_LOADER.test(text)),
      ),
    tests: [...files]
      .filter(([path]) => TEST_FILE.test(path))
      .map(([, text]) => text)
      .join('\n'),
  };
}

function guessRole(facts: Collector, isPackage: boolean): RepoRole {
  const count = (kind: Parameters<Collector['all']>[0]) => facts.all(kind).length;
  if (count('endpoint')) return 'service';
  if (count('mount') || (count('import') && count('remote') && !count('expose'))) return 'shell';
  if (count('container') || count('expose')) return 'microfrontend';
  return isPackage ? 'library' : 'other';
}

function pathAliases(files: Map<string, string>): [string, string][] {
  const config = files.get('tsconfig.json') ?? files.get('tsconfig.base.json') ?? files.get('jsconfig.json');
  // Strings are matched first: `"@/*"` and `"src/**/*"` are not comments.
  const clean = config
    ?.replace(/("(?:\\.|[^"\\])*")|\/\*[\s\S]*?\*\/|\/\/.*$/gm, (_, string?: string) => string ?? '')
    .replace(/,(?=\s*[}\]])/g, '');
  const options = parseJson(clean).compilerOptions as
    { baseUrl?: string; paths?: Record<string, string[]> } | undefined;
  const base = options?.baseUrl?.replace(/^\.\/?/, '') ?? '';
  return Object.entries(options?.paths ?? {}).map(([alias, [target = '']]) => [
    alias.replace(/\*$/, ''),
    [base, target.replace(/^\.\//, '').replace(/\*$/, '')].filter(Boolean).join('/'),
  ]);
}

/** Development ports and what the development server points to, from the configuration, the scripts and `listen()`. */
function scanPorts(project: Project, files: Map<string, string>, facts: Collector) {
  const addTarget = (url: string | undefined, file: string, line: number) => {
    if (url && URL.canParse(url)) facts.add('target', url, { url }, file, line);
  };
  const add = (value: string | undefined, file: string, line: number) => {
    const port = Number(value);
    if (Number.isInteger(port) && port > 0 && port < 65536)
      facts.add('port', String(port), { port }, file, line);
  };
  /** The proof is the line with the number, which may be far from where it is used. */
  const addFrom = (node: Node, module: Module) => {
    const at = project.resolve(node, module);
    add(project.text(at.node, at.module), at.module.path, at.node.loc?.start.line ?? 1);
  };
  for (const module of project.modules.values()) {
    if (TEST_FILE.test(module.path)) continue;
    walk(module.ast, (node: Node) => {
      // Outside a bundler configuration, `server: { port }` is as likely to be a database.
      if (
        node.type === 'ObjectProperty' &&
        CONFIG_FILE.test(module.path) &&
        /^(devServer|server)$/.test('name' in node.key ? String(node.key.name) : '')
      ) {
        const options = project.object(node.value, module);
        const port = options && property(options.node, 'port');
        if (port) addFrom(port, options.module);
      }
      // `proxy: { '/api': 'https://test.example' }` and `proxy: [{ context, target }]`
      if (node.type === 'ObjectProperty' && CONFIG_FILE.test(module.path) && keyOf(node.key) === 'proxy')
        walk(node.value, (inner: Node) => {
          if (inner.type === 'StringLiteral' && /^https?:\/\//.test(inner.value))
            addTarget(inner.value, module.path, inner.loc?.start.line ?? 1);
        });
      if (
        node.type === 'CallExpression' &&
        calleeName(node.callee as Node) === 'listen' &&
        node.arguments[0]
      ) {
        // `listen(4000)` or, in Fastify, `listen({ port: 4000 })`.
        const first = node.arguments[0] as Node;
        const options = project.object(first, module);
        const port = options ? property(options.node, 'port') : first;
        if (port) addFrom(port, options?.module ?? module);
      }
    });
  }
  for (const [path, text] of files) {
    // Angular keeps the proxy in a file of its own, and Create React App in package.json.
    const wanted = /(^|\/)proxy\.conf\w*\.(json|js|mjs)$/.test(path)
      ? /["']?target["']?\s*:\s*["'](https?:\/\/[^"']+)/
      : /(^|\/)package\.json$/.test(path)
        ? /^\s*"proxy"\s*:\s*"(https?:\/\/[^"]+)/
        : undefined;
    if (wanted) text.split('\n').forEach((line, i) => addTarget(wanted.exec(line)?.[1], path, i + 1));
  }
  for (const command of facts.all('command')) {
    const port = /(?:--port[= ]|-p |PORT=)(\d{2,5})/.exec(command.data.run)?.[1];
    if (port) add(port, 'package.json', command.evidence[0]!.line);
  }
}
