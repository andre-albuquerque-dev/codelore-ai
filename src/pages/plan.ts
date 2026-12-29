import type {
  Atlas,
  Audience,
  ChangeKind,
  Contract,
  Fact,
  Feature,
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
import { concerns, CONTRACT_TEXT, pointers, ROLE_TEXT, startOrder } from './blocks.ts';

/** Which writing skill fits the page. The names are folders in `skills/`. */
export type Skill =
  | 'write-onboarding'
  | 'write-feature'
  | 'write-architecture'
  | 'write-repository'
  | 'write-tests'
  | 'write-operations'
  | 'write-meeting';

export interface PlannedPage {
  page: Page;
  skill: Skill;
  /** Everything a writer may cite. */
  facts: string[];
  repos: string[];
  journeys: string[];
}

/** True only until someone writes the page, so no text can rest on it. */
export const UNDESCRIBED = 'Nobody wrote what this repository is for. What follows was read from the code.';

/** The same, for a meeting. */
export const UNWRITTEN =
  'Nobody wrote the summary yet. The conversation is in the `material/` folder and is not shown here. To write it, run `codelore write`.';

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
    changes(),
    ...atlas.features.map(capability),
    ...atlas.journeys.map(feature),
    architecture(),
    ...atlas.repos.flatMap((repo) => [repository(repo), repoSetup(repo), repoTests(repo)]),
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
          shell: 'shell applications',
          microfrontend: 'microfrontends',
          library: 'libraries',
          service: 'services',
          other: 'others',
        }[role],
      ),
    );
    return plan(
      'overview',
      'start',
      'write-onboarding',
      `${atlas.name} on one page`,
      'What the product is, how it is split and where to start.',
      ['dev', 'qa', 'manager'],
      [
        atlas.summary,
        `The product lives in ${count(atlas.repos.length, 'repository', 'repositories')}: ${listed(roles)}. They talk through ${count(atlas.contracts.length, 'contract', 'contracts')}, and any of them can fail without the other side noticing.`,
        '{{map}}',
        '## What each part does',
        '{{repos}}',
        '## Where to start',
        '- **Looking for a feature?** The [list of features](view:features) shows where each one lives.\n- **Back from a break?** See [what changed](page:what-changed).\n- **Writing code?** Start with [Run it locally](page:run-locally).\n- **Testing?** See [What to test first](page:what-to-test) and pick a defect in the [lab](view:lab).\n- **Making a call?** The [dashboard](view:panel) shows what is documented and where the risks are.',
      ],
      { facts: ofKind('container', 'expose', 'route', 'mount') },
    );
  }

  function changes() {
    const some = (kind: ChangeKind) => atlas.changes.some((change) => change.kind === kind);
    return plan(
      'what-changed',
      'changes',
      'write-operations',
      'What changed',
      'What is new in the code, in the 90 days up to the newest commit, and in the meetings.',
      ['dev', 'qa', 'manager'],
      [
        'Each line is a commit, as the team wrote it. The meetings show what was agreed, which may not be in the code yet.',
        atlas.material.some(({ kind }) => kind === 'meeting') ? '## Agreed in meetings\n\n{{meetings}}' : '',
        some('new') ? '## New\n\n{{changes kind:new}}' : '',
        atlas.changes.some(({ features }) => features.length)
          ? '## Features that changed the most\n\n{{activity}}'
          : '',
        some('change') ? '## Changed\n\n{{changes kind:change}}' : '',
        some('fix') ? '## Fixed\n\n{{changes kind:fix}}' : '',
      ],
      { facts: [] },
    );
  }

  function capability(one: Feature) {
    const { id, name, summary, repos, journeys, contracts, tests, material } = one;
    const target = `feature:${id}`;
    const recipes = atlas.recipes.some(
      ({ contract, facts }) =>
        (contract !== undefined && contracts.includes(contract)) ||
        facts.some((fact) => one.facts.includes(fact)),
    );
    return plan(
      id,
      'capabilities',
      'write-feature',
      name,
      summary || `Where ${name} lives, how it is tested and what changed.`,
      ['dev', 'qa', 'manager'],
      [
        `${repos.length === 1 ? 'One repository works' : 'These repositories work'} on this feature: ${listed(repos.map((repo) => `[${repo}](page:repo-${repo})`))}. ${one.told ? 'The team named it, and the code uses that name in the places below.' : 'CodeLore recognized it because the code uses the same name in the places below.'}`,
        journeys.length ? `## Screens\n\n{{screens ${target}}}` : '',
        `## Where it lives\n\n{{places ${target}}}`,
        contracts.length ? `## Contracts it depends on\n\n{{contracts ${target}}}` : '',
        '## How it is tested',
        tests.length ? `{{tests ${target}}}` : 'No automated test mentions it.',
        recipes ? `## Defects to simulate\n\n{{recipes ${target}}}` : '',
        atlas.changes.some(({ kind, features }) => kind !== 'upkeep' && features.includes(id))
          ? `## Latest changes\n\n{{changes ${target}}}`
          : '',
        material.length ? `## Meetings and documents that mention it\n\n{{meetings ${target}}}` : '',
      ],
      { facts: [...one.facts, ...tests], repos, journeys },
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
      'run-locally',
      'start',
      'write-onboarding',
      'Run it locally',
      'From a cloned repository to an open screen, in the order that works.',
      ['dev', 'qa'],
      [
        'You do not need to start everything. Pick the screen you will work on and run only what it uses.',
        '{{screens}}',
        '## What to install first',
        '{{runtime}}',
        '## Environment variables',
        '{{env}}',
        '## Start the projects',
        `In each folder, install the dependencies once and then run the command in the table. Services go first, so the screens find their data.${libraries.length ? ` ${listed(libraries.map((repo) => repo.id))} ${libraries.length === 1 ? 'is a library, so you do not start it' : 'are libraries, so you do not start them'}.` : ''}`,
        '{{setup}}',
        traps.length ? '## Where people get stuck' : '',
        traps.map((f) => `- **${f.title}.** ${f.fix}${cite(byId.get(f.facts[0] ?? ''))}`).join('\n'),
      ],
      { facts: ofKind('command', 'runtime', 'env', 'port', 'doc') },
    );
  }

  function glossary() {
    return plan(
      'glossary',
      'start',
      'write-onboarding',
      'Glossary',
      'The words the team uses and what they mean.',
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
        ? `${first.repo} opens this address${cite(door)}, and the screen comes from ${second.repo}${cite(inner)}.`
        : `${first.repo} builds this screen${cite(route)}.`;
    return plan(
      journey.page,
      'features',
      'write-feature',
      journey.title,
      everywhere ? 'What shows around every screen.' : `What happens when you open ${journey.route}.`,
      ['dev', 'qa'],
      [
        everywhere
          ? `This content wraps every screen of ${first.repo}. If it breaks, no screen is spared.`
          : `${owner}${others.length ? ` For the whole screen to work, ${listed(others)} also ${others.length === 1 ? 'has' : 'have'} to be running.` : ''}`,
        '## The path inside',
        `{{journey ${journey.id}}}`,
        journey.contracts.length ? '## Contracts along the way' : '',
        journey.contracts.length ? `{{contracts journey:${journey.id}}}` : '',
        '## How to find the elements in a test',
        `{{testids journey:${journey.id}}}`,
        'Anything not in the list has no id of its own. Find it by its text or role, as with `getByRole`.',
        recipes.length ? '## Defects to simulate' : '',
        recipes.length ? `{{recipes journey:${journey.id}}}` : '',
        problems.length ? '## Things to watch' : '',
        problems.length ? `{{findings journey:${journey.id}}}` : '',
      ],
      { facts: journey.steps.flatMap((step) => step.facts), repos: journey.repos, journeys: [journey.id] },
    );
  }

  function architecture() {
    const explain: Record<Contract['kind'], string> = {
      module:
        'One repository loads code from another in the browser, with the page already open. If the address does not respond, the part of the screen that depends on it does not exist.',
      api: 'A screen requests or sends data to a service. Both sides agree on the address and the format, but nothing in the code makes them keep agreeing.',
      event:
        'One module announces that something happened and another reacts. The sender does not know if anyone heard.',
      storage:
        'One module writes to the browser and another reads it. This is the most hidden link: no configuration shows it.',
      package:
        'Code shared as a dependency. The version is picked when each project is built, not when the page opens.',
    };
    const kinds = (Object.keys(explain) as Contract['kind'][]).filter((kind) =>
      atlas.contracts.some((c) => c.kind === kind),
    );
    return plan(
      'how-parts-connect',
      'architecture',
      'write-architecture',
      'How the parts connect',
      'The kinds of links between the repositories and what each one needs.',
      ['dev', 'qa', 'manager'],
      [
        `The repositories are linked in ${count(kinds.length, 'way', 'ways')}. Each kind breaks differently, so know which one is in play before you change something.`,
        '{{map}}',
        ...kinds.flatMap((kind) => [
          `## ${CONTRACT_TEXT[kind]}`,
          explain[kind],
          `{{contracts kind:${kind}}}`,
          kind === 'package' && atlas.facts.some((fact) => fact.kind === 'use') ? '{{uses}}' : '',
        ]),
        atlas.facts.some((fact) => fact.kind === 'shared') ? '## Libraries that share the same page' : '',
        atlas.facts.some((fact) => fact.kind === 'shared')
          ? 'These libraries are loaded once and used by everyone. The version that runs may not be the one a repository asked for.\n\n{{shared}}'
          : '',
        atlas.facts.some((fact) => fact.kind === 'remote' || fact.kind === 'mount')
          ? '## Add a new microfrontend\n\nThe steps repeat what the current repositories already do. Use each example as a model.\n\n{{newmodule}}'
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
      'write-repository',
      repo.title,
      repo.summary || `${ROLE_TEXT[repo.role]} with no description yet.`,
      ['dev', 'qa'],
      [
        repo.summary || UNDESCRIBED,
        `${gives.length ? `Who depends on it: ${names(gives, 'from')}.` : 'No other analyzed repository depends on it.'} ${uses.length ? `What it depends on: ${names(uses, 'to')}.` : 'It does not depend on any other.'}`,
        `To run it, see [${repo.title}: setup](page:setup-${repo.id}). To test it, see [${repo.title}: tests](page:tests-${repo.id}).`,
        atlas.features.some(({ repos }) => repos.includes(repo.id))
          ? `## Features it takes part in\n\n{{features ${repo.id}}}`
          : '',
        atlas.journeys.some(({ route, repos }) => route !== '*' && repos.includes(repo.id))
          ? `## Screens it appears on\n\n{{screens ${repo.id}}}`
          : '',
        '## Contracts with other repositories',
        `{{contracts ${repo.id}}}`,
        given.length ? '## Who uses each part' : '',
        given.length ? `{{uses ${repo.id}}}` : '',
        atlas.changes.some((change) => change.kind !== 'upkeep' && change.repo === repo.id)
          ? `## Latest changes\n\n{{changes ${repo.id}}}`
          : '',
        '## How a change ships',
        has('pipeline')
          ? `{{pipelines ${repo.id}}}`
          : 'No pipeline was found in the repository, for tests or for releases.',
        '## Who owns it',
        repo.team
          ? `Team: ${repo.team}.`
          : owners.length
            ? `The repository names its owners in CODEOWNERS${cite(owners[0])}.`
            : 'The repository does not name an owner.',
        has('doc') ? "## The repository's own documents" : '',
        has('doc') ? `{{documents ${repo.id}}}` : '',
        atlas.findings.some((f) => f.repos.includes(repo.id)) ? '## Things to watch' : '',
        atlas.findings.some((f) => f.repos.includes(repo.id)) ? `{{findings ${repo.id}}}` : '',
        atlas.questions.some((q) => q.repo === repo.id) ? '## What only a person can answer' : '',
        atlas.questions.some((q) => q.repo === repo.id) ? `{{questions ${repo.id}}}` : '',
        find('knowledge-lost') || find('knowledge-concentrated')
          ? 'Answer the questions above first: few people know this code.'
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

  function repoSetup(repo: Repo) {
    const own = atlas.facts.filter((fact) => fact.repo === repo.id && fact.kind !== 'source');
    const has = (...kinds: FactKind[]) => own.some((fact) => kinds.includes(fact.kind));
    const starts = startOrder(atlas).some((step) => step.repo === repo.id);
    const traps = atlas.findings.filter(
      (f) =>
        f.repos.includes(repo.id) &&
        /^(port-conflict|remote-port-mismatch|runtime-mismatch|env-undocumented|env-file-ignored|doc-broken-reference)$/.test(
          f.rule,
        ),
    );
    const needs = atlas.contracts.some((c) => c.from === repo.id && c.to && c.kind !== 'package');
    return plan(
      `setup-${repo.id}`,
      'repos',
      'write-onboarding',
      `${repo.title}: setup`,
      `How to run ${repo.title} on your machine, alone or with what it needs.`,
      ['dev', 'qa'],
      [
        has('runtime') ? `## What to install first\n\n{{runtime ${repo.id}}}` : '',
        '## Run it',
        repo.role === 'library'
          ? 'This is a library: other repositories import it, so you do not start it.'
          : starts
            ? `${needs ? 'The table also has the repositories it uses. You can start them too, or take them from a test environment, as the next section shows.' : 'It does not need any other repository running.'}\n\n{{setup ${repo.id}}}`
            : 'The code does not show a command that starts it.',
        ...(repo.role === 'library'
          ? []
          : [
              '## Run it alone, with a test environment',
              pointers(atlas, repo.id).length
                ? `Start only this repository and take the rest from a test environment. These are the places where the code lets you choose the address.\n\n{{alone ${repo.id}}}`
                : 'The code does not show how to point it at a test environment. Ask the team, and record the answer in the [repository page](page:repo-' +
                  repo.id +
                  ').',
            ]),
        '## What to configure',
        has('env') ? `{{env ${repo.id}}}` : 'The code reads no environment variables.',
        has('command') ? `## Every command\n\n{{commands ${repo.id}}}` : '',
        traps.length ? '## Where people get stuck' : '',
        traps.map((f) => `- **${f.title}.** ${f.fix}${cite(byId.get(f.facts[0] ?? ''))}`).join('\n'),
      ],
      {
        facts: own
          .filter(({ kind }) => /^(command|runtime|env|port|target|remote|doc)$/.test(kind))
          .map(({ id }) => id),
        repos: [repo.id],
      },
    );
  }

  function repoTests(repo: Repo) {
    const own = atlas.facts.filter((fact) => fact.repo === repo.id && fact.kind !== 'source');
    const has = (kind: FactKind) => own.some((fact) => fact.kind === kind);
    const links = atlas.contracts.filter(
      (c) => c.kind !== 'package' && c.to && (c.from === repo.id || c.to === repo.id),
    );
    return plan(
      `tests-${repo.id}`,
      'repos',
      'write-tests',
      `${repo.title}: tests`,
      `What is tested in ${repo.title}, how to run it and what to simulate.`,
      ['qa', 'dev'],
      [
        '## Run the tests',
        own.some((fact) => fact.kind === 'command' && fact.data.purpose === 'test')
          ? `{{testcommands ${repo.id}}}`
          : 'The code does not show a command that runs tests.',
        `To open it on your machine first, see [${repo.title}: setup](page:setup-${repo.id}).`,
        '## What is tested',
        has('test') ? `{{tests ${repo.id}}}` : 'No automated tests were found.',
        links.length
          ? `## Links to other repositories\n\nThese break when only one side changes. The last column shows which ones a test covers.\n\n{{contracts ${repo.id}}}`
          : '',
        has('testid') ? `## Elements to find on the screen\n\n{{testids ${repo.id}}}` : '',
        atlas.recipes.some(({ repos }) => repos.includes(repo.id))
          ? `## Defects to simulate\n\n{{recipes ${repo.id}}}`
          : '',
      ],
      {
        facts: own
          .filter(({ kind }) =>
            /^(test|testid|pipeline|command|call|import|storage|publish|subscribe)$/.test(kind),
          )
          .map(({ id }) => id)
          .concat(links.flatMap((c) => c.facts)),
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
      'what-to-test',
      'tests',
      'write-tests',
      'What to test first',
      'What is already tested, what is not and which defects are worth simulating.',
      ['qa', 'dev'],
      [
        untested.length
          ? `${count(untested.length, 'contract', 'contracts')} between repositories ${untested.length === 1 ? 'does' : 'do'} not appear in any test. That is where one team's change breaks another team's screen without warning.`
          : 'Every contract between repositories appears in some test.',
        weak.length ? '## Start here' : '',
        weak.length
          ? `In these cases ${weak.some((r) => r.observed) ? 'the lab showed' : 'the code suggests'} that the screen does not recover.`
          : '',
        weak
          .slice(0, 8)
          .map(
            (r) =>
              `- **${r.title}.** ${r.observed ? `At \`${r.observed.url}\`: ${r.observed.detail}` : r.prediction.reason} [Simulate](recipe:${encodeURIComponent(r.id)})`,
          )
          .join('\n'),
        '## How to simulate a defect',
        'No server changes: the defect happens only in your browser.\n\n1. Pick a defect in the [lab](view:lab).\n2. Follow the steps by hand, paste the snippet in the console or take the Playwright test.\n3. Compare what you see with what should happen.',
        '## Existing tests',
        '{{tests}}',
        outside.map((f) => `- **${f.title}.** ${f.why}${cite(byId.get(f.facts[0] ?? ''))}`).join('\n'),
        '## Contracts and tests',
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
      `- **${r.title}.** ${r.prediction.survives === false ? r.prediction.reason : `Seen at \`${r.observed?.url ?? r.route}\`.`} [Simulate to confirm](recipe:${encodeURIComponent(r.id)})`;
    const bySymptom = Map.groupBy(broken, (r) => r.observed!.detail);
    return plan(
      'when-something-fails',
      'operation',
      'write-operations',
      'When something fails',
      'From the symptom on screen to the repository that has to change.',
      ['dev', 'qa'],
      [
        'Start with what you see on screen. Each symptom lists the possible causes and a way to confirm which one it is.',
        ...[...bySymptom].map(
          ([symptom, causes]) => `## ${symptom.replace(/\.$/, '')}\n\n${causes.map(cause).join('\n')}`,
        ),
        suspects.length
          ? `## Failures the code does not handle\n\nThese have not been simulated yet. The code suggests the screen does not recover from them.\n\n${suspects.map(cause).join('\n')}`
          : '',
        '## Who to call',
        '{{repos}}',
      ],
      { facts: [...broken, ...suspects].flatMap((r) => r.facts) },
    );
  }

  function meeting({ page, title, date }: Material) {
    return plan(
      page,
      'meetings',
      'write-meeting',
      title,
      `Meeting${date ? ` on ${day(date)}` : ''}, not summarized yet.`,
      ['dev', 'qa', 'manager'],
      [date ? `The meeting was on ${day(date)}.` : '', UNWRITTEN],
      { facts: [], repos: [] },
    );
  }

  function releases() {
    const silent = atlas.repos.filter(
      (repo) => !atlas.facts.some((fact) => fact.repo === repo.id && fact.kind === 'pipeline'),
    );
    const remotes: Finding | undefined = atlas.findings.find((f) => f.rule === 'remote-unguarded');
    return plan(
      'how-it-ships',
      'operation',
      'write-operations',
      'How a change ships',
      'What runs on its own in each repository and what still depends on someone.',
      ['dev', 'manager'],
      [
        atlas.contracts.some((c) => c.kind === 'module')
          ? "The parts meet in the browser, with the page open. So a release can break another team's screen: before you release, check who uses what changed."
          : 'Before you release, check who uses what changed.',
        '{{pipelines}}',
        silent.length
          ? `We found no pipeline in ${listed(silent.map((repo) => repo.id))}, for tests or for releases.`
          : '',
        '## Before you release',
        `- Check on the [map](view:map) who uses what you changed.\n- Run the repository's tests and, if the change touches a contract, simulate its failure in the [lab](view:lab).${remotes ? `\n- Take extra care: ${lower(remotes.title)}${cite(byId.get(remotes.facts[0] ?? ''))}.` : ''}`,
      ],
      { facts: ofKind('pipeline', 'owner', 'command') },
    );
  }
}

const lower = (text: string) => (/^[A-Z][a-z]/.test(text) ? text[0]!.toLowerCase() + text.slice(1) : text);
