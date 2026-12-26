import type { Answer, Contract, Failure, Recipe, Severity } from '../../src/model.ts';
import type { Effect } from '../../src/impact.ts';

/** What one side does to the other. */
export const VERB: Record<Contract['kind'], string> = {
  module: 'Carrega',
  api: 'Chama',
  event: 'Avisa',
  storage: 'Grava',
  package: 'Usa',
};

/** Title of each side of a contract, consumer or producer first, as in `Contract.from` and `Contract.to`. */
export const SIDES: Record<Contract['kind'], [string, string]> = {
  module: ['Quem carrega', 'Quem publica o módulo'],
  api: ['Quem chama', 'Quem responde'],
  event: ['Quem avisa', 'Quem escuta'],
  storage: ['Quem grava', 'Quem lê'],
  package: ['Quem usa', 'Quem mantém o pacote'],
};

export const SEEN: Record<Effect, string> = {
  broke: 'Quebrou',
  degraded: 'Avisou',
  survived: 'Resistiu',
  unknown: 'Não simulado',
};
export const EXPECTED: Record<Effect, string> = {
  broke: 'Deve quebrar',
  degraded: 'Deve avisar',
  survived: 'Deve resistir',
  unknown: 'Não simulado',
};
export const MEANING: Record<Effect, string> = {
  broke: 'A tela ficou em branco, perdeu algo ou mostrou um valor errado, sem avisar.',
  degraded: 'Perdeu uma parte, mas a tela explicou o que houve.',
  survived: 'A tela continuou funcionando como deveria.',
  unknown: 'Ninguém rodou ainda, ou a tela não chegou ao ponto que falha.',
};

export const TO_CONFIRM =
  'O código mostra só uma parte da ligação: os nomes dos dois lados são parecidos, mas não idênticos, ou nenhum uso do módulo apareceu. Para confirmar, escreva em provides, no codelore.yml, o nome que o outro repositório usa.';

/** Best knowledge about a recipe: what the lab saw, or what the code suggests. */
export function resultOf(recipe: Recipe): { effect: Effect; observed: boolean } {
  if (recipe.observed) return { effect: recipe.observed.verdict, observed: true };
  const { survives } = recipe.prediction;
  return { effect: survives === null ? 'unknown' : survives ? 'degraded' : 'broke', observed: false };
}

export const FAILURE_TEXT: Record<Failure, string> = {
  down: 'Fora do ar',
  slow: 'Lentidão',
  error: 'Erro no servidor',
  empty: 'Resposta vazia',
  invalid: 'Conteúdo inválido',
  missing: 'Não chega',
  duplicate: 'Chega repetido',
  expired: 'Sessão expirada',
  mismatch: 'Versão diferente',
};

export const SEVERITY_TEXT: Record<Severity, string> = { high: 'Grave', medium: 'Médio', low: 'Leve' };

export const ANSWER_TEXT: Record<Answer['by'], string> = {
  docs: 'Documento',
  code: 'Código',
  person: 'Pessoa',
  nobody: 'Ninguém',
};

/** A date as people write it. A moment is told in the time zone of who reads. */
export const day = (iso: string) =>
  iso.includes('T') ? new Date(iso).toLocaleDateString('pt-BR') : iso.split('-').reverse().join('/');
export const percent = (share: number) => `${Math.round(share * 100)}%`;
/** Screens without a name yet are called by their address. */
export const isAddress = (title: string, route: string) => title.includes(route);
