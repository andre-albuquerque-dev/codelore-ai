import type { CallExpression, JSXElement, Node } from '@babel/types';
import type { Certainty } from '../model.ts';
import { calleeName, keyOf, property, shortName, walk, type Module, type Project } from './ast.ts';

/** A place where a component is rendered or a function is called. */
interface Use {
  file: string;
  /** File that defines the target. Undefined when it could not be followed. */
  target: string | undefined;
  protected: boolean;
  /** Nearest named function around the use, so protection given further up also counts. */
  inside: string;
}

const BOUNDARY_NAME = /Boundary|CatchError/i;
const ERROR_WORD = /\b(isError|onError|catch|error([A-Z_]\w*)?|\w+Error)\b/;
/** Methods the framework calls itself: nothing above them can catch. */
const LIFECYCLE =
  /^(data|setup|created|beforeMount|mounted|updated|componentDidMount|componentDidUpdate|ngOnInit|ngAfterViewInit|onMount)$/;
/** True only when all are. One certain "no" decides; one doubt leaves the whole in doubt. */
export const allOf = (answers: Certainty[]): Certainty =>
  answers.includes(false) ? false : answers.includes(null) ? null : true;

/** Hooks and libraries that run what they receive later, where no caller can catch the failure. */
const DETACHED = /^(useEffect|useLayoutEffect|setTimeout|setInterval|addEventListener|handleSubmit)$/;

/**
 * Answers one question for both screens and requests: if this fails, does anyone catch it?
 * Follows callers and parent components up to the root of the repository.
 */
export class Usage {
  private readonly renders = Map.groupBy<string, Use & { name: string }>([], (use) => use.name);
  private readonly calls = Map.groupBy<string, Use & { name: string }>([], (use) => use.name);
  private readonly boundaries = new Set<string>();
  private readonly project: Project;
  /** An axios error interceptor that does something with the failure covers every axios request. */
  interceptsErrors = false;
  /** `onError` given to the whole data library (React Query, SWR). */
  private dataErrorsHandled = false;

  /** `counts` leaves out tests and mocks: how they call something says nothing about the product. */
  constructor(project: Project, counts: (path: string) => boolean) {
    this.project = project;
    for (const module of project.modules.values())
      walk(module.ast, (node) => {
        this.readGlobalHandler(node, module);
        if (node.type !== 'ClassDeclaration' && node.type !== 'ClassExpression') return;
        const catches = node.body.body.some(
          (member) =>
            'key' in member &&
            member.key &&
            /componentDidCatch|getDerivedStateFromError/.test(keyOf(member.key as Node) ?? ''),
        );
        if (catches && node.id) this.boundaries.add(node.id.name);
      });
    for (const module of project.modules.values()) if (counts(module.path)) this.index(module);
  }

  private readGlobalHandler(node: Node, module: Module) {
    const source = () =>
      node.loc ? module.lines.slice(node.loc.start.line - 1, node.loc.end.line).join('\n') : '';
    if (node.type === 'CallExpression' && calleeName(node.callee as Node) === 'use') {
      const callee = node.callee as { object?: Node };
      const failed = node.arguments[1] as Node | undefined;
      if (!failed || !callee.object || shortName(callee.object) !== 'response') return;
      const target = this.project.resolve(failed, module).node;
      walk(target, (child) => {
        // Passing the failure along (`Promise.reject`) is not handling it.
        if (child.type === 'CallExpression' && calleeName(child.callee as Node) !== 'reject')
          this.interceptsErrors = true;
      });
    }
    const global =
      (node.type === 'NewExpression' &&
        /^(QueryClient|QueryCache|MutationCache)$/.test(calleeName(node.callee as Node))) ||
      (node.type === 'JSXOpeningElement' &&
        node.name.type === 'JSXIdentifier' &&
        node.name.name === 'SWRConfig');
    if (global && /\bonError\b/.test(source())) this.dataErrorsHandled = true;
  }

  private index(module: Module) {
    const push = (
      list: Map<string, (Use & { name: string })[]>,
      name: string,
      target: string | undefined,
      isProtected: boolean,
      parents: Node[],
    ) => {
      const { file, original } = this.origin(name, module, target);
      const use = {
        name: original,
        file: module.path,
        target: file,
        protected: isProtected,
        inside: enclosingName(parents),
      };
      const known = list.get(original);
      if (known) known.push(use);
      else list.set(original, [use]);
    };
    walk(module.ast, (node, parents) => {
      if (
        node.type === 'JSXOpeningElement' &&
        node.name.type === 'JSXIdentifier' &&
        /^[A-Z]/.test(node.name.name)
      )
        push(this.renders, node.name.name, undefined, this.insideBoundary(parents.slice(0, -1)), parents);
      // `component={Cart}`, `{ Component: Cart }` and `withErrorBoundary(Cart)` render it as well.
      if (node.type === 'Identifier' && /^[A-Z]/.test(node.name)) {
        const parent = parents.at(-1);
        const holder = parents.at(-2);
        const wraps =
          parent?.type === 'CallExpression' && /ErrorBoundary/i.test(calleeName(parent.callee as Node));
        const given =
          (parent?.type === 'ObjectProperty' &&
            parent.value === node &&
            /^(element|[Cc]omponent)$/.test(keyOf(parent.key) ?? '')) ||
          (parent?.type === 'JSXExpressionContainer' &&
            holder?.type === 'JSXAttribute' &&
            /^(element|[Cc]omponent)$/.test(String(holder.name.name)));
        if (wraps || given)
          push(this.renders, node.name, undefined, wraps || this.insideBoundary(parents), parents);
      }
      // `<button onClick={save}>`: React ignores the promise, so nobody is left to catch.
      if (node.type === 'Identifier' && isDetached(node, parents))
        push(this.calls, node.name, undefined, false, parents);
      if (node.type === 'CallExpression') {
        const name = calleeName(node.callee as Node);
        const owner =
          node.callee.type === 'MemberExpression' && node.callee.object.type === 'Identifier'
            ? node.callee.object.name
            : undefined;
        if (name)
          push(
            this.calls,
            name,
            owner && this.definedIn(owner, module),
            this.caught(parents, node) ||
              this.shownByScreen(module, parents) ||
              (/^use[A-Z]/.test(name) && ERROR_WORD.test(this.enclosingText(module, parents))),
            parents,
          );
      }
      // A function handed to a data library (`queryFn: getProducts`) fails inside that library.
      if (node.type === 'Identifier' && isHandedOver(node, parents))
        push(
          this.calls,
          node.name,
          undefined,
          this.dataErrorsHandled || ERROR_WORD.test(this.enclosingText(module, parents)),
          parents,
        );
    });
  }

  /** `useRequest(() => getProduct(id))`: the hook keeps the failure, so what matters is whether the component shows it. */
  private shownByScreen(module: Module, parents: Node[]): boolean {
    const at = handedOverAt(parents);
    return at > 0 && ERROR_WORD.test(this.enclosingText(module, parents.slice(0, at)));
  }

  private definedIn(name: string, module: Module) {
    const imported = module.imports.get(name);
    return imported ? this.project.locate(imported.source, module.path) : undefined;
  }

  /** Follows an import to the file and name where the thing is defined. */
  private origin(
    name: string,
    module: Module,
    target?: string,
  ): { file: string | undefined; original: string } {
    if (target) return { file: target, original: name };
    const imported = module.imports.get(name);
    if (!imported) return { file: module.values.has(name) ? module.path : undefined, original: name };
    const found = this.project.exported(imported, module);
    if (!found) return { file: this.project.locate(imported.source, module.path), original: name };
    const { node } = found;
    const original =
      node.type === 'Identifier'
        ? node.name
        : 'id' in node && node.id && 'name' in node.id
          ? String(node.id.name)
          : imported.name === 'default'
            ? 'default'
            : imported.name;
    return { file: found.module.path, original };
  }

  private insideBoundary(parents: Node[]): boolean {
    return parents.some((parent) => {
      if (parent.type === 'JSXElement') return this.isBoundary(parent);
      return (
        parent.type === 'ObjectExpression' &&
        parent.properties.some(
          (p) =>
            p.type !== 'SpreadElement' &&
            /^(errorElement|ErrorBoundary|errorComponent)$/.test(keyOf(p.key) ?? ''),
        )
      );
    });
  }

  private isBoundary(element: JSXElement): boolean {
    const { name, attributes } = element.openingElement;
    if (name.type === 'JSXIdentifier' && (BOUNDARY_NAME.test(name.name) || this.boundaries.has(name.name)))
      return true;
    return attributes.some(
      (a) => a.type === 'JSXAttribute' && /^(errorElement|ErrorBoundary)$/.test(String(a.name.name)),
    );
  }

  /** try/catch, `.catch()`, `.then(ok, failed)` or the Observable equivalents around the node. */
  caught(parents: Node[], node: Node): boolean {
    let child = node;
    for (const [i, parent] of parents.entries().toArray().toReversed()) {
      if (parent.type === 'TryStatement' && parent.handler && parent.block === child) return true;
      if (
        parent.type === 'CallExpression' &&
        parent.callee.type === 'MemberExpression' &&
        parent.callee === child
      ) {
        const method = keyOf(parent.callee.property as Node);
        if (method === 'catch' || (method === 'then' && parent.arguments.length > 1)) return true;
        if (
          method === 'pipe' &&
          parent.arguments.some(
            (a) => a.type === 'CallExpression' && calleeName(a.callee as Node) === 'catchError',
          )
        )
          return true;
        const [observer] = parent.arguments;
        if (
          method === 'subscribe' &&
          (parent.arguments.length > 1 ||
            (observer?.type === 'ObjectExpression' && property(observer, 'error') !== undefined))
        )
          return true;
      }
      if (parent.type === 'CallExpression' && calleeName(parent.callee as Node) === 'allSettled') return true;
      // `const tasks = items.map(send); await Promise.allSettled(tasks)`
      if (parent.type === 'VariableDeclarator' && parent.id.type === 'Identifier') {
        const later = awaited(parent.id.name, parents.slice(0, i - 1));
        if (
          later &&
          (calleeName(later.node.callee as Node) === 'allSettled' || this.caught(later.parents, later.node))
        )
          return true;
      }
      if (
        /Function/.test(parent.type) &&
        !(parent.type === 'ArrowFunctionExpression' && parent.body.type !== 'BlockStatement')
      ) {
        // The failure of these callbacks reaches whoever awaits the chain they are part of.
        const outer = parents[i - 1];
        if (!(
          outer?.type === 'CallExpression' && /^(map|flatMap|then)$/.test(calleeName(outer.callee as Node))
        ))
          return false;
      }
      child = parent;
    }
    return false;
  }

  private enclosingText(module: Module, parents: Node[]): string {
    const fn = parents.findLast((parent) => /Function|ClassMethod|ObjectMethod/.test(parent.type));
    return fn?.loc ? module.lines.slice(fn.loc.start.line - 1, fn.loc.end.line).join('\n') : '';
  }

  /** Is every place that renders the component under an error boundary, directly or further up? */
  renderedSafely(name: string, file: string): Certainty {
    return this.everyUse(this.renders, name, file, new Set());
  }

  /**
   * Is a failure of the request at `node` caught here or by every caller of the function around it?
   * `null` when the callers cannot be followed: saying "nobody handles it" needs proof.
   */
  requestHandled(module: Module, node: Node, parents: Node[]): Certainty {
    if (this.caught(parents, node) || this.shownByScreen(module, parents)) return true;
    let above = parents;
    // With a data library, what matters is who receives the result of the hook, not the request function.
    const handed = handedOverAt(parents);
    const hook = handed > 0 ? parents[handed - 1] : node;
    if (hook?.type === 'CallExpression' && /^use[A-Z]/.test(calleeName(hook.callee as Node))) {
      // `const search = useSWR(url)` followed by `search.error` is handled too.
      if (this.dataErrorsHandled || ERROR_WORD.test(this.enclosingText(module, parents))) return true;
      above = handed > 0 ? parents.slice(0, handed - 1) : parents;
      const holder = above.at(-1);
      // `const { data, error } = useSWR()`: the failure is taken out to be used.
      if (
        holder?.type === 'VariableDeclarator' &&
        holder.id.type === 'ObjectPattern' &&
        holder.id.properties.some((p) => p.type === 'RestElement' || ERROR_WORD.test(keyOf(p.key) ?? ''))
      )
        return true;
    } else {
      const effect = parents.findLastIndex((p, i) => isEffect(p, parents[i - 1]));
      if (effect >= 0 && enclosingName(parents.slice(effect + 1)) === '') return false;
    }
    const name = enclosingName(above);
    return name !== '' && this.everyUse(this.calls, name, module.path, new Set());
  }

  private everyUse(list: Map<string, Use[]>, name: string, file: string, seen: Set<string>): Certainty {
    const key = `${file}#${name}`;
    // A recursive call adds no path of its own.
    if (seen.has(key)) return true;
    if (seen.size > 40) return null;
    seen.add(key);
    const uses = (list.get(name) ?? []).filter((use) => use.target === undefined || use.target === file);
    // A component is never awaited by anyone; anything else without a visible use may be used elsewhere.
    // For a module nobody renders in sight there is nothing to judge; further up, the chain simply ended.
    if (!uses.length) {
      const ends = list === this.renders ? seen.size > 1 : /^[A-Z]/.test(name) || LIFECYCLE.test(name);
      return ends ? false : null;
    }
    return allOf(
      uses.map(
        (use) => use.protected || (use.inside !== '' && this.everyUse(list, use.inside, use.file, seen)),
      ),
    );
  }
}

/** The lists each block waits for, by name, with the way from the block to the call. */
const waits = new WeakMap<Node, Map<string, { node: CallExpression; above: Node[] }>>();

/** `Promise.all(name)` further down the block that declares `name`, with the way to it. */
function awaited(name: string, parents: Node[]): { node: CallExpression; parents: Node[] } | undefined {
  const block = parents.at(-1);
  if (block?.type !== 'BlockStatement') return undefined;
  let lists = waits.get(block);
  if (!lists) {
    waits.set(block, (lists = new Map()));
    walk(block, (node, above) => {
      if (node.type !== 'CallExpression' || !/^all(Settled)?$/.test(calleeName(node.callee as Node))) return;
      const [list] = node.arguments;
      if (list?.type === 'Identifier' && !lists!.has(list.name))
        lists!.set(list.name, { node, above: [...above] });
    });
  }
  const found = lists.get(name);
  return found && { node: found.node, parents: [...parents.slice(0, -1), ...found.above] };
}

const isEffect = (node: Node, parent: Node | undefined) =>
  /^(Arrow)?Function/.test(node.type) &&
  parent?.type === 'CallExpression' &&
  /^use(Layout)?Effect$/.test(calleeName(parent.callee as Node));

/** Position, among the parents, of a function given to a data library. */
const handedOverAt = (parents: Node[]) =>
  parents.findLastIndex(
    (parent, i) => /^(Arrow)?Function/.test(parent.type) && isHandedOver(parent, parents.slice(0, i)),
  );

/** A function passed where its promise is certainly dropped. */
function isDetached(node: Node, parents: Node[]): boolean {
  const parent = parents.at(-1);
  if (parent?.type === 'CallExpression')
    return parent.callee !== node && DETACHED.test(calleeName(parent.callee as Node));
  const attribute = parents.at(-2);
  const element = parents.at(-3);
  if (parent?.type !== 'JSXExpressionContainer' || attribute?.type !== 'JSXAttribute') return false;
  const event = String(attribute.name.name);
  // A click or a change is never awaited, even by a design system button. Other `onX` props of a
  // component of ours may await what they receive, so only the ones of real DOM elements count.
  if (/^on(Click|Change|Press|Blur|Focus|Key\w+|Mouse\w+)$/.test(event)) return true;
  return (
    /^on[A-Z]/.test(event) &&
    element?.type === 'JSXOpeningElement' &&
    element.name.type === 'JSXIdentifier' &&
    /^[a-z]/.test(element.name.name)
  );
}

function isHandedOver(node: Node, parents: Node[]): boolean {
  const parent = parents.at(-1);
  if (parent?.type === 'ObjectProperty' && parent.value === node)
    return /^(queryFn|mutationFn|fetcher|loader)$/.test(keyOf(parent.key) ?? '');
  return (
    parent?.type === 'CallExpression' &&
    parent.callee !== node &&
    /^use(?!Effect|Callback|Memo|LayoutEffect|State|Reducer|Ref|SyncExternalStore)[A-Z]/.test(
      calleeName(parent.callee as Node),
    )
  );
}

/** Name of the closest function that has one: declaration, constant, object method or class method. */
export function enclosingName(parents: Node[]): string {
  for (let i = parents.length - 1; i >= 0; i--) {
    const node = parents[i]!;
    const parent = parents[i - 1];
    if (node.type === 'FunctionDeclaration') return node.id?.name ?? 'default';
    if (node.type === 'ObjectMethod' || node.type === 'ClassMethod') {
      const name = keyOf(node.key as Node) ?? '';
      const owner =
        name === 'render' ? parents.slice(0, i).findLast((p) => p.type === 'ClassDeclaration') : undefined;
      return owner?.type === 'ClassDeclaration' && owner.id ? owner.id.name : name;
    }
    if (node.type !== 'ArrowFunctionExpression' && node.type !== 'FunctionExpression') continue;
    if (parent?.type === 'ClassProperty') return keyOf(parent.key as Node) ?? '';
    if (parent?.type === 'VariableDeclarator' && parent.id.type === 'Identifier') return parent.id.name;
    if (parent?.type === 'ObjectProperty') return keyOf(parent.key) ?? '';
    if (parent?.type === 'ExportDefaultDeclaration') return 'default';
    // const Page = memo(() => ...) keeps the name of the constant.
    const holder = parents[i - 2];
    if (
      parent?.type === 'CallExpression' &&
      holder?.type === 'VariableDeclarator' &&
      holder.id.type === 'Identifier' &&
      /^(memo|forwardRef|observer|useCallback|with\w+)$/.test(shortName(parent.callee as Node))
    )
      return holder.id.name;
  }
  return '';
}
