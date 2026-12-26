import type { Contract, Fact, FactKind, FactOf } from './model.ts';
import { keyOf } from './scan/ast.ts';
import { factId } from './scan/collector.ts';
import type { ScannedRepo } from './scan/index.ts';
import { TEST_FILE } from './scan/source.ts';
import { escapeRegExp } from './text.ts';

const ofKind = <K extends FactKind>(facts: Fact[], kind: K) =>
  facts.filter((fact): fact is FactOf<K> => fact.kind === kind);

/**
 * Joins the repositories by the names both sides use. A join is `exact` when the names are the same and
 * `candidate` when they only match after ignoring a prefix, or when nobody uses what was declared. Nothing is joined
 * by similarity.
 */
export function linkRepos(scans: ScannedRepo[]): Contract[] {
  const contracts = new Map<string, Contract>();
  const tests = scans.map((scan) => scan.tests).join('\n');
  const add = (
    kind: Contract['kind'],
    name: string,
    from: string,
    to: string | null,
    facts: string[],
    certainty: Contract['certainty'] = 'exact',
  ) => {
    const id = `${kind}:${from}>${to ?? '?'}:${name}`;
    const known = contracts.get(id);
    if (known) known.facts = [...new Set([...known.facts, ...facts])];
    else
      contracts.set(id, {
        id,
        kind,
        name,
        from,
        to,
        certainty,
        facts,
        tested: isTested(tests, kind, name),
      });
  };
  linkModules(scans, add);
  linkPackages(scans, add);
  for (const contract of contracts.values()) {
    if (contract.kind !== 'package') continue;
    const scan = scans.find(({ repo }) => repo.id === contract.from)!;
    const uses = usesOf(scan, contract.name);
    scan.facts.push(...uses);
    contract.facts.push(...uses.map((fact) => fact.id));
  }
  linkApis(scans, add);
  linkByName(
    scans,
    'event',
    (facts) => ofKind(facts, 'publish').map((f) => [f.name, f.id]),
    (facts) => ofKind(facts, 'subscribe').map((f) => [f.name, f.id]),
    add,
  );
  const storage = (access: string) => (facts: Fact[]) =>
    ofKind(facts, 'storage')
      .filter((f) => f.data.access === access)
      .map((f): [string, string] => [f.data.key, f.id]);
  linkByName(scans, 'storage', storage('write'), storage('read'), add);
  return [...contracts.values()].sort((a, b) => a.id.localeCompare(b.id));
}

type Add = (
  kind: Contract['kind'],
  name: string,
  from: string,
  to: string | null,
  facts: string[],
  certainty?: Contract['certainty'],
) => void;

/**
 * A test has to mention the name. Of `/orders/:id`, both `/orders/7` and `'/orders/' + id` are mentions, and `/orders`
 * alone is another address.
 */
export function isTested(tests: string, kind: Contract['kind'], name: string): boolean {
  if (kind !== 'api') return tests.includes(name);
  const path = name.replace(/^\S+ /, '');
  if (!/\/[^/:]+/.test(path)) return false;
  const whole = path
    .split('/')
    .map((part) => (part.includes(':') && !part.endsWith(':') ? '[^/\\s\'"`?]+' : escapeRegExp(part)))
    .join('/');
  const start = /^(.*?\/[^/:]+\/)(?=[^/]*:)/.exec(path)?.[1];
  const joined = start ? `|${escapeRegExp(start)}['"\`]` : '';
  return new RegExp(`${whole}(?![\\w/-])${joined}`).test(tests);
}

function linkModules(scans: ScannedRepo[], add: Add) {
  const providers = new Map<string, ScannedRepo>();
  for (const scan of scans) {
    if (scan.packageName) providers.set(scan.packageName, scan);
    for (const name of scan.provides) providers.set(name, scan);
    for (const container of ofKind(scan.facts, 'container')) providers.set(container.name, scan);
  }
  const scopes = new Set(
    [...providers.keys()].filter((name) => name.startsWith('@')).map((name) => name.split('/')[0]),
  );
  // `@org/app` is published from a package called `org-app` when the project follows create-single-spa.
  const flat = (name: string) => name.replace(/^@/, '').replace('/', '-');
  const byFlatName = new Map([...providers].map(([name, scan]) => [flat(name), scan]));
  // A repository with none of these only publishes a package: importing it bundles it, nothing loads at runtime.
  const federated = (scan: ScannedRepo) =>
    scan.provides.some((name) => !name.startsWith('/')) ||
    scan.facts.some((fact) => fact.kind === 'container' || fact.kind === 'expose');
  const listed = (remote: Fact) => /\.(json|html|ejs)$/.test(remote.evidence[0]!.file);

  for (const scan of scans) {
    const remotes = ofKind(scan.facts, 'remote');
    const used = new Set<string>();
    const connect = (container: string, module: string, name: string, facts: string[], isMount = false) => {
      const declared = remotes.find(
        (remote) => remote.name === container || remote.data.container === container,
      );
      const wanted = declared?.data.container ?? container;
      const provider = providers.get(wanted) ?? byFlatName.get(flat(wanted));
      if (provider === scan) return true;
      if (!provider && !declared && !isMount) return false;
      // Import maps also list public libraries, and importing one is no contract.
      if (!provider && !isMount && declared && listed(declared) && !scopes.has(container.split('/')[0]))
        return false;
      if (declared) used.add(declared.id);
      if (provider && !declared && !isMount && !federated(provider)) {
        add('package', provider.packageName ?? wanted, scan.repo.id, provider.repo.id, facts);
        return true;
      }
      const expose = provider && ofKind(provider.facts, 'expose').find((fact) => fact.name === module);
      add(
        'module',
        name,
        scan.repo.id,
        provider?.repo.id ?? null,
        [...facts, ...(declared ? [declared.id] : []), ...(expose ? [expose.id] : [])],
        provider && !providers.has(wanted) ? 'candidate' : 'exact',
      );
      return true;
    };
    // An unknown package that no repository provides and nobody declared is noise from the source scan.
    scan.facts = scan.facts.filter(
      (fact) =>
        fact.kind !== 'import' || connect(fact.data.container, fact.data.module, fact.name, [fact.id]),
    );
    for (const mount of ofKind(scan.facts, 'mount'))
      connect(mount.data.container, '.', mount.data.container, [mount.id], true);
    for (const remote of remotes) {
      if (used.has(remote.id)) continue;
      const provider = providers.get(remote.data.container);
      // Import maps also list public libraries. Only names from this product's own scope are contracts.
      const isOurs = provider ?? (listed(remote) ? scopes.has(remote.name.split('/')[0]) : true);
      if (isOurs && provider !== scan)
        add('module', remote.name, scan.repo.id, provider?.repo.id ?? null, [remote.id], 'candidate');
    }
  }
}

function linkPackages(scans: ScannedRepo[], add: Add) {
  const packages = new Map(scans.filter((scan) => scan.packageName).map((scan) => [scan.packageName!, scan]));
  for (const scan of scans)
    for (const dependency of ofKind(scan.facts, 'dependency')) {
      const provider = packages.get(dependency.name);
      if (provider && provider !== scan)
        add('package', dependency.name, scan.repo.id, provider.repo.id, [dependency.id]);
    }
}

/** What a repository takes from a package: the pieces that reach it when the package changes. */
function usesOf(scan: ScannedRepo, name: string): Fact[] {
  const found = new Map<string, FactOf<'use'>>();
  for (const { path, lines, ast } of scan.project.modules.values()) {
    if (TEST_FILE.test(path)) continue;
    for (const node of ast.program.body) {
      if (node.type !== 'ImportDeclaration' && node.type !== 'ExportNamedDeclaration') continue;
      const source = node.source?.value;
      if (!source || !node.loc || (source !== name && !source.startsWith(`${name}/`))) continue;
      const line = node.loc.start.line;
      const endLine = Math.min(node.loc.end.line, line + 5);
      for (const specifier of node.specifiers) {
        const named =
          specifier.type === 'ImportSpecifier'
            ? keyOf(specifier.imported)
            : specifier.type === 'ExportSpecifier'
              ? keyOf(specifier.local)
              : undefined;
        // `import Button from '@x/ui/Button'` names the piece in the path.
        const piece = named && named !== 'default' ? named : source.slice(name.length + 1) || '*';
        const id = factId(scan.repo.id, 'use', `${name}/${piece}`);
        const fact: FactOf<'use'> = found.get(id) ?? {
          id,
          kind: 'use',
          repo: scan.repo.id,
          name: piece === '*' ? name : `${name}/${piece}`,
          data: { package: name, piece },
          evidence: [],
        };
        found.set(id, fact);
        if (!fact.evidence.some((e) => e.file === path && e.line === line))
          fact.evidence.push({ file: path, line, endLine, quote: lines.slice(line - 1, endLine).join('\n') });
      }
    }
  }
  return [...found.values()];
}

function linkApis(scans: ScannedRepo[], add: Add) {
  const endpoints = scans.flatMap((scan) => ofKind(scan.facts, 'endpoint').map((fact) => ({ scan, fact })));
  for (const scan of scans)
    for (const call of ofKind(scan.facts, 'call')) {
      const matches = endpoints
        .filter(({ fact }) => fact.data.method === call.data.method || fact.data.method === 'ALL')
        .map(({ scan: provider, fact }) => ({
          provider,
          fact,
          // Behind a gateway the address has a beginning that only a person can tell.
          score: Math.max(
            ...['', ...provider.provides.filter((name) => name.startsWith('/'))].map((start) =>
              matchPath(call.data.path, `${start}/${fact.data.path}`),
            ),
          ),
        }))
        .filter((match) => match.score > 0)
        .sort((a, b) => b.score - a.score);
      const best = matches[0];
      if (!best) add('api', call.name, scan.repo.id, null, [call.id]);
      else if (best.provider !== scan)
        add(
          'api',
          call.name,
          scan.repo.id,
          best.provider.repo.id,
          [call.id, best.fact.id],
          best.score >= 1 ? 'exact' : 'candidate',
        );
    }
}

/**
 * 1 and above: same address, where a parameter on either side accepts any value; equal words weigh more.
 * Between 0 and 1: one address is the end of the other, as when a gateway adds a prefix. 0: different.
 */
export function matchPath(call: string, endpoint: string): number {
  if (/^https?:/.test(call)) return 0;
  const [a, b] = [call, endpoint].map((path) => path.toLowerCase().split('/').filter(Boolean)) as [
    string[],
    string[],
  ];
  const [long, short] = a.length >= b.length ? [a, b] : [b, a];
  const tail = long.slice(long.length - short.length);
  // `user-:id` is partly known only at runtime, so it accepts any value too.
  const isParam = (segment: string) => segment.includes(':');
  if (
    !short.length ||
    !short.every((segment, i) => segment === tail[i] || isParam(segment) || isParam(tail[i]!))
  )
    return 0;
  const equal = short.filter((segment, i) => segment === tail[i] && !isParam(segment)).length;
  if (long.length === short.length) return equal ? 1 + equal : 0;
  return equal >= 2 || (equal === 1 && short.length === 1) ? equal / (long.length + 1) : 0;
}

/** Events and browser storage: whoever writes a name on one side, whoever reads the same name on the other. */
function linkByName(
  scans: ScannedRepo[],
  kind: 'event' | 'storage',
  sends: (facts: Fact[]) => [string, string][],
  receives: (facts: Fact[]) => [string, string][],
  add: Add,
) {
  const pattern = (name: string) => name.replace(/\{[^}]*\}/g, '*');
  const receivers = scans.flatMap((scan) =>
    receives(scan.facts).map(([name, id]) => ({ scan, id, name: pattern(name) })),
  );
  for (const scan of scans)
    for (const [name, id] of sends(scan.facts))
      for (const receiver of receivers)
        if (receiver.scan !== scan && receiver.name === pattern(name))
          add(kind, name, scan.repo.id, receiver.scan.repo.id, [id, receiver.id]);
}
