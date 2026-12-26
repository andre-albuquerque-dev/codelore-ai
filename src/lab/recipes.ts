import { factHash, shortHash } from '../hash.ts';
import type { Contract, Fact, FactKind, FactOf, Failure, Injection, Journey, Recipe } from '../model.ts';
import { addresses } from '../names.ts';
import { escapeRegExp } from '../text.ts';
import { consoleSnippet, playwrightSnippet, SLOW_MS } from './snippets.ts';

/** Turns every contract into the ways it can fail, with the real names a tester will find on the screen. */
export function writeRecipes(
  facts: Fact[],
  contracts: Contract[],
  journeys: Journey[],
  remotes: Record<string, string> = {},
): Recipe[] {
  const byId = new Map(facts.map((fact) => [fact.id, fact]));
  const recipes: Recipe[] = [];
  const address = addresses();
  const marker = facts.find(
    (fact) =>
      fact.kind === 'testid' &&
      !fact.name.includes('{') &&
      journeys.some((j) => j.route === '*' && j.steps[0]?.facts.includes(fact.id)),
  )?.name;

  for (const group of Map.groupBy(
    contracts.filter((c) => c.kind === 'module' && c.to),
    (c) => `${c.from}>${c.to}`,
  ).values())
    remoteFails(group);
  for (const contract of contracts) if (contract.kind === 'api') apiFails(contract);
  // What goes through an object in memory, and not through the browser, cannot be reached from outside the code.
  for (const contract of contracts)
    if (
      contract.kind === 'event' &&
      ofKind('publish', contract.facts).some((f) => f.data.channel === 'CustomEvent')
    )
      eventFails(contract);
  for (const key of Map.groupBy(
    ofKind('storage').filter((f) => f.data.access === 'read'),
    (f) => f.data.key,
  ).values())
    storageFails(key);
  return recipes;

  function ofKind<K extends FactKind>(kind: K, ids?: string[]): FactOf<K>[] {
    return (ids ? ids.flatMap((id) => byId.get(id) ?? []) : facts).filter(
      (fact): fact is FactOf<K> => fact.kind === kind,
    );
  }

  /** Journeys where the defect shows up. What surrounds every screen is best seen on the first one. */
  function where(matches: (journey: Journey) => boolean): { journeys: string[]; route: string } {
    const found = journeys.filter(matches);
    const screen = found.some((j) => j.route === '*') ? undefined : found[0];
    return { journeys: found.map((j) => j.id), route: screen?.route ?? '/' };
  }

  /** `route` when some screen is known to use it. Otherwise nobody is sent to an address that was never found. */
  function place(shared: { journeys: string[]; route: string }, name: string): string {
    return shared.journeys.length ? shared.route : `a tela que usa ${name}`;
  }

  function add(
    id: string,
    failure: Failure,
    recipe: Omit<Recipe, 'id' | 'failure' | 'mark' | 'playwright' | 'console'>,
  ) {
    const code = recipe.facts.map((one) => factHash(byId.get(one)!));
    recipes.push({
      id: address(`${failure}:${id}`, ` ${recipe.repos[0]}`),
      failure,
      ...recipe,
      mark: shortHash(JSON.stringify([recipe.inject, recipe.route, code])),
      console: consoleSnippet(recipe.inject),
      playwright: playwrightSnippet(recipe.inject, recipe.route, marker),
    });
  }

  function remoteFails(group: Contract[]) {
    const { from, to } = group[0]!;
    const ids = [...new Set(group.flatMap((c) => c.facts))];
    const imports = ofKind('import', ids);
    const mount = ofKind('mount', ids)[0];
    const container = mount?.name ?? ofKind('container').find((f) => f.repo === to)?.name ?? to!;
    const entry = remotes[container] ?? ofKind('remote', ids)[0]?.data.url;
    const base = entry && !/^\{/.test(entry) ? `^${escapeRegExp(entry.replace(/[^/]*$/, ''))}` : null;
    const loose = imports.filter((fact) => fact.data.guarded === false);
    const unclear = !imports.length || imports.some((fact) => fact.data.guarded === null);
    const shared = {
      repos: [from, to!],
      contract: group[0]!.id,
      facts: ids,
      ...where((j) => group.some((c) => j.contracts.includes(c.id))),
    };
    const names = imports.map((fact) => fact.name).join(', ') || container;
    const open = `Abra ${place(shared, names)} com as ferramentas do navegador (F12) na aba Rede.`;
    const react = ofKind('dependency').some((fact) => fact.repo === from && fact.name === 'react');
    const net = react ? 'error boundary' : 'tratamento de erro';
    const survives = loose.length ? false : unclear ? null : true;
    const reason = loose.length
      ? `${loose[0]!.name} é usado sem ${net} em ${loose[0]!.evidence[0]!.file}:${loose[0]!.evidence[0]!.line}.`
      : mount
        ? 'O single-spa mantém as outras aplicações na página, mas o código não mostra o que aparece no lugar desta. Só executando dá para saber.'
        : unclear
          ? `O código não mostra se há um ${net} em volta de todos os usos. Só executando dá para saber.`
          : `Todos os lugares que usam ${names} têm um ${net} em volta.`;
    const find = `o arquivo ${entry?.split('/').at(-1) ?? 'de entrada'} do ${container}`;
    add(`module:${container}`, 'down', {
      title: `${container} fora do ar`,
      question: `O resto da tela continua de pé quando ${container} não carrega?`,
      ...shared,
      inject: { type: 'request', url: base, reply: 'abort' },
      steps: [
        open,
        `Localize ${find}, clique com o botão direito e escolha "Bloquear URL da solicitação".`,
        'Recarregue a página.',
      ],
      expected: [
        'O cabeçalho e a navegação continuam funcionando.',
        `No lugar de ${container} aparece uma mensagem, não um espaço vazio.`,
        'A falha fica registrada no monitoramento.',
      ],
      prediction: { survives, reason },
    });
    add(`module:${container}`, 'missing', {
      title: `${container} publicado de novo com a tela aberta`,
      question: 'Quem já estava com a página aberta consegue continuar depois de uma publicação?',
      ...shared,
      inject: {
        type: 'request',
        url: base && `${base}(?!.*(remoteEntry|manifest))`,
        reply: { status: 404, body: '' },
      },
      steps: [
        open,
        `Bloqueie os arquivos de ${container}, menos ${find}.`,
        'Navegue até a parte da tela que usa o módulo.',
      ],
      expected: [
        'A tela avisa que há uma versão nova e oferece recarregar.',
        'Nenhuma página fica em branco.',
      ],
      prediction: { survives, reason },
    });
    add(`module:${container}`, 'slow', {
      title: `${container} demora ${SLOW_MS / 1000} segundos para carregar`,
      question: 'A pessoa entende que algo está carregando e consegue usar o resto?',
      ...shared,
      inject: { type: 'request', url: base, reply: 'delay' },
      steps: [open, 'Escolha a velocidade "3G" no controle de limitação.', 'Recarregue a página.'],
      expected: [
        'Aparece um indicador de carregamento no lugar do módulo.',
        'O resto da tela pode ser usado durante a espera.',
        'Nada muda de lugar quando o módulo chega.',
      ],
      prediction: {
        survives: null,
        reason:
          mount || imports.every((fact) => fact.data.lazy)
            ? 'O módulo é carregado sob demanda. Só executando dá para ver o que aparece na espera.'
            : 'A importação é estática: a página toda espera por ele.',
      },
    });
  }

  function apiFails(contract: Contract) {
    const call = ofKind('call', contract.facts)[0];
    if (!call) return;
    const { method, path, handled } = call.data;
    const at = `${call.evidence[0]!.file}:${call.evidence[0]!.line}`;
    const shared = {
      repos: [contract.from, ...(contract.to ? [contract.to] : [])],
      contract: contract.id,
      facts: contract.facts,
      ...where((j) => j.steps.some((step) => step.repo === contract.from && step.facts.includes(call.id))),
    };
    const url = `${escapeRegExp(path.replace(/^https?:\/\/[^/]+/, '')).replace(/:\w+/g, '[^/?]+')}(\\?|$)`;
    const inject = (reply: Extract<Injection, { type: 'request' }>['reply']): Injection => ({
      type: 'request',
      url,
      method,
      reply,
    });
    const open = `Abra ${place(shared, contract.name)}${method === 'GET' ? '' : ' e vá até o ponto em que a tela envia os dados'}.`;
    const paste = 'Cole o trecho abaixo no console (F12) antes de repetir a ação.';
    const repeat =
      method === 'GET' ? 'Saia da tela e volte a ela, sem recarregar a página.' : 'Envie de novo.';
    const caught = {
      survives: handled,
      reason: {
        true: `A falha é tratada a partir de ${at}.`,
        false: `Nada trata a falha da chamada em ${at}.`,
        null: `O código não mostra quem trata a falha da chamada em ${at}. Só executando dá para saber.`,
      }[`${handled}`],
    };
    const unknown = (reason: string) => ({ survives: null, reason });
    add(contract.name, 'error', {
      title: `${contract.name} responde erro 500`,
      question:
        method === 'GET'
          ? 'A tela explica a falha e permite tentar de novo?'
          : 'A pessoa sabe se a ação foi concluída ou não?',
      ...shared,
      inject: inject({ status: 500, body: '{"error":"falha simulada"}' }),
      steps: [open, paste, repeat],
      expected:
        method === 'GET'
          ? [
              'Aparece uma mensagem que não culpa a pessoa.',
              'Existe um jeito de tentar de novo.',
              'O resto da tela continua utilizável.',
            ]
          : [
              'Fica claro que a ação não foi concluída.',
              'O que a pessoa digitou ou escolheu não se perde.',
              'O botão volta a funcionar.',
            ],
      prediction: caught,
    });
    // Nobody signs in to a public service of another company, and that is what a fixed address outside the product is.
    const foreign = !contract.to && /^https?:/.test(path);
    if (!foreign)
      add(contract.name, 'expired', {
        title: `Sessão expira durante ${contract.name}`,
        question: 'A pessoa é levada ao login sem perder o que estava fazendo?',
        ...shared,
        inject: inject({ status: 401, body: '{"error":"sessão expirada"}' }),
        steps: [open, paste, repeat],
        expected: [
          'A tela pede para entrar de novo.',
          'Depois do login, a pessoa volta ao mesmo ponto.',
          'Não há repetição infinita de chamadas.',
        ],
        prediction: caught,
      });
    add(contract.name, 'slow', {
      title: `${contract.name} demora ${SLOW_MS / 1000} segundos`,
      question:
        method === 'GET'
          ? 'A espera é visível e não trava a tela?'
          : 'Clicar de novo enquanto espera duplica a ação?',
      ...shared,
      inject: inject('delay'),
      steps: [open, 'Na aba Rede (F12), escolha a velocidade "3G" no controle de limitação.', repeat],
      expected:
        method === 'GET'
          ? ['Aparece um indicador de carregamento.', 'Trocar de tela durante a espera não mistura os dados.']
          : ['O botão fica desabilitado enquanto envia.', 'Um segundo clique não cria outro registro.'],
      prediction: unknown('Só executando dá para ver o que aparece durante a espera.'),
    });
    add(contract.name, 'invalid', {
      title: `${contract.name} responde num formato diferente`,
      question: 'Se a API mudar sem aviso, a tela percebe?',
      ...shared,
      inject: inject({ status: 200, body: '{}' }),
      steps: [open, paste, repeat],
      expected: [
        'A tela trata a resposta como falha.',
        'Não aparece "undefined", "NaN" nem um valor vazio como se fosse real.',
      ],
      prediction: handled
        ? unknown('A chamada trata falhas de rede. O formato só dá para confirmar executando.')
        : caught,
    });
    // shortcut: a plural last word is taken for a list, read the response type if this proves wrong often.
    if (method === 'GET' && /(s|list|all|search)$/i.test(path))
      add(contract.name, 'empty', {
        title: `${contract.name} responde uma lista vazia`,
        question: 'A tela diz que não há nada, em vez de parecer quebrada?',
        ...shared,
        inject: inject({ status: 200, body: '[]' }),
        steps: [open, paste, repeat],
        expected: [
          'Aparece uma mensagem própria para "nada encontrado".',
          'A mensagem é diferente da mensagem de erro.',
        ],
        prediction: unknown('Depende do que a tela faz com uma lista sem itens.'),
      });
  }

  function eventFails(contract: Contract) {
    const shared = {
      repos: [contract.from, contract.to!],
      contract: contract.id,
      facts: contract.facts,
      ...where((j) => j.contracts.includes(contract.id)),
    };
    const open = `Abra ${place(shared, contract.name)} e cole o trecho abaixo no console (F12).`;
    const act = `Faça a ação que publica ${contract.name}.`;
    add(contract.name, 'missing', {
      title: `${contract.to} não recebe ${contract.name}`,
      question: 'Alguém percebe quando o aviso entre os dois módulos se perde?',
      ...shared,
      inject: { type: 'event', name: contract.name, how: 'drop' },
      steps: [open, act],
      expected: [
        'A pessoa vê que a ação não teve efeito.',
        'Os dois módulos não ficam mostrando informações diferentes.',
      ],
      prediction: {
        survives: null,
        reason: 'Um evento é um aviso sem resposta: quem publica não fica sabendo se alguém recebeu.',
      },
    });
    add(contract.name, 'duplicate', {
      title: `${contract.name} chega duas vezes`,
      question: 'O mesmo aviso repetido muda o resultado?',
      ...shared,
      inject: { type: 'event', name: contract.name, how: 'repeat' },
      steps: [open, act],
      expected: ['O resultado é o mesmo de um aviso só.'],
      prediction: {
        survives: null,
        reason: 'O código não mostra nenhum controle de repetição que dê para confirmar sem executar.',
      },
    });
  }

  function storageFails(reads: FactOf<'storage'>[]) {
    const { key, area } = reads[0]!.data;
    if (area === 'cookie' || key.includes('{')) return;
    const ids = reads.map((fact) => fact.id);
    const links = contracts.filter((c) => c.kind === 'storage' && c.name === key).map((c) => c.id);
    const writes = ofKind('storage').filter((f) => f.data.key === key && f.data.access === 'write');
    const written = writes[0];
    // A change in what is written matters as much as a change in what is read.
    const repos = [...new Set([...reads, ...writes].map((fact) => fact.repo))];
    const shared = {
      repos,
      contract: links[0],
      facts: ids,
      // The path of the screen that writes goes on to who reads, but that happens on another screen.
      ...where((j) =>
        j.steps.some((step) => !links.includes(step.via ?? '') && step.facts.some((id) => ids.includes(id))),
      ),
    };
    const unsafe = reads.find((fact) => fact.data.parse === 'unsafe');
    // The value may be written on another screen, and then the test starts there.
    const writers = journeys.filter((j) => j.steps.some((step) => step.facts.includes(written?.id ?? '')));
    const start = writers.some((j) => j.route === '*' || j.route === shared.route) ? undefined : writers[0];
    const write =
      written &&
      `faça a ação que grava ${key} (${written.repo}/${written.evidence[0]!.file}:${written.evidence[0]!.line})`;
    const prepare = start
      ? `Abra ${start.route}, ${write} e vá para ${place(shared, key)}.`
      : `Abra ${place(shared, key)}${write ? ` e ${write}` : ''}.`;
    add(key, 'invalid', {
      title: `${key} guardado com conteúdo corrompido`,
      question: 'Um dado ruim no navegador impede a pessoa de usar o produto?',
      ...shared,
      inject: { type: 'storage', area, key, value: '{corrompido' },
      steps: [
        prepare,
        'Cole o trecho abaixo no console (F12). Ele troca o valor por um inválido e recarrega a página.',
      ],
      expected: ['A página abre normalmente.', 'O valor ruim é descartado e substituído por um válido.'],
      prediction: unsafe
        ? {
            survives: false,
            reason: `O valor vai direto para JSON.parse em ${unsafe.evidence[0]!.file}:${unsafe.evidence[0]!.line}.`,
          }
        : reads.every((fact) => fact.data.parse === 'safe')
          ? { survives: true, reason: 'A leitura está protegida por try/catch.' }
          : { survives: null, reason: 'O valor é usado sem conversão. Só executando dá para ver o efeito.' },
    });
    add(key, 'missing', {
      title: `${key} apagado do navegador`,
      question: 'O produto se comporta como no primeiro acesso?',
      ...shared,
      inject: { type: 'storage', area, key, value: null },
      steps: [prepare, 'Cole o trecho abaixo no console (F12). Ele apaga o valor e recarrega a página.'],
      expected: ['A página abre como em um primeiro acesso.', 'Nada pede para a pessoa limpar o navegador.'],
      prediction: { survives: null, reason: 'Só executando dá para ver o que aparece sem o valor.' },
    });
  }
}
