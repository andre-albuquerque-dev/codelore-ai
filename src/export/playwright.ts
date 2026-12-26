/** The defect recipes as one test file for an existing Playwright project. */
import { CONTRACT_TEXT } from '../pages/blocks.ts';
import { quote as q } from '../lab/snippets.ts';
import type { Atlas, Recipe } from '../model.ts';
import type { Config } from '../workspace.ts';

const comment = (text: string) => text.replace(/\s*[\r\n\u2028\u2029]+\s*/g, ' ');

/** Parameters of `/produto/:id`: the ones in `lab.examples`, or what the lab used when it ran the recipe. */
function parameters(recipes: Recipe[], examples: Record<string, string>): Record<string, string> {
  const found: Record<string, string> = {};
  for (const { route, observed } of recipes) {
    const used = observed?.url
      .replace(/^https?:\/\/[^/]+/, '')
      .split(/[?#]/)[0]!
      .split('/');
    route.split('/').forEach((part, i) => {
      const name = /^:(\w+)/.exec(part)?.[1];
      if (!name) return;
      const value = used?.[i];
      found[name] ||= examples[name] ?? (value && !/[:<]/.test(value) ? value : '');
    });
  }
  return found;
}

export function exportPlaywright(
  atlas: Atlas,
  { url = 'http://localhost:3000', examples = {} }: Partial<Config['lab']> = {},
): string {
  const params = Object.entries(parameters(atlas.recipes, examples));
  const groups = Map.groupBy(atlas.recipes, (recipe) => {
    const contract = atlas.contracts.find((c) => c.id === recipe.contract);
    return contract
      ? `${CONTRACT_TEXT[contract.kind]}: ${contract.name} (${contract.from} e ${contract.to ?? 'fora da análise'})`
      : `No navegador: ${recipe.repos.join(', ')}`;
  });
  const test = (recipe: Recipe, title: string) => {
    // `/a/:id/b` becomes `BASE_URL + '/a/' + PARAMS['id'] + '/b'`; a catch-all route opens the first screen.
    const parts = (recipe.route === '*' ? '/' : recipe.route).split(/:(\w+)\??/);
    const pieces = parts.map((part, i) => (i % 2 ? `PARAMS[${q(part)}]!` : part && q(part)));
    const route = ['BASE_URL', ...pieces.filter(Boolean)].join(' + ');
    return [
      `  test(${q(title)}, async ({ page }) => {`,
      ...parts
        .filter((_, i) => i % 2)
        .map((name) => `    test.skip(!PARAMS[${q(name)}], ${q(`Preencha PARAMS.${name}`)});`),
      // Without the address nothing would be blocked, and the test would pass for the wrong reason.
      ...(recipe.inject.type === 'request' && recipe.inject.url === null
        ? [`    test.fixme(true, 'Informe o endereço deste módulo em lab.remotes, no codelore.yml');`]
        : []),
      `    // ${comment(recipe.question)}`,
      ...recipe.playwright
        .replace(q(recipe.route), () => route)
        .replace(/^/gm, '    ')
        .split('\n'),
      '    // Esperado:',
      ...recipe.expected.map((line) => `    // - ${comment(line)}`),
      '  });',
    ].join('\n');
  };
  const blocks = [...groups].map(([group, recipes]) => {
    // Playwright refuses two tests with the same title.
    const seen = new Map<string, number>();
    const tests = recipes.map((recipe) => {
      const n = (seen.get(recipe.title) ?? 0) + 1;
      seen.set(recipe.title, n);
      return test(recipe, n > 1 ? `${recipe.title} (${n})` : recipe.title);
    });
    return `test.describe(${q(group)}, () => {\n${tests.join('\n\n')}\n});`;
  });
  const fields = params.map(([name, value]) => `\n  ${q(name)}: ${q(value)},`).join('');
  return `${[
    `// Defeitos de ${comment(atlas.name)}, gerados pelo CodeLore. Gere de novo em vez de editar.\n// Antes de rodar, confira o endereço e os parâmetros abaixo.\n// Cada teste confere só o mínimo: a página não fica em branco nem mostra um erro técnico. O resto está nas linhas de Esperado.`,
    "import { expect, test } from '@playwright/test';",
    `const BASE_URL = (process.env.BASE_URL ?? ${q(url)}).replace(/\\/+$/, '');\nconst PARAMS: Record<string, string> = {${fields}${fields && '\n'}};`,
    "test.use({ serviceWorkers: 'block' });",
    ...blocks,
  ].join('\n\n')}\n`;
}
