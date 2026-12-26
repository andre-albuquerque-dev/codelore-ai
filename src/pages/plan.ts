import type {
  Atlas,
  Audience,
  Contract,
  Fact,
  FactKind,
  Finding,
  Journey,
  JourneyStep,
  Material,
  Page,
  Repo,
  Section,
} from '../model.ts';
import { neededFor } from '../impact.ts';
import { count, day, listed } from '../text.ts';
import { concerns, CONTRACT_TEXT, ROLE_TEXT } from './blocks.ts';

/** Which writing skill fits the page. The names are folders in `skills/`. */
export type Skill =
  | 'escrever-onboarding'
  | 'escrever-funcionalidade'
  | 'escrever-arquitetura'
  | 'escrever-repositorio'
  | 'escrever-testes'
  | 'escrever-operacao'
  | 'escrever-reuniao';

export interface PlannedPage {
  page: Page;
  skill: Skill;
  /** Everything a writer may cite. */
  facts: string[];
  repos: string[];
  journeys: string[];
}

/** True only until someone writes the page, so no text can rest on it. */
export const UNDESCRIBED =
  'Ninguém escreveu para que serve este repositório. O que está abaixo foi lido do código.';

/** The same, for a meeting. */
export const UNWRITTEN =
  'Ninguém escreveu o resumo ainda. A conversa está na pasta `acervo/` e não aparece aqui. Para escrever, rode `codelore write`.';

const cite = (...facts: (Fact | undefined)[]) =>
  facts.flatMap((fact) => (fact ? ` [[${fact.id}]]` : [])).join('');

/**
 * The index is fixed by code, never by a model: the same product always gets the same pages, and each one has a
 * complete first version made only of what the source proves. AI improves the text, it does not decide the structure.
 */
export function planPages(atlas: Atlas): PlannedPage[] {
  const byId = new Map(atlas.facts.map((fact) => [fact.id, fact]));
  const plan = (
    id: string,
    section: Section,
    skill: Skill,
    title: string,
    summary: string,
    audience: Audience[],
    body: string[],
    scope: { facts: string[]; repos?: string[]; journeys?: string[] },
  ): PlannedPage => {
    const text = body.filter(Boolean).join('\n\n');
    const page: Page = {
      id,
      section,
      title,
      summary,
      audience,
      body: text,
      author: 'template',
      status: 'draft',
      basis: {},
    };
    return {
      page,
      skill,
      facts: [...new Set(scope.facts)],
      repos: scope.repos ?? atlas.repos.map((repo) => repo.id),
      journeys: scope.journeys ?? [],
    };
  };
  const ofKind = (...kinds: FactKind[]) =>
    atlas.facts.filter((fact) => kinds.includes(fact.kind)).map((fact) => fact.id);
  return [
    overview(),
    setup(),
    ...(atlas.glossary.length ? [glossary()] : []),
    ...atlas.journeys.map(feature),
    architecture(),
    ...atlas.repos.map(repository),
    testing(),
    troubleshooting(),
    releases(),
    ...atlas.material.filter(({ kind }) => kind === 'meeting').map(meeting),
  ];

  function overview() {
    const roles = [...Map.groupBy(atlas.repos, (repo) => repo.role)].map(([role, repos]) =>
      count(
        repos.length,
        ROLE_TEXT[role].toLowerCase(),
        {
          shell: 'aplicações principais',
          microfrontend: 'microfrontends',
          library: 'bibliotecas',
          service: 'serviços',
          other: 'outros',
        }[role],
      ),
    );
    return plan(
      'visao-geral',
      'start',
      'escrever-onboarding',
      `${atlas.name} em uma página`,
      'O que é o produto, como ele é dividido e por onde começar.',
      ['dev', 'qa', 'manager'],
      [
        atlas.summary,
        `O produto está em ${count(atlas.repos.length, 'repositório', 'repositórios')}: ${listed(roles)}. Eles se falam por ${count(atlas.contracts.length, 'contrato', 'contratos')}, e cada um deles pode falhar sem que o outro lado perceba.`,
        '{{map}}',
        '## O que cada parte faz',
        '{{repos}}',
        '## Por onde começar',
        '- **Vai programar?** Comece por [Rodar na sua máquina](page:rodar-na-sua-maquina).\n- **Vai testar?** Veja [O que testar primeiro](page:o-que-testar) e escolha um defeito no [laboratório](view:lab).\n- **Precisa decidir algo?** O [painel](view:panel) mostra o que está documentado e onde estão os riscos.',
      ],
      { facts: ofKind('container', 'expose', 'route', 'mount') },
    );
  }

  function setup() {
    const traps = atlas.findings.filter((f) =>
      /^(port-conflict|remote-port-mismatch|runtime-mismatch|env-undocumented|env-file-ignored|doc-broken-reference)$/.test(
        f.rule,
      ),
    );
    const libraries = atlas.repos.filter((repo) => repo.role === 'library');
    return plan(
      'rodar-na-sua-maquina',
      'start',
      'escrever-onboarding',
      'Rodar na sua máquina',
      'Do repositório clonado até a tela aberta, na ordem que funciona.',
      ['dev', 'qa'],
      [
        'Você não precisa subir tudo. Escolha a tela em que vai trabalhar e rode só o que ela usa.',
        '{{screens}}',
        '## O que instalar antes',
        '{{runtime}}',
        '## Variáveis de ambiente',
        '{{env}}',
        '## Subir os projetos',
        `Em cada pasta, instale as dependências uma vez e depois rode o comando da tabela. Os serviços vêm primeiro, para que as telas já encontrem os dados.${libraries.length ? ` ${listed(libraries.map((repo) => repo.id))} ${libraries.length === 1 ? 'é biblioteca e não precisa' : 'são bibliotecas e não precisam'} ser ${libraries.length === 1 ? 'iniciada' : 'iniciadas'}.` : ''}`,
        '{{setup}}',
        traps.length ? '## Onde as pessoas travam' : '',
        traps.map((f) => `- **${f.title}.** ${f.fix}${cite(byId.get(f.facts[0] ?? ''))}`).join('\n'),
      ],
      { facts: ofKind('command', 'runtime', 'env', 'port', 'doc') },
    );
  }

  function glossary() {
    return plan(
      'glossario',
      'start',
      'escrever-onboarding',
      'Glossário',
      'As palavras que o time usa e o que elas querem dizer.',
      ['dev', 'qa', 'manager'],
      ['{{glossary}}'],
      { facts: [] },
    );
  }

  function feature(journey: Journey) {
    const everywhere = journey.route === '*';
    const problems = atlas.findings.filter((finding) => concerns(journey, finding));
    const recipes = atlas.recipes.filter((recipe) => recipe.journeys.includes(journey.id));
    const [first, second] = journey.steps as [JourneyStep, JourneyStep?];
    const proofOf = ({ facts }: JourneyStep, ...kinds: FactKind[]) =>
      facts.map((id) => byId.get(id)).find((fact) => fact && kinds.includes(fact.kind));
    const route = atlas.facts.find(
      (fact) => fact.repo === first.repo && fact.kind === 'route' && fact.name === journey.route,
    );
    // The address may belong to one repository and what it shows to another one.
    const inner = second && proofOf(second, 'route');
    const door = proofOf(first, 'mount') ?? (inner && proofOf(first, 'import'));
    const told = [first.repo, door && second?.repo];
    const others = neededFor(atlas, journey).filter((repo) => !told.includes(repo));
    const owner =
      second && door
        ? `Quem abre este endereço é o ${first.repo}${cite(door)}, e a tela vem do ${second.repo}${cite(inner)}.`
        : `Quem monta esta tela é o ${first.repo}${cite(route)}.`;
    return plan(
      journey.page,
      'features',
      'escrever-funcionalidade',
      journey.title,
      everywhere ? 'O que aparece em volta de todas as telas.' : `O que acontece ao abrir ${journey.route}.`,
      ['dev', 'qa'],
      [
        everywhere
          ? `Este conteúdo fica em volta de todas as telas do ${first.repo}. Se ele quebrar, nenhuma tela escapa.`
          : `${owner}${others.length ? ` Para ela funcionar por inteiro, ${others.length === 1 ? 'também precisa estar' : 'também precisam estar'} no ar: ${listed(others)}.` : ''}`,
        '## O caminho por dentro',
        `{{journey ${journey.id}}}`,
        journey.contracts.length ? '## Contratos no caminho' : '',
        journey.contracts.length ? `{{contracts journey:${journey.id}}}` : '',
        '## Como localizar os elementos em um teste',
        `{{testids journey:${journey.id}}}`,
        'O que não está na lista não tem identificador próprio. Localize pelo texto ou pelo papel do elemento, como em `getByRole`.',
        recipes.length ? '## Defeitos para simular' : '',
        recipes.length ? `{{recipes journey:${journey.id}}}` : '',
        problems.length ? '## Pontos de atenção' : '',
        problems.length ? `{{findings journey:${journey.id}}}` : '',
      ],
      { facts: journey.steps.flatMap((step) => step.facts), repos: journey.repos, journeys: [journey.id] },
    );
  }

  function architecture() {
    const explain: Record<Contract['kind'], string> = {
      module:
        'Um repositório carrega o código de outro no navegador, com a página já aberta. Se o endereço não responder, a parte da tela que depende dele não existe.',
      api: 'Uma tela pede ou envia dados a um serviço. Os dois lados combinam endereço e formato, mas nada no código obriga que continuem combinando.',
      event: 'Um módulo avisa que algo aconteceu e outro reage. Quem avisa não sabe se alguém ouviu.',
      storage:
        'Um módulo grava no navegador e outro lê. É a ligação mais escondida: não aparece em nenhuma configuração.',
      package:
        'Código compartilhado como dependência. A versão é escolhida quando cada projeto é construído, não quando a página abre.',
    };
    const kinds = (Object.keys(explain) as Contract['kind'][]).filter((kind) =>
      atlas.contracts.some((c) => c.kind === kind),
    );
    return plan(
      'como-as-partes-conversam',
      'architecture',
      'escrever-arquitetura',
      'Como as partes conversam',
      'Os tipos de ligação entre os repositórios e o que cada um exige.',
      ['dev', 'qa', 'manager'],
      [
        `São ${count(kinds.length, 'tipo', 'tipos')} de ligação entre os repositórios. Cada tipo quebra de um jeito, por isso vale saber qual deles está em jogo antes de mudar algo.`,
        '{{map}}',
        ...kinds.flatMap((kind) => [
          `## ${CONTRACT_TEXT[kind]}`,
          explain[kind],
          `{{contracts kind:${kind}}}`,
          kind === 'package' && atlas.facts.some((fact) => fact.kind === 'use') ? '{{uses}}' : '',
        ]),
        atlas.facts.some((fact) => fact.kind === 'shared') ? '## Bibliotecas que dividem a mesma página' : '',
        atlas.facts.some((fact) => fact.kind === 'shared')
          ? 'Estas bibliotecas são carregadas uma vez e usadas por todos. A versão que roda pode não ser a que o repositório pediu.\n\n{{shared}}'
          : '',
        atlas.facts.some((fact) => fact.kind === 'remote' || fact.kind === 'mount')
          ? '## Incluir um microfrontend novo\n\nO caminho repete o que os repositórios de hoje já fazem. Use cada exemplo como modelo.\n\n{{newmodule}}'
          : '',
      ],
      { facts: atlas.contracts.flatMap((c) => c.facts).concat(ofKind('shared', 'container', 'remote')) },
    );
  }

  function repository(repo: Repo) {
    // Lines that saved pages cite are not part of the plan, or saving a page would change the plan of another.
    const own = atlas.facts.filter((fact) => fact.repo === repo.id && fact.kind !== 'source');
    const has = (...kinds: FactKind[]) => own.some((fact) => kinds.includes(fact.kind));
    const find = (rule: string) => atlas.findings.some((f) => f.rule === rule && f.repos.includes(repo.id));
    const gives = atlas.contracts.filter((c) => c.to === repo.id);
    const uses = atlas.contracts.filter((c) => c.from === repo.id && c.to);
    const given = gives.flatMap((c) => c.facts).filter((id) => byId.get(id)?.kind === 'use');
    const owners = own.filter((fact) => fact.kind === 'owner');
    const names = (list: Contract[], side: 'from' | 'to') => listed([...new Set(list.map((c) => c[side]!))]);
    return plan(
      `repo-${repo.id}`,
      'repos',
      'escrever-repositorio',
      repo.title,
      repo.summary || `${ROLE_TEXT[repo.role]} ainda sem descrição.`,
      ['dev', 'qa'],
      [
        repo.summary || UNDESCRIBED,
        `${gives.length ? `Quem depende dele: ${names(gives, 'from')}.` : 'Nenhum outro repositório analisado depende dele.'} ${uses.length ? `Do que ele depende: ${names(uses, 'to')}.` : 'Ele não depende de nenhum outro.'}`,
        has('command') ? '## Comandos' : '',
        has('command') ? `{{commands ${repo.id}}}` : '',
        '## O que configurar',
        has('env') ? `{{env ${repo.id}}}` : 'O código não lê nenhuma variável de ambiente.',
        '## Contratos com outros repositórios',
        `{{contracts ${repo.id}}}`,
        given.length ? '## Quem usa cada parte' : '',
        given.length ? `{{uses ${repo.id}}}` : '',
        '## Testes que já existem',
        has('test') ? `{{tests ${repo.id}}}` : 'Nenhum teste automatizado foi encontrado.',
        '## Como uma mudança é publicada',
        has('pipeline')
          ? `{{pipelines ${repo.id}}}`
          : 'Nenhuma esteira foi encontrada no repositório, nem de teste nem de publicação.',
        '## Quem responde por ele',
        repo.team
          ? `Time ${repo.team}.`
          : owners.length
            ? `O repositório define responsáveis no CODEOWNERS${cite(owners[0])}.`
            : 'O repositório não informa um responsável.',
        has('doc') ? '## Documentos do próprio repositório' : '',
        has('doc') ? `{{documents ${repo.id}}}` : '',
        atlas.findings.some((f) => f.repos.includes(repo.id)) ? '## Pontos de atenção' : '',
        atlas.findings.some((f) => f.repos.includes(repo.id)) ? `{{findings ${repo.id}}}` : '',
        atlas.questions.some((q) => q.repo === repo.id) ? '## O que só uma pessoa pode responder' : '',
        atlas.questions.some((q) => q.repo === repo.id) ? `{{questions ${repo.id}}}` : '',
        find('knowledge-lost') || find('knowledge-concentrated')
          ? 'As respostas acima são prioridade: poucas pessoas conhecem este código.'
          : '',
      ],
      {
        facts: own
          .map((fact) => fact.id)
          .concat(
            gives.flatMap((c) => c.facts),
            uses.flatMap((c) => c.facts),
          ),
        repos: [repo.id],
      },
    );
  }

  function testing() {
    const untested = atlas.contracts.filter((c) => c.kind !== 'package' && c.to && !c.tested);
    const weak = atlas.recipes.filter(
      (r) => r.observed?.verdict === 'broke' || (!r.observed && r.prediction.survives === false),
    );
    const outside = atlas.findings.filter((f) => f.rule === 'test-outside-pipeline');
    return plan(
      'o-que-testar',
      'tests',
      'escrever-testes',
      'O que testar primeiro',
      'O que já tem teste, o que não tem e quais defeitos valem ser simulados.',
      ['qa', 'dev'],
      [
        untested.length
          ? `${count(untested.length, 'contrato', 'contratos')} entre repositórios não ${untested.length === 1 ? 'aparece' : 'aparecem'} em nenhum teste. É ali que uma mudança de um time quebra a tela de outro sem aviso.`
          : 'Todos os contratos entre repositórios aparecem em algum teste.',
        weak.length ? '## Comece por aqui' : '',
        weak.length
          ? `Nestes casos ${weak.some((r) => r.observed) ? 'o laboratório mostrou' : 'o código indica'} que a tela não se recupera.`
          : '',
        weak
          .slice(0, 8)
          .map(
            (r) =>
              `- **${r.title}.** ${r.observed ? `Em \`${r.observed.url}\`: ${r.observed.detail}` : r.prediction.reason} [Simular](recipe:${encodeURIComponent(r.id)})`,
          )
          .join('\n'),
        '## Como simular um defeito',
        'Nenhum servidor é alterado: o defeito acontece só no seu navegador.\n\n1. Escolha um defeito no [laboratório](view:lab).\n2. Siga os passos na mão, cole o trecho no console ou leve o teste em Playwright.\n3. Compare o que aparece com o que deveria acontecer.',
        '## Testes que já existem',
        '{{tests}}',
        outside.map((f) => `- **${f.title}.** ${f.why}${cite(byId.get(f.facts[0] ?? ''))}`).join('\n'),
        '## Contratos e testes',
        '{{contracts}}',
      ],
      {
        facts: ofKind(
          'test',
          'pipeline',
          'testid',
          'call',
          'publish',
          'subscribe',
          'storage',
          'import',
        ).concat(outside.flatMap((f) => f.facts)),
      },
    );
  }

  function troubleshooting() {
    const broken = atlas.recipes.filter((r) => r.observed?.verdict === 'broke');
    const suspects = atlas.recipes.filter((r) => !r.observed && r.prediction.survives === false);
    const cause = (r: (typeof broken)[number]) =>
      `- **${r.title}.** ${r.prediction.survives === false ? r.prediction.reason : `Observado em \`${r.observed?.url ?? r.route}\`.`} [Simular para confirmar](recipe:${encodeURIComponent(r.id)})`;
    const bySymptom = Map.groupBy(broken, (r) => r.observed!.detail);
    return plan(
      'quando-algo-falha',
      'operation',
      'escrever-operacao',
      'Quando algo falha',
      'Do sintoma na tela até o repositório que precisa mudar.',
      ['dev', 'qa'],
      [
        'Comece pelo que você vê na tela. Cada sintoma lista as causas possíveis e um jeito de confirmar qual delas é.',
        ...[...bySymptom].map(
          ([symptom, causes]) => `## ${symptom.replace(/\.$/, '')}\n\n${causes.map(cause).join('\n')}`,
        ),
        suspects.length
          ? `## Falhas que o código não trata\n\nEstas ainda não foram simuladas. O código indica que a tela não se recupera delas.\n\n${suspects.map(cause).join('\n')}`
          : '',
        '## Quem chamar',
        '{{repos}}',
      ],
      { facts: [...broken, ...suspects].flatMap((r) => r.facts) },
    );
  }

  function meeting({ page, title, date }: Material) {
    return plan(
      page,
      'meetings',
      'escrever-reuniao',
      title,
      `Reunião${date ? ` de ${day(date)}` : ''}, ainda sem resumo.`,
      ['dev', 'qa', 'manager'],
      [date ? `A reunião foi em ${day(date)}.` : '', UNWRITTEN],
      { facts: [], repos: [] },
    );
  }

  function releases() {
    const silent = atlas.repos.filter(
      (repo) => !atlas.facts.some((fact) => fact.repo === repo.id && fact.kind === 'pipeline'),
    );
    const remotes: Finding | undefined = atlas.findings.find((f) => f.rule === 'remote-unguarded');
    return plan(
      'como-publicar',
      'operation',
      'escrever-operacao',
      'Como uma mudança chega às pessoas',
      'O que roda sozinho em cada repositório e o que ainda depende de alguém.',
      ['dev', 'manager'],
      [
        atlas.contracts.some((c) => c.kind === 'module')
          ? 'As partes se encontram no navegador, com a página aberta. Por isso, uma publicação pode quebrar a tela de outro time: antes de publicar, veja quem usa o que mudou.'
          : 'Antes de publicar, veja quem usa o que mudou.',
        '{{pipelines}}',
        silent.length
          ? `Não encontramos nenhuma esteira em ${listed(silent.map((repo) => repo.id))}, nem de teste nem de publicação.`
          : '',
        '## Antes de publicar',
        `- Confira no [mapa](view:map) quem usa o que você mudou.\n- Rode os testes do repositório e, se a mudança toca um contrato, simule a falha dele no [laboratório](view:lab).${remotes ? `\n- Cuidado especial: ${lower(remotes.title)}${cite(byId.get(remotes.facts[0] ?? ''))}.` : ''}`,
      ],
      { facts: ofKind('pipeline', 'owner', 'command') },
    );
  }
}

const lower = (text: string) => (/^[A-Z][a-zà-ú]/.test(text) ? text[0]!.toLowerCase() + text.slice(1) : text);
