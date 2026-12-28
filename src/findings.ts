import type { Contract, Fact, FactKind, FactOf, Finding, Severity } from './model.ts';
import type { ScannedRepo } from './scan/index.ts';
import { listed } from './text.ts';

const RUNTIME_SINGLETONS =
  /^(react|react-dom|react-router(-dom)?|vue|vue-router|@angular\/(core|common|router)|rxjs|single-spa)$/;

/** Events that libraries send or expect on their own. */
const LIBRARY_EVENT = /^(single-spa|vite|systemjs):/;
/** A name written like one of ours: `session:expired`, `cart-updated`, `userLogout`. */
const CUSTOM_NAME = /[:._/-]|[a-z][A-Z]/;
const NO_SINGLETON_OPTION = '@originjs/vite-plugin-federation';

/** Problems that only show up when the repositories are read together, each with the code that proves it. */
export function findProblems(scans: ScannedRepo[], contracts: Contract[]): Finding[] {
  const findings: Finding[] = [];
  const facts = scans.flatMap((scan) => scan.facts);
  const all = <K extends FactKind>(kind: K) => facts.filter((fact): fact is FactOf<K> => fact.kind === kind);
  const evidence = new Map(facts.map((fact) => [fact.id, fact]));
  const contractOf = (id: string, kind?: Contract['kind']) =>
    contracts.find((contract) => contract.facts.includes(id) && (!kind || contract.kind === kind));

  const add = (
    rule: string,
    severity: Severity,
    about: string,
    repos: string[],
    proof: (Fact | string)[],
    text: Pick<Finding, 'title' | 'why' | 'fix'>,
    contract?: Contract,
  ) => {
    const id = [rule, ...(repos.length === 1 && repos[0] !== about ? repos : []), about].join(':');
    findings.push({
      id,
      rule,
      severity,
      about,
      repos,
      facts: proof.map((fact) => (typeof fact === 'string' ? fact : fact.id)),
      contract: contract?.id,
      ...text,
    });
  };

  modules();
  events();
  requests();
  storage();
  sharedLibraries();
  environment();
  documentation();
  people();
  const order: Severity[] = ['high', 'medium', 'low'];
  return findings.sort(
    (a, b) => order.indexOf(a.severity) - order.indexOf(b.severity) || a.id.localeCompare(b.id),
  );

  function modules() {
    const exposed = new Map(
      scans.map((scan) => [scan.repo.id, scan.facts.filter((fact) => fact.kind === 'expose')]),
    );
    for (const contract of contracts.filter((c) => c.kind === 'module')) {
      const { from, to, name } = contract;
      if (to === null) {
        add(
          'remote-not-found',
          'medium',
          name,
          [from],
          contract.facts,
          {
            title: `${from} uses ${name}, but no analyzed repository exposes that module`,
            why: 'Either the repository that owns it is outside this analysis, or the module was renamed and the screen will fail to open.',
            fix: `Add the repository that exposes ${name} to codelore.yml, or fix the name in ${from}.`,
          },
          contract,
        );
        continue;
      }
      const offers = exposed.get(to) ?? [];
      const imported = contract.facts.map((id) => evidence.get(id)).find((fact) => fact?.kind === 'import');
      if (
        imported &&
        !scans.some((scan) => scan.repo.id === to && scan.unknown.exposes) &&
        offers.some((fact) => fact.name !== '.') &&
        !contract.facts.some((id) => evidence.get(id)?.kind === 'expose')
      )
        add(
          'expose-missing',
          'high',
          name,
          [from, to],
          [imported, ...offers],
          {
            title: `${from} imports ${name}, which ${to} does not expose`,
            why: 'The import fails in the browser as soon as the screen tries to load the module.',
            fix: `Expose the module in ${to}, or fix the import in ${from}.`,
          },
          contract,
        );
    }
    const loadsUnknown = scans.some((scan) => scan.unknown.loads);
    for (const fact of all('expose')) {
      // With no consumer of this repository in sight, its users are probably outside the analysis.
      const consumed = contracts.some((c) => c.kind === 'module' && c.to === fact.repo);
      if (fact.name === '.' || contractOf(fact.id) || !consumed || loadsUnknown) continue;
      const name = moduleName(fact);
      add('expose-orphan', 'low', name, [fact.repo], [fact], {
        title: `${name} is exposed, but nothing uses it`,
        why: 'Code with no consumer is still built, shipped and maintained.',
        fix: 'Ask the team whether it is still needed. If not, remove it from the configuration.',
      });
    }
    for (const fact of all('import')) {
      const contract = contractOf(fact.id);
      if (!contract) continue;
      if (/\/src\//.test(fact.name))
        add(
          'deep-import',
          'medium',
          fact.name,
          [fact.repo],
          [fact],
          {
            title: `${fact.repo} imports an internal file of ${contract.to ?? fact.data.container}`,
            why: 'If the other team moves folders around, this repository breaks without warning.',
            fix: 'Ask the owner to expose what you use as part of the public interface.',
          },
          contract,
        );
      const react = all('dependency').some((d) => d.repo === fact.repo && d.name === 'react');
      const net = react ? 'error boundary' : 'error handling';
      const wrapper = react ? 'an error boundary' : 'error handling';
      if (fact.data.guarded === false && contract.kind === 'module' && canTakeDownScreen(fact))
        add(
          'remote-unguarded',
          'high',
          fact.name,
          [fact.repo],
          [fact],
          {
            title: `If ${fact.name} fails to load, the whole ${fact.repo} screen can go down`,
            why: fact.data.lazy
              ? `No ${net} covers every place that uses this module.${react ? ' Suspense only covers the wait, not the failure.' : ''}`
              : 'The import is static: if the remote module is down, the code that imports it never starts.',
            fix: `Wrap the module in ${wrapper} with a fallback message, as the other protected screens do.`,
          },
          contract,
        );
    }
  }

  /**
   * Only React turns a module that failed to load on demand into a blank screen. Vue and Angular keep
   * the screen and drop the piece, so nothing is claimed there.
   */
  function canTakeDownScreen(fact: FactOf<'import'>) {
    const stack = scans.find((scan) => scan.repo.id === fact.repo)!.repo.stack;
    return (
      !fact.data.lazy ||
      (stack.some((s) => /^(React|Next)/.test(s)) && !fact.evidence[0]!.file.endsWith('.vue'))
    );
  }

  function moduleName(fact: FactOf<'expose'>) {
    const container = all('container').find((c) => c.repo === fact.repo)?.name ?? fact.repo;
    return `${container}/${fact.name.replace(/^\.\//, '')}`;
  }

  function events() {
    const isDynamic = (name: string) => name.includes('{');
    // `cart:{id}` on either side may be the very name the other one uses.
    const meets = (facts: Fact[], name: string) =>
      facts.some(
        (fact) =>
          // A name that is all runtime value would meet everything.
          /\w/.test(fact.name.replace(/\{[^}]*\}/g, '')) &&
          new RegExp(
            `^${fact.name
              .split(/\{[^}]*\}/)
              .map(escape)
              .join('.*')}$`,
          ).test(name),
      );
    const mentioned = (name: string) => scans.some((scan) => scan.unknown.mentions.has(name));
    for (const fact of all('publish'))
      if (
        !meets(all('subscribe'), fact.name) &&
        !isDynamic(fact.name) &&
        !LIBRARY_EVENT.test(fact.name) &&
        // Listeners of `postMessage` compare `data.type` in too many ways to be sure none does.
        fact.data.channel !== 'postMessage' &&
        !mentioned(fact.name)
      )
        add('event-without-listener', 'medium', fact.name, [fact.repo], [fact], {
          title: `${fact.repo} publishes ${fact.name}, but nothing listens`,
          why: 'Either the event is no longer needed, or the screen that should react to it stopped reacting.',
          fix: 'Find out who should listen. If nobody needs it, stop publishing it.',
        });
    for (const fact of all('subscribe'))
      if (
        !meets(all('publish'), fact.name) &&
        !isDynamic(fact.name) &&
        !LIBRARY_EVENT.test(fact.name) &&
        (fact.data.channel !== 'CustomEvent' || CUSTOM_NAME.test(fact.name))
      )
        add('event-without-publisher', 'medium', fact.name, [fact.repo], [fact], {
          title: `${fact.repo} waits for ${fact.name}, which nothing publishes`,
          why: 'Whatever this event triggers never happens in the product today.',
          fix: 'Check whether the publisher renamed the event, or whether the listener can be deleted.',
        });
  }

  function requests() {
    // Without any API among the repositories, every call would look broken.
    const hasApi = all('endpoint').length > 0;
    for (const fact of all('call')) {
      const contract = contractOf(fact.id, 'api');
      // An address made only of runtime values says nothing about which endpoint it wants.
      const named = fact.data.path.split('/').some((part) => part && !part.includes(':'));
      if (hasApi && named && contract?.to === null && !/ https?:/.test(fact.name))
        add(
          'call-without-endpoint',
          'medium',
          fact.name,
          [fact.repo],
          [fact],
          {
            title: `${fact.repo} calls ${fact.name}, which no analyzed API serves`,
            why: 'It may be an API outside this analysis, or an address that changed and now returns 404.',
            fix: 'Confirm who serves this address and add that repository to the analysis.',
          },
          contract,
        );
      if (fact.data.handled !== false) continue;
      const writes = fact.data.method !== 'GET';
      add(
        'call-unhandled',
        writes ? 'high' : 'medium',
        fact.name,
        [fact.repo],
        [fact],
        {
          title: `Nothing in ${fact.repo} handles a failure of ${fact.name}`,
          why: writes
            ? 'If the API fails, the person cannot tell whether the action went through and may repeat it.'
            : 'If the API fails, the screen is left with no data and no explanation.',
          fix: 'Handle the error at the call or in its caller, with a message and a way to retry.',
        },
        contract,
      );
    }
  }

  function storage() {
    const written = new Set(
      all('storage')
        .filter((fact) => fact.data.access === 'write')
        .map((fact) => fact.data.key),
    );
    for (const fact of all('storage')) {
      const { key, area, access, parse } = fact.data;
      if (access !== 'read' || key.includes('{')) continue;
      // Cookies are usually written by the server, which this analysis may not see.
      const maybeWritten = scans.some(
        (scan) => scan.unknown.writes.has(area) || scan.unknown.mentions.has(key),
      );
      if (!written.has(key) && area !== 'cookie' && !maybeWritten)
        add('storage-read-never-written', 'low', key, [fact.repo], [fact], {
          title: `${fact.repo} reads ${key} from the browser, but nothing writes it`,
          why: 'The read always comes back empty unless another system writes this value.',
          fix: 'Find out who should write the key, or remove the read.',
        });
      if (parse === 'unsafe')
        add(
          'storage-unsafe-parse',
          'high',
          key,
          [fact.repo],
          [fact],
          {
            title: `A corrupted value in ${key} takes down ${fact.repo}`,
            why: 'The text stored in the browser goes straight into JSON.parse with no guard. One interrupted write, or data from an old version, is enough.',
            fix: 'Put the read in a try/catch and start over with an empty value when it fails.',
          },
          contractOf(fact.id),
        );
    }
  }

  function sharedLibraries() {
    const shell = scans.find((scan) => scan.repo.role === 'shell')?.repo.id;
    for (const [name, users] of Map.groupBy(all('shared'), (fact) => fact.name)) {
      const loose = users.filter((fact) => !fact.data.singleton && !hasNoSingletonOption(fact));
      if (RUNTIME_SINGLETONS.test(name) && loose.length)
        add(
          'shared-not-singleton',
          'medium',
          name,
          loose.map((fact) => fact.repo),
          loose,
          {
            title: `${name} is shared without being a singleton`,
            why: 'Two copies on one page break hooks, context and routing in ways that are hard to reproduce.',
            fix: `Mark ${name} as a singleton in every repository that shares it.`,
          },
        );
      const versioned = users.filter((fact) => fact.data.version);
      const reference =
        versioned.find((fact) => fact.repo === shell) ?? mostCommon(versioned, (fact) => fact.data.version!);
      for (const fact of versioned)
        if (reference && !rangesMeet(fact.data.version!, reference.data.version!))
          add('shared-version-mismatch', 'medium', name, [fact.repo], [fact, reference], {
            title: `${fact.repo} requires ${name} ${fact.data.version}, but the product runs ${reference.data.version}`,
            why: 'The page loads a version this repository does not claim to support. Sometimes it works, sometimes all you get is a console warning.',
            fix: `Match the ${name} version in ${reference.repo} and test the ${fact.repo} screens.`,
          });
    }
  }

  function hasNoSingletonOption(fact: Fact) {
    const project = scans.find((scan) => scan.repo.id === fact.repo)!.project;
    const imports = project.modules.get(fact.evidence[0]!.file)?.imports.values() ?? [];
    return [...imports].some((i) => i.source === NO_SINGLETON_OPTION);
  }

  function environment() {
    for (const fact of all('env'))
      if (!fact.data.documented)
        add('env-undocumented', 'medium', fact.name, [fact.repo], [fact], {
          title: `${fact.repo} depends on the variable ${fact.name}, which is not documented`,
          why: 'Whoever sets up the project only learns about the variable when something fails.',
          fix: `Add ${fact.name} to .env.example with one line that says what it is for.`,
        });
    for (const { repo, facts: own, loadsEnvFile } of scans) {
      const example = own.filter(
        (fact) => fact.kind === 'env' && fact.evidence.some((e) => /(^|\/)\.env/.test(e.file)),
      );
      if (!loadsEnvFile && example.length)
        add('env-file-ignored', 'medium', repo.id, [repo.id], example, {
          title: `${repo.id} has a .env.example, but nothing in it loads the .env file`,
          why: 'Copying the example and changing a value has no effect: the code only sees variables set in the terminal.',
          fix: 'Set the variable in the terminal before the command, or have the command load the file, for example with node --env-file=.env.',
        });
    }
    for (const [port, users] of Map.groupBy(all('port'), (fact) => fact.name)) {
      const repos = [...new Set(users.map((fact) => fact.repo))];
      if (repos.length > 1)
        add('port-conflict', 'medium', port, repos, users, {
          title: `${listed(repos)} use the same port ${port}`,
          why: 'They cannot run together on one machine, and the error message does not say which other one holds the port.',
          fix: 'Give each repository its own port and write the table down in the docs.',
        });
    }
    for (const fact of all('remote')) {
      const wanted = Number(/(?:localhost|127\.0\.0\.1):(\d+)/.exec(fact.data.url ?? '')?.[1]);
      const contract = contractOf(fact.id, 'module');
      const used = all('port').filter((port) => port.repo === contract?.to);
      if (!wanted || !contract?.to || !used.length || used.some((port) => port.data.port === wanted))
        continue;
      add('remote-port-mismatch', 'medium', fact.name, [fact.repo, contract.to], [fact, ...used], {
        title: `${fact.repo} looks for ${fact.name} on port ${wanted}, but ${contract.to} starts on ${listed(used.map((port) => port.name))}`,
        why: 'With both running on one machine, the module is not found and its screen does not open.',
        fix: `Use port ${wanted} in ${contract.to}, or change the address in ${fact.repo}.`,
      });
    }
    const versions = all('runtime').filter((fact) => fact.name === 'node');
    const reference =
      versions.find((fact) => fact.repo === scans.find((scan) => scan.repo.role === 'shell')?.repo.id) ??
      mostCommon(versions, (fact) => fact.data.version);
    for (const fact of versions)
      if (reference && !rangesMeet(fact.data.version, reference.data.version))
        add('runtime-mismatch', 'medium', 'node', [fact.repo], [fact, reference], {
          title: `${fact.repo} requires Node ${fact.data.version}, the others require ${reference.data.version}`,
          why: 'Anyone running the whole product has to switch versions partway through.',
          fix: 'Agree on one version, or explain in the docs why this one is different.',
        });
  }

  function documentation() {
    for (const { repo, facts: own, project } of scans) {
      const docs = own.filter((fact) => fact.kind === 'doc');
      if (!repo.folder && !docs.some((fact) => fact.data.answers.includes('setup')))
        add('repo-without-setup', 'high', repo.id, [repo.id], docs, {
          title: `${repo.id} does not explain how to run the project`,
          why: 'Every new person depends on someone being free to show them.',
          fix: 'CodeLore already builds the steps from the code. Someone on the team needs to confirm them.',
        });
      if (!repo.folder && !repo.team && !own.some((fact) => fact.kind === 'owner'))
        add('repo-without-owner', 'medium', repo.id, [repo.id], [], {
          title: `${repo.id} does not say who owns it`,
          why: 'When a defect shows up, nobody knows who to ask.',
          fix: 'Add a CODEOWNERS file, or set the team in codelore.yml.',
        });
      const pipelines = own.filter((fact) => fact.kind === 'pipeline');
      // One pipeline that cannot be read to the end may be the one that runs it.
      const runs = pipelines.every((fact) => !fact.data.partial)
        ? new Set(pipelines.flatMap((fact) => fact.data.scripts))
        : undefined;
      for (const command of own.filter((fact) => fact.kind === 'command'))
        if (
          pipelines.length &&
          runs &&
          command.data.purpose === 'test' &&
          // Only scripts of package.json are followed inside a pipeline.
          !command.data.type &&
          !runs.has(command.name) &&
          !/watch|ui|open|update|debug|cov|report|dev|setup|install/i.test(command.name)
        )
          add('test-outside-pipeline', 'medium', command.name, [repo.id], [command, ...pipelines], {
            title: `The ${repo.id} pipeline does not run the ${command.name} test`,
            why: 'It only protects the product when someone remembers to run it locally.',
            fix: `Add this command to ${pipelines[0]!.evidence[0]!.file}, or write down when to run it by hand.`,
          });
      if (
        (project.modules.size || own.some((fact) => fact.kind === 'endpoint')) &&
        !own.some((fact) => fact.kind === 'test')
      )
        add('repo-without-tests', 'medium', repo.id, [repo.id], [], {
          title: `${repo.id} has no automated tests`,
          why: 'Every change needs manual testing to find out whether something broke.',
          fix: 'Start with the contracts with other repositories, which break where the team cannot see.',
        });
      for (const doc of docs)
        for (const [i, reference] of doc.data.broken.entries())
          add('doc-broken-reference', 'medium', reference, [repo.id], [doc], {
            title: `${doc.name} in ${repo.id} mentions ${reference}, which no longer exists`,
            why: 'Anyone following the document gets stuck at this step.',
            fix: `Update line ${doc.evidence[i + 1]?.line ?? doc.evidence[0]!.line} of ${doc.name}.`,
          });
    }
    for (const fact of all('secret'))
      add('secret-in-code', 'high', fact.name, [fact.repo], [fact], {
        title: `Possible credential in ${fact.name}, in ${fact.repo}`,
        why: 'What goes into Git stays in the history even after you delete it. The value was not copied here.',
        fix: 'Rotate the credential and read it from an environment variable or a secrets manager.',
      });
    const testable = contracts.filter((contract) => contract.kind !== 'package' && contract.to !== null);
    const untested = testable.filter((contract) => !contract.tested);
    if (untested.length)
      add(
        'contract-untested',
        'medium',
        'contracts',
        [...new Set(untested.map((contract) => contract.from))],
        [...new Set(untested.flatMap((contract) => contract.facts))],
        {
          title: `${untested.length} of ${testable.length} contracts between repositories appear in no test`,
          why: 'When one side changes, the other only finds out in production or in manual testing.',
          fix: 'Start with the contracts on the most used screens. The lab already has the scenarios ready.',
        },
      );
  }

  function people() {
    for (const { repo } of scans) {
      const known = repo.knowledge;
      if (!known) continue;
      if (known.orphanShare >= 0.5)
        add('knowledge-lost', 'high', repo.id, [repo.id], [], {
          title: `The people who wrote ${repo.id} have not contributed in over a year`,
          why: `${percent(known.orphanShare)} of the files have no main author who is still active in any analyzed repository.`,
          fix: 'Pick a new owner and use the open questions to recover what is missing.',
        });
      else if (known.truckFactor === 1 && known.topShare >= 0.8)
        add('knowledge-concentrated', 'high', repo.id, [repo.id], [], {
          title: `Knowledge of ${repo.id} depends on one person`,
          why: `${percent(known.topShare)} of the changes in the last year came from one person. If they leave, nobody will know most of the files.`,
          fix: 'Ask them to check the pages for this repository and to review changes with someone else.',
        });
    }
  }
}

const escape = (text: string) => text.replace(/[.*+?^$()|[\]\\{}]/g, '\\$&');

const percent = (share: number) => `${Math.round(share * 100)}%`;

function mostCommon<T>(items: T[], key: (item: T) => string): T | undefined {
  return [...Map.groupBy(items, key).values()].sort((a, b) => b.length - a.length)[0]?.[0];
}

/** Major versions a requirement accepts: `>=18 <21` is 18 to 20, `^17.0.2` and `17.x` are only 17. */
export function majorRange(requirement: string): [number, number] {
  let [low, high] = [0, Infinity];
  // `18 - 20` is a range, not two separate versions.
  const written = requirement.replace(/(\d[\w.]*)\s+-\s+(\d[\w.]*)/g, '>=$1 <=$2');
  for (const [, operator, major, rest] of written.matchAll(/([<>]=?|[~^=v]*)\s*(\d+)((?:\.[\dx*]+)*)/g)) {
    const version = Number(major);
    if (operator === '>=' || operator === '>') low = Math.max(low, version);
    else if (operator === '<') high = Math.min(high, /[1-9]/.test(rest!) ? version : version - 1);
    else if (operator === '<=') high = Math.min(high, version);
    else [low, high] = [Math.max(low, version), Math.min(high, version)];
  }
  return [low, high];
}

/** True when some major version satisfies both requirements. */
export function rangesMeet(a: string, b: string): boolean {
  return a.split('||').some((x) =>
    b.split('||').some((y) => {
      const [[lowA, highA], [lowB, highB]] = [majorRange(x), majorRange(y)];
      return Math.max(lowA, lowB) <= Math.min(highA, highB);
    }),
  );
}
