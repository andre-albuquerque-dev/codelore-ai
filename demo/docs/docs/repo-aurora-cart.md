---
id: repo-aurora-cart
section: repos
title: Carrinho
summary: Onde o cliente junta os produtos, vê o total e finaliza o pedido.
audience:
  - dev
  - qa
author: agent
written: 9c20e655cb15
review:
  runtime: assistente
  rounds: 0
  claims:
    supported: 50
    partial: 0
basis:
  aurora-cart/source/src/components/Cart.tsx#L26-L46: f6a330e0c153
  aurora-cart/source/src/components/Badge.tsx#L4-L7: e5452e2d9521
  aurora-shell/remote/cart: e6ac7420182b
  aurora-catalog/publish/cart:add: 4859db768044
  aurora-cart/call/POST_/api/orders: 20ad2d253af6
  aurora-cart/dependency/@aurora/ui: ce40b1fb381b
  aurora-cart/source/src/components/Cart.tsx#L12-L24: e35685fc9bf2
  aurora-cart/source/src/api/orders.ts#L10-L17: 5371f81b7545
  aurora-cart/source/src/store/items.ts#L7-L19: 0b68f29658b1
  aurora-cart/source/src/store/cartStore.ts#L5-L31: 8e83fac37153
  aurora-cart/command/start: 51428a872890
  aurora-cart/runtime/node: 26b5b6271a3a
  aurora-cart/port/3002: ece22c6d3b9d
  aurora-cart/env/API_URL: 80fa8b8d12e6
  aurora-cart/source/rspack.config.mjs#L23-L25: 5cfd5e1b828c
  aurora-cart/source/src/events.ts#L5-L9: 4fc3bbf07167
  aurora-catalog/source/src/events/addToCart.ts#L3-L5: 8d9279b6de29
  aurora-cart/source/src/store/items.ts#L9-L9: 25ff23ee671e
  aurora-cart/source/src/api/orders.ts#L14-L14: fa2c945f5098
  aurora-api/endpoint/POST_/api/orders: 25587b09fc00
  aurora-cart/source/src/components/Cart.tsx#L14-L15: a4ca2ce624bf
  aurora-api/source/src/routes/orders.ts#L14-L14: 603f29ec440b
  aurora-shell/import/cart/Cart: 95bf9643ab7e
  aurora-shell/import/cart/Badge: dee08d2ad62c
  aurora-cart/source/src/api/orders.ts#L11-L16: 896d10adf87c
  aurora-cart/source/src/components/Cart.tsx#L12-L18: bf4543c7cf60
  recipe:error:POST /api/orders: fe2bd93832ff
  recipe:invalid:POST /api/orders: be98789c5e86
  aurora-cart/source/src/store/cartStore.ts#L7-L9: 1fb56c909077
  aurora-cart/source/src/components/Badge.tsx#L4-L6: 6f776aa1c144
  aurora-shell/source/src/components/Header.tsx#L23-L28: 1a6bce760329
  recipe:invalid:aurora.cart: be9efae3b3df
  recipe:down:module:cart: 879a3dc27fe2
  aurora-shell/source/src/pages/CartPage.tsx#L8-L12: 39da69ee595b
  aurora-cart/source/src/store/cartStore.ts#L11-L16: b41de63d0047
  aurora-cart/source/src/store/items.ts#L7-L10: 6044babbe277
  aurora-cart/source/src/components/Cart.tsx#L30-L34: 7968515aa125
  aurora-api/source/src/orderTotal.ts#L8-L12: 85d3fc49bb19
  recipe:duplicate:cart:add: 01bfde6c72f6
  aurora-cart/source/src/store/cartStore.ts#L29-L31: 337fb532a5ac
  aurora-cart/expose/./LegacySummary: f6abb18722ee
  aurora-cart/publish/cart:cleared: 7d6b0dc5e288
  aurora-cart/test/src/store/cartStore.test.ts: 9f25919fcc52
  aurora-cart/test/src/store/items.test.ts: 81edadf07c00
  aurora-cart/command/test: 177d987bfea4
  aurora-cart/doc/README.md: 241ab6aab491
  analise/046d1e847b1b: "API POST /api/orders: de aurora-cart para aurora-api. Não aparece em nenhum teste."
  analise/19eb6d501d9f: "Problema: aurora-cart e aurora-account usam a mesma porta 3002. Os dois não sobem juntos na mesma máquina, e a mensagem de erro não diz qual é o outro. Correção sugerida: Reserve uma porta para cada repositório e registre a tabela na documentação."
  analise/5761c65d40cc: "Problema: aurora-cart avisa cart:cleared, mas ninguém escuta. Ou o aviso perdeu a utilidade, ou a tela que deveria reagir a ele deixou de reagir. Correção sugerida: Descubra quem deveria escutar. Se ninguém precisar, remova a publicação."
  analise/ce2b83d9d476: "Problema: cart/LegacySummary é publicado, mas ninguém usa. Código publicado sem consumidor continua sendo construído, enviado e mantido. Correção sugerida: Confirme com o time se ele ainda é necessário. Se não for, retire da configuração."
  analise/28710871001b: Nenhuma esteira foi encontrada no repositório, nem de teste nem de publicação.
  analise/c0a9555f7f87: O repositório não informa um responsável.
---

Este repositório entrega a tela do carrinho, o contador do topo e o envio do pedido. [[aurora-cart/source/src/components/Cart.tsx#L26-L46]] [[aurora-cart/source/src/components/Badge.tsx#L4-L7]]

Quem carrega essas telas é o `aurora-shell`, e os produtos chegam por um aviso do `aurora-catalog`. O carrinho envia o pedido ao `aurora-api` e usa componentes do `aurora-ui`. [[aurora-shell/remote/cart]] [[aurora-catalog/publish/cart:add]] [[aurora-cart/call/POST_/api/orders]] [[aurora-cart/dependency/@aurora/ui]]

## Onde fica cada coisa

- **Mudar a tela, o "Finalizar pedido" ou a confirmação:** `src/components/Cart.tsx`. [[aurora-cart/source/src/components/Cart.tsx#L12-L24]]
- **Mudar o que vai para a API:** `src/api/orders.ts`. [[aurora-cart/source/src/api/orders.ts#L10-L17]]
- **Mudar como um produto entra, a quantidade ou o total:** `src/store/items.ts`. [[aurora-cart/source/src/store/items.ts#L7-L19]]
- **Mudar o que fica guardado no navegador:** `src/store/cartStore.ts`, na chave `aurora.cart`. [[aurora-cart/source/src/store/cartStore.ts#L5-L31]]
- **Mudar o contador do topo:** `src/components/Badge.tsx`. [[aurora-cart/source/src/components/Badge.tsx#L4-L7]]

## Comandos

{{commands aurora-cart}}

É preciso Node 20 ou mais novo. O `npm start` usa a porta 3002, onde o `aurora-shell` procura o carrinho. [[aurora-cart/command/start]] [[aurora-cart/runtime/node]] [[aurora-cart/port/3002]] [[aurora-shell/remote/cart]]

O `aurora-account` também usa a porta 3002, então os dois não sobem juntos na mesma máquina. [[aurora-cart/port/3002]]

## O que configurar

{{env aurora-cart}}

`API_URL` não está documentada no repositório. Sem ela, o pedido vai para `http://localhost:4000`. [[aurora-cart/env/API_URL]] O valor é fixado durante o build. [[aurora-cart/source/rspack.config.mjs#L23-L25]]

## Contratos com outros repositórios

{{contracts aurora-cart}}

- **Receber `cart:add`:** o carrinho espera `id`, `name` e `price`. O `aurora-catalog` é quem envia, e mudar um nome de um lado só grava item com dado faltando. [[aurora-cart/source/src/events.ts#L5-L9]] [[aurora-catalog/source/src/events/addToCart.ts#L3-L5]] [[aurora-cart/source/src/store/items.ts#L9-L9]]
- **Enviar o pedido:** o corpo leva `items`, cada um com `id` e `quantity`. A API recusa um pedido sem itens. [[aurora-cart/source/src/api/orders.ts#L14-L14]] [[aurora-api/endpoint/POST_/api/orders]]
- **Ler a resposta:** a tela precisa do campo `code` em texto. Se a API mudar esse campo, a confirmação não aparece. [[aurora-cart/source/src/components/Cart.tsx#L14-L15]] [[aurora-api/source/src/routes/orders.ts#L14-L14]]
- **Módulos `./Cart` e `./Badge`:** a casca os pede por esses nomes. [[aurora-shell/import/cart/Cart]] [[aurora-shell/import/cart/Badge]]

## Antes de mudar

**Um pedido que falha trava a tela.** O código não confere o status da resposta e não trata o erro. [[aurora-cart/source/src/api/orders.ts#L11-L16]] [[aurora-cart/source/src/components/Cart.tsx#L12-L18]] No laboratório, com [erro 500](recipe:error%3APOST%20%2Fapi%2Forders) a tela parou em "Enviando pedido…", sem mensagem. O mesmo ocorreu com [resposta em outro formato](recipe:invalid%3APOST%20%2Fapi%2Forders).

**Um valor corrompido em `aurora.cart` apaga a loja.** A leitura não tem proteção. [[aurora-cart/source/src/store/cartStore.ts#L7-L9]] O contador do topo lê esse valor e fica fora da proteção contra falha da casca. [[aurora-cart/source/src/components/Badge.tsx#L4-L6]] [[aurora-shell/source/src/components/Header.tsx#L23-L28]] No laboratório, o [conteúdo corrompido](recipe:invalid%3Aaurora.cart) deixou a página em branco.

**Carrinho fora do ar também derruba a página.** No laboratório, a página inicial ficou em branco com o [módulo fora do ar](recipe:down%3Amodule%3Acart). A tela do carrinho tem um aviso próprio para essa falha [[aurora-shell/source/src/pages/CartPage.tsx#L8-L12]], mas o contador do cabeçalho não tem. [[aurora-shell/import/cart/Badge]]

**O navegador é lido uma vez só.** Depois da primeira leitura, os itens ficam na memória. Se você editar `aurora.cart` à mão para testar, recarregue a página. [[aurora-cart/source/src/store/cartStore.ts#L11-L16]]

**O preço na tela é o do momento em que o item entrou.** Repetir o produto só aumenta a quantidade. A API calcula o total do pedido com os preços dela. [[aurora-cart/source/src/store/items.ts#L7-L10]] [[aurora-cart/source/src/components/Cart.tsx#L30-L34]] [[aurora-api/source/src/orderTotal.ts#L8-L12]]

**Cada aviso conta.** Um `cart:add` repetido soma outra unidade, como se vê ao [duplicar o evento](recipe:duplicate%3Acart%3Aadd). [[aurora-cart/source/src/store/cartStore.ts#L29-L31]]

**Há sobras no contrato.** O módulo `./LegacySummary` é publicado, mas ninguém usa. O evento `cart:cleared` é disparado, mas ninguém escuta. Confirme com o time antes de remover. [[aurora-cart/expose/./LegacySummary]] [[aurora-cart/publish/cart:cleared]]

## Testes que já existem

{{tests aurora-cart}}

Estão protegidos o registro do produto anunciado e a soma da quantidade de um produto repetido. [[aurora-cart/test/src/store/cartStore.test.ts]] [[aurora-cart/test/src/store/items.test.ts]]

Os casos listados não cobrem o envio do pedido, a falha da API nem a leitura de um valor corrompido. [[aurora-cart/test/src/store/cartStore.test.ts]] [[aurora-cart/test/src/store/items.test.ts]]

## Como uma mudança é publicada

Nenhuma esteira de publicação foi encontrada no repositório. Rode `npm test` antes de entregar. [[aurora-cart/command/test]]

## Quem responde por ele

O repositório não informa um responsável, e o `README.md` não explica nem para que ele serve. [[aurora-cart/doc/README.md]]

## Documentos do próprio repositório

{{documents aurora-cart}}

## Pontos de atenção

{{findings aurora-cart}}

## O que só uma pessoa pode responder

{{questions aurora-cart}}

Dê prioridade a essas respostas.
