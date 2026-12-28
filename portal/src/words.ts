import type { Answer, Contract, Failure, Recipe, Severity } from '../../src/model.ts';
import type { Effect } from '../../src/impact.ts';
import { day as dateText } from '../../src/text.ts';

/** What one side does to the other. */
export const VERB: Record<Contract['kind'], string> = {
  module: 'Loads',
  api: 'Calls',
  event: 'Publishes',
  storage: 'Writes',
  package: 'Uses',
};

/** Title of each side of a contract, consumer or producer first, as in `Contract.from` and `Contract.to`. */
export const SIDES: Record<Contract['kind'], [string, string]> = {
  module: ['Loaded by', 'Module published by'],
  api: ['Called by', 'Answered by'],
  event: ['Published by', 'Received by'],
  storage: ['Written by', 'Read by'],
  package: ['Used by', 'Package maintained by'],
};

export const SEEN: Record<Effect, string> = {
  broke: 'Broke',
  degraded: 'Warned',
  survived: 'Survived',
  unknown: 'Not simulated',
};
export const EXPECTED: Record<Effect, string> = {
  broke: 'Should break',
  degraded: 'Should warn',
  survived: 'Should survive',
  unknown: 'Not simulated',
};
export const MEANING: Record<Effect, string> = {
  broke: 'The screen went blank, lost something or showed a wrong value, without saying so.',
  degraded: 'Part of it was lost, but the screen explained what happened.',
  survived: 'The screen kept working as it should.',
  unknown: 'Nobody has run it yet, or the screen never reached the point that fails.',
};

export const TO_CONFIRM =
  'The code shows only part of this link: the names on the two sides are similar but not identical, or no use of the module showed up. To confirm it, add the name the other repository uses to provides, in codelore.yml.';

/** Best knowledge about a recipe: what the lab saw, or what the code suggests. */
export function resultOf(recipe: Recipe): { effect: Effect; observed: boolean } {
  if (recipe.observed) return { effect: recipe.observed.verdict, observed: true };
  const { survives } = recipe.prediction;
  return { effect: survives === null ? 'unknown' : survives ? 'degraded' : 'broke', observed: false };
}

export const FAILURE_TEXT: Record<Failure, string> = {
  down: 'Down',
  slow: 'Slow',
  error: 'Server error',
  empty: 'Empty response',
  invalid: 'Invalid content',
  missing: 'Never arrives',
  duplicate: 'Arrives twice',
  expired: 'Session expired',
  mismatch: 'Version mismatch',
};

export const SEVERITY_TEXT: Record<Severity, string> = { high: 'High', medium: 'Medium', low: 'Low' };

export const ANSWER_TEXT: Record<Answer['by'], string> = {
  docs: 'Document',
  code: 'Code',
  person: 'Person',
  nobody: 'Nobody',
};

/** A date as people write it. A moment is told in the time zone of who reads. */
export const day = (iso: string) => {
  if (!iso.includes('T')) return dateText(iso);
  const moment = new Date(iso);
  return dateText(new Date(moment.getTime() - moment.getTimezoneOffset() * 60_000).toISOString());
};
export const percent = (share: number) => `${Math.round(share * 100)}%`;
/** Screens without a name yet are called by their address. */
export const isAddress = (title: string, route: string) => title.includes(route);
