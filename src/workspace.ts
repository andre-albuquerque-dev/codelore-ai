import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseDocument, stringify } from 'yaml';
import { z } from 'zod';
import { READABLE, readNote, type Note } from './material.ts';
import { listFiles, readText, walkFolder } from './files.ts';
import { shortHash } from './hash.ts';
import { titleFrom, transcriptIn } from './intake/meeting.ts';
import { MATERIAL } from './model.ts';
import type { Excerpt } from './pages/material.ts';
import { UserError } from './user-error.ts';
import { parseYaml, validated } from './yaml.ts';

export { UserError };

const Config = z.strictObject({
  name: z.string().min(1),
  summary: z.string().default(''),
  repos: z
    .array(
      z.strictObject({
        path: z.string().min(1),
        /** Where `codelore connect` downloads it from. */
        url: z.string().optional(),
        id: z
          .string()
          .regex(/^[\w.-]+$/, 'use only letters, numbers, dots, hyphens and underscores')
          .optional(),
        title: z.string().optional(),
        summary: z.string().optional(),
        role: z.enum(['shell', 'microfrontend', 'library', 'service', 'other']).optional(),
        domain: z.string().optional(),
        team: z.string().optional(),
        /** Names other repositories use for this one, when the code does not say them. */
        provides: z.array(z.string()).default([]),
      }),
    )
    .min(1),
  glossary: z
    .array(
      z.strictObject({ term: z.string(), meaning: z.string(), aliases: z.array(z.string()).default([]) }),
    )
    .default([]),
  /** What the team calls each feature. Found by name in the code, on top of the ones CodeLore recognises. */
  features: z
    .array(
      z.strictObject({
        name: z.string().min(1),
        aliases: z.array(z.string()).default([]),
        summary: z.string().optional(),
      }),
    )
    .default([]),
  lab: z
    .strictObject({
      url: z.url().optional(),
      /** Values for route parameters: `id: p1` opens `/product/:id` as `/product/p1`. */
      examples: z.record(z.string(), z.coerce.string()).default({}),
      /** Where each remote is served in the environment under test. */
      remotes: z.record(z.string(), z.string()).default({}),
      /** How to get to the point that fails, by contract name: `open /x`, `click test-id`, `type test-id text`. */
      paths: z
        .record(
          z.string(),
          z.array(z.string().regex(/^(open|click|type) \S/, 'start with open, click or type')),
        )
        .default({}),
    })
    .prefault({}),
  ai: z
    .strictObject({
      runtime: z.enum(['none', 'claude', 'openai', 'command']).default('none'),
      model: z.string().optional(),
      /** For `openai`: address of a compatible server, such as the company's endpoint or a local Ollama. */
      baseUrl: z.url().optional(),
      /** For `command`: a program that reads the order from its input and writes the answer to its output. */
      command: z.string().min(1).optional(),
    })
    .prefault({}),
});
export type Config = z.infer<typeof Config>;

const Questions = z.array(
  z.strictObject({
    question: z.string().min(5),
    /** What a right answer has to mention. `a|b` accepts either, `a*` any ending. */
    must: z
      .array(
        z
          .string()
          .refine(
            (part) => part.split('|').every((one) => /[^\s*]/.test(one)),
            'each alternative needs some text. Check for a stray "|"',
          ),
      )
      .min(1),
  }),
);

/** The folder that holds the documentation: configuration, pages, loose documents and answers. */
export class Workspace {
  readonly root: string;
  readonly config: Config;

  constructor(root: string) {
    this.root = resolve(root);
    const file = this.path('codelore.yml');
    if (!existsSync(file))
      throw new UserError(`No codelore.yml in ${this.root}. Run "codelore init" to create one.`);
    this.config = validated('codelore.yml', Config, readYaml(file));
    const seen = new Set<string>();
    for (const repo of this.config.repos) {
      const folder = this.path(repo.path);
      if (!statSync(folder, { throwIfNoEntry: false })?.isDirectory())
        throw new UserError(
          repo.url
            ? `The repository "${repo.path}" is not on this machine yet. Run: codelore connect`
            : `The repository "${repo.path}" in codelore.yml is not a folder: ${folder}`,
        );
      if (this.inside(folder) === '') throw sharedRoot(folder);
      repo.id ??= basename(folder).replace(/[^\w.-]+/g, '-');
      if (repo.id === MATERIAL)
        throw new UserError(
          'The name "material" belongs to the documents folder. Give this repository a different "id" in codelore.yml.',
        );
      if (seen.has(repo.id))
        throw new UserError(
          `Two repositories ended up named "${repo.id}". Give one of them a different "id" in codelore.yml.`,
        );
      seen.add(repo.id);
    }
  }

  path(...parts: string[]): string {
    return resolve(this.root, ...parts);
  }

  /** Where this folder is inside a repository: `docs/product`, or undefined when it is somewhere else. */
  inside(repository: string): string | undefined {
    const path = relative(realpathSync.native(repository), realpathSync.native(this.root));
    return path.startsWith('..') || isAbsolute(path) ? undefined : path.replaceAll('\\', '/');
  }

  /** What was read of each repository, by name and path. A citation can only point to something here. */
  readonly sources = new Map<string, Map<string, string>>();
  /** What was read of `material/`, by file. */
  readonly notes = new Map<string, Note>();
  /** What each page has to take into account of it, by page. */
  excerpts = new Map<string, Excerpt[]>();

  /** Generated files live in `.codelore`, which the workspace ignores in git. */
  cache(...parts: string[]): string {
    return this.path('.codelore', ...parts);
  }

  readJson<T>(path: string): T | undefined {
    return existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as T) : undefined;
  }

  write(path: string, content: string) {
    mkdirSync(dirname(path), { recursive: true });
    // The working files carry excerpts of code. They stay out of git even where a `.gitignore` already existed.
    const ignore = this.cache('.gitignore');
    if (path.startsWith(this.cache()) && !existsSync(ignore)) writeFileSync(ignore, '*\n');
    writeFileSync(path, content);
  }

  /** Reads the documents and meetings of `material/`. Returns the files that still have to be turned into text. */
  async readMaterial(): Promise<string[]> {
    const folder = this.path(MATERIAL);
    const texts = new Map<string, string>();
    this.sources.set(MATERIAL, texts);
    this.notes.clear();
    if (!existsSync(folder)) return [];
    const isText = (file: string) => /\.(md|txt)$/i.test(file);
    const raw: string[] = [];
    for (const file of await listFiles(folder)) {
      if (!isText(file) || /^readme\.md$/i.test(file)) continue;
      const text = readText(folder, file)?.text;
      if (!text?.trim()) continue;
      // A transcript that nobody brought with `add` still has the names of the people.
      if (!text.startsWith('---\n') && transcriptIn(text, titleFrom(file))) raw.push(file);
      else {
        this.notes.set(file, readNote(file, text));
        texts.set(file, text);
      }
    }
    const known = new Set([...this.notes.values()].map(({ mark }) => mark));
    const others = walkFolder(folder).filter((file) => READABLE.test(file) && !isText(file));
    const markOf = (file: string) => shortHash(readFileSync(join(folder, file), 'latin1'));
    return [...raw, ...others].sort().filter((file) => !known.has(markOf(file)));
  }

  /** `destinations.yml`: which pages each document of `material/` is about. An agent suggests it and people correct it. */
  get destinations(): Record<string, string[]> {
    const file = this.path('destinations.yml');
    const Destinations = z.record(z.string(), z.array(z.string()));
    return existsSync(file) ? validated('destinations.yml', Destinations, readYaml(file) ?? {}) : {};
  }

  /** Adds to what is there. What a person wrote in the file stays, comments included. */
  addDestinations(added: Record<string, string[]>) {
    const file = this.path('destinations.yml');
    const now = existsSync(file)
      ? readFileSync(file, 'utf8')
      : '# Which pages each document in material/ is about. The AI suggests. Fix it here if needed.\n';
    const document = parseDocument(now);
    for (const [name, pages] of Object.entries(added))
      document.set(name, document.createNode(pages, { flow: true }));
    this.write(file, document.toString({ lineWidth: 0 }));
  }

  /** People answer in `answers.yml`: question id, answer, who and when. */
  get answers(): Record<string, { answer: string; by?: string; at?: string }> {
    const file = this.path('answers.yml');
    if (!existsSync(file)) return {};
    const Answers = z.record(
      z.string(),
      z.strictObject({
        answer: z.string().min(1),
        by: z.string().optional(),
        at: z.coerce.string().optional(),
      }),
    );
    return validated('answers.yml', Answers, readYaml(file) ?? {});
  }

  /** What the team really asks, in `questions.yml`, with what a right answer has to mention. */
  get questions(): { id: string; question: string; must: string[]; mark: string }[] {
    const file = this.path('questions.yml');
    if (!existsSync(file)) return [];
    return validated('questions.yml', Questions, readYaml(file) ?? []).map(({ question, must }, i) => ({
      id: `q${i + 1}`,
      question,
      must,
      mark: shortHash(JSON.stringify([question, must])),
    }));
  }
}

export const sharedRoot = (folder: string) =>
  new UserError(
    `The documentation cannot live at the root of the repository it describes (${folder}), because the files of the two would mix. Give it its own folder: codelore init . -C documentation`,
  );

const readYaml = (file: string) => parseYaml(basename(file), readFileSync(file, 'utf8'));

/** Agents, skills and instructions for the AI assistant of whoever opens the documentation folder. */
const ASSISTANT = fileURLToPath(new URL('../assistant/', import.meta.url));
const CLI = fileURLToPath(new URL('./cli.ts', import.meta.url));

const PROJECT = [
  '.git',
  'package.json',
  'pom.xml',
  'build.gradle',
  'build.gradle.kts',
  'pyproject.toml',
  'requirements.txt',
  'Gemfile',
  'go.mod',
  'composer.json',
];

/** A repository, or the ones inside a folder full of them. */
export function reposIn(path: string, root: string): string[] {
  const isRepo = (folder: string) => PROJECT.some((file) => existsSync(join(folder, file)));
  const folder = resolve(path);
  if (!statSync(folder, { throwIfNoEntry: false })?.isDirectory())
    throw new UserError(`"${path}" is not a folder.`);
  if (isRepo(folder)) return [folder];
  const own = [resolve(root), dirname(ASSISTANT)];
  const found = readdirSync(folder)
    .map((child) => join(folder, child))
    .filter((child) => isRepo(child) && !own.includes(child));
  return found.length ? found : [folder];
}

/**
 * Creates the workspace files. Never overwrites one that already exists. A path to a folder full of repositories
 * stands for all of them.
 */
export function createWorkspace(root: string, name: string, paths: string[]): string[] {
  const repos = paths.flatMap((path) => reposIn(path, root));
  if (repos.includes(resolve(root))) throw sharedRoot(root);
  // Relative paths, so the file works for whoever clones the repositories side by side.
  const fromRoot = (path: string) => relative(root, path).replaceAll('\\', '/');
  const server = { type: 'stdio', command: 'node', args: [fromRoot(CLI), 'mcp', '-C', '.'] };
  const files: Record<string, string> = {
    'codelore.yml': `# All options: https://github.com/andre-albuquerque-dev/codelore-ai/blob/main/docs/configuration.md\n${stringify({ name, summary: '', repos: repos.length ? repos.map((path) => ({ path: fromRoot(path) })) : [{ path: '../my-repository' }] }, { lineWidth: 0 })}`,
    '.mcp.json': `${JSON.stringify({ mcpServers: { codelore: server } }, null, 2)}\n`,
    [join('.vscode', 'mcp.json')]: `${JSON.stringify({ servers: { codelore: server } }, null, 2)}\n`,
    // The original files may have names and pictures of people. What `add` writes is what goes to git.
    '.gitignore':
      '.codelore/\nportal/\nout/\nmaterial/**\n!material/**/\n!material/**/*.md\n!material/**/*.txt\n',
    'answers.yml':
      "# People's answers to the questions the code cannot answer.\n# The portal shows the id of each question and builds this snippet for you to copy.\n",
    [join('material', 'README.md')]:
      '# Material\n\nLoose documents and meetings live here, as text. To bring in a file:\n\n    codelore add "C:\\path\\Sprint 12 planning.vtt" "C:\\path\\folder of documents"\n\nAccepts Teams transcripts (.vtt or .docx), Word, PDF, PowerPoint, Excel, Confluence pages, .csv, .txt and .md. The original file is not changed or copied.\n\nRead the text before you run "codelore write": it goes to the AI. People who spoke in a meeting show up as Person 1, Person 2. Names of people who were only mentioned stay in the text: delete them if you do not need them.\n',
    ...Object.fromEntries(
      readdirSync(ASSISTANT, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => join(entry.parentPath, entry.name))
        .map((file) => [relative(ASSISTANT, file), readFileSync(file, 'utf8')]),
    ),
  };
  const created: string[] = [];
  for (const [path, content] of Object.entries(files)) {
    const full = join(root, path);
    if (existsSync(full)) continue;
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content);
    created.push(path);
  }
  return created;
}
