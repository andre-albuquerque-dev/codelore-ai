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
            title: `${from} usa ${name}, mas nenhum repositório analisado publica esse módulo`,
            why: 'Ou o repositório dono ficou fora da análise, ou o módulo mudou de nome e a tela vai falhar ao abrir.',
            fix: `Inclua no codelore.yml o repositório que publica ${name} ou corrija o nome no ${from}.`,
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
            title: `${from} importa ${name}, que ${to} não publica`,
            why: 'A importação falha no navegador assim que a tela tenta carregar esse módulo.',
            fix: `Publique o módulo em ${to} ou ajuste a importação em ${from}.`,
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
        title: `${name} é publicado, mas ninguém usa`,
        why: 'Código publicado sem consumidor continua sendo construído, enviado e mantido.',
        fix: 'Confirme com o time se ele ainda é necessário. Se não for, retire da configuração.',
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
            title: `${fact.repo} importa um arquivo interno de ${contract.to ?? fact.data.container}`,
            why: 'Qualquer reorganização de pastas do outro time quebra este repositório sem aviso.',
            fix: 'Peça para o dono publicar o que você usa como parte da interface oficial.',
          },
          contract,
        );
      const react = all('dependency').some((d) => d.repo === fact.repo && d.name === 'react');
      const net = react ? 'error boundary' : 'tratamento de erro';
      if (fact.data.guarded === false && contract.kind === 'module' && canTakeDownScreen(fact))
        add(
          'remote-unguarded',
          'high',
          fact.name,
          [fact.repo],
          [fact],
          {
            title: `Se ${fact.name} não carregar, a tela inteira do ${fact.repo} pode cair`,
            why: fact.data.lazy
              ? `Nenhum ${net} cobre todos os lugares que usam esse módulo.${react ? ' Suspense só cobre a espera, não a falha.' : ''}`
              : 'A importação é estática: se o módulo remoto estiver fora do ar, quem importa nem chega a iniciar.',
            fix: `Envolva o módulo em um ${net} com uma mensagem de reserva, como nas demais telas protegidas.`,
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
          title: `${fact.repo} avisa ${fact.name}, mas ninguém escuta`,
          why: 'Ou o aviso perdeu a utilidade, ou a tela que deveria reagir a ele deixou de reagir.',
          fix: 'Descubra quem deveria escutar. Se ninguém precisar, remova a publicação.',
        });
    for (const fact of all('subscribe'))
      if (
        !meets(all('publish'), fact.name) &&
        !isDynamic(fact.name) &&
        !LIBRARY_EVENT.test(fact.name) &&
        (fact.data.channel !== 'CustomEvent' || CUSTOM_NAME.test(fact.name))
      )
        add('event-without-publisher', 'medium', fact.name, [fact.repo], [fact], {
          title: `${fact.repo} espera ${fact.name}, que ninguém publica`,
          why: 'O comportamento ligado a esse evento nunca acontece no produto de hoje.',
          fix: 'Verifique se quem publicava mudou o nome do evento ou se o código que escuta pode sair.',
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
            title: `${fact.repo} chama ${fact.name}, que nenhuma API analisada oferece`,
            why: 'Pode ser uma API fora da análise ou um endereço que mudou e hoje responde 404.',
            fix: 'Confirme quem atende esse endereço e inclua o repositório na análise.',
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
          title: `Ninguém trata a falha de ${fact.name} no ${fact.repo}`,
          why: writes
            ? 'Se a API falhar, a pessoa não sabe se a ação foi concluída e pode repeti-la.'
            : 'Se a API falhar, a tela fica sem dados e sem explicação.',
          fix: 'Trate o erro perto da chamada ou em quem a usa, com uma mensagem e uma forma de tentar de novo.',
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
          title: `${fact.repo} lê ${key} do navegador, mas ninguém grava`,
          why: 'A leitura sempre volta vazia, a não ser que outro sistema grave esse dado.',
          fix: 'Descubra quem deveria gravar a chave ou remova a leitura.',
        });
      if (parse === 'unsafe')
        add(
          'storage-unsafe-parse',
          'high',
          key,
          [fact.repo],
          [fact],
          {
            title: `Um valor corrompido em ${key} derruba o ${fact.repo}`,
            why: 'O texto guardado no navegador vai direto para JSON.parse, sem proteção. Basta uma gravação interrompida ou de uma versão antiga.',
            fix: 'Coloque a leitura em um try/catch e recomece com um valor vazio quando ela falhar.',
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
            title: `${name} é compartilhado sem ser cópia única`,
            why: 'Duas cópias na mesma página quebram hooks, contexto e rotas de formas difíceis de reproduzir.',
            fix: `Marque ${name} como singleton em todos os repositórios que o compartilham.`,
          },
        );
      const versioned = users.filter((fact) => fact.data.version);
      const reference =
        versioned.find((fact) => fact.repo === shell) ?? mostCommon(versioned, (fact) => fact.data.version!);
      for (const fact of versioned)
        if (reference && !rangesMeet(fact.data.version!, reference.data.version!))
          add('shared-version-mismatch', 'medium', name, [fact.repo], [fact, reference], {
            title: `${fact.repo} pede ${name} ${fact.data.version}, mas o produto roda com ${reference.data.version}`,
            why: 'A página carrega uma versão que este repositório não declara suportar. Às vezes funciona, às vezes só avisa no console.',
            fix: `Alinhe a versão de ${name} com a do ${reference.repo} e teste as telas do ${fact.repo}.`,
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
          title: `${fact.repo} depende da variável ${fact.name}, que não está documentada`,
          why: 'Quem configura o projeto só descobre a variável quando algo falha.',
          fix: `Inclua ${fact.name} no .env.example com uma linha explicando para que serve.`,
        });
    for (const { repo, facts: own, loadsEnvFile } of scans) {
      const example = own.filter(
        (fact) => fact.kind === 'env' && fact.evidence.some((e) => /(^|\/)\.env/.test(e.file)),
      );
      if (!loadsEnvFile && example.length)
        add('env-file-ignored', 'medium', repo.id, [repo.id], example, {
          title: `${repo.id} tem um .env.example, mas nada nele carrega o arquivo .env`,
          why: 'Quem copia o exemplo e muda um valor não vê diferença: o código só enxerga as variáveis do terminal.',
          fix: 'Defina a variável no terminal antes do comando, ou faça o comando carregar o arquivo, por exemplo com node --env-file=.env.',
        });
    }
    for (const [port, users] of Map.groupBy(all('port'), (fact) => fact.name)) {
      const repos = [...new Set(users.map((fact) => fact.repo))];
      if (repos.length > 1)
        add('port-conflict', 'medium', port, repos, users, {
          title: `${repos.join(' e ')} usam a mesma porta ${port}`,
          why: 'Os dois não sobem juntos na mesma máquina, e a mensagem de erro não diz qual é o outro.',
          fix: 'Reserve uma porta para cada repositório e registre a tabela na documentação.',
        });
    }
    for (const fact of all('remote')) {
      const wanted = Number(/(?:localhost|127\.0\.0\.1):(\d+)/.exec(fact.data.url ?? '')?.[1]);
      const contract = contractOf(fact.id, 'module');
      const used = all('port').filter((port) => port.repo === contract?.to);
      if (!wanted || !contract?.to || !used.length || used.some((port) => port.data.port === wanted))
        continue;
      add('remote-port-mismatch', 'medium', fact.name, [fact.repo, contract.to], [fact, ...used], {
        title: `${fact.repo} procura ${fact.name} na porta ${wanted}, mas ${contract.to} abre na ${listed(used.map((port) => port.name))}`,
        why: 'Com os dois rodando na mesma máquina, o módulo não é encontrado e a tela dele não abre.',
        fix: `Use a porta ${wanted} no ${contract.to} ou mude o endereço no ${fact.repo}.`,
      });
    }
    const versions = all('runtime').filter((fact) => fact.name === 'node');
    const reference =
      versions.find((fact) => fact.repo === scans.find((scan) => scan.repo.role === 'shell')?.repo.id) ??
      mostCommon(versions, (fact) => fact.data.version);
    for (const fact of versions)
      if (reference && !rangesMeet(fact.data.version, reference.data.version))
        add('runtime-mismatch', 'medium', 'node', [fact.repo], [fact, reference], {
          title: `${fact.repo} pede Node ${fact.data.version}, os outros pedem ${reference.data.version}`,
          why: 'Quem roda o produto inteiro precisa trocar de versão no meio do caminho.',
          fix: 'Combine uma versão única ou explique na documentação por que esta é diferente.',
        });
  }

  function documentation() {
    for (const { repo, facts: own, project } of scans) {
      const docs = own.filter((fact) => fact.kind === 'doc');
      if (!repo.folder && !docs.some((fact) => fact.data.answers.includes('setup')))
        add('repo-without-setup', 'high', repo.id, [repo.id], docs, {
          title: `${repo.id} não explica como rodar o projeto`,
          why: 'Cada pessoa nova depende de alguém disponível para mostrar o caminho.',
          fix: 'O CodeLore já monta o passo a passo a partir do código. Falta alguém do time confirmar.',
        });
      if (!repo.folder && !repo.team && !own.some((fact) => fact.kind === 'owner'))
        add('repo-without-owner', 'medium', repo.id, [repo.id], [], {
          title: `${repo.id} não diz quem é o responsável`,
          why: 'Diante de um defeito, ninguém sabe a quem perguntar.',
          fix: 'Crie um arquivo CODEOWNERS ou informe o time no codelore.yml.',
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
          !runs.has(command.name) &&
          !/watch|ui|open|update|debug|cov|report|dev|setup|install/i.test(command.name)
        )
          add('test-outside-pipeline', 'medium', command.name, [repo.id], [command, ...pipelines], {
            title: `A esteira do ${repo.id} não roda o teste ${command.name}`,
            why: 'Ele só protege o produto quando alguém lembra de rodar na própria máquina.',
            fix: `Inclua esse comando em ${pipelines[0]!.evidence[0]!.file} ou registre quando ele deve ser rodado à mão.`,
          });
      if (project.modules.size && !own.some((fact) => fact.kind === 'test'))
        add('repo-without-tests', 'medium', repo.id, [repo.id], [], {
          title: `${repo.id} não tem testes automatizados`,
          why: 'Toda mudança depende de teste manual para saber se algo quebrou.',
          fix: 'Comece pelos contratos com outros repositórios, que quebram fora da vista do time.',
        });
      for (const doc of docs)
        for (const [i, reference] of doc.data.broken.entries())
          add('doc-broken-reference', 'medium', reference, [repo.id], [doc], {
            title: `${doc.name} do ${repo.id} cita ${reference}, que não existe mais`,
            why: 'Quem segue o documento trava nesse passo.',
            fix: `Atualize a linha ${doc.evidence[i + 1]?.line ?? doc.evidence[0]!.line} do ${doc.name}.`,
          });
    }
    for (const fact of all('secret'))
      add('secret-in-code', 'high', fact.name, [fact.repo], [fact], {
        title: `Possível credencial em ${fact.name}, no ${fact.repo}`,
        why: 'O que entra no Git fica no histórico mesmo depois de apagado. O valor não foi copiado para cá.',
        fix: 'Troque a credencial e passe a lê-la de uma variável de ambiente ou de um cofre.',
      });
    const testable = contracts.filter((contract) => contract.kind !== 'package' && contract.to !== null);
    const untested = testable.filter((contract) => !contract.tested);
    if (untested.length)
      add(
        'contract-untested',
        'medium',
        'contratos',
        [...new Set(untested.map((contract) => contract.from))],
        [...new Set(untested.flatMap((contract) => contract.facts))],
        {
          title: `${untested.length} de ${testable.length} contratos entre repositórios não aparecem em nenhum teste`,
          why: 'Quando um lado muda, o outro só descobre em produção ou no teste manual.',
          fix: 'Comece pelos contratos das telas mais usadas. O laboratório já traz os cenários prontos.',
        },
      );
  }

  function people() {
    for (const { repo } of scans) {
      const known = repo.knowledge;
      if (!known) continue;
      if (known.orphanShare >= 0.5)
        add('knowledge-lost', 'high', repo.id, [repo.id], [], {
          title: `Quem escreveu o ${repo.id} não contribui há mais de um ano`,
          why: `${percent(known.orphanShare)} dos arquivos não têm nenhum autor principal ativo em nenhum dos repositórios analisados.`,
          fix: 'Escolha um novo responsável e use as perguntas em aberto para recuperar o que falta.',
        });
      else if (known.truckFactor === 1 && known.topShare >= 0.8)
        add('knowledge-concentrated', 'high', repo.id, [repo.id], [], {
          title: `O conhecimento do ${repo.id} depende de uma pessoa`,
          why: `${percent(known.topShare)} das mudanças do último ano vieram da mesma pessoa. Se ela sair, a maior parte dos arquivos fica sem quem os conheça.`,
          fix: 'Peça que ela valide as páginas deste repositório e revise as mudanças com mais alguém.',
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
