import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { test } from 'node:test';
import { judge, mask, type Screen } from '../src/lab/judge.ts';
import { consoleSnippet } from '../src/lab/snippets.ts';
import type { Injection } from '../src/model.ts';

const screen = (final: string[], seen: string[] = []): Screen => ({
  final,
  seen: new Set([...seen, ...final]),
});
const network: Injection = {
  type: 'request',
  url: '/api/orders$',
  method: 'POST',
  reply: { status: 500, body: '{}' },
};
const event = (how: 'drop' | 'repeat'): Injection => ({ type: 'event', name: 'cart:add', how });
const told = (healthy: Screen, broken: Screen, inject: Injection = network, again = healthy) =>
  judge([healthy, again], broken, inject);
const verdict = (...args: Parameters<typeof told>) => told(...args).verdict;

test('the verdict is about what the person is left with', () => {
  const healthy = screen(['Store', 'Order AUR-1001 confirmed'], ['Sending order…']);
  assert.equal(verdict(healthy, screen([])), 'broke', 'blank page');
  assert.equal(
    verdict(healthy, screen(['Store', 'Sending order…'])),
    'broke',
    'a wait that never ends is not a message',
  );
  assert.equal(verdict(healthy, screen(['Store', 'Could not complete. Try again.'])), 'degraded');
  assert.equal(verdict(healthy, screen(['Store', 'Order AUR-1001 confirmed', 'No connection'])), 'survived');
  assert.equal(verdict(healthy, screen(['Store'])), 'broke', 'part of the page vanished in silence');
  assert.equal(verdict(healthy, { ...healthy, whileWaiting: [] }), 'degraded');
  const waiting = (line: string) => told(healthy, { ...healthy, whileWaiting: ['Store', line] }).detail;
  assert.match(waiting('Sending order…'), /While waiting, the screen shows "Sending order…"/);
  assert.match(waiting('Place order'), /no text says it is waiting/);
  assert.match(told(healthy, screen(['Store', 'Sending order…'])).detail, /stops at "Sending order…"/);
});

test('a number only counts when it does not change by itself', () => {
  const healthy = screen(['Account', 'Balance: $1,250.00', '10:31', 'Order 4821 confirmed']);
  const again = screen(['Account', 'Balance: $1,250.00', '10:32', 'Order 4822 confirmed']);
  const same = screen(['Account', 'Balance: $1,250.00', '10:33', 'Order 4823 confirmed']);
  assert.equal(verdict(healthy, same, network, again), 'survived');
  assert.equal(verdict(healthy, same, event('repeat'), again), 'survived');
  const zero = told(
    healthy,
    screen(['Account', 'Balance: $0.00', '10:33', 'Order 4823 confirmed']),
    network,
    again,
  );
  assert.deepEqual([zero.verdict, /0\.00 instead of 1,250\.00/.test(zero.detail)], ['broke', true]);
  const cart = screen(['Cart 1'], ['Cart 0']);
  assert.equal(verdict(cart, screen(['Cart 0']), event('drop')), 'broke');
  assert.match(told(cart, screen(['Cart 2']), event('repeat')).detail, /from 1 to 2/);
  assert.equal(verdict(cart, screen(['Cart 1']), event('repeat')), 'survived');
});

test('what a program writes for itself is not a warning', () => {
  const healthy = screen(['Store', 'Cart', 'Total: $129.90']);
  for (const lines of [
    ['Store', 'Cart', 'Total: $NaN'],
    ['Store', 'undefined', 'Total: $129.90'],
    ['Store', 'Cart', '{"error":"simulated failure"}'],
    [
      'Unexpected Application Error!',
      "TypeError: Cannot read properties of undefined (reading 'map')",
      'Hey developer',
    ],
    ['502 Bad Gateway', 'nginx/1.25.3'],
    ['Something went wrong. Reload the page.'],
  ])
    assert.equal(verdict(healthy, screen(lines)), 'broke', lines[0]);
  assert.equal(
    verdict(healthy, screen(['Store', 'Something went wrong.', 'TypeError: x is not a function'])),
    'degraded',
  );
});

test('what the lab writes has no data of whoever was on the screen', () => {
  const client = ['Maria da Silva', 'ID 123.456.789-09', 'maria@customer.com'];
  assert.equal(
    told(screen(['Customers', ...client]), screen(['Customers'])).detail,
    'Gone from the screen with no warning: 3 lines of text.',
  );
  const secret = 'Xk9' + 'mQ2vLp7';
  assert.equal(
    mask(`GET https://api.x.com/customer?token=${secret} 401 in C:/Users/maria souza/store/src/Record.tsx`),
    'GET https://api.x.com/customer 401 in Record.tsx',
  );
  assert.equal(mask('Notice for maria@customer.com, ID 123.456.789-09'), 'Notice for <email>, ID <number>');
  assert.equal(mask('Order AUR-1001 for $129.90'), 'Order AUR-1001 for $129.90');
});

test('the console snippet does what the lab does, whatever the names contain', async () => {
  const run = (inject: Injection) => {
    const window = Object.assign(new EventTarget(), { fetch: async () => new Response('server') });
    runInNewContext(consoleSnippet(inject)!, { window, CustomEvent, Response, Promise, String, Object });
    return window as EventTarget & { fetch: (url: string) => Promise<Response> };
  };
  const name = "cart'); throw 1; ('\\\n\u2028";
  const heard = (how: 'drop' | 'repeat') => {
    const window = run({ type: 'event', name, how });
    let times = 0;
    window.addEventListener(name, () => times++);
    window.dispatchEvent(new CustomEvent(name));
    return times;
  };
  assert.deepEqual([heard('drop'), heard('repeat')], [0, 2]);
  const { fetch } = run({ ...network, reply: { status: 500, body: '{"error":"it\'s"}' } } as Injection);
  assert.equal(await (await fetch('http://x/api/orders')).text(), '{"error":"it\'s"}');
  assert.equal(await (await fetch('http://x/api/products')).text(), 'server');
});
