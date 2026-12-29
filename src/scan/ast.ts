import { posix } from 'node:path';
import { parse, type ParserPlugin } from '@babel/parser';
import type { File, Node, ObjectExpression } from '@babel/types';

/** A name that comes from another file or package. `line`: where this file asks for it. */
export interface Import {
  source: string;
  name: string;
  line: number;
}

/** One parsed source file and what is needed to follow a name to its value. */
export interface Module {
  path: string;
  lines: string[];
  ast: File;
  values: Map<string, Node>;
  imports: Map<string, Import>;
  exports: Map<string, Node | Import>;
  /** Filled by `release`. */
  declarations: Map<string, Declaration>;
}

/** What a top-level statement uses, to follow a screen by names. */
export interface Declaration {
  from: number;
  to: number;
  names: Set<string>;
  lazyFiles: string[];
}

export interface Resolved {
  node: Node;
  module: Module;
}

const SCRIPT_FILE = /\.([cm]?[jt]sx?|vue|svelte)$/;
const EXTENSIONS = [
  '',
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
  '.vue',
  '/index.ts',
  '/index.tsx',
  '/index.js',
  '/index.jsx',
];

export const isScript = (path: string) => SCRIPT_FILE.test(path);

const isNode = (value: unknown): value is Node => typeof (value as Node | null)?.type === 'string';

/** Depth-first. `parents` runs from the file down to the direct parent. */
export function walk(node: Node, visit: (node: Node, parents: Node[]) => void, parents: Node[] = []) {
  visit(node, parents);
  parents.push(node);
  // Every tree is walked many times: `Object.entries` here was two thirds of the whole reading.
  for (const key in node) {
    const value: unknown = node[key as keyof Node];
    if (typeof value !== 'object') continue;
    if (Array.isArray(value)) {
      for (const item of value) if (isNode(item)) walk(item, visit, parents);
    } else if (isNode(value)) walk(value, visit, parents);
  }
  parents.pop();
}

export const keyOf = (node: Node): string | undefined =>
  node.type === 'Identifier' ? node.name : node.type === 'StringLiteral' ? node.value : undefined;

/** Reads a property of an object literal, including shorthand and methods. */
export function property(object: ObjectExpression, name: string): Node | undefined {
  for (const item of object.properties) {
    if (item.type === 'SpreadElement' || keyOf(item.key) !== name) continue;
    return item.type === 'ObjectProperty' ? item.value : item;
  }
  return undefined;
}

export class Project {
  readonly modules = new Map<string, Module>();
  /** File to the files it imports, inside the same repository. */
  readonly graph = new Map<string, Set<string>>();
  readonly unparsed: string[] = [];
  readonly paths: Set<string>;
  private readonly aliases: [string, string][];

  constructor(files: Map<string, string>, aliases: [string, string][] = []) {
    this.paths = new Set(files.keys());
    this.aliases = [...aliases, ['@/', 'src/'], ['~/', 'src/']];
    for (const [path, text] of files) {
      if (!isScript(path)) continue;
      const module = this.parse(path, text);
      if (module) this.modules.set(path, module);
      else this.unparsed.push(path);
    }
    for (const module of this.modules.values()) this.graph.set(module.path, this.importedFiles(module));
  }

  private parse(path: string, text: string): Module | undefined {
    // In single-file components everything outside <script> becomes blank lines, which keeps line numbers right.
    const code = /\.(vue|svelte)$/.test(path)
      ? text.replace(
          /([\s\S]*?)(?:<script\b[^>]*>([\s\S]*?)<\/script>|$)/g,
          (_, before: string, script?: string) => before.replace(/[^\n]/g, '') + (script ?? ''),
        )
      : text;
    const plugins: ParserPlugin[] = ['typescript', 'decorators-legacy'];
    if (!/\.[cm]?ts$/.test(path)) plugins.push('jsx');
    try {
      const ast = parse(code, {
        sourceType: 'unambiguous',
        errorRecovery: true,
        allowReturnOutsideFunction: true,
        attachComment: false,
        plugins,
      });
      slim(ast);
      return { path, lines: text.split('\n'), ast, ...collectNames(ast), declarations: new Map() };
    } catch {
      return undefined;
    }
  }

  /**
   * The trees are most of the memory of a reading, and a product has many repositories. After its own reading, the
   * rest only asks who uses whom, so the trees are exchanged for that.
   */
  release() {
    for (const module of this.modules.values()) {
      module.declarations = this.declarationsOf(module);
      module.values.clear();
      for (const [name, value] of module.exports)
        if (isNode(value))
          module.exports.set(name, { type: value.type, name: keyOf(value) } as unknown as Node);
      const { program } = module.ast;
      program.body = program.body.filter(
        (statement) =>
          statement.type === 'ImportDeclaration' ||
          (statement.type === 'ExportNamedDeclaration' && statement.source),
      );
    }
  }

  private declarationsOf(module: Module): Module['declarations'] {
    const found: Module['declarations'] = new Map();
    for (const statement of module.ast.program.body) {
      // `import './listener'` brings no name, but its code runs all the same.
      if (statement.type === 'ImportDeclaration' && statement.specifiers.length) continue;
      const inner =
        statement.type === 'ExportNamedDeclaration' || statement.type === 'ExportDefaultDeclaration'
          ? statement.declaration
          : statement;
      const names =
        inner?.type === 'VariableDeclaration'
          ? inner.declarations.flatMap((d) => (d.id.type === 'Identifier' ? [d.id.name] : []))
          : inner && 'id' in inner && inner.id?.type === 'Identifier'
            ? [inner.id.name]
            : [];
      if (statement.type === 'ExportDefaultDeclaration') names.push('default');
      // Code that runs on import, such as registering a listener, belongs to everyone who imports the file.
      if (!names.length) names.push(`effect ${found.size}`);
      const declaration = this.describe(statement, module);
      // `interface App` beside `const App` is the same name, and the one that runs is the one that counts.
      const onlyTypes = inner?.type.startsWith('TS');
      for (const name of names) if (!onlyTypes || !found.has(name)) found.set(name, declaration);
    }
    return found;
  }

  describe(node: Node, module: Module): Declaration {
    const names = new Set<string>();
    const lazyFiles: string[] = [];
    walk(node, (child) => {
      if (child.type === 'Identifier' || child.type === 'JSXIdentifier') names.add(child.name);
      const loads = child.type === 'ImportExpression' || child.type === 'ImportDeclaration';
      const source = loads ? importSource(child) : undefined;
      const file = source && this.locate(source, module.path);
      if (file) lazyFiles.push(file);
    });
    return { from: node.loc?.start.line ?? 1, to: node.loc?.end.line ?? 1, names, lazyFiles };
  }

  private importedFiles(module: Module): Set<string> {
    const found = new Set<string>();
    walk(module.ast, (node) => {
      const source = importSource(node);
      const file = source && this.locate(source, module.path);
      if (file) found.add(file);
    });
    return found;
  }

  /** Path of the repository file an import points to, or undefined when it leaves the repository. */
  locate(source: string, from: string): string | undefined {
    const key = `${source.startsWith('.') ? posix.dirname(from) : ''}\0${source}`;
    if (!this.located.has(key)) this.located.set(key, this.find(source, from));
    return this.located.get(key);
  }
  /** The same import is followed many times. */
  private located = new Map<string, string | undefined>();

  private find(source: string, from: string): string | undefined {
    const bases = source.startsWith('.')
      ? [posix.join(posix.dirname(from), source)]
      : this.aliases
          .filter(([prefix]) => source.startsWith(prefix))
          .map(([prefix, folder]) => posix.join(folder, source.slice(prefix.length)));
    for (const base of bases) {
      const clean = base.replace(/\.js$/, '');
      for (const candidate of [base, ...EXTENSIONS.map((extension) => clean + extension)])
        if (this.paths.has(candidate)) return candidate;
    }
    return undefined;
  }

  /** Follows names, imports, casts, property access and simple function returns until it reaches a literal or an unknown. */
  resolve(node: Node, module: Module, depth = 0): Resolved {
    const here = { node, module };
    if (depth > 12) return here;
    const next = (target: Resolved) => this.resolve(target.node, target.module, depth + 1);
    switch (node.type) {
      case 'TSAsExpression':
      case 'TSSatisfiesExpression':
      case 'TSNonNullExpression':
      case 'TSTypeAssertion':
      case 'ParenthesizedExpression':
      case 'AwaitExpression':
        return next({
          node:
            (node as { expression?: Node; argument?: Node }).expression ??
            (node as { argument: Node }).argument,
          module,
        });
      case 'Identifier': {
        const target = this.lookup(node.name, module);
        return target ? next(target) : here;
      }
      case 'MemberExpression':
      case 'OptionalMemberExpression': {
        const key = node.computed
          ? this.text(node.property as Node, module, depth + 1)
          : keyOf(node.property as Node);
        const owner = next({ node: node.object, module });
        if (key === undefined || owner.node.type !== 'ObjectExpression') return here;
        const value = property(owner.node, key);
        return value ? next({ node: value, module: owner.module }) : here;
      }
      case 'CallExpression': {
        const [first] = node.arguments;
        if (
          first?.type === 'ObjectExpression' &&
          /^(freeze|define\w*|create\w*Config\w*)$/i.test(calleeName(node.callee))
        )
          return { node: first, module };
        const fn = next({ node: node.callee as Node, module });
        const returned = returnedValue(fn.node);
        return returned ? next({ node: returned, module: fn.module }) : here;
      }
      default:
        return here;
    }
  }

  private lookup(name: string, module: Module, depth = 0): Resolved | undefined {
    const local = module.values.get(name);
    if (local) return { node: local, module };
    const imported = module.imports.get(name);
    return imported && this.exported(imported, module, depth);
  }

  exported(target: Omit<Import, 'line'>, from: Module, depth = 0): Resolved | undefined {
    const file = this.locate(target.source, from.path);
    const module = file && this.modules.get(file);
    if (!module || depth > 5) return undefined;
    const found =
      module.exports.get(target.name) ?? (target.name === '*' ? module.exports.get('default') : undefined);
    if (found)
      return 'source' in found && 'name' in found && !isNode(found)
        ? this.exported(found, module, depth + 1)
        : { node: found as Node, module };
    for (const [key, star] of module.exports) {
      if (!key.startsWith('* ') || isNode(star)) continue;
      const inner = this.exported({ source: star.source, name: target.name }, module, depth + 1);
      if (inner) return inner;
    }
    return undefined;
  }

  /** Text of an expression. Parts only known at runtime become `{name}`. Undefined when nothing is literal. */
  text(node: Node, module: Module, depth = 0): string | undefined {
    if (depth > 12) return undefined;
    const target = this.resolve(node, module, depth);
    const value = target.node;
    const part = (child: Node) => this.text(child, target.module, depth + 1) ?? `{${shortName(child)}}`;
    switch (value.type) {
      case 'StringLiteral':
        return value.value;
      case 'NumericLiteral':
        return String(value.value);
      case 'TemplateLiteral':
        return value.quasis
          .map(
            (quasi, i) =>
              (quasi.value.cooked ?? '') + (value.expressions[i] ? part(value.expressions[i] as Node) : ''),
          )
          .join('');
      case 'BinaryExpression': {
        if (value.operator !== '+') return undefined;
        const joined = part(value.left as Node) + part(value.right);
        return /^(\{[^{}]*\})*$/.test(joined) ? undefined : joined;
      }
      // `new URL('/api/x', BASE)`: the first part says which address it is.
      case 'NewExpression':
        return calleeName(value.callee as Node) === 'URL' && value.arguments[0]
          ? this.text(value.arguments[0] as Node, target.module, depth + 1)
          : undefined;
      case 'CallExpression': {
        const callee = value.callee as Node;
        // `Number(process.env.PORT ?? 4000)` is as good as the number.
        if (callee.type === 'Identifier' && /^(Number|parseInt|String)$/.test(callee.name))
          return value.arguments[0] && this.text(value.arguments[0] as Node, target.module, depth + 1);
        return callee.type === 'MemberExpression' && calleeName(callee) === 'toString'
          ? this.text(callee.object as Node, target.module, depth + 1)
          : undefined;
      }
      case 'MemberExpression':
        return keyOf(value.property as Node) === 'href'
          ? this.text(value.object as Node, target.module, depth + 1)
          : undefined;
      case 'LogicalExpression':
        return (
          this.text(value.right, target.module, depth + 1) ?? this.text(value.left, target.module, depth + 1)
        );
      case 'ConditionalExpression':
        return (
          this.text(value.consequent, target.module, depth + 1) ??
          this.text(value.alternate, target.module, depth + 1)
        );
      default:
        return undefined;
    }
  }

  object(node: Node | undefined, module: Module): { node: ObjectExpression; module: Module } | undefined {
    if (!node) return undefined;
    const found = this.resolve(node, module);
    return found.node.type === 'ObjectExpression' ? { node: found.node, module: found.module } : undefined;
  }

  /** Object entries with spreads of other known objects expanded. The last writer of a key wins, as in JS. */
  entries(
    object: { node: ObjectExpression; module: Module },
    depth = 0,
  ): { key: string; value: Resolved; at: Node }[] {
    const all = object.node.properties.flatMap((item) => {
      if (item.type === 'SpreadElement') {
        const inner = depth < 5 ? this.object(item.argument, object.module) : undefined;
        return inner ? this.entries(inner, depth + 1) : [];
      }
      const key = item.computed ? this.text(item.key as Node, object.module) : keyOf(item.key);
      if (key === undefined) return [];
      return [
        {
          key,
          value: { node: item.type === 'ObjectProperty' ? item.value : item, module: object.module },
          at: item,
        },
      ];
    });
    return [...new Map(all.map((entry) => [entry.key, entry])).values()];
  }
}

/** The module specifier when the node imports something: static, dynamic, re-export or require. */
export function importSource(node: Node): string | undefined {
  if (node.type === 'ImportDeclaration' || node.type === 'ExportAllDeclaration') return node.source.value;
  if (node.type === 'ExportNamedDeclaration') return node.source?.value;
  if (node.type === 'ImportExpression')
    return node.source.type === 'StringLiteral' ? node.source.value : undefined;
  if (node.type === 'CallExpression' && node.callee.type === 'Identifier' && node.callee.name === 'require')
    return node.arguments[0]?.type === 'StringLiteral' ? node.arguments[0].value : undefined;
  return undefined;
}

export function calleeName(node: Node): string {
  if (node.type === 'Identifier') return node.name;
  if (node.type === 'MemberExpression' || node.type === 'OptionalMemberExpression')
    return keyOf(node.property as Node) ?? '';
  return '';
}

/** Last meaningful name of an expression, used to label what is only known at runtime. */
export function shortName(node: Node): string {
  switch (node.type) {
    case 'Identifier':
      return node.name;
    case 'MemberExpression':
    case 'OptionalMemberExpression':
      return keyOf(node.property as Node) ?? 'valor';
    case 'CallExpression':
      return node.arguments[0] && isNode(node.arguments[0])
        ? shortName(node.arguments[0])
        : calleeName(node.callee as Node) || 'valor';
    case 'TSAsExpression':
    case 'TSNonNullExpression':
      return shortName(node.expression);
    case 'LogicalExpression':
      return shortName(node.left);
    default:
      return 'valor';
  }
}

/** Trees stay in memory until all the repositories are joined, and nobody asks for more than the lines of a node. */
function slim(ast: File) {
  const spans = new Map<string, Node['loc']>();
  ast.comments = [];
  walk(ast, (node) => {
    const { start, end } = node.loc!;
    const key = `${start.line} ${end.line}`;
    if (!spans.has(key))
      spans.set(key, { start: { line: start.line }, end: { line: end.line } } as Node['loc']);
    node.loc = spans.get(key);
    node.extra = undefined;
  });
}

function returnedValue(node: Node): Node | undefined {
  if (
    node.type !== 'ArrowFunctionExpression' &&
    node.type !== 'FunctionExpression' &&
    node.type !== 'FunctionDeclaration'
  )
    return undefined;
  if (node.body.type !== 'BlockStatement') return node.body;
  const last = node.body.body.findLast((statement) => statement.type === 'ReturnStatement');
  return last?.type === 'ReturnStatement' ? (last.argument ?? undefined) : undefined;
}

function collectNames(ast: Node): Pick<Module, 'values' | 'imports' | 'exports'> {
  const values: Module['values'] = new Map();
  const imports: Module['imports'] = new Map();
  const exports: Module['exports'] = new Map();
  const ambiguous = new Set<string>();
  const define = (name: string, node: Node) => {
    // The same name in two scopes with different values would be a guess, so neither is used.
    if (values.has(name)) ambiguous.add(name);
    values.set(name, node);
  };
  walk(ast, (node) => {
    const line = node.loc?.start.line ?? 1;
    switch (node.type) {
      case 'VariableDeclaration':
        for (const { id, init } of node.declarations) {
          if (id.type !== 'Identifier' || !init) continue;
          if (init.type === 'CallExpression' && importSource(init))
            imports.set(id.name, { source: importSource(init)!, name: '*', line });
          else if (node.kind === 'const') define(id.name, init);
        }
        break;
      case 'TSEnumDeclaration': {
        const members = (node.body?.members ?? []) as { id: Node; initializer?: Node }[];
        define(node.id.name, {
          type: 'ObjectExpression',
          properties: members
            .filter((m) => m.initializer)
            .map((m) => ({
              type: 'ObjectProperty',
              key: m.id,
              value: m.initializer,
              computed: false,
              shorthand: false,
            })),
        } as unknown as Node);
        break;
      }
      case 'FunctionDeclaration':
      case 'ClassDeclaration':
        if (node.id) define(node.id.name, node);
        break;
      case 'ImportDeclaration':
        for (const specifier of node.specifiers) {
          const name =
            specifier.type === 'ImportSpecifier'
              ? (keyOf(specifier.imported) ?? '')
              : specifier.type === 'ImportDefaultSpecifier'
                ? 'default'
                : '*';
          imports.set(specifier.local.name, { source: node.source.value, name, line });
        }
        break;
      case 'ExportDefaultDeclaration':
        exports.set('default', node.declaration);
        break;
      case 'ExportAllDeclaration':
        exports.set(`* ${node.source.value}`, { source: node.source.value, name: '*', line });
        break;
      case 'ExportNamedDeclaration': {
        const declared = node.declaration;
        if (declared?.type === 'VariableDeclaration') {
          for (const { id, init } of declared.declarations) {
            if (id.type === 'Identifier' && init) exports.set(id.name, init);
            // `export const { bootstrap, mount, unmount } = lifecycles`
            if (id.type === 'ObjectPattern')
              for (const item of id.properties)
                if (item.type === 'ObjectProperty' && item.value.type === 'Identifier')
                  exports.set(item.value.name, item.value);
          }
        } else if (declared && 'id' in declared && declared.id?.type === 'Identifier') {
          exports.set(declared.id.name, declared.id);
        }
        for (const specifier of node.specifiers) {
          if (specifier.type !== 'ExportSpecifier') continue;
          const outside = keyOf(specifier.exported) ?? '';
          exports.set(
            outside,
            node.source
              ? { source: node.source.value, name: keyOf(specifier.local) ?? '', line }
              : specifier.local,
          );
        }
        break;
      }
      case 'AssignmentExpression':
        if (node.left.type === 'MemberExpression' && shortName(node.left) === 'exports')
          exports.set('default', node.right);
        break;
    }
  });
  for (const name of ambiguous) values.delete(name);
  return { values, imports, exports };
}
