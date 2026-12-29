import type { Page, Section } from '../../src/model.ts';
import type { View } from './route.ts';

export const DESTINATIONS: [Exclude<View, 'page'>, string][] = [
  ['map', 'Map'],
  ['start', 'Start here'],
  ['features', 'Features'],
  ['changes', 'What changed'],
  ['screens', 'Screens'],
  ['contracts', 'Contracts'],
  ['repos', 'Repositories'],
  ['material', 'Meetings and documents'],
  ['lab', 'Lab'],
  ['dashboard', 'Dashboard'],
];

/** Where each group of pages is reached from, so the navigation always shows where the reader is. */
const HOME: Record<Section, View> = {
  start: 'start',
  operation: 'start',
  capabilities: 'features',
  changes: 'changes',
  features: 'screens',
  architecture: 'contracts',
  repos: 'repos',
  meetings: 'material',
  library: 'material',
  tests: 'lab',
};
export const homeOf = (page: Page): View => HOME[page.section];
export const nameOf = (view: View) => DESTINATIONS.find(([other]) => other === view)?.[1];
