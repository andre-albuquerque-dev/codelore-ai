import type { Page, Section } from '../../src/model.ts';
import type { View } from './route.ts';

export const DESTINATIONS: [Exclude<View, 'pagina'>, string][] = [
  ['mapa', 'Mapa'],
  ['comece', 'Comece aqui'],
  ['telas', 'Telas'],
  ['contratos', 'Contratos'],
  ['repositorios', 'Repositórios'],
  ['acervo', 'Reuniões e documentos'],
  ['laboratorio', 'Laboratório'],
  ['painel', 'Painel'],
];

/** Where each group of pages is reached from, so the navigation always shows where the reader is. */
const HOME: Record<Section, View> = {
  start: 'comece',
  operation: 'comece',
  features: 'telas',
  architecture: 'contratos',
  repos: 'repositorios',
  meetings: 'acervo',
  library: 'acervo',
  tests: 'laboratorio',
};
export const homeOf = (page: Page): View => HOME[page.section];
export const nameOf = (view: View) => DESTINATIONS.find(([other]) => other === view)?.[1];
