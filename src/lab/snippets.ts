import type { Injection } from '../model.ts';

export const SLOW_MS = 5000;

/** A string literal in JavaScript. Names come from repositories, so nothing in them may close the string. */
export const quote = (text: string) =>
  `'${JSON.stringify(text)
    .slice(1, -1)
    .replace(/\\"/g, '"')
    .replace(/'/g, "\\'")
    .replace(/[\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16)}`)}'`;

/** For whoever tests by hand. Files of a remote module load too early for the console, so those have none. */
export function consoleSnippet(inject: Injection): string | undefined {
  if (inject.type === 'storage') return `${change(inject)};\nlocation.reload();`;
  if (inject.type === 'event') return listener(inject, false).join('\n');
  if (!inject.url || !inject.method || typeof inject.reply === 'string') return undefined;
  return [
    'const original = window.fetch;',
    'window.fetch = (input, options) =>',
    `  ${address(inject.url)}.test(String(input.url ?? input))`,
    `    ? Promise.resolve(new Response(${quote(inject.reply.body)}, { status: ${inject.reply.status} }))`,
    '    : original(input, options);',
  ].join('\n');
}

/** Body of a Playwright test. `marker` is an element every healthy screen shows. */
export function playwrightSnippet(inject: Injection, route: string, marker?: string): string {
  return [
    ...arrange(inject, route),
    `await page.goto(${quote(route)});`,
    marker
      ? `await expect(page.getByTestId(${quote(marker)})).toBeVisible();`
      : "await expect(page.locator('body')).toHaveText(/\\S/, { useInnerText: true });",
    "await expect(page.locator('body')).not.toContainText(/undefined|NaN|\\[object|Error:/, { useInnerText: true });",
  ].join('\n');
}

function arrange(inject: Injection, route: string): string[] {
  if (inject.type === 'storage') return [`await page.addInitScript(() => ${change(inject)});`];
  if (inject.type === 'event')
    return ['await page.addInitScript(() => {', ...listener(inject, true).map((line) => `  ${line}`), '});'];
  const { reply, method, url } = inject;
  const target = url ? address(url) : "'**/FILL-IN-THE-ADDRESS/**'";
  const hint = url
    ? []
    : ['// The code does not have the address of this module. Set it in lab.remotes, in codelore.yml.'];
  const action =
    reply === 'abort'
      ? 'route.abort()'
      : reply === 'delay'
        ? `setTimeout(() => route.continue(), ${SLOW_MS})`
        : `route.fulfill({ status: ${reply.status}, contentType: 'application/json', body: ${quote(reply.body)} })`;
  // The page may have the same address as what is broken, and then only what the page asks for is touched.
  const samePage = url && new RegExp(url.replace(/^\^https?:\/\/[^/]+/, '^')).test(route);
  const when = [
    method && `route.request().method() === ${quote(method)}`,
    samePage && '!route.request().isNavigationRequest()',
  ].filter(Boolean);
  if (!when.length) return [...hint, `await page.route(${target}, (route) => ${action});`];
  return [
    ...hint,
    `await page.route(${target}, (route) =>`,
    `  ${when.join(' && ')} ? ${action} : route.fallback(),`,
    ');',
  ];
}

const change = ({ area, key, value }: Extract<Injection, { type: 'storage' }>) =>
  value === null ? `${area}.removeItem(${quote(key)})` : `${area}.setItem(${quote(key)}, ${quote(value)})`;

function listener({ name, how }: Extract<Injection, { type: 'event' }>, typed: boolean): string[] {
  if (how === 'drop')
    return [`window.addEventListener(${quote(name)}, (event) => event.stopImmediatePropagation(), true);`];
  const [event, detail] = typed
    ? ['(event as Event & { repeated?: boolean })', '(event as CustomEvent)']
    : ['event', 'event'];
  return [
    `window.addEventListener(${quote(name)}, (event) => {`,
    `  if (${event}.repeated) return;`,
    `  const copy = new CustomEvent(${quote(name)}, { detail: ${detail}.detail, bubbles: event.bubbles });`,
    `  ${typed ? 'event.target!' : 'event.target'}.dispatchEvent(Object.assign(copy, { repeated: true }));`,
    '}, true);',
  ];
}

/** The scanner writes these expressions itself, so they always compile. */
const address = (url: string) => new RegExp(url).toString();
