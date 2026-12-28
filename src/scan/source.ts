import type { CallExpression, JSXElement, NewExpression, Node, ObjectExpression } from '@babel/types';
import type { Certainty, FederationTech } from '../model.ts';
import {
  calleeName,
  importSource,
  isScript,
  keyOf,
  property,
  shortName,
  walk,
  type Module,
  type Project,
  type Resolved,
} from './ast.ts';
import type { Collector } from './collector.ts';
import { allOf, enclosingName, Usage } from './usage.ts';

export const TEST_FILE =
  /(\.(test|spec|cy|e2e)\.[cm]?[jt]sx?$)|(^|\/)(__tests__|tests?|cypress|e2e|spec)\/.+\.([cm]?[jt]sx?|java|kt|py|rb|php|cs)$|(Tests?|IT)\.(java|kt|cs|php)$|_test\.(go|py|rb)$|_spec\.rb$|(^|\/)(test_[^/]*|conftest)\.py$|\.\w*Tests?\/.+\.cs$/;
/** Code that never runs for a user: mocks, test setup, stories and build scripts. */
const NOT_PRODUCT =
  /(^|\/)(__mocks__|mocks|\.storybook)\/|(^|[/.-])(mocks?|stories|setupTests|(jest|vitest)[.-]setup)([.-]|\.[cm]?[jt]sx?$)|^(scripts|tools)\//i;
export const CONFIG_FILE =
  /(^|\/)(webpack|rspack|rsbuild|vite|next|craco|vue|module-federation|federation)[\w.-]*\.[cm]?[jt]s$/;
const HTTP_METHOD = /^(get|post|put|patch|delete)$/;
const CLIENT_NAME = /^(axios|ky|got|\$?http|\w*(api|client|http|axios|request)\w*)$/i;
const SERVER_NAME = /^(app|router|server|fastify|routes?)$/i;
const SERVER_FACTORY = /^(express|Router|fastify|Fastify|createRouter|Hono|Koa)$/;
const BUS_NAME = /bus|event|emitter|pubsub|broker|mediator|channel|hub/i;
const FLAG_READER =
  /^(use(Feature)?Flag|useFeature|useFeatureFlag|isFeatureEnabled|isEnabled|hasFeature|getFeatureFlag|variation|(bool|string|number|json)Variation|getBooleanValue|getTreatment)$/;
const LIBRARY_ENV =
  /^(NODE_ENV|MODE|DEV|PROD|SSR|BASE_URL|PUBLIC_URL|CI|PORT|HOME|PATH|PWD|USER|TZ|VITEST\w*|JEST_WORKER_ID|GITHUB_\w+|npm_\w+)$/;
const MAP_LIKE = /cache|map|store|header|param|cookie|storage|registry|set$/i;
const BROWSER_EVENT =
  /^(abort|animation\w+|before\w+|blur|cancel|canplay|change|click|close|composition\w+|contextmenu|copy|cut|dblclick|DOMContentLoaded|drag\w*|drop|ended|error|focus\w*|fullscreenchange|gotpointercapture|hashchange|input|invalid|key\w+|languagechange|load\w*|message(error)?|mouse\w+|offline|online|page(show|hide)|paste|pause|play\w*|pointer\w+|popstate|progress|ratechange|readystatechange|rejectionhandled|reset|resize|scroll\w*|securitypolicyviolation|seek\w+|select\w*|slotchange|storage|submit|suspend|timeupdate|toggle|touch\w+|transition\w+|unhandledrejection|unload|(after|before)print|appinstalled|(device)?orientation\w*|devicemotion|fullscreenerror|visibilitychange|volumechange|waiting|wheel|open|exit|data|end|finish|connection|listening|disconnect|connect|uncaughtException|SIG\w+)$/;

/** Code that puts something on the page at one address. */
export interface Place {
  module: Module;
  /** What only this address shows, loads or checks. */
  content: Node[];
  /** Routes that continue this address but were written somewhere else: `children: orderRoutes`. */
  more: Node[];
  /** Content of the routes around this one, from the outside in. The same route always gives the same list. */
  layouts: Node[][];
  /** Absent when the address does not come from the code: in Next.js it is the path of the file. */
  line?: number;
}

/** One address of the repository. */
export interface Screen {
  address: string;
  file: string;
  /** Absent when the address shows nothing by itself and only gathers other routes. */
  fact?: string;
  places: Place[];
}

/** Everything the linker needs that is not a fact: how files and names connect inside the repository. */
export interface SourceScan {
  screens: Screen[];
  /** Applications that the code mounts at some addresses, by the id of the fact. */
  mounts: Map<string, Place>;
  /** What the code does that no fact can name. Claims of absence must stay silent about these. */
  unknown: {
    /** Some exposed modules come from an expression that could not be read. */
    exposes: boolean;
    /** Some remote module is loaded by a name only known at runtime. */
    loads: boolean;
    /** Browser storage areas written with a key only known at runtime. */
    writes: Set<string>;
    /** Texts handed to functions that are not known readers: they may be what listens or writes. */
    mentions: Set<string>;
  };
}

interface Wrapper {
  file: string;
  name: string;
  argument: number;
  before: string;
  after: string;
  method?: string;
  handled: boolean;
}
interface Mount {
  prefix: string;
  file: string;
  target: string | undefined;
}

export function scanSource(
  project: Project,
  facts: Collector,
  dependencies: Set<string>,
  packageName: string,
): SourceScan {
  const usage = new Usage(project, (path) => !TEST_FILE.test(path) && !NOT_PRODUCT.test(path));
  const screens = new Map<string, Screen>();
  const applications: SourceScan['mounts'] = new Map();
  /** One list for each route, so that the same layout is recognised around several of them. */
  const contents = new Map<Node, Node[]>();
  const wrappers: Wrapper[] = [];
  /** The request inside a wrapper is counted where the wrapper is called, not here. */
  const forwarded = new Set<Node>();
  const mounts: Mount[] = [];
  const unknown: SourceScan['unknown'] = {
    exposes: false,
    loads: false,
    writes: new Set(),
    mentions: new Set(),
  };
  const line = (node: Node) => [node.loc?.start.line ?? 1, node.loc?.end.line ?? 1] as const;

  const modules = [...project.modules.values()];
  for (const module of modules) walk(module.ast, (node) => readFederation(node, module));
  const remotes = new Set([
    ...facts.all('remote').map((fact) => fact.name),
    ...facts.all('remote').map((fact) => fact.data.container),
  ]);
  const app = modules.filter(
    (module) => ![TEST_FILE, CONFIG_FILE, NOT_PRODUCT].some((kind) => kind.test(module.path)),
  );
  if (!facts.all('container').length) for (const module of app) readLifecycle(module);
  for (const module of app) walk(module.ast, (node, parents) => readServerMount(node, module, parents));
  for (const module of app) walk(module.ast, (node, parents) => readNode(node, module, parents));
  for (const module of app) walk(module.ast, (node, parents) => readWrapperCall(node, module, parents));
  for (const module of modules) if (TEST_FILE.test(module.path)) readTests(module);
  if (dependencies.has('next')) readNextRoutes();
  return { screens: [...screens.values()], mounts: applications, unknown };

  // Module Federation, in any bundler: recognised by the shape of the options, not by the plugin name.
  function readFederation(node: Node, module: Module) {
    if (node.type === 'ObjectExpression') {
      // `{ ...base, name: 'cart' }`: what was spread counts too.
      const keys = node.properties.some((p) => p.type === 'SpreadElement')
        ? new Set(project.entries({ node, module }).map((entry) => entry.key))
        : undefined;
      const has = (name: string) => property(node, name) !== undefined || (keys?.has(name) ?? false);
      if (has('exposes') || (has('remotes') && (has('name') || has('shared'))))
        readFederationOptions(node, module);
      const org = property(node, 'orgName');
      const app = property(node, 'projectName');
      if (org && app) {
        const name = `@${project.text(org, module)}/${project.text(app, module)}`;
        facts.add('container', name, { tech: 'single-spa' }, module.path, ...line(node));
        facts.add('expose', '.', { module: '.', target: entryFile(name) }, module.path, ...line(node));
      }
    }
    if (node.type === 'CallExpression' && calleeName(node.callee as Node) === 'registerApplication')
      readApplication(node, module);
    // Module Federation runtime: `registerRemotes([{ name, entry, alias }])`.
    if (node.type === 'CallExpression' && calleeName(node.callee as Node) === 'registerRemotes') {
      const list = node.arguments[0] && project.resolve(node.arguments[0] as Node, module);
      if (list?.node.type !== 'ArrayExpression') return;
      for (const item of list.node.elements) {
        const object = item ? project.object(item as Node, list.module) : undefined;
        if (object) addRemote(undefined, { node: object.node, module: object.module }, item as Node);
      }
    }
  }

  /** single-spa apps that never write their public name: what identifies them is exporting the lifecycle. */
  function readLifecycle(module: Module) {
    const mount = module.exports.get('mount');
    if (!mount || !module.exports.has('bootstrap') || !module.exports.has('unmount')) return;
    const line = 'type' in mount ? (mount.loc?.start.line ?? 1) : 1;
    facts.add('container', packageName, { tech: 'single-spa' }, module.path, line);
    facts.add('expose', '.', { module: '.', target: module.path }, module.path, line);
  }

  function entryFile(container: string): string | undefined {
    const name = container.split('/')[1];
    return (
      [...project.paths].find((path) => new RegExp(`^src/([\\w-]+-)?${name}\\.[jt]sx?$`).test(path)) ??
      [...project.paths].find((path) => /^src\/(index|main)\.[jt]sx?$/.test(path))
    );
  }

  function addRemote(key: string | undefined, value: Resolved, at: Node) {
    const object = project.object(value.node, value.module);
    const read = (field: string) => {
      const node = object && property(object.node, field);
      return node ? project.text(node, object.module) : undefined;
    };
    const text = object ? undefined : project.text(value.node, value.module);
    // A `promise new Promise(...)` remote is code, and an `@` inside it names nothing.
    const [, container, url] = /^(?!promise\s)([^@{}\s]+)@(.+)$/s.exec(text ?? '') ?? [];
    const alias = key ?? read('alias') ?? read('name') ?? container;
    if (!alias) return;
    facts.add(
      'remote',
      alias,
      {
        container: container ?? read('name') ?? alias,
        url: cleanUrl(url ?? read('entry') ?? read('external') ?? text),
      },
      value.module.path,
      ...line(at),
    );
  }

  function readFederationOptions(options: ObjectExpression, module: Module) {
    const whole = new Map(
      project.entries({ node: options, module }).map((entry) => [entry.key, entry.value]),
    );
    const field = (key: string) => whole.get(key)?.node ?? property(options, key);
    const name = property(options, 'name');
    const own = name && project.text(name, module);
    const tech: FederationTech = /native-federation/.test(module.lines.join('\n'))
      ? 'native-federation'
      : 'module-federation';
    const entry = field('filename');
    if (own)
      facts.add(
        'container',
        own,
        { tech, entry: (entry && project.text(entry, module)) ?? 'remoteEntry.js' },
        module.path,
        ...line(name),
      );
    const list = (key: string) => {
      const node = field(key);
      const from = whole.get(key)?.module ?? module;
      const found = node && project.resolve(node, from);
      if (found?.node.type === 'ArrayExpression')
        return found.node.elements
          .filter((e): e is Exclude<typeof e, null> => e !== null)
          .map((e) => ({ key: undefined, value: { node: e as Node, module: found.module }, at: e as Node }));
      const object = project.object(node, from);
      const spreads = object?.node.properties.some(
        (p) => p.type === 'SpreadElement' && !project.object(p.argument, object.module),
      );
      if (key === 'exposes' && node && (!object || spreads)) unknown.exposes = true;
      return object ? project.entries(object) : [];
    };
    for (const { key, value, at } of list('exposes')) {
      if (!key) continue;
      const object = project.object(value.node, value.module);
      const file = object ? property(object.node, 'import') : value.node;
      const source = file && project.text(file, value.module);
      const root = { ...module, path: 'config.js' };
      facts.add(
        'expose',
        key,
        {
          module: key,
          target: source && project.locate(source.startsWith('.') ? source : `./${source}`, root.path),
        },
        value.module.path,
        ...line(at),
      );
    }
    for (const { key, value, at } of list('remotes')) addRemote(key, value, at);
    for (const { key, value, at } of list('shared')) {
      const name = key ?? project.text(value.node, value.module);
      if (!name) continue;
      const object = project.object(value.node, value.module);
      const options = new Map(object && project.entries(object).map((entry) => [entry.key, entry.value]));
      const singleton = options.get('singleton');
      const version = options.get('requiredVersion') ?? options.get('version');
      const fact = facts.add(
        'shared',
        name,
        {
          // Only what is certainly false is reported as not singleton.
          singleton:
            singleton !== undefined &&
            (project.resolve(singleton.node, singleton.module).node as { value?: unknown }).value !== false,
          version: version && project.text(version.node, version.module),
        },
        value.module.path,
        ...line(at),
      );
      // A base configuration read on its own must not undo what the final one declares.
      fact.data.singleton ||=
        singleton !== undefined &&
        (project.resolve(singleton.node, singleton.module).node as { value?: unknown }).value !== false;
    }
  }

  function readApplication(node: CallExpression, module: Module) {
    const [first, , third] = node.arguments as Node[];
    const options = project.object(first, module);
    const name = options ? property(options.node, 'name') : first;
    const when = options ? property(options.node, 'activeWhen') : third;
    const container = name && project.text(name, module);
    if (!container) return;
    const activeWhen = when ? addressesIn(when, module) : [];
    const fact = facts.add('mount', container, { container, activeWhen }, module.path, ...line(node));
    if (activeWhen?.length !== 0)
      applications.set(fact.id, { module, content: [node], more: [], layouts: [], line: line(node)[0] });
  }

  /**
   * Addresses that turn an application on. single-spa goes by how the address begins, so `/` means all of them, and
   * a condition such as "everywhere but the login" is told as everywhere.
   */
  function addressesIn(when: Node, module: Module): string[] | null {
    const target = project.resolve(when, module);
    const found = new Set<string>();
    let always = false;
    walk(target.node, (node, parents) => {
      const parent = parents.at(-1);
      const compared = parent?.type === 'BinaryExpression' ? parent.operator : '';
      if (node.type === 'UnaryExpression' && node.operator === '!') always = true;
      if (node.type === 'BooleanLiteral' && /^(Arrow|Return)/.test(parent?.type ?? '')) always ||= node.value;
      if (node.type !== 'StringLiteral' || !node.value) return;
      const exact =
        compared !== '' ||
        (parent?.type === 'CallExpression' &&
          parent.arguments.some((argument) => argument.type === 'BooleanLiteral' && argument.value));
      // What comes after `#` is the address in products that use it.
      const address = `/${node.value.replace(/^#?\/?|\/$/g, '')}`;
      if (compared.startsWith('!') || (address === '/' && !exact)) always = true;
      found.add(address);
    });
    return always ? [] : found.size ? [...found] : null;
  }

  function readServerMount(node: Node, module: Module, parents: Node[]) {
    if (node.type !== 'CallExpression') return;
    const method = calleeName(node.callee as Node);
    const [first, ...rest] = node.arguments as Node[];
    // Express `app.use('/api', router)` and Fastify `app.register(routes, { prefix: '/api' })`.
    const options = method === 'register' ? project.object(rest[0], module) : undefined;
    const registered = options && property(options.node, 'prefix');
    if ((method === 'use' && first && rest.length) || (first && registered)) {
      const prefix = project.text(registered ?? first, module);
      const target = registered ? first : rest.at(-1)!;
      const router =
        importSource(target) ??
        (target.type === 'Identifier' ? module.imports.get(target.name)?.source : undefined);
      if (prefix?.startsWith('/'))
        mounts.push({
          prefix,
          file: module.path,
          target: router
            ? project.locate(router, module.path)
            : target.type === 'Identifier'
              ? `${module.path}#${target.name}`
              : undefined,
        });
    }
    // const get = (path) => fetch(`${BASE}${path}`): remembered so that calls to `get` count as requests.
    const url = first && isDirectRequest(node, module) ? requestUrl(node, module) : undefined;
    const fn = parents.findLast((parent) => /Function|Method/.test(parent.type)) as
      { params?: Node[] } | undefined;
    if (!url || !fn?.params) return;
    // A wrapper that catches inside covers whoever calls it.
    const handled = usage.caught(parents, node);
    fn.params.forEach((param, argument) => {
      const name = shortName(param.type === 'AssignmentPattern' ? (param.left as Node) : param);
      const [before, after] = url.path.split(`{${name}}`);
      if (after === undefined || before!.endsWith('/') || before!.includes('?')) return;
      // A tail glued to the text before it (`${BASE}${path}`) is no address of its own.
      if (!after && before && !before.endsWith('}')) forwarded.add(node);
      wrappers.push({
        file: module.path,
        name: enclosingName(parents),
        argument,
        before: before!,
        after,
        method: url.method,
        handled,
      });
    });
  }

  function isDirectRequest(node: CallExpression, module: Module): boolean {
    const callee = node.callee as Node;
    if (callee.type === 'Identifier') {
      const source = module.imports.get(callee.name)?.source;
      if (source && project.locate(source, module.path)) return false;
      if (/^(fetch|axios|ky|got|request)$/.test(callee.name)) return true;
      if (source === undefined || source.startsWith('.')) return false;
      // SWR takes the address as its key, but a key such as `'settings'` is only a name.
      if (/^useSWR(Immutable|Infinite)?$/.test(callee.name)) {
        const key = project.text(node.arguments[0] as Node, module);
        return key === undefined || key.includes('/');
      }
      // Many companies wrap fetch in a package of their own.
      return /(Fetch|Request)$/.test(callee.name);
    }
    if (callee.type !== 'MemberExpression') return false;
    const method = calleeName(callee);
    if (method === 'fetch') return /^(window|globalThis|self)$/.test(shortName(callee.object as Node));
    if (!HTTP_METHOD.test(method) && !(method === 'request' && shortName(callee.object as Node) === 'axios'))
      return false;
    const owner = shortName(callee.object as Node);
    if (!CLIENT_NAME.test(owner) || module.imports.get(owner)?.source === 'msw') return false;
    // `apiCache.get('x')` and `request.get('host')` share the shape of a request and are not one.
    if (MAP_LIKE.test(owner)) return false;
    const first = node.arguments[0] as Node | undefined;
    if (/^req(uest)?$/i.test(owner) && first && !project.text(first, module)?.includes('/')) return false;
    const target = project.resolve(callee.object as Node, module);
    if (target.node.type === 'NewExpression') {
      // An instance of a class of this repository is a wrapper; `new Map()` is not even that.
      const made = project.resolve(target.node.callee as Node, target.module).node;
      if (
        made.type === 'ClassDeclaration' ||
        /Map$|Set$|Params$|Data$|Headers$/.test(calleeName(target.node.callee as Node))
      )
        return false;
    }
    // An object with its own get/post in this repository is a wrapper, read by `readWrapperCall`.
    return target.node.type !== 'ObjectExpression';
  }

  function requestUrl(
    node: CallExpression,
    module: Module,
  ): { path: string; method: string | undefined } | undefined {
    const [first, second] = node.arguments as Node[];
    if (!first) return undefined;
    const config = project.object(first, module) ?? project.object(second, module);
    const field = (name: string) => {
      const value = config && property(config.node, name);
      return value && project.text(value, config.module);
    };
    const named = calleeName(node.callee as Node).toLowerCase();
    const path = project.object(first, module)
      ? field('url')
      : (project.text(first, module) ?? placeholders(first));
    if (path === undefined) return undefined;
    const client =
      node.callee.type === 'MemberExpression'
        ? project.resolve(node.callee.object as Node, module)
        : undefined;
    const base =
      client?.node.type === 'CallExpression' && client.node.arguments[0]
        ? project.object(client.node.arguments[0] as Node, client.module)
        : undefined;
    const baseUrl = base && property(base.node, 'baseURL');
    const prefix = baseUrl ? (project.text(baseUrl, base.module) ?? '') : '';
    // A method that only exists at runtime is not guessed as GET.
    const declared = config && property(config.node, 'method');
    if (!HTTP_METHOD.test(named) && declared && field('method') === undefined) return undefined;
    if (named === 'fetch' && second && !project.object(second, module)) return undefined;
    return {
      path:
        prefix && !/^https?:/.test(path)
          ? prefix.replace(/\/$/, '') + (path.startsWith('/') ? '' : '/') + path
          : path,
      method: HTTP_METHOD.test(named) ? named.toUpperCase() : field('method')?.toUpperCase(),
    };
  }

  function addCall(
    path: string,
    method: string,
    client: string,
    node: Node,
    module: Module,
    parents: Node[],
    inside = false,
  ) {
    const clean = toPath(path);
    if (!clean) return;
    const handled =
      inside ||
      (usage.interceptsErrors && !/fetch$/i.test(client)) ||
      usage.requestHandled(module, node, parents);
    const fact = facts.add(
      'call',
      `${method} ${clean}`,
      { method, path: clean, client, handled },
      module.path,
      ...line(node),
    );
    // The evidence shown first is a place where nobody catches, not just the first place seen.
    const unhandled =
      handled === false && fact.evidence.find((e) => e.file === module.path && e.line === line(node)[0]);
    if (unhandled && fact.data.handled !== false)
      fact.evidence.unshift(...fact.evidence.splice(fact.evidence.indexOf(unhandled), 1));
    fact.data.handled = allOf([fact.data.handled, handled]);
  }

  function readWrapperCall(node: Node, module: Module, parents: Node[]) {
    if (node.type !== 'CallExpression' || isDirectRequest(node, module)) return;
    const name = calleeName(node.callee as Node);
    const owner = node.callee.type === 'MemberExpression' ? shortName(node.callee.object as Node) : name;
    const source = module.imports.get(owner)?.source;
    const file = source ? project.locate(source, module.path) : module.path;
    const wrapper = wrappers.find(
      (w) =>
        w.name === name && (w.file === file || (file !== undefined && project.graph.get(file)?.has(w.file))),
    );
    const argument = wrapper && (node.arguments[wrapper.argument] as Node | undefined);
    if (!wrapper || !argument || enclosingName(parents) === wrapper.name) return;
    const text = project.text(argument, module);
    if (text === undefined) return;
    const options = (node.arguments as Node[])
      .map((a) => project.object(a, module))
      .find((o) => o && property(o.node, 'method'));
    const method = options && project.text(property(options.node, 'method')!, options.module);
    addCall(
      wrapper.before + text + wrapper.after,
      (method ?? wrapper.method ?? (HTTP_METHOD.test(name) ? name : 'GET')).toUpperCase(),
      name,
      node,
      module,
      parents,
      wrapper.handled,
    );
  }

  function readNode(node: Node, module: Module, parents: Node[]) {
    readRemoteUse(node, module, parents);
    if (node.type === 'CallExpression') {
      readRequest(node, module, parents);
      readEvents(node, module);
      readStorage(node, module, parents);
      readFlag(node, module);
    }
    if (node.type === 'NewExpression') readCustomEvent(node, module);
    if (node.type === 'MemberExpression') readEnv(node, module);
    if (node.type === 'VariableDeclarator') readEnvPattern(node, module);
    if (node.type === 'CallExpression') readMentions(node, module);
    // `localStorage['key'] = value`
    if (node.type === 'AssignmentExpression' && node.left.type === 'MemberExpression') {
      const area = shortName(node.left.object as Node);
      const key = node.left.computed
        ? project.text(node.left.property as Node, module)
        : keyOf(node.left.property as Node);
      if (/^(local|session)Storage$/.test(area) && key)
        addStorage(key, area as 'localStorage', 'write', undefined, module, node);
    }
    if (node.type === 'JSXElement') readJsxRoute(node, module, parents);
    if (node.type === 'ObjectExpression') readRouteObject(node, module, parents);
    if (
      node.type === 'JSXAttribute' &&
      node.name.type === 'JSXIdentifier' &&
      /^data-(testid|test-id|test|cy|qa)$/.test(node.name.name)
    ) {
      const value =
        node.value?.type === 'JSXExpressionContainer' ? (node.value.expression as Node) : node.value;
      const text = value && project.text(value, module);
      if (text) facts.add('testid', text, { attribute: node.name.name }, module.path, ...line(node));
    }
    if (node.type === 'ClassDeclaration') readController(node, module);
  }

  function readRemoteUse(node: Node, module: Module, parents: Node[]) {
    const isLoader =
      node.type === 'CallExpression' &&
      /^(loadRemote|loadRemoteModule)$/.test(calleeName(node.callee as Node));
    // `System.import('@org/app')` is how single-spa loads at runtime.
    const isSystem =
      node.type === 'CallExpression' &&
      calleeName(node.callee as Node) === 'import' &&
      shortName(node.callee as Node) === 'import';
    const dynamic = node.type === 'ImportExpression' || isLoader || isSystem;
    let source = importSource(node);
    if (isLoader) {
      const [first, second] = node.arguments as Node[];
      const options = project.object(first, module);
      const read = (name: string) =>
        options &&
        property(options.node, name) &&
        project.text(property(options.node, name)!, options.module);
      const container = options ? read('remoteName') : first && project.text(first, module);
      const inner = options ? read('exposedModule') : second && project.text(second, module);
      source = container && (inner ? `${container}/${inner.replace(/^\.\//, '')}` : container);
      if (!source || source.includes('{')) unknown.loads = true;
    }
    if (isSystem) source ??= (node.arguments[0] as Node) && project.text(node.arguments[0] as Node, module);
    if (
      node.type === 'CallExpression' &&
      /^(__webpack_init_sharing__)$/.test(calleeName(node.callee as Node))
    )
      unknown.loads = true;
    if (
      !source ||
      source.startsWith('.') ||
      source.startsWith('node:') ||
      project.locate(source, module.path)
    )
      return;
    // Types are erased by the compiler: nothing is loaded.
    if (node.type === 'ImportDeclaration' || node.type === 'ExportNamedDeclaration') {
      const kind = node.type === 'ImportDeclaration' ? node.importKind : node.exportKind;
      const specifiers = node.specifiers as { importKind?: string | null; exportKind?: string | null }[];
      if (
        kind === 'type' ||
        (specifiers.length > 0 && specifiers.every((s) => s.importKind === 'type' || s.exportKind === 'type'))
      )
        return;
    }
    if (node.type === 'ExportAllDeclaration' && node.exportKind === 'type') return;
    const [head = '', ...rest] = source.split('/');
    const scoped = head.startsWith('@') ? `${head}/${rest[0]}` : head;
    const container = [source, scoped, head].find((name) => remotes.has(name)) ?? scoped;
    // Anything installed from npm is not a remote. What is left is confirmed or dropped by the linker.
    if (!remotes.has(container) && (dependencies.has(container) || !source.includes('/'))) return;
    const inner = source.slice(container.length + 1);
    const name = `${container}${inner ? `/${inner}` : ''}`;
    const guarded = dynamic && isGuarded(node, module, parents);
    const fact = facts.add(
      'import',
      name,
      { container, module: inner ? `./${inner}` : '.', lazy: dynamic, guarded },
      module.path,
      ...line(node),
    );
    fact.data.guarded = allOf([fact.data.guarded, guarded]);
  }

  function isGuarded(node: Node, module: Module, parents: Node[]): Certainty {
    if (usage.caught(parents, node)) return true;
    const options = parents.filter((p) => p.type === 'ObjectExpression');
    const has = (object: ObjectExpression | undefined, ...names: string[]) =>
      object !== undefined && names.some((name) => property(object, name));
    if (
      has(options.at(-1), 'fallback', 'errorComponent') ||
      options.some((o) => has(o, 'errorElement', 'ErrorBoundary'))
    )
      return true;
    // single-spa isolates an application that fails to load.
    if (
      parents.some(
        (p) =>
          p.type === 'CallExpression' &&
          /^(registerApplication|constructApplications)$/.test(calleeName(p.callee as Node)),
      )
    )
      return true;
    const holder = parents.findLast(
      (p) => p.type === 'VariableDeclarator' || p.type === 'ExportDefaultDeclaration',
    );
    const name =
      holder?.type === 'ExportDefaultDeclaration'
        ? 'default'
        : holder?.type === 'VariableDeclarator' && holder.id.type === 'Identifier'
          ? holder.id.name
          : undefined;
    return name === undefined ? null : usage.renderedSafely(name, module.path);
  }

  function addEndpoint(method: string, path: string, file: string, at: Node) {
    facts.add('endpoint', `${method} ${path}`, { method, path, source: 'code' }, file, ...line(at));
  }

  /** Express `router.route('/x').get(a).post(b)` and Fastify `server.route({ method, url })`. */
  function readRouteCall(node: CallExpression, module: Module) {
    const callee = node.callee as Node;
    if (callee.type !== 'MemberExpression') return;
    const method = calleeName(callee);
    let inner = callee.object as Node;
    while (inner.type === 'CallExpression' && inner.callee.type === 'MemberExpression') {
      const name = calleeName(inner.callee);
      const owner = shortName(inner.callee.object as Node);
      if (name === 'route') {
        const path = inner.arguments[0] && project.text(inner.arguments[0] as Node, module);
        if (HTTP_METHOD.test(method) && path?.startsWith('/'))
          addEndpoint(
            method.toUpperCase(),
            toPath(serverPrefix(module.path, owner) + path) ?? '/',
            module.path,
            node,
          );
        return;
      }
      inner = inner.callee.object as Node;
    }
    const options = method === 'route' ? project.object(node.arguments[0] as Node, module) : undefined;
    if (!options || !SERVER_NAME.test(shortName(callee.object as Node))) return;
    const read = (name: string) => {
      const value = property(options.node, name);
      return value && project.text(value, options.module);
    };
    const path = read('url');
    const verb = read('method')?.toUpperCase();
    if (path?.startsWith('/') && verb)
      addEndpoint(
        verb,
        toPath(serverPrefix(module.path, shortName(callee.object as Node)) + path) ?? '/',
        module.path,
        node,
      );
  }

  function readRequest(node: CallExpression, module: Module, parents: Node[]) {
    const callee = node.callee as Node;
    const method = calleeName(callee);
    readRouteCall(node, module);
    if (
      callee.type === 'MemberExpression' &&
      (HTTP_METHOD.test(method) || method === 'all') &&
      node.arguments.length > 1
    ) {
      const owner = project.resolve(callee.object as Node, module).node;
      const factory =
        owner.type === 'CallExpression' || owner.type === 'NewExpression' ? shortFactory(owner) : '';
      const path = project.text(node.arguments[0] as Node, module);
      const isMock = module.imports.get(shortName(callee.object as Node))?.source === 'msw';
      if (
        path?.startsWith('/') &&
        !isMock &&
        (SERVER_FACTORY.test(factory) || SERVER_NAME.test(shortName(callee.object as Node)))
      ) {
        const full = toPath(serverPrefix(module.path, shortName(callee.object as Node)) + path) ?? '/';
        // `ALL` answers any method.
        addEndpoint(method.toUpperCase(), full, module.path, node);
        return;
      }
    }
    if (!isDirectRequest(node, module)) return;
    const url = requestUrl(node, module);
    const client = callee.type === 'MemberExpression' ? shortName(callee.object as Node) : method;
    if (url && !forwarded.has(node) && !/^(\{\w+\})+$/.test(url.path))
      addCall(url.path, url.method ?? 'GET', client, node, module, parents);
  }

  function serverPrefix(file: string, name: string, depth = 0): string {
    const mount = mounts.find((m) => m.target === file || m.target === `${file}#${name}`);
    return mount && depth < 5
      ? (mount.file === file ? '' : serverPrefix(mount.file, '', depth + 1)) + mount.prefix
      : '';
  }

  // NestJS: @Controller('orders') class with @Get(':id') methods.
  function readController(node: Extract<Node, { type: 'ClassDeclaration' }>, module: Module) {
    const decorator = (decorators: unknown, pattern: RegExp) =>
      ((decorators ?? []) as { expression: Node }[])
        .map((d) => d.expression)
        .find(
          (e): e is CallExpression =>
            e.type === 'CallExpression' && pattern.test(calleeName(e.callee as Node)),
        );
    const controller = decorator(node.decorators, /^Controller$/);
    if (!controller) return;
    const text = (call: CallExpression) =>
      call.arguments[0] ? (project.text(call.arguments[0] as Node, module) ?? '') : '';
    for (const member of node.body.body) {
      const route =
        'decorators' in member ? decorator(member.decorators, /^(Get|Post|Put|Patch|Delete)$/) : undefined;
      if (!route) continue;
      const method = calleeName(route.callee as Node).toUpperCase();
      const path = toPath(`/${text(controller)}/${text(route)}`.replace(/\/{2,}/g, '/')) ?? '/';
      facts.add(
        'endpoint',
        `${method} ${path}`,
        { method, path, source: 'code' },
        module.path,
        ...line(route),
      );
    }
  }

  function readCustomEvent(node: NewExpression, module: Module) {
    const kind = calleeName(node.callee as Node);
    const name = node.arguments[0] && project.text(node.arguments[0] as Node, module);
    if (!name) return;
    if (kind === 'BroadcastChannel') {
      facts.add(
        'publish',
        `broadcast:${name}`,
        { channel: 'BroadcastChannel', payload: [] },
        module.path,
        ...line(node),
      );
      facts.add(
        'subscribe',
        `broadcast:${name}`,
        { channel: 'BroadcastChannel' },
        module.path,
        ...line(node),
      );
    }
    if (kind !== 'CustomEvent' && !(kind === 'Event' && !BROWSER_EVENT.test(name))) return;
    const options = project.object(node.arguments[1] as Node | undefined, module);
    const detail = options && project.object(property(options.node, 'detail'), options.module);
    const payload = detail
      ? detail.node.properties
          .map((p) => (p.type === 'SpreadElement' ? `...${shortName(p.argument)}` : (keyOf(p.key) ?? '')))
          .filter(Boolean)
      : [];
    const fact = facts.add('publish', name, { channel: 'CustomEvent', payload }, module.path, ...line(node));
    if (!fact.data.payload.length) fact.data.payload = payload;
  }

  function readEvents(node: CallExpression, module: Module) {
    const method = calleeName(node.callee as Node);
    const [first] = node.arguments as Node[];
    if (!first) return;
    if (method === 'postMessage') {
      const type = project.object(first, module);
      const name =
        type && property(type.node, 'type') && project.text(property(type.node, 'type')!, type.module);
      if (name)
        facts.add(
          'publish',
          name,
          {
            channel: 'postMessage',
            payload: type.node.properties
              .flatMap((p) => (p.type === 'SpreadElement' ? [] : [keyOf(p.key) ?? '']))
              .filter((k) => k && k !== 'type'),
          },
          module.path,
          ...line(node),
        );
      return;
    }
    const owner = node.callee.type === 'MemberExpression' ? (node.callee.object as Node) : undefined;
    // `this.selected.emit()` is an Angular output, between a component and its parent.
    const output =
      owner?.type === 'MemberExpression' &&
      owner.object.type === 'ThisExpression' &&
      !/bus|emitter|pubsub|broker|mediator|hub/i.test(shortName(owner));
    const onBus = owner !== undefined && !output && BUS_NAME.test(shortName(owner));
    // Events of a map, a video or an `EventSource` come from the library, not from another repository.
    const listens =
      (method === 'addEventListener' &&
        (!owner ||
          (onBus && !/source/i.test(shortName(owner))) ||
          /^(window|document|globalThis|self)$/.test(shortName(owner)))) ||
      (onBus && /^(on|once|subscribe|addListener|listen)$/.test(method));
    const sends = onBus && /^(emit|publish|dispatch|trigger|fire|send)$/.test(method);
    if (!listens && !sends) return;
    const name = project.text(first, module);
    if (!name || BROWSER_EVENT.test(name)) return;
    const channel =
      method === 'addEventListener' ? 'CustomEvent' : shortName((node.callee as { object: Node }).object);
    if (listens) facts.add('subscribe', name, { channel }, module.path, ...line(node));
    else
      facts.add(
        'publish',
        name,
        { channel, payload: payloadOf(node.arguments[1] as Node | undefined, module) },
        module.path,
        ...line(node),
      );
  }

  function payloadOf(node: Node | undefined, module: Module): string[] {
    const object = project.object(node, module);
    return object ? project.entries(object).map((entry) => entry.key) : [];
  }

  function readStorage(node: CallExpression, module: Module, parents: Node[]) {
    if (node.callee.type !== 'MemberExpression') return;
    const owner = shortName(node.callee.object as Node);
    const method = calleeName(node.callee);
    const area = /^(local|session)Storage$/.test(owner)
      ? (owner as 'localStorage' | 'sessionStorage')
      : /^cookies?$/i.test(owner)
        ? 'cookie'
        : undefined;
    const access = /^(getItem|get)$/.test(method)
      ? 'read'
      : /^(setItem|set)$/.test(method)
        ? 'write'
        : undefined;
    const key = area && access && node.arguments[0] && project.text(node.arguments[0] as Node, module);
    if (area && access === 'write' && (!key || key.includes('{'))) unknown.writes.add(area);
    if (!area || !access || !key) return;
    const parsed = access === 'read' ? parseOf(node, parents) : undefined;
    const parse = parsed && (usage.requestHandled(module, parsed.node, parsed.parents) ? 'safe' : 'unsafe');
    addStorage(key, area, access, parse, module, node);
  }

  function isJsonParse(node: Node) {
    return (
      node.type === 'CallExpression' &&
      calleeName(node.callee as Node) === 'parse' &&
      shortName((node.callee as { object: Node }).object ?? node) === 'JSON'
    );
  }

  /** The `JSON.parse` the value goes through: around the read, or later on the variable that holds it. */
  function parseOf(read: CallExpression, parents: Node[]) {
    const at = parents.findLastIndex(isJsonParse);
    if (at >= 0) return { node: parents[at]!, parents: parents.slice(0, at) };
    const holder = parents.at(-1);
    const block = parents.findLast((p) => p.type === 'BlockStatement' || p.type === 'Program');
    if (holder?.type !== 'VariableDeclarator' || holder.id.type !== 'Identifier' || !block) return undefined;
    const name = holder.id.name;
    let found: { node: Node; parents: Node[] } | undefined;
    walk(block, (node, above) => {
      if (found || !isJsonParse(node) || (node.loc?.start.line ?? 0) < (read.loc?.start.line ?? 0)) return;
      let value = (node as CallExpression).arguments[0] as Node | undefined;
      if (value?.type === 'LogicalExpression') value = value.left;
      if (value?.type === 'TSNonNullExpression') value = value.expression;
      if (value?.type === 'Identifier' && value.name === name)
        found = { node, parents: [...parents.slice(0, parents.indexOf(block)), ...above] };
    });
    return found;
  }

  function addStorage(
    key: string,
    area: 'localStorage' | 'sessionStorage' | 'cookie',
    access: 'read' | 'write',
    parse: 'safe' | 'unsafe' | undefined,
    module: Module,
    node: Node,
  ) {
    const fact = facts.add(
      'storage',
      `${access} ${key}`,
      { key, area, access, parse },
      module.path,
      ...line(node),
    );
    if (parse === 'unsafe') fact.data.parse = parse;
  }

  function readFlag(node: CallExpression, module: Module) {
    const reader = calleeName(node.callee as Node);
    if (!FLAG_READER.test(reader)) return;
    const name = node.arguments[0] && project.text(node.arguments[0] as Node, module);
    if (name) facts.add('flag', name, { reader }, module.path, ...line(node));
  }

  function isEnv(node: Node) {
    return (
      node.type === 'MemberExpression' &&
      keyOf(node.property as Node) === 'env' &&
      (shortName(node.object as Node) === 'process' || node.object.type === 'MetaProperty')
    );
  }

  function addEnv(name: string | undefined, module: Module, at: Node) {
    if (name && !LIBRARY_ENV.test(name))
      facts.add('env', name, { documented: false }, module.path, ...line(at));
  }

  function readEnv(node: Extract<Node, { type: 'MemberExpression' }>, module: Module) {
    // `process.env[name]` names a variable only when the key is a literal.
    if (isEnv(node.object) && (!node.computed || node.property.type === 'StringLiteral'))
      addEnv(keyOf(node.property as Node), module, node);
  }

  // `const { API_URL } = process.env`
  function readEnvPattern(node: Extract<Node, { type: 'VariableDeclarator' }>, module: Module) {
    if (node.id.type !== 'ObjectPattern' || !node.init || !isEnv(node.init)) return;
    for (const item of node.id.properties)
      if (item.type === 'ObjectProperty') addEnv(keyOf(item.key), module, item);
  }

  /** A name given to some other function may be how it is listened to or written. */
  function readMentions(node: CallExpression, module: Module) {
    const method = calleeName(node.callee as Node);
    if (/^(getItem|removeItem|emit|publish|dispatch|postMessage|removeEventListener)$/.test(method)) return;
    for (const argument of node.arguments as Node[]) {
      const text = /^(StringLiteral|Identifier|MemberExpression|TemplateLiteral)$/.test(argument.type)
        ? project.text(argument, module)
        : undefined;
      const readsStorage =
        method === 'get' &&
        node.callee.type === 'MemberExpression' &&
        /storage|cookie/i.test(shortName(node.callee.object as Node));
      if (text && !readsStorage) unknown.mentions.add(text);
    }
  }

  function readJsxRoute(node: JSXElement, module: Module, parents: Node[]) {
    const path = routePath(node, module);
    if (path === undefined) return;
    const above = parents.filter((p): p is JSXElement => p.type === 'JSXElement' && isRoute(p));
    const screen =
      ['element', 'component', 'Component', 'render', 'lazy']
        .map((name) => jsxAttribute(node, name))
        .find(Boolean) ?? shownInside(node)[0];
    if (!screen) return;
    addRoute([...above.map((p) => routePath(p, module) ?? ''), path], screen, module, {
      module,
      content: jsxContent(node),
      more: [],
      layouts: above.map(jsxContent),
      line: line(node)[0],
    });
  }

  function isRoute({ openingElement: { name } }: JSXElement): boolean {
    return name.type === 'JSXIdentifier' && /Route$/.test(name.name);
  }

  /** `<Route path="/cart"><Cart /></Route>`, as in React Router 5. */
  function shownInside(route: JSXElement): Node[] {
    return route.children.filter((child) => {
      let shows = child.type === 'JSXElement';
      walk(child, (node) => {
        if (node.type === 'JSXElement' && isRoute(node)) shows = false;
      });
      return shows;
    });
  }

  function jsxContent(route: JSXElement): Node[] {
    const known = contents.get(route);
    if (known) return known;
    const options = route.openingElement.attributes.flatMap((a): Node[] =>
      a.type === 'JSXSpreadAttribute' ? [a.argument] : a.value ? [a.value] : [],
    );
    const found = [...options, ...shownInside(route)];
    contents.set(route, found);
    return found;
  }

  function jsxAttribute(node: JSXElement, name: string): Node | undefined {
    const found = node.openingElement.attributes.find(
      (a) => a.type === 'JSXAttribute' && a.name.name === name,
    );
    const value = found?.type === 'JSXAttribute' ? found.value : undefined;
    return value?.type === 'JSXExpressionContainer' ? (value.expression as Node) : (value ?? undefined);
  }

  function routePath(node: JSXElement, module: Module): string | undefined {
    const { attributes } = node.openingElement;
    if (!isRoute(node)) return undefined;
    if (attributes.some((a) => a.type === 'JSXAttribute' && a.name.name === 'index')) return '';
    const path = jsxAttribute(node, 'path');
    return path && project.text(path, module);
  }

  function readRouteObject(node: ObjectExpression, module: Module, parents: Node[]) {
    const read = (object: ObjectExpression) => {
      const path = property(object, 'path');
      return path ? project.text(path, module) : property(object, 'index') ? '' : undefined;
    };
    const path = read(node);
    const screen = [
      'element',
      'Component',
      'component',
      'components',
      'loadComponent',
      'loadChildren',
      'lazy',
    ]
      .map((name) => property(node, name))
      .find(Boolean);
    const children = property(node, 'children');
    // `children: orderRoutes` and `children: [...orderRoutes]` were written somewhere else.
    const more = (children?.type === 'ArrayExpression' ? children.elements : [children]).filter(
      (item): item is Exclude<typeof item, null | undefined> =>
        item !== null && item !== undefined && item.type !== 'ObjectExpression',
    ) as Node[];
    if (path === undefined || screen?.type === 'BooleanLiteral' || CONFIG_FILE.test(module.path)) return;
    if (!screen && !more.length) return;
    const above = parents.filter(
      (p): p is ObjectExpression => p.type === 'ObjectExpression' && property(p, 'children') !== undefined,
    );
    addRoute([...above.map((p) => read(p) ?? ''), path], screen, module, {
      module,
      content: objectContent(node),
      more,
      layouts: above.map(objectContent),
      line: line(node)[0],
    });
  }

  /** All the options of a route, such as what it renders, loads and checks, except the routes inside it. */
  function objectContent(route: ObjectExpression): Node[] {
    const known = contents.get(route);
    if (known) return known;
    const found = route.properties.flatMap((p): Node[] =>
      p.type === 'SpreadElement'
        ? [p.argument]
        : p.type === 'ObjectMethod'
          ? [p]
          : keyOf(p.key) === 'children'
            ? []
            : [p.value],
    );
    contents.set(route, found);
    return found;
  }

  function addRoute(parts: string[], screen: Node | undefined, module: Module, place: Place) {
    const path =
      parts
        .reduce((full, part) => (part.startsWith('/') ? part : `${full.replace(/\/?\*?$/, '')}/${part}`), '')
        .replace(/(?<=.)\/$/, '') || '/';
    if (!screen) return addScreen(path, place);
    let component: string | undefined;
    walk(screen, (child, above) => {
      if (component) return;
      if (
        child.type === 'JSXIdentifier' &&
        above.at(-1)?.type === 'JSXOpeningElement' &&
        !/Boundary|Suspense|Layout|Guard|Require|Provider/.test(child.name)
      )
        component = child.name;
      if (child === screen && child.type === 'Identifier') component = child.name;
    });
    const { id } = facts.add('route', path, { path, component }, module.path, place.line!);
    addScreen(path, place, id);
  }

  function addScreen(address: string, place: Place, fact?: string) {
    // `/` in two files may be two addresses, because each file may continue the address of another one.
    const key = `${place.module.path} ${fact ?? place.line}`;
    const known = screens.get(key);
    // An index route shows at the address of the layout around it, and it is what the person sees there.
    const places = known?.places.filter(({ content }) => !place.layouts.includes(content)) ?? [];
    screens.set(key, { address, file: place.module.path, fact, places: [...places, place] });
  }

  /** Next.js: the address is the path of the file. */
  function readNextRoutes() {
    for (const module of app) {
      const [, router, rest] = /^(?:src\/)?(pages|app)\/(.+)\.[jt]sx?$/.exec(module.path) ?? [];
      if (!router) continue;
      const parts = rest!.split('/');
      const file = parts.at(-1)!;
      const api = parts[0] === 'api';
      if (router === 'app') {
        if (file !== 'page' && file !== 'route') continue;
        parts.pop();
      } else if (/^_/.test(file)) continue;
      else if (file === 'index') parts.pop();
      const path = `/${parts
        .filter((part) => !/^\(.*\)$|^@/.test(part))
        .map((part) => part.replace(/^\[+(?:\.\.\.)?(\w+)\]+$/, ':$1'))
        .join('/')}`;
      const main = module.exports.get('default');
      const at = main && 'type' in main ? main : module.ast;
      if (router === 'app' && file === 'route') {
        for (const [name, value] of module.exports)
          if (/^(GET|POST|PUT|PATCH|DELETE)$/.test(name) && 'type' in value)
            addEndpoint(name, path, module.path, value);
      } else if (router === 'pages' && api) {
        const methods = new Set<string>();
        walk(module.ast, (node) => {
          if (node.type === 'StringLiteral' && /^(GET|POST|PUT|PATCH|DELETE)$/.test(node.value))
            methods.add(node.value);
        });
        for (const method of methods.size ? methods : ['ALL']) addEndpoint(method, path, module.path, at);
      } else if (main) {
        const { id } = facts.add('route', path, { path, component: undefined }, module.path, line(at)[0]);
        if ('type' in main) addScreen(path, { module, content: [main], more: [], layouts: [] }, id);
      }
    }
  }

  function readTests(module: Module) {
    const cases: string[] = [];
    let first: Node | undefined;
    walk(module.ast, (node) => {
      if (node.type !== 'CallExpression') return;
      const name =
        node.callee.type === 'MemberExpression'
          ? shortName(node.callee.object as Node)
          : calleeName(node.callee as Node);
      const title =
        /^(describe|it|test)$/.test(name) &&
        node.arguments[0] &&
        project.text(node.arguments[0] as Node, module);
      if (!title) return;
      first ??= node;
      if (name !== 'describe') cases.push(title);
    });
    if (!first || !cases.length) return;
    const isE2e =
      /(^|\/)(e2e|cypress|playwright)\/|\.(cy|e2e)\./.test(module.path) ||
      [...module.imports.values()].some((i) => i.source === '@playwright/test');
    facts.add('test', module.path, { level: isE2e ? 'e2e' : 'unit', cases }, module.path, line(first)[0]);
  }
}

/** `this.base + path` keeps both names, which is how a wrapper is recognised. */
const placeholders = (node: Node): string =>
  node.type === 'BinaryExpression' && node.operator === '+'
    ? placeholders(node.left as Node) + placeholders(node.right)
    : `{${shortName(node)}}`;

const shortFactory = (node: CallExpression | NewExpression) => calleeName(node.callee as Node);

/** Hides credentials and query strings but keeps the placeholders that show where the address comes from. */
const cleanUrl = (url: string | undefined) =>
  url && !/^(promise|external)\b/.test(url) ? url.split('?')[0] : undefined;

/**
 * `{API_URL}/api/orders/{id}?x=1` becomes `/api/orders/:id`. A literal host outside the machine stays,
 * because it says the request leaves the ecosystem. Undefined when nothing useful is known.
 */
export function toPath(url: string): string | undefined {
  const [clean = ''] = url.split(/[?#]/);
  const external = /^https?:\/\/(?!localhost|127\.|\[::1\]|\{)[^/]+/.exec(clean)?.[0] ?? '';
  const path = clean
    .slice(external.length)
    .replace(/^https?:\/\/[^/]*/, '')
    .replace(/^(\{[^{}]*\})+(?=\/|$)/, '')
    .replace(/\{([^{}]*)\}/g, ':$1')
    .replace(/\[(\w+)\]/g, ':$1')
    .replace(/\/+$/, '');
  if (!/[a-z0-9]/i.test(path.replace(/:\w+/g, ''))) return external || undefined;
  return external + (path.startsWith('/') ? path : `/${path}`);
}

/** `data-testid` in Vue, Svelte and HTML templates, which the script parser does not see. */
export function scanTemplates(files: Map<string, string>, facts: Collector) {
  for (const [path, text] of files) {
    if (isScript(path) ? !/\.(vue|svelte)$/.test(path) : !/\.(html|ejs)$/.test(path)) continue;
    text.split('\n').forEach((content, index) => {
      for (const [, attribute, value] of content.matchAll(
        /\s(data-(?:testid|test-id|test|cy|qa))="([^"{}]+)"/g,
      ))
        facts.add('testid', value!, { attribute: attribute! }, path, index + 1);
    });
  }
}
