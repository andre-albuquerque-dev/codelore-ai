/**
 * Java, Kotlin, Python, Ruby, C#, Go and PHP: the routes a repository serves, the calls it makes, its settings, ports
 * and tests. JavaScript and TypeScript have a real parser, in `source.ts`.
 *
 * shortcut: patterns over text, one framework idiom at a time. What a pattern cannot resolve is left out instead of
 * guessed. Use tree-sitter if a team needs who catches what, or routes built by code.
 */
import type { Collector } from './collector.ts';
import { TEST_FILE, toPath } from './source.ts';

type Language = 'jvm' | 'python' | 'ruby' | 'csharp' | 'go' | 'php';
const LANGUAGE: [RegExp, Language][] = [
  [/\.(java|kt)$/, 'jvm'],
  [/\.py$/, 'python'],
  [/\.(rb|ru|rake)$/, 'ruby'],
  [/\.cs$/, 'csharp'],
  [/\.go$/, 'go'],
  [/\.php$/, 'php'],
];
const languageOf = (path: string) => LANGUAGE.find(([pattern]) => pattern.test(path))?.[1];

const NOT_PRODUCT = /^(examples?|samples?)\/|(^|\/)(db\/migrate|migrations|alembic)\//i;

/** One file, with comments blanked and every line in its place. */
interface Source {
  path: string;
  text: string;
  language: Language;
}

const STRING = String.raw`"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'`;
const SLASHES = String.raw`\/\*[\s\S]*?\*\/|\/\/[^\n]*`;
const TOKENS: Record<Language, RegExp> = {
  jvm: new RegExp(`(${STRING})|${SLASHES}`, 'g'),
  csharp: new RegExp(`(@"(?:""|[^"])*"|${STRING})|${SLASHES}`, 'g'),
  go: new RegExp(`(\`[^\`]*\`|${STRING})|${SLASHES}`, 'g'),
  php: new RegExp(`(${STRING})|${SLASHES}|#(?!\\[)[^\\n]*`, 'g'),
  python: new RegExp(`"""[\\s\\S]*?"""|'''[\\s\\S]*?'''|(${STRING})|#[^\\n]*`, 'g'),
  ruby: new RegExp(`^=begin[\\s\\S]*?^=end|(${STRING})|#(?!\\{)[^\\n]*`, 'gm'),
};
const blank = (text: string) => text.replace(/[^\n]/g, ' ');
const withoutComments = (text: string, language: Language) =>
  text.replace(TOKENS[language], (token: string, string?: string) => string ?? blank(token));

const lineAt = (text: string, offset: number) => {
  let line = 1;
  for (let at = text.indexOf('\n'); at >= 0 && at < offset; at = text.indexOf('\n', at + 1)) line++;
  return line;
};

/** What is between the bracket at `open` and the one that closes it. Undefined when it never closes. */
function inside(text: string, open: number): { body: string; end: number } | undefined {
  const pairs: Record<string, string> = { '(': ')', '{': '}', '[': ']' };
  const [up, down] = [text[open]!, pairs[text[open]!]!];
  let depth = 0;
  let quote = '';
  for (let at = open; at < text.length; at++) {
    const char = text[at]!;
    if (quote) {
      if (char === '\\') at++;
      else if (char === quote || char === '\n') quote = '';
    } else if (char === '"' || char === "'" || char === '`') quote = char;
    else if (char === up) depth++;
    else if (char === down && !--depth) return { body: text.slice(open + 1, at), end: at };
  }
  return undefined;
}

const join = (...parts: (string | undefined)[]) =>
  `/${parts
    .map((part) => (part ?? '').replace(/^\/+|\/+$/g, ''))
    .filter(Boolean)
    .join('/')}`;

/** `/orders/<int:id>`, `/orders/{id:guid}`, `/orders/:id(\d+)` and `/orders/#{order.id}` are all `/orders/{id}`. */
const plain = (path: string) =>
  path
    .replace(/<(?:\w+:)?(\w+)>/g, '{$1}')
    .replace(/#\{/g, '{')
    .replace(/\$\{?(\w+)(?:->\w+)*\}?/g, '{$1}')
    .replace(
      /\{([^{}]*)\}/g,
      (_, name: string) => `{${/(\w+)\W*$/.exec(name.split(/[:=?]/)[0]!)?.[1] ?? 'value'}}`,
    )
    .replace(/\(\?P<(\w+)>[^)]*\)/g, '{$1}')
    .replace(/(:\w+)\([^)]*\)/g, '$1')
    .replace(/(:\w+)\?/g, '$1')
    .replace(/(?<=\/)\*+(?=\/)/g, ':any');

export interface Languages {
  /** Name other repositories import it by. */
  name?: string;
  isPackage: boolean;
  stack: string[];
}

export function scanLanguages(
  files: Map<string, string>,
  facts: Collector,
  exists: (path: string) => boolean,
): Languages {
  const sources: Source[] = [];
  for (const [path, text] of files) {
    const language = languageOf(path);
    if (language) sources.push({ path, text: withoutComments(text, language), language });
  }
  const product = sources.filter(({ path }) => !TEST_FILE.test(path) && !NOT_PRODUCT.test(path));
  const add: AddRoute = (source, at, method, path) => {
    const full = toPath(plain(path)) ?? '/';
    const line = lineAt(source.text, at);
    facts.add('endpoint', `${method} ${full}`, { method, path: full, source: 'code' }, source.path, line);
  };
  const constants = constantsOf(product);
  const mounted = mountedIn(product);
  for (const source of product) {
    if (source.language === 'jvm') springRoutes(source, constants, add, facts);
    if (source.language === 'csharp') aspRoutes(source, add);
    if (source.language === 'go') goRoutes(source, mounted, add);
    if (source.language === 'php') phpRoutes(source, add);
    if (source.language === 'ruby') rubyRoutes(source, add);
    scanCalls(source, facts);
    scanEnv(source, facts);
    scanPort(source, facts);
    if (source.language === 'python') scanSettingsClass(source, facts);
  }
  pythonRoutes(
    product.filter(({ language }) => language === 'python'),
    add,
  );
  for (const source of sources) if (TEST_FILE.test(source.path)) scanTests(source, facts);
  scanSettings(files, facts);
  return scanProjects(files, product, facts, exists);
}

type AddRoute = (source: Source, at: number, method: string, path: string) => void;

// Routes

/** `static final String ORDERS = "/orders"`, when the whole repository gives that name only one value. */
function constantsOf(sources: Source[]): Map<string, string> {
  const found = new Map<string, string>();
  const twice = new Set<string>();
  for (const { text, language } of sources)
    if (language === 'jvm')
      for (const [, name, value] of text.matchAll(
        /\b(?:String|val)\s+([A-Z][A-Z0-9_]*)\s*(?::\s*String\s*)?=\s*"([^"\n]*)"/g,
      )) {
        if (found.has(name!) && found.get(name!) !== value) twice.add(name!);
        found.set(name!, value!);
      }
  for (const name of twice) found.delete(name);
  return found;
}

/** The addresses an annotation says. Undefined when part of one is only known by running the code. */
function pathsIn(args: string, constants: Map<string, string>): string[] | undefined {
  const named = /\b(?:value|path)\s*=\s*/.exec(args);
  const rest = named ? args.slice(named.index + named[0].length) : /^\s*\w+\s*=[^=]/.test(args) ? '' : args;
  if (!rest.trim()) return [''];
  const open = rest.trimStart();
  const list = /^[{[]/.test(open) ? inside(open, 0)?.body : undefined;
  const each = (list ?? open).split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/);
  const paths = (list === undefined ? each.slice(0, 1) : each.filter((item) => item.trim())).map((item) => {
    const parts = item.split(/\+(?=(?:[^"]*"[^"]*")*[^"]*$)/).map((part) => {
      const [, text] = /^\s*"([^"]*)"\s*$/.exec(part) ?? [];
      return text ?? constants.get(/(\w+)\s*$/.exec(part)?.[1] ?? '');
    });
    return parts.includes(undefined) ? undefined : parts.join('');
  });
  return paths.includes(undefined) ? undefined : (paths as string[]);
}

/** Spring, Micronaut and JAX-RS serve with annotations. Feign and Retrofit call with the same ones. */
function springRoutes(source: Source, constants: Map<string, string>, add: AddRoute, facts: Collector) {
  const { text } = source;
  const marks = [
    ...text.matchAll(
      /@(?:(Get|Post|Put|Patch|Delete|Request)Mapping|(GET|POST|PUT|PATCH|DELETE)|(Get|Post|Put|Patch|Delete)(?=\s*\(|\s*\n)|Path|Controller|RestController|FeignClient|HttpExchange|(Get|Post|Put|Patch|Delete)Exchange)\b(?!\.)/g,
    ),
  ].map((match) => {
    const after = match.index + match[0].length;
    const open = /^\s*\(/.exec(text.slice(after, after + 40));
    const args = open ? inside(text, after + open[0].length - 1) : undefined;
    return {
      match,
      at: match.index,
      end: args ? args.end + 1 : after,
      args: args?.body,
      name: /^@(\w+)/.exec(match[0])![1]!,
    };
  });
  /** Skips the other annotations and says what they are all about. */
  const declares = (from: number) => {
    let at = from;
    for (;;) {
      const [space] = /^\s*/.exec(text.slice(at, at + 2_000))!;
      at += space.length;
      const [mark] = /^@[\w.:]+/.exec(text.slice(at, at + 200)) ?? [];
      if (!mark) break;
      at += mark.length;
      const args = text[at] === '(' ? inside(text, at) : undefined;
      if (args) at = args.end + 1;
    }
    return {
      isType: /^(?:[a-z]+\s+)*(?:class|interface|object|record)\s/.test(text.slice(at, at + 200)),
      at,
    };
  };
  const targets = marks.map((mark) => ({ ...mark, ...{ on: declares(mark.end) } }));
  const types = [
    ...Map.groupBy(
      targets.filter(({ on }) => on.isType),
      ({ on }) => on.at,
    ),
  ].map(([at, own]) => {
    const client = own.find(({ name }) => /FeignClient|HttpExchange/.test(name));
    const mapping =
      own.find(({ name }) => /^(RequestMapping|Path|HttpExchange)$/.test(name)) ??
      own.find(({ name, args }) => name === 'Controller' && args?.includes('/'));
    const written = client && /\bpath\s*=/.test(client.args ?? '') ? client : mapping;
    return {
      at,
      isClient: Boolean(client),
      prefixes: written ? pathsIn(written.args ?? '', constants) : [''],
    };
  });
  const methods = Map.groupBy(
    targets.filter(({ on }) => !on.isType),
    ({ on }) => on.at,
  );
  for (const [at, own] of methods) {
    const type = types.filter((candidate) => candidate.at < at).at(-1);
    const verb = own.find(({ name }) => !/^(Path|Controller|RestController)$/.test(name));
    if (!verb || (type && !type.prefixes)) continue;
    const word = verb.match[1] ?? verb.match[2] ?? verb.match[3] ?? verb.match[4] ?? '';
    // `@GET("orders")`, with an address inside, is Retrofit. In JAX-RS the address is in `@Path`.
    const isRetrofit = Boolean(verb.match[2] && verb.args?.includes('"'));
    const isJaxRs = Boolean(verb.match[2] && !isRetrofit);
    if (!type && !isRetrofit) continue;
    const paths = pathsIn(
      (isJaxRs ? own.find(({ name }) => name === 'Path')?.args : verb.args) ?? '',
      constants,
    );
    const listed = [
      ...(verb.args ?? '').matchAll(
        /\bRequestMethod\.(\w+)|\bmethod\s*=\s*\[?\{?\s*(GET|POST|PUT|PATCH|DELETE)\b/g,
      ),
    ];
    const verbs =
      word !== 'Request'
        ? [word.toUpperCase()]
        : listed.length
          ? listed.map((m) => (m[1] ?? m[2])!)
          : ['ALL'];
    for (const prefix of type?.prefixes ?? [''])
      for (const path of paths ?? [])
        for (const method of verbs)
          if (type?.isClient || isRetrofit)
            addCall(source, verb.at, method, join(prefix, path), isRetrofit ? 'Retrofit' : 'Feign', facts);
          else add(source, verb.at, method, join(prefix, path));
  }
}

function aspRoutes(source: Source, add: AddRoute) {
  const { text } = source;
  const block =
    /((?:\[[^\]\n]*(?:\{[^}\n]*\}[^\]\n]*)*(?:\[\w+\][^\]\n]*)*\]\s*)+)(?:(?:public|internal|private|protected|static|sealed|abstract|async|virtual|override|partial)\s+)+([^\n{;]*)/g;
  let base = '';
  let controller = '';
  const routeIn = (marks: string) => /\bRoute(?:Attribute)?\(\s*@?"([^"]*)"/.exec(marks)?.[1];
  for (const match of text.matchAll(block)) {
    const [, marks = '', declaration = ''] = match;
    const [, name] = /^class\s+(\w+)/.exec(declaration) ?? [];
    if (name) {
      controller = name.replace(/Controller$/, '');
      base = routeIn(marks) ?? '';
      continue;
    }
    const [, action = ''] = /(\w+)\s*(?:<[^>]*>)?\s*\(/.exec(declaration) ?? [];
    for (const verb of marks.matchAll(
      /\bHttp(Get|Post|Put|Patch|Delete)\b(?:\(\s*(?:template:\s*)?@?"([^"]*)")?/g,
    )) {
      const own = verb[2] ?? routeIn(marks) ?? '';
      const full = /^~?\//.test(own) ? own.replace('~', '') : join(base, own);
      const path = full.replace(/\[controller\]/gi, controller).replace(/\[action\]/gi, action);
      // Without a route the address comes from a convention written elsewhere.
      if (base || own) add(source, match.index + verb.index, verb[1]!.toUpperCase(), path);
    }
  }
  const groups = new Map<string, string>();
  for (const [, name, parent, path] of text.matchAll(/\b(\w+)\s*=\s*(\w+)\s*\.MapGroup\(\s*"([^"]*)"/g))
    groups.set(name!, join(groups.get(parent!), path));
  for (const match of text.matchAll(/\b(\w+)\s*\.Map(Get|Post|Put|Patch|Delete)\(\s*"([^"]*)"/g))
    add(source, match.index, match[2]!.toUpperCase(), join(groups.get(match[1]!), match[3]));
}

/** Blocks that put a beginning on every address inside them. */
const prefixAt = (blocks: { from: number; to: number; path: string }[], at: number) =>
  join(...blocks.filter(({ from, to }) => from < at && at < to).map(({ path }) => path));

/** `RegisterOrders(v1.Group("/orders"))`: the function that receives a group writes its addresses after that. */
function mountedIn(sources: Source[]): Map<string, string> {
  const found = new Map<string, string>();
  for (const { text, language } of sources) {
    if (language !== 'go') continue;
    const groups = goGroups(text);
    for (const [, name, group, path] of text.matchAll(
      /\b([A-Za-z]\w+)\(\s*(\w+)(?:\.Group\(\s*"([^"]*)"\s*\))?\s*[,)]/g,
    ))
      if (path !== undefined || groups.get(group!)) found.set(name!, join(groups.get(group!), path));
  }
  return found;
}

function goGroups(text: string): Map<string, string> {
  const groups = new Map<string, string>();
  for (const [, name, parent, path] of text.matchAll(
    /\b(\w+)\s*:?=\s*([\w.]+)\.(?:Group|PathPrefix)\(\s*["`]([^"`]*)["`]/g,
  ))
    groups.set(name!, join(groups.get(parent!), path));
  return groups;
}

function goRoutes(source: Source, mounted: Map<string, string>, add: AddRoute) {
  const { text } = source;
  const groups = goGroups(text);
  const blocks: { from: number; to: number; path: string }[] = [];
  for (const match of text.matchAll(/\.(?:Group|Route)\(\s*["`]([^"`]*)["`]\s*,\s*func\s*\(/g)) {
    const call = inside(text, text.indexOf('(', match.index));
    if (call) blocks.push({ from: match.index, to: call.end, path: match[1]! });
  }
  for (const match of text.matchAll(/^func\s+(?:\([^)]*\)\s*)?(\w+)\(/gm)) {
    const path = mounted.get(match[1]!);
    const body = path ? inside(text, text.indexOf('{\n', match.index)) : undefined;
    if (body) blocks.push({ from: match.index, to: body.end, path: path! });
  }
  const handler =
    /\b([\w.]+)\.(GET|POST|PUT|PATCH|DELETE|Any|Get|Post|Put|Patch|Delete|All|HandleFunc|Handle|Method|MethodFunc)\(\s*(?:(?:"([A-Z]+)"|http\.Method(\w+)),\s*)?(?:\w+\s*\+\s*)?["`]((?:[A-Z]+ )?\/[^"`]*)["`]\s*,/g;
  for (const match of text.matchAll(handler)) {
    const [whole, router, verb, method, constant, written] = match;
    // `http.Post("/x", …)` is a call. `http.HandleFunc` is the standard server.
    if (router === 'http' && !verb!.startsWith('Handle')) continue;
    const [, inPath, path] = /^(?:([A-Z]+) )?(.*)$/.exec(written!)!;
    const after = text.slice(match.index + whole.length, match.index + whole.length + 300);
    const listed = verb!.startsWith('Handle')
      ? [
          ...(/^[^\n]*?\)\s*\.Methods\(([^)]*)\)/
            .exec(after)?.[1]
            ?.matchAll(/"([A-Z]+)"|http\.Method(\w+)/g) ?? []),
        ].map((m) => m[1] ?? m[2]!)
      : [];
    const own =
      method ??
      constant ??
      inPath ??
      (/^(Any|All|Handle|HandleFunc|Method|MethodFunc)$/.test(verb!) ? undefined : verb);
    const full = join(prefixAt(blocks, match.index), groups.get(router!), path);
    for (const name of listed.length ? listed : [own ?? 'ALL'])
      add(source, match.index, name.toUpperCase(), full);
  }
}

const REST: [string, string][] = [
  ['GET', ''],
  ['POST', ''],
  ['GET', '/:id'],
  ['PUT', '/:id'],
  ['DELETE', '/:id'],
];

function phpRoutes(source: Source, add: AddRoute) {
  const { text, path: file } = source;
  const blocks: { from: number; to: number; path: string }[] = [];
  for (const match of text.matchAll(
    /\bprefix\(\s*['"]([^'"]*)['"]\s*\)|['"]prefix['"]\s*=>\s*['"]([^'"]*)['"]/g,
  )) {
    // The group comes after `prefix('x')`, and around `['prefix' => 'x']`.
    const open = text.indexOf('{', match.index);
    const until = text.indexOf(';', match.index);
    const block = open >= 0 && (until < 0 || open < until) ? inside(text, open) : undefined;
    if (block) blocks.push({ from: open, to: block.end, path: (match[1] ?? match[2])! });
  }
  const base = /(^|\/)routes\/api\.php$/.test(file) ? 'api' : '';
  const at = (offset: number, path: string) => join(base, prefixAt(blocks, offset), path);
  for (const match of text.matchAll(
    /(?:\bRoute::(?:[\w]+\([^()]*\)\s*->\s*)*|\$(?:app|router|group|r)->)(get|post|put|patch|delete|any)\(\s*['"]([^'"]*)['"]\s*,/g,
  ))
    add(
      source,
      match.index,
      match[1] === 'any' ? 'ALL' : match[1]!.toUpperCase(),
      at(match.index, match[2]!),
    );
  for (const match of text.matchAll(
    /\bRoute::(?:[\w]+\([^()]*\)\s*->\s*)*(?:apiResource|resource)\(\s*['"]([^'"]*)['"]/g,
  ))
    for (const [method, end] of REST) add(source, match.index, method, at(match.index, match[1]!) + end);
  // Symfony: `#[Route('/orders', methods: ['GET'])]`, on the class and on the method.
  let prefix = '';
  for (const match of text.matchAll(
    /#\[Route\(\s*(?:path:\s*)?['"]([^'"]*)['"]([^\n]*)\]\s*(?:#\[[^\n]*\]\s*)*(\w+(?:\s+\w+)*)/g,
  )) {
    const [, path, options = '', declaration = ''] = match;
    if (/\bclass\b/.test(declaration)) prefix = path!;
    else {
      const methods = /methods:\s*(\[[^\]]*\]|'[^']*')/.exec(options)?.[1]?.match(/[A-Z]+/g) ?? ['ALL'];
      for (const method of methods) add(source, match.index, method, join(prefix, path));
    }
  }
}

/** `config/routes.rb` is a tree of blocks. Sinatra and Grape write the address next to the code that answers. */
function rubyRoutes(source: Source, add: AddRoute) {
  const isRails = /(^|\/)config\/routes(\.rb$|\/)/.test(source.path);
  // An options list may go on in the next line.
  const rows = source.text
    .replace(/,[ \t]*\n\s*/g, (gap) => `, ${'\u0000'.repeat(gap.split('\n').length - 1)}`)
    .split('\n');
  const stack: { path: string; resource?: string }[] = [];
  let offset = 1;
  for (const row of rows) {
    const line = row.replace(/\u0000/g, '').trim();
    const here = { ...source, text: '\n'.repeat(offset - 1) };
    offset += 1 + row.split('\u0000').length - 1;
    const put = (method: string, path: string) => add(here, offset + rows.length, method, path);
    const under = join(...stack.map(({ path }) => path));
    const [, verb, written] = /^(get|post|put|patch|delete)[\s(]+['":]([^'"\s,)]*)/.exec(line) ?? [];
    let opened: { path: string; resource?: string } = { path: '' };
    if (verb && (isRails || /\bdo\b|\{/.test(line)) && (isRails || written!.startsWith('/'))) {
      // Inside `resources`, a route of one item comes after its id.
      // `(/:length)` may be left out.
      const address = written!.replace(/\(.*$/, '');
      const inItem = /\bon:\s*:member\b/.test(line) ? '/:id' : '';
      const onList = /\bon:\s*:collection\b/.test(line);
      const start = onList || inItem ? under.replace(/\/:\w+_\w+$/, '') : under;
      put(verb.toUpperCase(), join(start, inItem, address));
    }
    if (isRails) {
      const [, space] = /^namespace[\s(]+[:'"]([\w/]+)/.exec(line) ?? [];
      const own = /\bpath:\s*['"]([^'"]*)['"]/.exec(line)?.[1];
      const [, scope] = /^scope[\s(]+(?:['"]|:(?=\w+\s*(?:,|\bdo\b)))([^'"\s,]*)/.exec(line) ?? [];
      const [, plural, names] =
        /^(resources?)[\s(]+((?::\w+(?:,\s*(?=:\w+\s*(?:,|$|do)))?)+)/.exec(line) ?? [];
      if (space || line.startsWith('scope')) opened = { path: own ?? scope ?? space ?? '' };
      const listOf = (option: string) =>
        new RegExp(`\\b${option}:\\s*(%i\\[[^\\]]*\\]|\\[[^\\]]*\\]|:\\w+)`)
          .exec(line)?.[1]
          ?.match(/[a-z_]+/g)
          ?.filter((word) => word !== 'i');
      for (const [, name] of (names ?? '').matchAll(/:(\w+)/g)) {
        const path = join(under, own ?? name);
        const key = /\bparam:\s*:(\w+)/.exec(line)?.[1] ?? 'id';
        const item = plural === 'resources' ? `/:${key}` : '';
        const only = listOf('only');
        const except = listOf('except') ?? [];
        for (const [action, method, address] of [
          ['index', 'GET', path],
          ['create', 'POST', path],
          ['show', 'GET', path + item],
          ['update', 'PATCH', path + item],
          ['destroy', 'DELETE', path + item],
        ] as const)
          if ((only ? only.includes(action) : !except.includes(action)) && !(action === 'index' && !item))
            put(method, address);
        opened = { path: join(own ?? name, item && `:${name!.replace(/s$/, '')}_${key}`), resource: name };
      }
      if (/^member\b/.test(line)) opened = { path: '\u0001' };
      if (/^collection\b/.test(line)) opened = { path: '\u0002' };
    } else {
      const [, space] =
        /^(?:namespace|resource|resources|route_param|prefix)[\s(]+[:'"]([\w/]+)/.exec(line) ?? [];
      if (space) opened = { path: /^route_param/.test(line) ? `:${space}` : space };
    }
    const opens =
      /\bdo(\s*\|[^|]*\|)?$/.test(line) || /^(if|unless|case|while|begin|def|class|module)\b/.test(line);
    if (opens) {
      const parent = stack.at(-1);
      // `member` and `collection` replace the id that a nested resource would have.
      if (parent && /^[\u0001\u0002]$/.test(opened.path)) {
        const list = parent.path.replace(/\/:\w+_\w+$/, '');
        stack.push({ path: '' });
        stack[stack.length - 2] = {
          ...parent,
          path: opened.path === '\u0001' ? `${list}/:id` : list,
          resource: parent.path,
        };
      } else stack.push(opened);
    } else if (/^end\b/.test(line)) {
      stack.pop();
      const parent = stack.at(-1);
      if (parent?.resource?.includes('/')) stack[stack.length - 1] = { path: parent.resource };
    }
  }
}

/** Flask, FastAPI and Django put a beginning on a router in one file and its addresses in another. */
function pythonRoutes(sources: Source[], add: AddRoute) {
  const moduleOf = (path: string) => path.replace(/(\/__init__)?\.py$/, '').replaceAll('/', '.');
  const paths = new Map(sources.map((source) => [moduleOf(source.path), source]));
  const find = (name: string, from: string) => {
    const clean = name.replace(/^\.+/, '');
    const near = from.split('.').slice(0, -1).concat(clean).join('.');
    return (
      [near, clean].find((path) => paths.has(path)) ??
      [...paths.keys()].find((path) => path.endsWith(`.${clean}`))
    );
  };
  const own = new Map<string, string>();
  const parents = new Map<string, { of: string; path: string }[]>();
  const mount = (child: string, of: string, path: string) =>
    parents.set(child, [...(parents.get(child) ?? []), { of, path }]);
  const textIn = (args: string, name: string) =>
    new RegExp(`\\b${name}\\s*=\\s*f?["']([^"']*)["']`).exec(args)?.[1];
  for (const { path, text } of sources) {
    const here = moduleOf(path);
    for (const match of text.matchAll(
      /^\s*(\w+)\s*(?::\s*\w+\s*)?=\s*(?:\w+\.)?(APIRouter|Blueprint|FastAPI|Flask)\(/gm,
    )) {
      const args = inside(text, match.index + match[0].length - 1)?.body ?? '';
      own.set(`${here}:${match[1]}`, textIn(args, 'prefix') ?? textIn(args, 'url_prefix') ?? '');
    }
    const imported = new Map<string, string>();
    for (const [, from, names] of text.matchAll(/^\s*from\s+([\w.]+)\s+import\s+(\([^)]*\)|[^\n]+)/gm))
      for (const [, name, alias] of names!.matchAll(/(\w+)(?:\s+as\s+(\w+))?/g)) {
        // Either a router of that file, or a file of that folder.
        const file = find(`${from}.${name}`, here) ?? find(from!, here);
        const isFile = file?.endsWith(name!) && file !== find(from!, here);
        if (file) imported.set(alias ?? name!, isFile ? file : `${file}:${name}`);
      }
    for (const [, name, alias] of text.matchAll(/^\s*import\s+([\w.]+)(?:\s+as\s+(\w+))?/gm)) {
      const file = find(name!, here);
      if (file) imported.set(alias ?? name!, file);
    }
    for (const match of text.matchAll(/\b(\w+)\.(?:include_router|register_blueprint)\(\s*([\w.]+)/g)) {
      const args = inside(text, text.indexOf('(', match.index))?.body ?? '';
      const [first = '', ...rest] = match[2]!.split('.');
      const target = imported.get(first);
      const child =
        target?.includes(':') || !rest.length
          ? (target ?? `${here}:${first}`)
          : target && `${target}:${rest.at(-1)}`;
      if (child)
        mount(child, `${here}:${match[1]}`, textIn(args, 'prefix') ?? textIn(args, 'url_prefix') ?? '');
    }
    for (const match of text.matchAll(
      /\bpath\(\s*r?["']([^"']*)["']\s*,\s*include\(\s*\(?\s*["']([\w.]+)["']/g,
    )) {
      const child = find(match[2]!, '');
      if (child) mount(`${child}:urls`, `${here}:urls`, match[1]!);
    }
  }
  const startsOf = (key: string, depth = 0): string[] => {
    const above = parents.get(key);
    if (!above || depth > 5) return [own.get(key) ?? ''];
    return above.flatMap(({ of, path }) =>
      startsOf(of, depth + 1).map((start) => join(start, path, own.get(key))),
    );
  };
  for (const source of sources) {
    const here = moduleOf(source.path);
    const { text } = source;
    for (const match of text.matchAll(/^[ \t]*@(\w+)\.(get|post|put|patch|delete|route|api_route)\(/gm)) {
      const [whole, router, verb] = match;
      const args = inside(text, match.index + whole.length - 1)?.body ?? '';
      const path = /^\s*(?:path\s*=\s*|rule\s*=\s*)?r?["']([^"']*)["']/.exec(args)?.[1];
      if (path === undefined) continue;
      const listed = /\bmethods\s*=\s*[[({]([^\])}]*)/.exec(args)?.[1]?.match(/[A-Z]+/g) ?? ['GET'];
      for (const start of new Set(startsOf(`${here}:${router}`)))
        for (const method of /route$/.test(verb!) ? listed : [verb!.toUpperCase()])
          add(source, match.index + whole.indexOf('@'), method, join(start, path));
    }
    if (!/\burlpatterns\b|\.register\(/.test(text)) continue;
    const starts = new Set(startsOf(`${here}:urls`));
    for (const match of text.matchAll(
      /\b(re_path|path|url)\(\s*r?["']([^"']*)["']\s*,\s*(?!include\b)([\w.]+)/g,
    )) {
      if (match[3]!.startsWith('admin.')) continue;
      const path = match[2]!.replace(/^\^|\$$/g, '');
      for (const start of starts) add(source, match.index, 'ALL', join(start, path));
    }
    // The router of Django REST framework writes the usual five for each name.
    for (const match of text.matchAll(/\brouter\.register\(\s*r?["']([^"']*)["']/gi)) {
      const inPlace = /\bpath\(\s*["']([^"']*)["']\s*,\s*include\(\s*router\.urls/.exec(text)?.[1] ?? '';
      for (const start of starts)
        for (const [method, end] of REST)
          add(source, match.index, method, join(start, inPlace, match[1]) + end);
    }
  }
}

// Calls, settings and ports

const ANY_TEXT = String.raw`(?:[$@frb]*["'\`]([^"'\`\n]*)["'\`]|(?:fmt\.Sprintf|String\.format)\(\s*"([^"\n]*)")`;
const CALLS: Record<Language, [RegExp, string][]> = {
  jvm: [
    [
      new RegExp(
        String.raw`\.(get|post|put|patch|delete)(?:For(?:Object|Entity|Location))\(\s*(?:\w+\s*\+\s*)?${ANY_TEXT}`,
        'g',
      ),
      'RestTemplate',
    ],
    [
      new RegExp(String.raw`\.(get|post|put|patch|delete)\(\)\s*\.uri\(\s*(?:\w+\s*\+\s*)?${ANY_TEXT}`, 'g'),
      'WebClient',
    ],
    [
      new RegExp(
        String.raw`\.exchange\(\s*(?:\w+\s*\+\s*)?${ANY_TEXT}[^;]{0,200}?HttpMethod\.(?<verb>\w+)`,
        'g',
      ),
      'RestTemplate',
    ],
  ],
  python: [
    [
      new RegExp(
        String.raw`\b(?:requests|httpx|session|client|http)\.(get|post|put|patch|delete)\(\s*(?:url\s*=\s*)?(?:[\w.]+\s*\+\s*)?${ANY_TEXT}`,
        'g',
      ),
      'HTTP',
    ],
  ],
  ruby: [
    [
      new RegExp(
        String.raw`\b(?:HTTParty|Faraday|RestClient|HTTP|connection|conn|client|http)\.(get|post|put|patch|delete)[\s(]+${ANY_TEXT}`,
        'g',
      ),
      'HTTP',
    ],
  ],
  csharp: [
    [
      new RegExp(
        String.raw`\.(Get|Post|Put|Patch|Delete)(?:FromJson|AsJson|String|Stream|ByteArray)?Async(?:<[^()]*>)?\(\s*(?:\w+\s*\+\s*)?${ANY_TEXT}`,
        'g',
      ),
      'HttpClient',
    ],
  ],
  go: [
    [new RegExp(String.raw`\bhttp\.(Get|Post)\(\s*(?:[\w.]+\s*\+\s*)?${ANY_TEXT}`, 'g'), 'net/http'],
    [
      new RegExp(
        String.raw`\bhttp\.NewRequest(?:WithContext)?\(\s*(?:[\w.()]+,\s*)?(?:"|http\.Method)(\w+)"?,\s*(?:[\w.]+\s*\+\s*)?${ANY_TEXT}`,
        'g',
      ),
      'net/http',
    ],
  ],
  php: [
    [
      new RegExp(
        String.raw`(?:\bHttp::(?:\w+\([^()]*\)\s*->\s*)*|\$(?:this->)?(?:client|http|httpClient)->)(get|post|put|patch|delete)\(\s*(?:[$\w>-]+(?:\([^()]*\))?\s*\.\s*)?${ANY_TEXT}`,
        'g',
      ),
      'HTTP',
    ],
    [
      new RegExp(
        String.raw`\$(?:this->)?(?:client|http|httpClient)->request\(\s*['"](\w+)['"]\s*,\s*(?:[$\w>-]+(?:\([^()]*\))?\s*\.\s*)?${ANY_TEXT}`,
        'g',
      ),
      'HTTP',
    ],
  ],
};

function scanCalls(source: Source, facts: Collector) {
  for (const [pattern, client] of CALLS[source.language])
    for (const match of source.text.matchAll(pattern)) {
      const isExchange = Boolean(match.groups?.['verb']);
      const [method, one, two] = isExchange
        ? [match.groups!['verb']!, match[1], match[2]]
        : [match[1]!, match[2], match[3]];
      // `%s/orders/%s`: the first is the address of the server, the others are values.
      const written = one ?? two!.replace(/^%\w/, '').replace(/%\w/g, '{value}');
      if (written.includes('/')) addCall(source, match.index, method.toUpperCase(), written, client, facts);
    }
}

function addCall(
  source: Source,
  at: number,
  method: string,
  written: string,
  client: string,
  facts: Collector,
) {
  const path = toPath(plain(written.replace(/^#?\$?\{[^{}]*\}(?=\/)/, '')));
  if (path)
    // Who catches the failure is not something a pattern can tell.
    facts.add(
      'call',
      `${method} ${path}`,
      { method, path, client, handled: null },
      source.path,
      lineAt(source.text, at),
    );
}

const ENV: Record<Language, RegExp> = {
  jvm: /\bSystem\.getenv\(\s*"(\w+)"|\$\{([A-Z][A-Z0-9_]+)(?::[^}]*)?\}/g,
  python:
    /\b(?:os\.)?(?:getenv|environ\.get|environ\.setdefault|config|env(?:\.\w+)?)\(\s*["']([A-Z][A-Z0-9_]+)["']|\benviron\[\s*["'](\w+)["']/g,
  ruby: /\bENV(?:\.fetch\(|\[)\s*["'](\w+)["']/g,
  csharp: /\bGetEnvironmentVariable\(\s*"(\w+)"/g,
  go: /\bos\.(?:Getenv|LookupEnv)\(\s*"(\w+)"|\b(?:env|envconfig):"([A-Z][A-Z0-9_]+)/g,
  php: /\b(?:env|getenv)\(\s*['"]([A-Z][A-Z0-9_]+)['"]|\$_ENV\[\s*['"](\w+)['"]/g,
};
/** The machine sets these, and nobody configures them. */
const MACHINE_ENV =
  /^(HOME|PATH|USER|PWD|SHELL|TMPDIR|TEMP|TMP|LANG|HOSTNAME|DJANGO_SETTINGS_MODULE|BUNDLE_GEMFILE)$/;

function scanEnv(source: Source, facts: Collector) {
  for (const match of source.text.matchAll(ENV[source.language]))
    addEnv(match[1] ?? match[2]!, source.path, lineAt(source.text, match.index), facts);
}
/** `class Settings(BaseSettings)`: each field in capitals is a variable. */
function scanSettingsClass({ path, text }: Source, facts: Collector) {
  if (/\(\s*BaseSettings\s*\)/.test(text))
    for (const match of text.matchAll(/^[ \t]+([A-Z][A-Z0-9_]+)\s*:/gm))
      addEnv(match[1]!, path, lineAt(text, match.index + 1), facts);
}
function addEnv(name: string, path: string, line: number, facts: Collector) {
  if (!MACHINE_ENV.test(name)) facts.add('env', name, { documented: false }, path, line);
}

const addPort = (value: string, path: string, line: number, facts: Collector) => {
  const port = Number(value);
  if (port > 0 && port < 65536) facts.add('port', String(port), { port }, path, line);
};

function scanPort(source: Source, facts: Collector) {
  const patterns: Partial<Record<Language, RegExp>> = {
    go: /\b(?:ListenAndServe|Run|Start|Listen)\(\s*"[\w.]*:(\d{2,5})"/g,
    python: /\b(?:run|uvicorn\.run)\([^)]*\bport\s*=\s*(\d{2,5})/g,
    ruby: /^\s*(?:set\s+:port,\s*|port\s+(?:ENV\.fetch\([^)]*\)\s*\{\s*)?)(\d{2,5})/gm,
  };
  const pattern = patterns[source.language];
  if (pattern)
    for (const match of source.text.matchAll(pattern))
      addPort(match[1]!, source.path, lineAt(source.text, match.index + match[0].length - 1), facts);
}

/** Settings files: Spring, ASP.NET and Docker Compose. */
function scanSettings(files: Map<string, string>, facts: Collector) {
  for (const [path, text] of files) {
    if (TEST_FILE.test(path)) continue;
    const isSpring = /(^|\/)(application|bootstrap)(-\w+)?\.(properties|ya?ml)$/.test(path);
    const isCompose = /(^|\/)(docker-)?compose(\.dev|\.override)?\.ya?ml$/.test(path);
    if (isSpring) {
      let section = '';
      for (const [index, row] of text.split('\n').entries()) {
        for (const [, name] of row.matchAll(/\$\{([A-Z][A-Z0-9_]+)(?::[^}]*)?\}/g))
          addEnv(name!, path, index + 1, facts);
        section = /^(\w[\w.-]*):/.exec(row)?.[1] ?? section;
        const [, port] =
          (/^server\.port\s*[=:]\s*(?:\$\{\w+:)?(\d{2,5})/.exec(row) ??
            (section === 'server' && /^\s+port:\s*(?:\$\{\w+:)?(\d{2,5})/.exec(row))) ||
          [];
        if (port && !/-\w+\.\w+$/.test(path)) addPort(port, path, index + 1, facts);
      }
    }
    if (/(^|\/)launchSettings\.json$/.test(path)) {
      const rows = text.split('\n');
      const line = rows.findIndex((row) => /"applicationUrl".*http:\/\/[^:"]+:\d+/.test(row));
      if (line >= 0) addPort(/http:\/\/[^:"]+:(\d+)/.exec(rows[line]!)![1]!, path, line + 1, facts);
    }
    if (isCompose) {
      // Only what is built here is this repository. The others are databases and the like.
      let [service, isOwn] = ['', false];
      const ports: [string, number][] = [];
      for (const [index, row] of `${text}\nend:`.split('\n').entries()) {
        const [, name] = /^(?: {2}|\t)?(\w[\w.-]*):\s*$/.exec(row) ?? [];
        if (name !== undefined && name !== service) {
          if (isOwn) for (const [port, line] of ports) addPort(port, path, line, facts);
          [service, isOwn] = [name, false];
          ports.length = 0;
        }
        if (/^\s+build:/.test(row)) isOwn = true;
        const [, port] = /^\s+-\s*["']?(?:[\d.]+:)?(\d{2,5}):\d{2,5}["']?\s*$/.exec(row) ?? [];
        if (port) ports.push([port, index + 1]);
      }
    }
  }
}

// Tests

const CASES: Record<Language, RegExp> = {
  jvm: /@(?:Test|ParameterizedTest|RepeatedTest)\b(?:\([^)]*\))?\s*(?:@[\w.]+(?:\((?:[^()"]|"[^"]*")*\))?\s*)*(?:(?:public|private|protected|internal|final|static|suspend)\s+)*(?:void|fun)\s+(?:`([^`]+)`|(\w+))/g,
  python: /^\s*(?:async\s+)?def\s+(test\w*)/gm,
  ruby: /^\s*(?:it|test|specify|scenario)[\s(]+["']([^"'\n]+)["']/gm,
  csharp:
    /\[(?:Fact|Theory|Test|TestCase|TestMethod)\b[^\n]*\]\s*(?:\[[^\n]*\]\s*)*(?:public|private|internal)\s+(?:async\s+)?[\w<>]+\s+(\w+)/g,
  go: /^func\s+(Test\w+)\(/gm,
  php: /\bfunction\s+(test\w+)|^\s*(?:it|test)\(\s*['"]([^'"\n]+)['"]/gm,
};

function scanTests(source: Source, facts: Collector) {
  const found = [...source.text.matchAll(CASES[source.language])];
  if (!found.length) return;
  const cases = [...new Set(found.map((match) => (match[1] ?? match[2])!))];
  const level = /\b(selenium|capybara|playwright|webdriver)\b/i.test(source.text) ? 'e2e' : 'unit';
  facts.add(
    'test',
    source.path,
    { level, cases },
    source.path,
    lineAt(source.text, found[0]!.index + found[0]![0].length - 1),
  );
}

// What the project is made of, and how it is run

type Purpose = 'install' | 'dev' | 'build' | 'test' | 'lint' | 'other';

function scanProjects(
  files: Map<string, string>,
  sources: Source[],
  facts: Collector,
  exists: (path: string) => boolean,
): Languages {
  const stack = new Set<string>();
  const named: string[] = [];
  let isPackage = false;
  /** Shallow files speak for the repository. */
  const all = (pattern: RegExp) =>
    [...files]
      .filter(([path]) => pattern.test(path) && !NOT_PRODUCT.test(path))
      .sort(([a], [b]) => a.split('/').length - b.split('/').length);
  const lineOf = (text: string, part: string | RegExp) =>
    Math.max(
      1,
      text.split('\n').findIndex((row) => (typeof part === 'string' ? row.includes(part) : part.test(row))) +
        1,
    );
  const depend = (name: string, version: string, path: string, line: number, dev = false) =>
    facts.add('dependency', name, { version: version || '*', dev }, path, line);
  const runtime = (name: string, version: string | undefined, path: string, line: number) => {
    if (version) facts.add('runtime', name, { version }, path, line);
  };
  const command = (type: string, purpose: Purpose, path: string, line: number, run = type) =>
    facts.add('command', type, { run, purpose, type }, path, line);
  const label = (labels: [RegExp, string][], text: string) => {
    for (const [pattern, name] of labels) if (pattern.test(text)) stack.add(name);
  };

  for (const [path, text] of files) {
    const [, tool] = /(?:^|\/)\.(java|python|ruby|go)-version$/.exec(path) ?? [];
    if (tool)
      runtime(
        tool,
        text
          .trim()
          .split('\n')[0]!
          .replace(/^ruby-/, ''),
        path,
        1,
      );
    if (/(^|\/)\.tool-versions$/.test(path))
      for (const [index, row] of text.split('\n').entries()) {
        const [, name, version] = /^([\w-]+)\s+(\S+)/.exec(row) ?? [];
        if (name)
          runtime(name.replace(/^nodejs$/, 'node').replace(/^golang$/, 'go'), version, path, index + 1);
      }
  }

  const poms = all(/(^|\/)pom\.xml$/);
  for (const [index, [path, text]] of poms.entries()) {
    const alone = text.replace(/<!--[\s\S]*?-->/g, blank);
    const own = alone.replace(
      /<(parent|dependencies|dependencyManagement|build|profiles|modules)>[\s\S]*?<\/\1>/g,
      '',
    );
    const group = /<groupId>([^<]+)</.exec(own)?.[1] ?? /<parent>[\s\S]*?<groupId>([^<]+)</.exec(alone)?.[1];
    const artifact = /<artifactId>([^<]+)</.exec(own)?.[1];
    if (artifact) named.push(`${group}:${artifact}`);
    for (const match of alone.matchAll(/<dependency>([\s\S]*?)<\/dependency>/g)) {
      const at = (tag: string) => new RegExp(`<${tag}>([^<]+)<`).exec(match[1]!)?.[1]?.trim() ?? '';
      depend(
        `${at('groupId')}:${at('artifactId')}`,
        at('version'),
        path,
        lineAt(alone, match.index),
        at('scope') === 'test',
      );
    }
    const [java, version] =
      /<(?:java\.version|maven\.compiler\.(?:release|source))>([^<$]+)</.exec(alone) ?? [];
    if (java) runtime('java', version, path, lineOf(text, java));
    const boot = /spring-boot-starter-parent<\/artifactId>\s*<version>([^<]+)</.exec(alone)?.[1];
    if (boot) stack.add(`Spring Boot ${boot.split('.')[0]}`);
    else if (/spring-boot/.test(alone)) stack.add('Spring Boot');
    if (index) continue;
    const mvn = exists('mvnw') ? './mvnw' : 'mvn';
    const plugin = poms.find(([, content]) => /spring-boot-maven-plugin/.test(content));
    command(`${mvn} install`, 'install', path, 1);
    if (plugin) {
      const folder = plugin[0].replace(/\/?pom\.xml$/, '');
      command(
        `${mvn}${folder && ` -pl ${folder}`} spring-boot:run`,
        'dev',
        plugin[0],
        lineOf(plugin[1], 'spring-boot-maven-plugin'),
      );
    }
    command(`${mvn} test`, 'test', path, 1);
  }

  const gradles = all(/(^|\/)build\.gradle(\.kts)?$/);
  if (gradles.length && !poms.length) {
    /** Without a settings file at the root, each folder is a project of its own. */
    const isOne =
      files.has('settings.gradle') ||
      files.has('settings.gradle.kts') ||
      files.has(gradles[0]![0].split('/').at(-1)!);
    const settings = all(/^settings\.gradle(\.kts)?$/)[0]?.[1] ?? '';
    const project = /rootProject\.name\s*=\s*["']([^"']+)/.exec(settings)?.[1];
    for (const [index, [path, text]] of gradles.entries()) {
      const clean = withoutComments(text, 'jvm');
      const group = /^\s*group\s*=?\s*["']([^"']+)/m.exec(clean)?.[1];
      const folder = path.replace(/\/?build\.gradle(\.kts)?$/, '');
      const name = folder ? folder.split('/').at(-1) : project;
      if (group && name) named.push(`${group}:${name}`);
      for (const match of clean.matchAll(
        /\b(\w*(?:[iI]mplementation|[aA]pi|[cC]ompileOnly|[rR]untimeOnly))[\s(]+["']([\w.-]+:[\w.-]+)(?::([^"'@]+))?["']/g,
      ))
        depend(match[2]!, match[3] ?? '', path, lineAt(clean, match.index), /^test/.test(match[1]!));
      const [java, version] =
        /(?:JavaLanguageVersion\.of\(|jvmToolchain\(|sourceCompatibility\s*=\s*(?:JavaVersion\.VERSION_)?["']?)(\d+)/.exec(
          clean,
        ) ?? [];
      if (java) runtime('java', version, path, lineOf(text, java));
      const [boot, major] = /org\.springframework\.boot["')\s]+version\s+["'](\d+)/.exec(clean) ?? [];
      if (boot) stack.add(`Spring Boot ${major}`);
      const isBoot = /org\.springframework\.boot|libs\.plugins\.spring\.?boot|spring-boot-starter/.test(
        clean,
      );
      const place = isOne ? '' : `${folder}/`;
      const gradle = `${place && `cd ${folder} && `}${exists(`${place}gradlew`) ? './gradlew' : 'gradle'}`;
      const task = folder && isOne ? `:${folder.replaceAll('/', ':')}:` : '';
      if (isBoot && !/apply\s+false/.test(clean))
        command(`${gradle} ${task}bootRun`, 'dev', path, lineOf(text, /springframework\.boot|spring-?boot/));
      else if (
        /\bapplication\b|id\(?["']application["']/.test(/plugins\s*\{[\s\S]*?\}/.exec(clean)?.[0] ?? '')
      )
        command(`${gradle} ${task}run`, 'dev', path, lineOf(text, /application/));
      if (/maven-publish|java-library/.test(clean)) isPackage = true;
      if (index && isOne) continue;
      command(`${gradle} build`, 'install', path, 1);
      command(`${gradle} test`, 'test', path, 1);
    }
  }
  if (poms.length || gradles.length) {
    const kotlin = sources.filter(({ path }) => path.endsWith('.kt')).length;
    const jvm = sources.filter(({ language }) => language === 'jvm').length;
    if (jvm) stack.add(kotlin > jvm / 2 ? 'Kotlin' : 'Java');
  }

  const python = sources.filter(({ language }) => language === 'python');
  const requirements = all(/(^|\/)requirements[\w-]*\.txt$/);
  const pyprojects = all(/(^|\/)pyproject\.toml$/);
  const [pyproject] = pyprojects;
  if (requirements.length || pyproject || files.has('setup.py') || files.has('manage.py')) {
    stack.add('Python');
    const wanted: string[] = [];
    const need = (name: string, version: string, path: string, line: number, dev = false) => {
      wanted.push(name.toLowerCase());
      depend(name.toLowerCase(), version, path, line, dev);
    };
    for (const [path, text] of requirements)
      for (const [index, row] of text.split('\n').entries()) {
        const [, name, version = ''] = /^([\w.-]+)(?:\[[^\]]*\])?\s*([=<>~!][^#;]*)?/.exec(row) ?? [];
        if (name && !/^-/.test(row)) need(name, version.trim(), path, index + 1, /dev|test/.test(path));
      }
    for (const [path, text] of pyprojects) {
      let section = '';
      let open = false;
      for (const [index, row] of text.split('\n').entries()) {
        section = /^\[([^\]]+)\]/.exec(row)?.[1] ?? section;
        const [, name] = /^name\s*=\s*["']([^"']+)/.exec(row) ?? [];
        if (name && /^(project|tool\.poetry)$/.test(section)) named.push(name.toLowerCase());
        if (/^requires-python/.test(row)) runtime('python', /["']([^"']+)/.exec(row)?.[1], path, index + 1);
        if (/^tool\.poetry(\.group\.\w+)?\.dependencies$/.test(section)) {
          const [, key, version] = /^([\w.-]+)\s*=\s*(?:\{.*?version\s*=\s*)?["']([^"']+)/.exec(row) ?? [];
          if (key === 'python') runtime('python', version, path, index + 1);
          else if (key) need(key, version!, path, index + 1, section.includes('group'));
        }
        if (
          /^(project|dependency-groups|project\.optional-dependencies)$/.test(section) &&
          /^[\w-]+\s*=\s*\[/.test(row)
        )
          open = /^dependencies/.test(row) || section !== 'project';
        if (open)
          for (const [, key, version = ''] of row.matchAll(
            /["']([A-Za-z][\w.-]*)(?:\[[^\]]*\])?\s*([=<>~!][^"';]*)?/g,
          ))
            need(key!, version.trim(), path, index + 1, section !== 'project');
        if (/\]\s*,?\s*$/.test(row.replace(/\[[^\]]*\]/g, ''))) open = false;
      }
    }
    label(
      [
        [/^fastapi$/m, 'FastAPI'],
        [/^django$/m, 'Django'],
        [/^flask$/m, 'Flask'],
      ],
      wanted.join('\n'),
    );
    const has = (name: string) => wanted.includes(name);
    const isPoetry = Boolean(pyproject && /\[tool\.poetry/.test(pyproject[1]));
    const [first] = requirements;
    const prefix = isPoetry ? 'poetry run ' : exists('uv.lock') ? 'uv run ' : '';
    if (isPoetry) command('poetry install', 'install', pyproject![0], lineOf(pyproject![1], '[tool.poetry'));
    else if (exists('uv.lock')) command('uv sync', 'install', pyproject![0], 1);
    else if (first) command(`pip install -r ${first[0]}`, 'install', first[0], 1);
    else if (pyproject) command('pip install -e .', 'install', pyproject[0], 1);
    const [manage] = all(/(^|\/)manage\.py$/);
    if (manage) {
      const line = lineOf(manage[1], 'execute_from_command_line');
      command(`${prefix}python ${manage[0]} runserver`, 'dev', manage[0], line);
      if (!has('pytest')) command(`${prefix}python ${manage[0]} test`, 'test', manage[0], line);
    } else {
      const app = python.flatMap((source) => {
        const match = /^(\w+)\s*(?::\s*\w+\s*)?=\s*(FastAPI|Flask)\(/m.exec(source.text);
        return match ? [{ source, match }] : [];
      })[0];
      // Imports start at the folder that has the project file.
      const home =
        [...pyprojects, ...requirements]
          .map(([path]) => path.replace(/[^/]+$/, ''))
          .filter((folder) => app?.source.path.startsWith(folder))
          .sort((a, b) => b.length - a.length)[0] ?? '';
      const enter = home ? `cd ${home.slice(0, -1)} && ` : '';
      const module = app?.source.path
        .slice(home.length)
        .replace(/^src\//, '')
        .replace(/(\/__init__)?\.py$/, '')
        .replaceAll('/', '.');
      if (app)
        command(
          app.match[2] === 'FastAPI'
            ? `${enter}${prefix}uvicorn ${module}:${app.match[1]} --reload`
            : `${enter}${prefix}flask --app ${module} run`,
          'dev',
          app.source.path,
          lineAt(app.source.text, app.match.index),
        );
      else isPackage ||= Boolean(pyproject);
    }
    if (
      has('pytest') ||
      files.has('pytest.ini') ||
      pyprojects.some(([, text]) => /\[tool\.pytest/.test(text))
    ) {
      const path = files.has('pytest.ini')
        ? 'pytest.ini'
        : ([...pyprojects, ...requirements].find(([, text]) => text.includes('pytest')) ??
            pyproject ??
            first!)[0];
      command(`${prefix}pytest`, 'test', path, lineOf(files.get(path)!, 'pytest'));
    }
  }

  const [gemfile] = all(/(^|\/)Gemfile$/);
  const [gemspec] = all(/^[^/]+\.gemspec$/);
  if (gemspec) {
    const name = /\.name\s*=\s*["']([^"']+)/.exec(gemspec[1])?.[1];
    if (name) named.push(name);
    isPackage = true;
  }
  if (gemfile || gemspec) {
    stack.add('Ruby');
    const [path, text] = (gemfile ?? gemspec)!;
    const gems = new Map<string, string>();
    let group = '';
    for (const [index, row] of text.split('\n').entries()) {
      if (/^\s*group\b/.test(row)) group = row;
      else if (/^end/.test(row)) group = '';
      const [, name, version = ''] =
        /^\s*(?:gem|\w+\.add_(?:runtime_)?dependency)[\s(]+["']([^"']+)["'](?:,\s*["']([^"']+)["'])?/.exec(
          row,
        ) ?? [];
      if (name) gems.set(name, version);
      if (name) depend(name, version, path, index + 1, /test|development/.test(group + row));
      const [, ruby] = /^\s*ruby\s+["']([^"']+)["']/.exec(row) ?? [];
      runtime('ruby', ruby, path, index + 1);
    }
    if (gems.has('rails')) stack.add(`Rails ${/\d+/.exec(gems.get('rails')!)?.[0] ?? ''}`.trim());
    if (gems.has('sinatra')) stack.add('Sinatra');
    command('bundle install', 'install', path, 1);
    if (gems.has('rails') && !gemspec)
      command('bin/rails server', 'dev', path, lineOf(text, /["']rails["']/));
    else if (files.has('config.ru')) command('bundle exec rackup', 'dev', 'config.ru', 1);
    if ([...gems.keys()].some((name) => name.startsWith('rspec')))
      command('bundle exec rspec', 'test', path, lineOf(text, 'rspec'));
    else if (gems.has('rails') && [...files.keys()].some((file) => /^test\/.+_test\.rb$/.test(file)))
      command('bin/rails test', 'test', path, lineOf(text, /["']rails["']/));
  }

  const projects = all(/\.csproj$/);
  if (projects.length) {
    stack.add('C#');
    let hasTests = false;
    for (const [path, text] of projects) {
      const isTest = /Microsoft\.NET\.Test\.Sdk/.test(text);
      const name =
        /<PackageId>([^<]+)</.exec(text)?.[1] ??
        path
          .split('/')
          .at(-1)!
          .replace(/\.csproj$/, '');
      const target = /<TargetFrameworks?>([^<;]+)/.exec(text)?.[1];
      runtime('.net', target?.replace(/^net(?=\d)/, ''), path, lineOf(text, '<TargetFramework'));
      for (const match of text.matchAll(/<PackageReference\s+Include="([^"]+)"(?:\s+Version="([^"]+)")?/g))
        depend(match[1]!, match[2] ?? '', path, lineAt(text, match.index), isTest);
      if (isTest) {
        if (!hasTests) command('dotnet test', 'test', path, lineOf(text, 'Microsoft.NET.Test.Sdk'));
        hasTests = true;
      } else if (/Sdk="Microsoft\.NET\.Sdk\.Web"/.test(text)) {
        stack.add('ASP.NET Core');
        command(`dotnet run --project ${path}`, 'dev', path, 1);
      } else {
        named.push(name);
        isPackage ||= /<PackageId>|<IsPackable>true|<GeneratePackageOnBuild>true/.test(text);
      }
    }
    command('dotnet restore', 'install', projects[0]![0], 1);
  }

  const [mod] = all(/(^|\/)go\.mod$/);
  if (mod) {
    const [path, text] = mod;
    stack.add('Go');
    const module = /^module\s+(\S+)/m.exec(text)?.[1];
    if (module) named.push(module);
    runtime('go', /^go\s+(\S+)/m.exec(text)?.[1], path, lineOf(text, /^go\s/));
    for (const [index, row] of text.split('\n').entries()) {
      const [, name, version] =
        /^\s*(?:require\s+)?([\w-]+\.[\w./-]+)\s+(v\S+)(?!.*\/\/ indirect)/.exec(row) ?? [];
      if (name) depend(name, version!, path, index + 1);
    }
    label(
      [
        [/gin-gonic\/gin /, 'Gin'],
        [/labstack\/echo/, 'Echo'],
        [/go-chi\/chi/, 'chi'],
        [/gofiber\/fiber/, 'Fiber'],
        [/gorilla\/mux/, 'Gorilla Mux'],
      ],
      text,
    );
    command('go mod download', 'install', path, 1);
    const mains = sources.filter(
      (source) =>
        source.language === 'go' &&
        /^package main\b/m.test(source.text) &&
        /^func main\(\)/m.test(source.text),
    );
    for (const { path: file, text: code } of mains.slice(0, 5)) {
      const folder = file.replace(/\/?[^/]+$/, '');
      // Each go.mod is a project of its own.
      const home = all(/(^|\/)go\.mod$/)
        .map(([path]) => path.replace(/\/?go\.mod$/, ''))
        .filter((path) => !path || folder === path || folder.startsWith(`${path}/`))
        .at(-1);
      const inner = home ? folder.slice(home.length + 1) : folder;
      command(
        `${home ? `cd ${home} && ` : ''}go run ${inner ? `./${inner}` : '.'}`,
        'dev',
        file,
        lineOf(code, /^func main\(\)/),
      );
    }
    isPackage ||= !mains.length;
    const test = [...files.keys()].find((file) => file.endsWith('_test.go'));
    if (test) command('go test ./...', 'test', test, 1);
  }

  const composer = files.get('composer.json');
  if (composer) {
    stack.add('PHP');
    const name = /"name"\s*:\s*"([^"]+)"/.exec(composer)?.[1];
    if (name) named.push(name);
    let section = '';
    for (const [index, row] of composer.split('\n').entries()) {
      section = /^\s{0,4}"([\w-]+)"\s*:\s*[{[]/.exec(row)?.[1] ?? section;
      const [, key, version] = /"([\w./-]+)"\s*:\s*"([^"]+)"/.exec(row) ?? [];
      if (!key || !/^require(-dev)?$/.test(section)) continue;
      if (key === 'php') runtime('php', version, 'composer.json', index + 1);
      else depend(key, version!, 'composer.json', index + 1, section === 'require-dev');
    }
    label(
      [
        [/"laravel\/framework"/, 'Laravel'],
        [/"symfony\/framework-bundle"/, 'Symfony'],
        [/"slim\/slim"/, 'Slim'],
      ],
      composer,
    );
    command('composer install', 'install', 'composer.json', 1);
    if (files.has('artisan')) {
      command('php artisan serve', 'dev', 'artisan', 1);
      command('php artisan test', 'test', 'artisan', 1);
    } else if (/"phpunit\/phpunit"/.test(composer))
      command('vendor/bin/phpunit', 'test', 'composer.json', lineOf(composer, 'phpunit/phpunit'));
    isPackage ||= /"type"\s*:\s*"library"/.test(composer);
  }

  const make = files.get('Makefile');
  if (make) {
    const rows = make.split('\n');
    for (const [index, row] of rows.entries()) {
      const [, target] = /^([a-zA-Z][\w-]*)\s*:(?!=)/.exec(row) ?? [];
      if (!target) continue;
      const recipe = /^\t[@-]*\s*(.+)/.exec(rows[index + 1] ?? '')?.[1];
      if (recipe) command(`make ${target}`, purposeOf(target), 'Makefile', index + 1, recipe);
    }
  }
  const [compose] = all(/^(docker-)?compose\.ya?ml$/);
  if (compose)
    command(
      'docker compose up',
      facts.all('command').some(({ data }) => data.purpose === 'dev') ? 'other' : 'dev',
      compose[0],
      1,
    );

  return { name: named[0], isPackage, stack: [...stack] };
}

function purposeOf(target: string): Purpose {
  if (/^(install|setup|deps|bootstrap|init)$/.test(target)) return 'install';
  if (/^(run|start|serve|dev|up|server)$/.test(target)) return 'dev';
  if (/test/.test(target)) return 'test';
  if (/lint|fmt|format/.test(target)) return 'lint';
  return /build|compile/.test(target) ? 'build' : 'other';
}
