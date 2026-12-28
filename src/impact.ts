import type { Atlas, Contract, Journey, Recipe } from './model.ts';
import { escapeRegExp } from './text.ts';

export type Effect = 'broke' | 'degraded' | 'survived' | 'unknown';

export interface ScreenImpact {
  journey: Journey;
  effect: Effect;
  because: string;
  /** True when the lab saw it happen. False when it is only what the code shows. */
  observed: boolean;
  recipe?: string;
}

const WORST: Effect[] = ['broke', 'unknown', 'degraded', 'survived'];

/** How bad a failure is: 0 leaves nothing on the screen, 1 puts an error in its place, 2 loses something in silence. */
export const gravity = (detail: string) =>
  /blank/i.test(detail)
    ? 0
    : /whole page disappears|page shows an error|technical error/i.test(detail)
      ? 1
      : 2;

const worstFirst = (a: ScreenImpact, b: ScreenImpact) =>
  WORST.indexOf(a.effect) - WORST.indexOf(b.effect) || gravity(a.because) - gravity(b.because);

/**
 * What happens to each screen when one repository is out. Safe to use in the browser.
 * Packages stay out: their code is copied when each project is built, so nothing stops when the owner does.
 */
export function impactOf(atlas: Atlas, repo: string): ScreenImpact[] {
  const screens = atlas.journeys.filter((journey) => journey.route !== '*');
  const hit = (journey: Journey): ScreenImpact | undefined => {
    if (journey.steps[0]?.repo === repo)
      return {
        journey,
        effect: 'broke',
        because: 'This repository is the one that builds the screen.',
        observed: false,
      };
    const causes = atlas.contracts
      .filter((contract) => isLost(contract, repo, journey))
      .map((contract) => {
        const found = { journey, ...effectOf(atlas, contract, journey.route) };
        if (contract.kind === 'storage')
          found.because = `The screen reads ${contract.name}, which only exists in the browser after ${repo} writes it. ${found.because}`;
        return found;
      });
    return causes.sort(worstFirst)[0];
  };
  return screens
    .flatMap((journey) => {
      const own = hit(journey);
      const frame = atlas.journeys.find(
        (other) => other.route === '*' && other.steps[0]?.repo === journey.steps[0]?.repo,
      );
      const around = frame && hit(frame);
      if (!around || (own && worstFirst(own, around) <= 0)) return own ?? [];
      return [{ ...around, journey, because: `It hits what surrounds every screen. ${around.because}` }];
    })
    .sort(worstFirst);
}

/** Does the screen lose this connection when the repository is out? */
function isLost(contract: Contract, repo: string, { contracts, steps }: Journey): boolean {
  // Whoever uses a value of the browser depends on the one that writes it, never the other way around.
  if (contract.kind === 'storage')
    return (
      contract.from === repo &&
      steps.some(
        (step) =>
          step.repo === contract.to &&
          step.via !== contract.id &&
          step.facts.some((id) => contract.facts.includes(id)),
      )
    );
  return contract.to === repo && contract.kind !== 'package' && contracts.includes(contract.id);
}

/** Why no screen changes without a repository. Not finding who uses it is never told as being safe. */
export function whyCalm({ contracts }: Atlas, repo: string): string {
  const kinds = contracts.filter((contract) => contract.to === repo).map((contract) => contract.kind);
  if (!kinds.length)
    return 'No connection was found in the code, so there is no telling what happens. If other repositories use a different name, add that name to provides in codelore.yml.';
  return kinds.every((kind) => kind === 'package')
    ? 'Users copy the code when each project is built, so nothing stops working right away.'
    : 'The connections that exist do not go through any of the screens that were read.';
}

/**
 * What has to be running to work on a screen. Includes what surrounds every screen: a header that loads the cart
 * makes the cart necessary everywhere.
 */
export function neededFor(atlas: Atlas, journey: Journey): string[] {
  const host = journey.steps[0]!.repo;
  const frame = atlas.journeys.find((other) => other.route === '*' && other.steps[0]?.repo === host);
  const contracts = new Set([...journey.contracts, ...(frame?.contracts ?? [])]);
  return [
    ...new Set([
      host,
      ...atlas.contracts
        .filter((c) => contracts.has(c.id) && c.to && /^(module|api|event)$/.test(c.kind))
        .map((c) => c.to!),
    ]),
  ];
}

/**
 * `/product/p1` is the screen `/product/:id`, and also `/product/:id?` and `/product/:id(\\w+)`. Where addresses carry
 * a `#`, the screen is what comes after it.
 */
export function isAt(route: string, url: string): boolean {
  const pattern = route
    .split('/')
    .filter(Boolean)
    .map((part) => {
      if (part.startsWith('*')) return '(/.*)?';
      const names = part.split(/:\w+(?:\([^)]*\))?/);
      if (names.length === 1) return `/${escapeRegExp(part)}`;
      const optional = /[?*]$/.test(part);
      const text = names.map((name) => escapeRegExp(name.replace(/^[?*+]/, ''))).join('[^/]+');
      return optional ? `(/${text})?` : `/${text}`;
    });
  let seen = url.replace(/^.*#/, '');
  try {
    seen = decodeURI(seen);
  } catch {
    // Not an address that a browser writes. It is compared as it came.
  }
  return new RegExp(`^${pattern.join('')}/?$`, 'i').test(seen);
}

function effectOf(atlas: Atlas, contract: Contract, route: string): Omit<ScreenImpact, 'journey'> {
  const wanted: Partial<Record<Contract['kind'], Recipe['failure']>> = {
    module: 'down',
    api: 'error',
    event: 'missing',
    storage: 'missing',
  };
  const recipe = atlas.recipes.find(
    (r) =>
      r.failure === wanted[contract.kind] &&
      (r.contract === contract.id ||
        (contract.kind === 'module' && r.repos[0] === contract.from && r.repos[1] === contract.to)),
  );
  if (!recipe)
    return { effect: 'unknown', because: 'There is no simulation for this contract.', observed: false };
  const { observed, prediction, id } = recipe;
  // The lab opened one screen. About the others, only the code speaks. What surrounds every screen was there too.
  if (observed && (route === '*' || route === observed.screen))
    return { effect: observed.verdict, because: observed.detail, observed: true, recipe: id };
  return {
    effect: prediction.survives === null ? 'unknown' : prediction.survives ? 'degraded' : 'broke',
    because: prediction.reason,
    observed: false,
    recipe: id,
  };
}
