/// <reference lib="dom" />
import { chromium, type Browser, type BrowserContextOptions, type Page, type Request } from 'playwright-core';
import { isAt } from '../impact.ts';
import type { Atlas, Injection, LabResult, Recipe } from '../model.ts';
import { pool, turns } from '../pool.ts';
import { UserError, type Config } from '../workspace.ts';
import { alike, judge, mask, type Screen } from './judge.ts';
import { SLOW_MS } from './snippets.ts';

const QUIET_MS = 700;
const LIMIT_MS = 9000;
/** Windows open at the same time. */
const WINDOWS = 3;
/** Defects provoked between two healthy visits. The closer they are in time, the less changes by itself. */
const TOGETHER = 8;

export interface LabOptions extends Omit<Config['lab'], 'url'> {
  url: string;
  /** Only the recipes whose id contains this text. */
  only?: string;
  /** For products with login: resolves when whoever runs the lab has signed in, in the window that opened. */
  signedIn?: () => Promise<void>;
  onResult?: (recipe: Recipe, result: LabResult) => void;
}

/**
 * Causes each defect in a real browser and records what a person would see. Everything happens inside that
 * browser: requests are intercepted before leaving it, so no server receives anything different.
 */
export async function runLab(atlas: Atlas, options: LabOptions): Promise<Record<string, LabResult>> {
  const recipes = atlas.recipes.filter((recipe) => !options.only || recipe.id.includes(options.only));
  const byPath = Map.groupBy(recipes, (recipe) => pathTo(recipe, atlas, options).join('\n'));
  const groups = [...byPath].flatMap(([path, list]) =>
    Array.from({ length: Math.ceil(list.length / TOGETHER) }, (_, i) => ({
      path: path.split('\n'),
      group: list.slice(i * TOGETHER, (i + 1) * TOGETHER),
    })),
  );
  const code = new Map(atlas.repos.map((repo) => [repo.id, repo.code]));
  const results: Record<string, LabResult> = {};
  const session = options.signedIn && (await signIn(options.url, options.signedIn));
  const browser = await openBrowser();
  const turn = turns(WINDOWS);
  try {
    // Few groups at a time, so the two healthy visits of each one stay close to its defects.
    await pool(groups, WINDOWS, async ({ path, group }) => {
      const opened = path[0]!.replace(/^open /, '');
      const outcomes = await provoke(
        (steps, inject) => turn(() => visit(browser, options.url, steps, inject, session)),
        path,
        group,
      );
      group.forEach((recipe, i) => {
        const { at = opened, ...outcome } = outcomes[i]!;
        const result: LabResult = {
          ...outcome,
          url: mask(at),
          screen: screenAt(atlas, at) ?? (path.length === 1 ? recipe.route : mask(at)),
          ranAt: new Date().toISOString(),
          mark: recipe.mark,
          code: Object.fromEntries(recipe.repos.map((id) => [id, code.get(id)!])),
        };
        results[recipe.id] = result;
        options.onResult?.(recipe, result);
      });
    });
  } finally {
    await browser.close();
  }
  return results;
}

async function openBrowser(headless = true): Promise<Browser> {
  // The browsers people already have, so nothing needs to be downloaded.
  for (const channel of ['chrome', 'msedge', undefined]) {
    try {
      return await chromium.launch({ channel, headless });
    } catch {
      continue;
    }
  }
  throw new UserError('The lab needs Chrome or Edge installed on this machine.');
}

/** What the browser keeps of someone who signed in. It lives in memory and is gone when the lab ends. */
interface Session {
  state: Exclude<BrowserContextOptions['storageState'], string | undefined>;
  /** `sessionStorage`, which Playwright leaves out and where many products keep the login. */
  tab: Record<string, string>;
}

/** The person signs in by hand, so the password and the second factor never pass through here. */
async function signIn(url: string, signedIn: () => Promise<void>): Promise<Session> {
  const browser = await openBrowser(false);
  try {
    const context = await browser.newContext({ locale: 'en-US', viewport: null });
    await (await context.newPage()).goto(url);
    await signedIn();
    const page = context.pages().find((one) => new URL(one.url()).origin === new URL(url).origin);
    if (!page)
      throw new UserError(
        'The product was not open in the lab window. Run it again, sign in, and press Enter only when the product screen shows.',
      );
    const tab = await page.evaluate(() => ({ ...sessionStorage }) as Record<string, string>);
    return { state: await context.storageState({ indexedDB: true }), tab };
  } finally {
    await browser.close();
  }
}

/** Steps to reach the point that fails: the ones written in codelore.yml, or just opening the screen. */
function pathTo(recipe: Recipe, atlas: Atlas, { paths, examples }: LabOptions): string[] {
  const contract = atlas.contracts.find((c) => c.id === recipe.contract);
  const key =
    recipe.inject.type === 'storage'
      ? recipe.inject.key
      : recipe.inject.type === 'event'
        ? recipe.inject.name
        : contract?.name;
  return (
    (key && paths[key]) || [
      `open ${recipe.route.replace(/:(\w+)(\([^)]*\))?[?*+]?/g, (_, name: string) => examples[name] ?? '1').replace(/\*\w*$/, '')}`,
    ]
  );
}

/** The screen of the product that has the address where the defect happened. */
function screenAt(atlas: Atlas, at: string): string | undefined {
  const found = atlas.journeys.map((j) => j.route).filter((route) => route !== '*' && isAt(route, at));
  // `/product/new` is also `/product/:id`, and the fixed address is the one that opens.
  return found.find((route) => !/[:*]/.test(route)) ?? found[0];
}

interface Visit {
  screen: Screen;
  /** Where the defect hit, when it did. */
  at?: string;
  errors: string[];
  /** The step that could not be done, when one could not. */
  stuck?: string;
  /** What the page asked for and the status of each answer. No status: nobody answered. */
  calls: { url: string; method: string; status?: number }[];
}
type Visitor = (path: string[], inject?: Injection) => Promise<Visit>;
type Outcome = Pick<LabResult, 'verdict' | 'detail' | 'errors'> & { at?: string };

/** Runs the defects that start from the same point, between two healthy visits. */
async function provoke(visit: Visitor, path: string[], group: Recipe[]): Promise<Outcome[]> {
  const missed = (detail: string, errors: string[] = []): Outcome => ({
    verdict: 'not-reached',
    detail,
    errors,
  });
  const closed = ({ stuck }: Visit) =>
    `The screen does not open even without a defect. ${stuck ?? ''}`.trim();
  const before = await visit(path);
  if (before.stuck || !before.screen.final.length) return group.map(() => missed(closed(before)));

  const visits = await Promise.all(
    group.map(async ({ inject }) => whyNot(before, inject) ?? visit(path, inject)),
  );
  const after = await visit(path);
  if (after.stuck) return group.map(() => missed(closed(after)));
  if (!alike(before.screen, after.screen))
    return group.map(() =>
      missed(
        'Without any defect, the whole screen changed from one visit to the next. The session may have expired.',
      ),
    );
  const usual = new Set([...before.errors, ...after.errors]);

  return Promise.all(
    group.map(async ({ inject }, i) => {
      const found = visits[i]!;
      if (typeof found === 'string') return missed(found);
      const errors = found.errors.filter((error) => !usual.has(error)).slice(0, 5);
      if (!found.at)
        return missed(
          found.stuck ??
            'The screen never used the thing we would break. Describe the path in lab.paths, in codelore.yml, or use --login if the product requires sign-in.',
          errors,
        );
      let healthy = [before, after] as [Visit, Visit];
      // Nobody can use a damaged value. The best a product can do is to go on as if it did not exist.
      if (inject.type === 'storage' && inject.value !== null) {
        const without = { ...inject, value: null };
        healthy = await Promise.all([visit(path, without), visit(path, without)]);
      }
      const verdict = judge([healthy[0].screen, healthy[1].screen], found.screen, inject, errors);
      return { ...verdict, at: found.at, errors };
    }),
  );
}

/** Why there is no point in provoking a defect here, when there is none. */
function whyNot({ calls }: Visit, inject: Injection): string | undefined {
  if (inject.type !== 'request') return undefined;
  if (inject.url === null)
    return 'The code does not have the address of this module. Set it in lab.remotes, in codelore.yml.';
  const pattern = new RegExp(inject.url);
  const same = calls.filter(
    ({ url, method }) => pattern.test(url) && (!inject.method || method === inject.method),
  );
  // A failure compared with another failure would look like a product that resists.
  if (!same.length || same.some(({ status = 599 }) => status < 400)) return undefined;
  const { status } = same[0]!;
  const fix =
    status === 401 || status === 403
      ? 'If the product requires sign-in, use --login.'
      : 'Start whatever is missing and run it again.';
  return `This already fails in this environment without any defect (${status ? `status ${status}` : 'no response'}). ${fix}`;
}

async function visit(
  browser: Browser,
  url: string,
  path: string[],
  inject?: Injection,
  session?: Session,
): Promise<Visit> {
  const context = await browser.newContext({
    serviceWorkers: 'block',
    locale: 'en-US',
    storageState: session?.state,
  });
  if (session) await context.addInitScript(fillTab, { origin: new URL(url).origin, tab: session.tab });
  const page = await context.newPage();
  // The product may live in a folder (`https://host/store`) or after a `#` (`https://host/#`).
  const base = url.replace(/\/+$/, '');
  const seen = new Set<string>();
  const errors = new Set<string>();
  const calls: Visit['calls'] = [];
  let at: string | undefined;
  let whileWaiting: string[] | undefined;
  /** The slow answer, from the moment it is asked. The screen is read halfway. */
  let slow: Promise<void> | undefined;
  const hold = async () => {
    await wait(SLOW_MS / 2);
    whileWaiting = await readText(page).catch(() => undefined);
    await wait(SLOW_MS / 2);
  };
  const reached = () => {
    at ??= addressIn(base, page.url());
  };
  let final: string[] = [];
  let stuck: string | undefined;
  try {
    page.on('pageerror', (error) => errors.add(mask(error.message.split('\n')[0]!).slice(0, 200)));
    const note = (request: Request, status?: number) => {
      if (!request.isNavigationRequest())
        calls.push({ url: request.url(), method: request.method(), status });
    };
    page.on('response', (answer) => note(answer.request(), answer.status()));
    page.on('requestfailed', (request) => note(request));
    await page.exposeFunction('__codeloreSeen', (lines: string[]) => lines.forEach((line) => seen.add(line)));
    await page.exposeFunction('__codeloreReached', reached);
    await page.addInitScript(watchText);
    if (inject) await arrange(page, inject, reached, () => (slow ? undefined : (slow = hold())));
    // A healthy but instant answer would hide the loading messages, and they are needed to recognise a stuck screen.
    else
      await page.route('**/*', async (route) => {
        if (/fetch|xhr/.test(route.request().resourceType())) await wait(150);
        await route.fallback();
      });
    for (const step of path) {
      stuck = await take(page, step, base);
      if (stuck) break;
      final = await settle(page);
      if (slow) final = await slow.then(() => settle(page));
    }
    if (inject?.type === 'storage' && !stuck) {
      stuck = await spoil(page, inject);
      if (!stuck) final = await settle(page);
    }
  } catch (error) {
    // One visit that goes wrong cannot take the results of the others with it.
    stuck = `The browser could not continue: ${mask((error as Error).message.split('\n')[0]!).slice(0, 200)}`;
    at = undefined;
  } finally {
    await context.close();
  }
  return {
    screen: { seen, final, whileWaiting },
    at,
    errors: [...errors],
    stuck,
    calls,
  };
}

/** The address inside the product. No query string: it may carry personal data. */
const addressIn = (base: string, url: string) =>
  (url.startsWith(base) ? url.slice(base.length) : url.replace(/^\w+:\/\/[^/]*/, ''))
    .replace(/\?[^#]*/g, '')
    .replace(/#(?!\/).*/, '') || '/';

/** One step of a path. Tells why, if it could not be done. What was typed stays out: it may be a password. */
async function take(page: Page, step: string, base: string): Promise<string | undefined> {
  const [, action, target = '', text = ''] = /^(\w+) (\S+)\s*(.*)$/.exec(step)!;
  if (action === 'open') {
    const address = URL.canParse(target) ? target : `${base}/${target.replace(/^\//, '')}`;
    await page.goto(address, { waitUntil: 'commit', timeout: LIMIT_MS });
    return undefined;
  }
  const element = page
    .getByTestId(target)
    .or(page.getByRole('button', { name: target }))
    .or(page.getByRole('link', { name: target }))
    .first();
  try {
    if (action === 'click') await element.click({ timeout: LIMIT_MS });
    else await element.fill(text, { timeout: LIMIT_MS });
    return undefined;
  } catch {
    return `The path stopped at "${action} ${target}": the element did not appear on the screen.`;
  }
}

/** What the console snippet does by hand: changes what is stored and reloads the page. Tells why, if it could not. */
async function spoil(page: Page, inject: Extract<Injection, { type: 'storage' }>) {
  const stored = await page.evaluate(({ area, key, value }) => {
    const before = window[area].getItem(key);
    if (value === null) window[area].removeItem(key);
    else window[area].setItem(key, value);
    return before !== null;
  }, inject);
  if (!stored && inject.value === null)
    return `Nothing had been stored in "${inject.key}", so there was nothing to delete. In lab.paths, in codelore.yml, describe a path that saves this value.`;
  await page.addInitScript((key) => {
    const read = Storage.prototype.getItem;
    Storage.prototype.getItem = function (name) {
      if (name === key) (window as unknown as { __codeloreReached(): void }).__codeloreReached();
      return read.call(this, name);
    };
  }, inject.key);
  await page.reload({ waitUntil: 'commit', timeout: LIMIT_MS });
  return undefined;
}

async function arrange(
  page: Page,
  inject: Injection,
  reached: () => void,
  hold: () => Promise<void> | undefined,
) {
  if (inject.type === 'storage') return;
  if (inject.type === 'event') {
    await page.addInitScript(({ name, how }) => {
      const copies = new WeakSet<Event>();
      window.addEventListener(
        name,
        (event) => {
          if (copies.has(event)) return;
          (window as unknown as { __codeloreReached(): void }).__codeloreReached();
          if (how === 'drop') return event.stopImmediatePropagation();
          const { detail, bubbles } = event as CustomEvent;
          const copy = new CustomEvent(name, { detail, bubbles });
          copies.add(copy);
          // Whoever listens on `document` does not hear what happens on `window`.
          const target = event.target ?? window;
          queueMicrotask(() => target.dispatchEvent(copy));
        },
        true,
      );
    }, inject);
    return;
  }
  await page.route(new RegExp(inject.url!), async (route) => {
    const request = route.request();
    // The page itself may have the address that the defect breaks: the screen /orders that calls GET /orders.
    const isPage = request.isNavigationRequest() && request.frame() === page.mainFrame();
    if (isPage || (inject.method && request.method() !== inject.method)) return route.fallback();
    reached();
    if (inject.reply === 'abort') return route.abort();
    if (inject.reply === 'delay') {
      // One slow answer. Delaying every file of a module would add up to much more than the recipe says.
      await hold();
      return route.continue();
    }
    return route.fulfill({
      status: inject.reply.status,
      contentType: 'application/json',
      body: inject.reply.body,
    });
  });
}

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

const readText = (page: Page) => page.evaluate(() => (window as unknown as Probe).__codeloreRead());

/** Waits until the text stops changing and tells what it says. Network silence is not enough: products keep polling. */
async function settle(page: Page): Promise<string[]> {
  const start = Date.now();
  let lines: string[] = [];
  let since = start;
  while (Date.now() - start < LIMIT_MS) {
    await wait(100);
    // A page that is changing address has nothing to read for an instant.
    const now = await readText(page).catch(() => undefined);
    if (!now || now.join('\n') !== lines.join('\n')) [lines, since] = [now ?? [], Date.now()];
    if (Date.now() - since > QUIET_MS && (lines.length || Date.now() - start > 2500)) break;
  }
  return lines;
}

interface Probe {
  __codeloreRead(): string[];
  __codeloreSeen(lines: string[]): void;
}

/** Runs in the page: gives a new window what the one of the login had, once, so a defect can still take it away. */
function fillTab({ origin, tab }: { origin: string; tab: Record<string, string> }) {
  if (location.origin !== origin || sessionStorage.getItem('__codelore')) return;
  for (const [key, value] of Object.entries({ ...tab, __codelore: '1' })) sessionStorage.setItem(key, value);
}

/** Runs in the page: tells what a person can read, and reports every line that shows up, even for an instant. */
function watchText() {
  const probe = window as unknown as Probe;
  probe.__codeloreRead = () => {
    // Buttons side by side share a line on the screen, but nobody reads them as one sentence.
    const buttons = [...document.querySelectorAll<HTMLElement>('button, [role="button"]')]
      .map((button) => button.innerText.trim())
      .filter(Boolean);
    const text = document.body?.innerText ?? '';
    return text
      .split('\n')
      .flatMap((line) => buttons.reduce((rest, name) => rest.replace(name, `\n${name}\n`), line).split('\n'))
      .map((line) => line.trim())
      .filter(Boolean);
  };
  const report = () => {
    const lines = probe.__codeloreRead();
    if (lines.length) probe.__codeloreSeen(lines);
  };
  new MutationObserver(report).observe(document, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
  });
}
