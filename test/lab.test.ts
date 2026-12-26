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
  const healthy = screen(['Loja', 'Pedido AUR-1001 confirmado'], ['Enviando pedido…']);
  assert.equal(verdict(healthy, screen([])), 'broke', 'blank page');
  assert.equal(
    verdict(healthy, screen(['Loja', 'Enviando pedido…'])),
    'broke',
    'a wait that never ends is not a message',
  );
  assert.equal(verdict(healthy, screen(['Loja', 'Não foi possível concluir. Tente de novo.'])), 'degraded');
  assert.equal(verdict(healthy, screen(['Loja', 'Pedido AUR-1001 confirmado', 'Sem conexão'])), 'survived');
  assert.equal(verdict(healthy, screen(['Loja'])), 'broke', 'part of the page vanished in silence');
  assert.equal(verdict(healthy, { ...healthy, whileWaiting: [] }), 'degraded');
  const waiting = (line: string) => told(healthy, { ...healthy, whileWaiting: ['Loja', line] }).detail;
  assert.match(waiting('Enviando pedido…'), /Durante a espera aparece "Enviando pedido…"/);
  assert.match(waiting('Finalizar pedido'), /nenhum texto avisa/);
  assert.match(told(healthy, screen(['Loja', 'Enviando pedido…'])).detail, /para em "Enviando pedido…"/);
});

test('a number only counts when it does not change by itself', () => {
  const healthy = screen(['Conta', 'Saldo: R$ 1.250,00', '10:31', 'Pedido 4821 confirmado']);
  const again = screen(['Conta', 'Saldo: R$ 1.250,00', '10:32', 'Pedido 4822 confirmado']);
  const same = screen(['Conta', 'Saldo: R$ 1.250,00', '10:33', 'Pedido 4823 confirmado']);
  assert.equal(verdict(healthy, same, network, again), 'survived');
  assert.equal(verdict(healthy, same, event('repeat'), again), 'survived');
  const zero = told(
    healthy,
    screen(['Conta', 'Saldo: R$ 0,00', '10:33', 'Pedido 4823 confirmado']),
    network,
    again,
  );
  assert.deepEqual([zero.verdict, /0,00 em vez de 1\.250,00/.test(zero.detail)], ['broke', true]);
  const cart = screen(['Carrinho 1'], ['Carrinho 0']);
  assert.equal(verdict(cart, screen(['Carrinho 0']), event('drop')), 'broke');
  assert.match(told(cart, screen(['Carrinho 2']), event('repeat')).detail, /de 1 para 2/);
  assert.equal(verdict(cart, screen(['Carrinho 1']), event('repeat')), 'survived');
});

test('what a program writes for itself is not a warning', () => {
  const healthy = screen(['Loja', 'Carrinho', 'Total: R$ 129,90']);
  for (const lines of [
    ['Loja', 'Carrinho', 'Total: R$ NaN'],
    ['Loja', 'undefined', 'Total: R$ 129,90'],
    ['Loja', 'Carrinho', '{"error":"falha simulada"}'],
    [
      'Unexpected Application Error!',
      "TypeError: Cannot read properties of undefined (reading 'map')",
      'Hey developer',
    ],
    ['502 Bad Gateway', 'nginx/1.25.3'],
    ['Algo deu errado. Recarregue a página.'],
  ])
    assert.equal(verdict(healthy, screen(lines)), 'broke', lines[0]);
  assert.equal(
    verdict(healthy, screen(['Loja', 'Algo deu errado.', 'TypeError: x is not a function'])),
    'degraded',
  );
});

test('what the lab writes has no data of whoever was on the screen', () => {
  const client = ['Maria da Silva', 'CPF 123.456.789-09', 'maria@cliente.com.br'];
  assert.equal(
    told(screen(['Clientes', ...client]), screen(['Clientes'])).detail,
    'Some da tela, sem aviso: 3 linhas de texto.',
  );
  const secret = 'Xk9' + 'mQ2vLp7';
  assert.equal(
    mask(`GET https://api.x.com/cliente?token=${secret} 401 em C:/Users/maria souza/loja/src/Ficha.tsx`),
    'GET https://api.x.com/cliente 401 em Ficha.tsx',
  );
  assert.equal(
    mask('Aviso para maria@cliente.com.br, CPF 123.456.789-09'),
    'Aviso para <e-mail>, CPF <número>',
  );
  assert.equal(mask('Pedido AUR-1001 de R$ 129,90'), 'Pedido AUR-1001 de R$ 129,90');
});

test('the console snippet does what the lab does, whatever the names contain', async () => {
  const run = (inject: Injection) => {
    const window = Object.assign(new EventTarget(), { fetch: async () => new Response('servidor') });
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
  const { fetch } = run({ ...network, reply: { status: 500, body: '{"erro":"it\'s"}' } } as Injection);
  assert.equal(await (await fetch('http://x/api/orders')).text(), '{"erro":"it\'s"}');
  assert.equal(await (await fetch('http://x/api/products')).text(), 'servidor');
});
