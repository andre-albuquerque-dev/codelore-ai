import { shortHash } from './hash.ts';
import type { Contract, Fact, FactOf, Journey, JourneyStep } from './model.ts';
import { addresses } from './names.ts';
import { Reach, type Part } from './reach.ts';
import type { ScannedRepo } from './scan/index.ts';
import type { Screen } from './scan/source.ts';
import { slug } from './text.ts';

const MAX_STEPS = 60;
/** Files that start a product, without the extension. The last ones are the frame of every page in Next.js. */
const ENTRIES = [
  'src/main',
  'src/index',
  'src/bootstrap',
  'index',
  'main',
  'src/pages/_app',
  'pages/_app',
  'src/app/layout',
  'app/layout',
];

/** One address and the code that shows it, before the contracts are followed. */
interface Draft {
  address: string;
  title?: string;
  steps: JourneyStep[];
  root?: Screen;
}

interface Opened {
  self: Draft;
  /** Addresses that continue this one. */
  inner: Draft[];
  /** It has something to show even when none of them was chosen. */
  shows: boolean;
}

/** `/pedidos/*` hands over every address that begins with `/pedidos`. */
const startOf = (address: string) => address.replace(/\/(\*|:\w+(\(\.\*\))?\*)?$/, '');
/** single-spa keeps an application on while the address begins with the one it was given. */
const isUnder = (address: string, start: string) =>
  address === start || (start !== '/' && address.startsWith(`${start}/`));
const handsOver = ({ address, places }: Screen) =>
  address.endsWith('*') || places.some((place) => place.more.length > 0);

/**
 * Routes written inside an address may repeat how it begins or start from it. The second way only counts when the
 * address hands over what comes after it: otherwise they belong to some other part of the product.
 */
function join(address: string, screens: Screen[], range: boolean): [address: string, screen: Screen][] {
  const start = startOf(address);
  const named = screens.map((screen): [string, Screen] => [
    // `${match.path}/:id`, as in React Router 5.
    screen.address.replace(/^\/\{[^}]*\}(?=\/|$)/, '') || '/',
    screen,
  ]);
  if (!start) return range ? named : [];
  const repeated = named.filter(([name]) => isUnder(name, start));
  if (repeated.length || !range) return repeated;
  return named.map(([name, screen]) => [start + (name === '/' ? '' : name), screen]);
}

const idsOf = (facts: Fact[]) => facts.map((fact) => fact.id);
const unique = <T>(items: T[]) => [...new Set(items)];

/** An address written in two places is one screen. */
function perAddress(drafts: Draft[]): Draft[] {
  const found = new Map<string, Draft>();
  for (const draft of drafts) {
    const known = found.get(draft.address);
    if (!known) {
      found.set(draft.address, { ...draft, steps: draft.steps.map((step) => ({ ...step })) });
      continue;
    }
    for (const step of draft.steps) {
      const same = known.steps.find(({ repo, via }) => repo === step.repo && via === step.via);
      if (same) same.facts = unique([...same.facts, ...step.facts]);
      else known.steps.push(step);
    }
  }
  return [...found.values()];
}

export function traceJourneys(scans: ScannedRepo[], contracts: Contract[]): Journey[] {
  const reaches = new Map(scans.map((scan) => [scan.repo.id, new Reach(scan)]));
  const byRepo = new Map(scans.map((scan) => [scan.repo.id, scan]));
  const journeys: Journey[] = [];
  const [screenId, pageId] = [addresses(), addresses()];
  /** Routes that only continue the address of another screen. */
  const continued = new Set<Screen>();
  /** Who hands addresses over to each repository. */
  const hosts = new Map<string, string>();

  // The shell comes first, because it is the one that hands the addresses over.
  const order = ({ repo }: ScannedRepo) => (repo.role === 'shell' ? 0 : 1);
  const found = new Map(
    scans.toSorted((a, b) => order(a) - order(b)).map((scan) => [scan, screensOf(scan)] as const),
  );
  for (const scan of scans) {
    const { screens, frame, alone } = found.get(scan)!;
    const own = perAddress(screens.filter(({ root }) => !root || !continued.has(root)));
    for (const { address, title, steps } of own) push(scan, address, title ?? `Tela ${address}`, steps);
    if (!frame.some((step) => step.facts.length)) continue;
    if (own.length) push(scan, '*', 'Em todas as telas', frame);
    else if (alone) push(scan, '/', 'Tela /', frame);
  }
  return journeys;

  function screensOf(scan: ScannedRepo): { screens: Draft[]; frame: JourneyStep[]; alone: boolean } {
    const reach = reaches.get(scan.repo.id)!;
    const mounts = scan.facts.filter((fact) => fact.kind === 'mount');
    // A shell without addresses is a product of a single page.
    const alone = mounts.length > 0 || scan.repo.role === 'shell';
    if (!scan.screens.length && !alone) return { screens: [], frame: [], alone };
    const step = (file: string, facts: Fact[]): JourneyStep => ({
      repo: scan.repo.id,
      file,
      facts: idsOf(facts),
    });

    const entry = entryOf(scan);
    const start = entry ? reach.outline(entry) : { facts: [], screens: [] };
    const { facts: around, screens: first } = start.screens.length ? start : reach.aroundScreens();
    const top = new Set(first.length ? first : scan.screens);

    const screens: Draft[] = scan.screens.flatMap((screen) => {
      const part = reach.at(screen.places);
      const used = new Set([...top, ...reach.together(screen)]);
      const opened = open([step(screen.file, part.facts)], screen.address, part, used, handsOver(screen));
      return chosen(opened, screen).map((draft) => ({ ...draft, root: screen }));
    });

    const contentOf = (mount: FactOf<'mount'>): Part => {
      const place = scan.mounts.get(mount.id);
      const { facts, screens } = place ? reach.at([place]) : { facts: [], screens: [] };
      return { facts: unique([mount, ...facts]), screens };
    };
    const mountAt = (address: string, title: string, active: FactOf<'mount'>[]) => {
      const parts = active.map(contentOf);
      const part = {
        facts: unique(parts.flatMap(({ facts }) => facts)),
        screens: parts.flatMap(({ screens }) => screens),
      };
      const { self, inner } = open(
        [step(active[0]!.evidence[0]!.file, part.facts)],
        address,
        part,
        top,
        true,
      );
      screens.push(...(inner.length ? inner : [{ ...self, title }]));
    };
    for (const address of new Set(mounts.flatMap(({ data }) => data.activeWhen ?? [])))
      mountAt(
        address,
        `Área ${address}`,
        mounts.filter(({ data }) => data.activeWhen?.some((when) => isUnder(address, when))),
      );
    for (const mount of mounts) if (!mount.data.activeWhen) mountAt('/', `Área ${mount.name}`, [mount]);

    // What surrounds the addresses: header, menu, listeners. If it breaks, every screen breaks.
    const always = mounts.filter(({ data }) => data.activeWhen?.length === 0);
    const frame = step(
      scan.screens[0]?.file ?? always[0]?.evidence[0]?.file ?? entry ?? '',
      unique([...(start.screens.length || !scan.screens.length ? start.facts : around), ...always]),
    );
    // An application that is always there may be the one with the addresses.
    const doors = screens.length ? { ...frame, facts: idsOf(always) } : frame;
    const { self, inner } = open([doors], '', { facts: [], screens: [] }, top, true);
    return { screens: [...screens, ...inner], frame: [frame, ...self.steps.slice(1)], alone };
  }

  /**
   * The screens of one address. When what it shows has routes of its own, here or in the repository that a contract
   * brings, they continue the address and each one is a screen.
   */
  function open(
    steps: JourneyStep[],
    address: string,
    part: Part,
    used: Set<Screen>,
    range: boolean,
  ): Opened {
    const last = steps.at(-1)!;
    const inner: Draft[] = [];
    const around: JourneyStep[] = [];
    let shows = false;

    const go = (repo: string, { facts, screens }: Part, grow: (to: Screen, own: Fact[]) => JourneyStep[]) => {
      const next = screens.filter((screen) => !used.has(screen));
      const joined = join(address, next, range);
      if (!joined.length) return false;
      next.forEach((screen) => continued.add(screen));
      shows ||= facts.length > 0;
      const now = new Set([...used, ...next]);
      for (const [full, screen] of joined) {
        const own = reaches.get(repo)!.at(screen.places);
        inner.push(...chosen(open(grow(screen, own.facts), full, own, now, handsOver(screen)), screen));
      }
      return true;
    };

    go(last.repo, part, (screen, own) => [
      ...steps.slice(0, -1),
      { ...last, file: screen.file, facts: unique([...last.facts, ...idsOf(own)]) },
    ]);
    for (const contract of contracts) {
      if (contract.kind !== 'module' || !contract.to || !startsAt(contract, last)) continue;
      // Two repositories may hand addresses over to each other. The first one is the host.
      if (hosts.get(last.repo) === contract.to || steps.some((step) => step.via === contract.id)) continue;
      const provider = byRepo.get(contract.to)!;
      const target = targetOf(contract, provider);
      if (!target) continue;
      const outline = reaches.get(contract.to)!.outline(target);
      const arrive = (file: string, facts: string[]): JourneyStep => ({
        repo: provider.repo.id,
        file,
        via: contract.id,
        facts: unique([...idsOf(doorsOf(contract, provider)), ...idsOf(outline.facts), ...facts]),
      });
      const opened = go(contract.to, outline, (screen, own) => [
        ...steps,
        arrive(screen.file, [...(screen.fact ? [screen.fact] : []), ...idsOf(own)]),
      ]);
      if (!opened) continue;
      hosts.set(contract.to, last.repo);
      around.push(arrive(target, []));
    }
    return { self: { address, steps: [...steps, ...around] }, inner, shows };
  }

  /** An address gives way to the ones that continue it, unless it has something of its own to show. */
  function chosen({ self, inner, shows }: Opened, { fact }: Screen): Draft[] {
    if (!fact) return inner;
    if (!inner.length) return [self];
    const start = startOf(self.address);
    const covered = inner.some(({ address }) => startOf(address) === start);
    return shows && !covered ? [{ ...self, address: start || '/' }, ...inner] : inner;
  }

  function push(scan: ScannedRepo, route: string, title: string, first: JourneyStep[]) {
    const steps = follow(first);
    const id = screenId(`${scan.repo.id}:${route}`, ` ${title}`);
    const name = slug(id.replace(/:\/$/, ' inicial').replace(/:\*$/, ' todas'));
    journeys.push({
      id,
      page: pageId(`tela-${name}`, `-${shortHash(id).slice(0, 4)}`),
      title,
      route,
      repos: unique(steps.map((step) => step.repo)),
      contracts: unique(steps.flatMap((step) => step.via ?? [])),
      steps,
    });
  }

  function follow(first: JourneyStep[]): JourneyStep[] {
    const steps = [...first];
    const crossed = new Set(first.flatMap((step) => step.via ?? []));
    for (let i = 0; i < steps.length && steps.length < MAX_STEPS; i++) {
      const step = steps[i]!;
      for (const contract of contracts) {
        if (contract.to === null || contract.kind === 'package' || crossed.has(contract.id)) continue;
        if (!startsAt(contract, step)) continue;
        crossed.add(contract.id);
        steps.push(arrive(contract, byRepo.get(contract.to)!));
      }
    }
    return steps;
  }

  /** Listeners and endpoints do not call back, so only the starting side of a contract is followed. */
  function startsAt(contract: Contract, { repo, facts }: JourneyStep): boolean {
    return (
      contract.from === repo && contract.facts.some((id) => id.startsWith(`${repo}/`) && facts.includes(id))
    );
  }

  function arrive(contract: Contract, provider: ScannedRepo): JourneyStep {
    const own = doorsOf(contract, provider);
    const target = targetOf(contract, provider);
    const reached = target ? reaches.get(provider.repo.id)!.everything(target) : [];
    return {
      repo: provider.repo.id,
      file: target ?? own[0]?.evidence[0]?.file ?? '',
      via: contract.id,
      facts: idsOf([...own, ...reached]),
    };
  }

  function doorsOf(contract: Contract, provider: ScannedRepo): Fact[] {
    return provider.facts.filter((fact) => contract.facts.includes(fact.id));
  }

  function targetOf(contract: Contract, provider: ScannedRepo): string | undefined {
    const expose = doorsOf(contract, provider).find((fact) => fact.kind === 'expose');
    return expose?.data.target ?? (contract.kind === 'module' ? entryOf(provider) : undefined);
  }

  function entryOf(scan: ScannedRepo): string | undefined {
    const own = scan.facts.find((fact) => fact.kind === 'expose' && fact.name === '.');
    return (
      (own?.kind === 'expose' ? own.data.target : undefined) ??
      ENTRIES.map((path) => scan.project.locate(`./${path}`, '')).find(Boolean)
    );
  }
}
