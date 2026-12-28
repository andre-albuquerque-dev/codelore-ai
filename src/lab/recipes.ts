import { factHash, shortHash } from '../hash.ts';
import type { Contract, Fact, FactKind, FactOf, Failure, Injection, Journey, Recipe } from '../model.ts';
import { addresses } from '../names.ts';
import { isScript } from '../scan/ast.ts';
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
    return shared.journeys.length ? shared.route : `the screen that uses ${name}`;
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
    const open = `Open ${place(shared, names)} with the browser tools (F12) on the Network tab.`;
    const react = ofKind('dependency').some((fact) => fact.repo === from && fact.name === 'react');
    const net = react ? 'an error boundary' : 'error handling';
    const survives = loose.length ? false : unclear ? null : true;
    const reason = loose.length
      ? `${loose[0]!.name} is used without ${net} at ${loose[0]!.evidence[0]!.file}:${loose[0]!.evidence[0]!.line}.`
      : mount
        ? 'single-spa keeps the other applications on the page, but the code does not show what appears in place of this one. Only running it will tell.'
        : unclear
          ? `The code does not show whether there is ${net} around every use. Only running it will tell.`
          : `Every place that uses ${names} has ${net} around it.`;
    const file = entry?.split('/').at(-1);
    const find = `the ${file ?? 'entry'} file of ${container}`;
    add(`module:${container}`, 'down', {
      title: `${container} is down`,
      question: `Does the rest of the screen keep working when ${container} does not load?`,
      ...shared,
      inject: { type: 'request', url: base, reply: 'abort' },
      steps: [open, `Find ${find}, right-click it and choose "Block request URL".`, 'Reload the page.'],
      expected: [
        'The header and the navigation keep working.',
        `A message shows where ${container} should be, not an empty space.`,
        'The failure is recorded in monitoring.',
      ],
      prediction: { survives, reason },
    });
    add(`module:${container}`, 'missing', {
      title: `${container} is redeployed while the screen is open`,
      question: 'Can someone who already had the page open keep going after a deployment?',
      ...shared,
      inject: {
        type: 'request',
        url: base && `${base}(?!.*(remoteEntry|manifest))`,
        reply: { status: 404, body: '' },
      },
      steps: [
        open,
        `Block the files of ${container}, except ${find}.`,
        'Go to the part of the screen that uses the module.',
      ],
      expected: ['The screen says there is a new version and offers to reload.', 'No page goes blank.'],
      prediction: { survives, reason },
    });
    add(`module:${container}`, 'slow', {
      title: `${container} takes ${SLOW_MS / 1000} seconds to load`,
      question: 'Can the user tell that something is loading, and use the rest?',
      ...shared,
      inject: { type: 'request', url: base, reply: 'delay' },
      steps: [open, 'Choose "3G" in the throttling menu.', 'Reload the page.'],
      expected: [
        'A loading indicator shows where the module will be.',
        'The rest of the screen can be used during the wait.',
        'Nothing jumps around when the module arrives.',
      ],
      prediction: {
        survives: null,
        reason:
          mount || imports.every((fact) => fact.data.lazy)
            ? 'The module loads on demand. Only running it will show what appears during the wait.'
            : 'The import is static: the whole page waits for it.',
      },
    });
  }

  function apiFails(contract: Contract) {
    const call = ofKind('call', contract.facts)[0];
    // A call between servers never passes through the browser, so nothing here can make it fail.
    if (!call || !isScript(call.evidence[0]!.file)) return;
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
    const open = `Open ${place(shared, contract.name)}${method === 'GET' ? '' : ' and go to the point where the screen sends the data'}.`;
    const paste = 'Paste the snippet below in the console (F12) before you repeat the action.';
    const repeat =
      method === 'GET' ? 'Leave the screen and come back to it without reloading the page.' : 'Submit again.';
    const caught = {
      survives: handled,
      reason: {
        true: `The failure is handled starting at ${at}.`,
        false: `Nothing handles a failure of the call at ${at}.`,
        null: `The code does not show what handles a failure of the call at ${at}. Only running it will tell.`,
      }[`${handled}`],
    };
    const unknown = (reason: string) => ({ survives: null, reason });
    add(contract.name, 'error', {
      title: `${contract.name} returns a 500 error`,
      question:
        method === 'GET'
          ? 'Does the screen explain the failure and let the user try again?'
          : 'Can the user tell whether the action went through?',
      ...shared,
      inject: inject({ status: 500, body: '{"error":"simulated failure"}' }),
      steps: [open, paste, repeat],
      expected:
        method === 'GET'
          ? [
              'A message appears that does not blame the user.',
              'There is a way to try again.',
              'The rest of the screen stays usable.',
            ]
          : [
              'It is clear that the action did not go through.',
              'What the user typed or picked is not lost.',
              'The button works again.',
            ],
      prediction: caught,
    });
    // Nobody signs in to a public service of another company, and that is what a fixed address outside the product is.
    const foreign = !contract.to && /^https?:/.test(path);
    if (!foreign)
      add(contract.name, 'expired', {
        title: `Session expires during ${contract.name}`,
        question: 'Is the user sent to sign in without losing their work?',
        ...shared,
        inject: inject({ status: 401, body: '{"error":"session expired"}' }),
        steps: [open, paste, repeat],
        expected: [
          'The screen asks the user to sign in again.',
          'After signing in, the user is back at the same point.',
          'Calls do not repeat forever.',
        ],
        prediction: caught,
      });
    add(contract.name, 'slow', {
      title: `${contract.name} takes ${SLOW_MS / 1000} seconds`,
      question:
        method === 'GET'
          ? 'Is the wait visible, without freezing the screen?'
          : 'Does clicking again during the wait duplicate the action?',
      ...shared,
      inject: inject('delay'),
      steps: [open, 'On the Network tab (F12), choose "3G" in the throttling menu.', repeat],
      expected:
        method === 'GET'
          ? ['A loading indicator appears.', 'Switching screens during the wait does not mix up the data.']
          : ['The button is disabled while it sends.', 'A second click does not create another record.'],
      prediction: unknown('Only running it will show what appears during the wait.'),
    });
    add(contract.name, 'invalid', {
      title: `${contract.name} responds in a different format`,
      question: 'If the API changes without notice, does the screen notice?',
      ...shared,
      inject: inject({ status: 200, body: '{}' }),
      steps: [open, paste, repeat],
      expected: [
        'The screen treats the response as a failure.',
        'No "undefined", "NaN" or empty value shows up as if it were real.',
      ],
      prediction: handled
        ? unknown('The call handles network failures. Only running it will confirm what a new format does.')
        : caught,
    });
    // shortcut: a plural last word is taken for a list, read the response type if this proves wrong often.
    if (method === 'GET' && /(s|list|all|search)$/i.test(path))
      add(contract.name, 'empty', {
        title: `${contract.name} returns an empty list`,
        question: 'Does the screen say there is nothing, instead of looking broken?',
        ...shared,
        inject: inject({ status: 200, body: '[]' }),
        steps: [open, paste, repeat],
        expected: [
          'A specific "nothing found" message appears.',
          'The message is different from the error message.',
        ],
        prediction: unknown('It depends on what the screen does with a list that has no items.'),
      });
  }

  function eventFails(contract: Contract) {
    const shared = {
      repos: [contract.from, contract.to!],
      contract: contract.id,
      facts: contract.facts,
      ...where((j) => j.contracts.includes(contract.id)),
    };
    const open = `Open ${place(shared, contract.name)} and paste the snippet below in the console (F12).`;
    const act = `Do the action that publishes ${contract.name}.`;
    add(contract.name, 'missing', {
      title: `${contract.to} does not receive ${contract.name}`,
      question: 'Does anyone notice when the event between the two modules is lost?',
      ...shared,
      inject: { type: 'event', name: contract.name, how: 'drop' },
      steps: [open, act],
      expected: [
        'The user can see that the action had no effect.',
        'The two modules do not end up showing different information.',
      ],
      prediction: {
        survives: null,
        reason: 'An event gets no reply: the publisher never learns whether anyone received it.',
      },
    });
    add(contract.name, 'duplicate', {
      title: `${contract.name} arrives twice`,
      question: 'Does the same event, repeated, change the result?',
      ...shared,
      inject: { type: 'event', name: contract.name, how: 'repeat' },
      steps: [open, act],
      expected: ['The result is the same as with a single event.'],
      prediction: {
        survives: null,
        reason: 'The code shows no duplicate check that can be confirmed without running it.',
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
      `do the action that saves ${key} (${written.repo}/${written.evidence[0]!.file}:${written.evidence[0]!.line})`;
    const prepare = start
      ? `Open ${start.route}, ${write} and go to ${place(shared, key)}.`
      : `Open ${place(shared, key)}${write ? ` and ${write}` : ''}.`;
    add(key, 'invalid', {
      title: `${key} is stored with corrupted content`,
      question: 'Does bad data in the browser stop the user from using the product?',
      ...shared,
      inject: { type: 'storage', area, key, value: '{corrupted' },
      steps: [
        prepare,
        'Paste the snippet below in the console (F12). It replaces the value with an invalid one and reloads the page.',
      ],
      expected: ['The page opens normally.', 'The bad value is thrown away and replaced with a valid one.'],
      prediction: unsafe
        ? {
            survives: false,
            reason: `The value goes straight into JSON.parse at ${unsafe.evidence[0]!.file}:${unsafe.evidence[0]!.line}.`,
          }
        : reads.every((fact) => fact.data.parse === 'safe')
          ? { survives: true, reason: 'The read is protected by try/catch.' }
          : {
              survives: null,
              reason: 'The value is used without parsing. Only running it will show the effect.',
            },
    });
    add(key, 'missing', {
      title: `${key} is deleted from the browser`,
      question: 'Does the product behave as it does on a first visit?',
      ...shared,
      inject: { type: 'storage', area, key, value: null },
      steps: [
        prepare,
        'Paste the snippet below in the console (F12). It deletes the value and reloads the page.',
      ],
      expected: ['The page opens as on a first visit.', 'Nothing asks the user to clear the browser.'],
      prediction: { survives: null, reason: 'Only running it will show what appears without the value.' },
    });
  }
}
