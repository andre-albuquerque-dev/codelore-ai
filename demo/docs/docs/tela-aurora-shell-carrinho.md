---
id: tela-aurora-shell-carrinho
section: features
title: Carrinho
summary: O que a pessoa faz no carrinho, as regras do pedido, o que falha sem aviso e como testar.
audience:
  - dev
  - qa
author: agent
written: 75cf1d15f441
review:
  runtime: assistente
  rounds: 2
  claims:
    supported: 59
    partial: 0
read:
  e84eee743967: 2026-12-14-planning-da-sprint-12.md
  dcd36426ec6b: 2026-12-14-planning-da-sprint-12.md
  db00b7079e3e: 2026-12-14-planning-da-sprint-12.md
  de49feb85224: 2026-12-14-planning-da-sprint-12.md
  0d3b52b0f075: 2026-12-14-planning-da-sprint-12.md
  7a6c67ae7f39: 2026-12-14-planning-da-sprint-12.md
  d5e542e5a86b: 2026-12-14-planning-da-sprint-12.md
  60f1ce76b8bf: 2026-12-14-planning-da-sprint-12.md
  77d267ce07bf: 2026-12-14-planning-da-sprint-12.md
  f819bbcd4e48: 2026-12-14-planning-da-sprint-12.md
  7588f2447dbf: 2026-12-14-planning-da-sprint-12.md
  efa6e2ddb597: 2026-08-17-casos-de-teste-do-carrinho.md
basis:
  aurora-cart/source/src/components/Cart.tsx#L27-L45: 641e6c6112dc
  aurora-shell/source/src/components/Header.tsx#L23-L28: 1a6bce760329
  aurora-cart/source/src/components/Cart.tsx#L20-L22: 2affef436579
  aurora-shell/source/src/pages/CartPage.tsx#L6-L13: 1fbd79f9b9bf
  aurora-cart/source/src/components/Cart.tsx#L20-L24: eaeffc0b7d65
  aurora-cart/source/src/components/Cart.tsx#L29-L38: 05df04320eb1
  aurora-cart/source/src/components/Cart.tsx#L39-L44: 5c823b2f9e86
  aurora-cart/source/src/components/Cart.tsx#L12-L22: 3cf573c72132
  recipe:error:POST /api/orders: fe2bd93832ff
  aurora-cart/source/src/store/items.ts#L7-L11: 15235eb23483
  aurora-cart/source/src/store/items.ts#L17-L19: ae83e83866da
  aurora-cart/call/POST_/api/orders: 20ad2d253af6
  aurora-api/source/src/orderTotal.ts#L8-L13: ea8f483c8a04
  aurora-api/source/src/routes/orders.ts#L9-L12: d75fdd26c613
  aurora-api/source/src/routes/orders.ts#L6-L14: 3b8e3fd6e0e0
  aurora-cart/source/src/components/Cart.tsx#L15: c845576016be
  aurora-cart/storage/write_aurora.cart: 71dae61e289e
  aurora-cart/source/src/store/cartStore.ts#L11-L16: b41de63d0047
  aurora-cart/source/src/components/Cart.tsx#L12-L18: bf4543c7cf60
  aurora-cart/source/src/components/Cart.tsx#L42-L44: bdaa543cb008
  aurora-cart/source/src/store/cartStore.ts#L24-L27: 0f9da94080b0
  aurora-cart/source/src/api/orders.ts#L11-L16: 896d10adf87c
  aurora-cart/source/src/components/Cart.tsx#L14-L15: a4ca2ce624bf
  recipe:invalid:POST /api/orders: be98789c5e86
  aurora-shell/source/src/components/Header.tsx#L6: 709b3005225e
  aurora-shell/source/src/components/Header.tsx#L25-L27: 01269c05411d
  aurora-shell/source/src/App.tsx#L22-L33: e65d6f7bf194
  aurora-cart/source/rspack.config.mjs#L29-L33: 531a7c5f91f1
  aurora-cart/testid/cart-empty: f72923b7b7ea
  aurora-cart/source/src/store/cartStore.ts#L7-L20: 25a404cbad1d
  aurora-cart/source/src/store/cartStore.ts#L11-L40: 18f9f899b55d
  acervo/source/2026-08-17-casos-de-teste-do-carrinho.md#L16: 7084431dbbb0
  aurora-cart/source/src/components/Cart.tsx#L24: 7f7ac2f72d5b
  aurora-cart/source/src/components/Cart.tsx#L8-L24: 3fcf87d87b91
  acervo/source/2026-12-14-planning-da-sprint-12.md#L33-L54: fb512ca916ea
  acervo/source/2026-12-14-planning-da-sprint-12.md#L63-L86: 6abbc5f3e6c5
  acervo/source/2026-12-14-planning-da-sprint-12.md#L88-L90: e1c8ef8f2381
  acervo/source/2026-12-14-planning-da-sprint-12.md#L132-L134: f9f3511587b2
  aurora-cart/source/src/components/Cart.tsx#L29-L45: 25f0c8be1bbe
  acervo/source/2026-12-14-planning-da-sprint-12.md#L128-L132: 0faed2ccf5b0
  recipe:down:module:cart: 879a3dc27fe2
  acervo/source/2026-12-14-planning-da-sprint-12.md#L138-L144: 5d69cfd1c7e4
  aurora-shell/import/cart/Badge: dee08d2ad62c
  recipe:invalid:aurora.cart: be9efae3b3df
  analise/fa4907f15671: "Problema: Ninguém trata a falha de POST /api/orders no aurora-cart. Se a API falhar, a pessoa não sabe se a ação foi concluída e pode repeti-la. Correção sugerida: Trate o erro perto da chamada ou em quem a usa, com uma mensagem e uma forma de tentar de novo."
  analise/e605564a369c: aurora.cart fica em localStorage, que continua no navegador depois de fechar a aba ou o próprio navegador.
  analise/b37b4d327b17: "Gravidade 1: a página inteira fica em branco. cart fora do ar; cart publicado de novo com a tela aberta; aurora.cart guardado com conteúdo corrompido."
---

Aqui a pessoa confere os itens escolhidos, vê o total e finaliza o pedido ou esvazia o carrinho. [[aurora-cart/source/src/components/Cart.tsx#L27-L45]] Ela chega pelo link "Carrinho", no cabeçalho da loja. [[aurora-shell/source/src/components/Header.tsx#L23-L28]] Depois do pedido, a confirmação aparece no lugar da lista. [[aurora-cart/source/src/components/Cart.tsx#L20-L22]]

## O que acontece

Enquanto o carrinho carrega, a pessoa vê "Carregando…". O código também prevê o aviso "O carrinho está indisponível no momento." para quando essa parte falha. [[aurora-shell/source/src/pages/CartPage.tsx#L6-L13]]

Sem itens e sem um pedido recém-confirmado, aparece só "Seu carrinho está vazio.". [[aurora-cart/source/src/components/Cart.tsx#L20-L24]] Com itens, cada linha mostra quantidade, nome e valor da linha, e abaixo vem o total. [[aurora-cart/source/src/components/Cart.tsx#L29-L38]]

Ao finalizar, o botão passa a dizer "Enviando pedido…" e os dois botões ficam desativados. [[aurora-cart/source/src/components/Cart.tsx#L39-L44]] Quando a resposta traz o código do pedido, o carrinho é esvaziado e a pessoa lê "Pedido (código) confirmado. Obrigado!". [[aurora-cart/source/src/components/Cart.tsx#L12-L22]]

Hoje, se o envio responde com erro 500, a tela para em "Enviando pedido…" e nada avisa. A pessoa não sabe se o pedido foi feito. [Simular](recipe:error%3APOST%20%2Fapi%2Forders)

## Regras

- Adicionar um produto que já está no carrinho soma 1 à quantidade. Um produto novo entra com quantidade 1. [[aurora-cart/source/src/store/items.ts#L7-L11]]
- O total da tela é a soma de preço vezes quantidade, com os preços guardados junto de cada item. [[aurora-cart/source/src/store/items.ts#L17-L19]]
- O pedido envia só o identificador e a quantidade de cada item. Nenhum dado de sessão vai nos cabeçalhos definidos pela chamada. [[aurora-cart/call/POST_/api/orders]]
- A API recalcula o total com os preços dela, e um identificador que ela não conhece conta como zero. [[aurora-api/source/src/orderTotal.ts#L8-L13]] A tela de confirmação não mostra esse total. [[aurora-cart/source/src/components/Cart.tsx#L20-L22]]
- A API recusa um pedido sem itens com o status 400. [[aurora-api/source/src/routes/orders.ts#L9-L12]]
- O código do pedido começa com `AUR-` e segue uma contagem que parte de 1000 e fica na memória da API. [[aurora-api/source/src/routes/orders.ts#L6-L14]] A tela o mostra em maiúsculas. [[aurora-cart/source/src/components/Cart.tsx#L15]]
- Os itens ficam guardados no navegador, na chave `aurora.cart`, e continuam lá depois de recarregar. [[aurora-cart/storage/write_aurora.cart]] A leitura acontece uma vez por carregamento da página. [[aurora-cart/source/src/store/cartStore.ts#L11-L16]]
- Ao finalizar um pedido, o esvaziamento só acontece depois que a resposta traz um código. [[aurora-cart/source/src/components/Cart.tsx#L12-L18]] Já o botão "Esvaziar" esvazia o carrinho sem chamar a API. [[aurora-cart/source/src/components/Cart.tsx#L42-L44]] [[aurora-cart/source/src/store/cartStore.ts#L24-L27]]

## O caminho por dentro

O bloco abaixo segue a tela desde o carregamento até o pedido. No envio, não há tratamento de falha entre a resposta e a confirmação. [[aurora-cart/source/src/components/Cart.tsx#L12-L18]] A chamada também não confere o status antes de ler a resposta. [[aurora-cart/source/src/api/orders.ts#L11-L16]]

{{journey aurora-shell:/carrinho}}

## Contratos no caminho

Cuidado ao mudar a resposta de `POST /api/orders`. A tela lê o campo `code` da resposta. [[aurora-cart/source/src/components/Cart.tsx#L14-L15]] Num formato diferente, ela fica presa no envio sem mensagem. [Simular](recipe:invalid%3APOST%20%2Fapi%2Forders)

O cabeçalho também importa `cart/Badge`, do aurora-cart. [[aurora-shell/source/src/components/Header.tsx#L6]] Ali há um `Suspense` para a espera, sem um `RemoteBoundary` em volta para a falha. [[aurora-shell/source/src/components/Header.tsx#L25-L27]] [[aurora-shell/source/src/App.tsx#L22-L33]] Ao mexer no que o aurora-cart publica, teste o cabeçalho junto com a tela. [[aurora-cart/source/rspack.config.mjs#L29-L33]]

{{contracts journey:aurora-shell:/carrinho}}

## O que testar

| Faça | O que aparece hoje |
| --- | --- |
| Abra o carrinho sem nenhum item | "Seu carrinho está vazio." [[aurora-cart/testid/cart-empty]] |
| Adicione o mesmo produto duas vezes | Uma linha com quantidade 2 [[aurora-cart/source/src/store/items.ts#L7-L11]] |
| Adicione dois produtos diferentes | Duas linhas e o total igual à soma delas [[aurora-cart/source/src/components/Cart.tsx#L29-L38]] |
| Recarregue a página com itens no carrinho | Os itens continuam [[aurora-cart/source/src/store/cartStore.ts#L7-L20]] |
| Com duas abas abertas, adicione um item em uma | A outra só mostra o item depois de recarregar [[aurora-cart/source/src/store/cartStore.ts#L11-L40]], comportamento aceito pelo produto em agosto de 2026 [[acervo/source/2026-08-17-casos-de-teste-do-carrinho.md#L16]] |
| Clique em "Esvaziar" | O aviso de carrinho vazio [[aurora-cart/source/src/components/Cart.tsx#L42-L44]] [[aurora-cart/source/src/store/cartStore.ts#L24-L27]] [[aurora-cart/source/src/components/Cart.tsx#L24]] |
| Finalize um pedido com a API no ar | Confirmação com o código em maiúsculas [[aurora-cart/source/src/components/Cart.tsx#L12-L22]] |
| Saia da tela depois da confirmação e volte | Carrinho vazio, sem o código do pedido [[aurora-cart/source/src/components/Cart.tsx#L8-L24]] |
| Recarregue enquanto o botão diz "Enviando pedido…" | Os itens ainda no carrinho; confira na API se o pedido já foi criado [[aurora-cart/source/src/components/Cart.tsx#L12-L18]] |

## Como localizar os elementos em um teste

{{testids journey:aurora-shell:/carrinho}}

## O que foi combinado

- Na planning de 14/12/2026, o time decidiu avisar quando o envio falhar, sem repetir sozinho, para não criar dois pedidos. A mensagem escolhida foi "Não conseguimos enviar seu pedido. Seus itens continuam no carrinho.", com o botão "Tentar de novo" embaixo. A espera antes do aviso ficou em dez segundos. [[acervo/source/2026-12-14-planning-da-sprint-12.md#L33-L54]] O código ainda não trata essa falha. [[aurora-cart/source/src/components/Cart.tsx#L12-L18]]
- O time decidiu pôr um botão "Remover" em cada linha, sem confirmação e sem "Desfazer" por enquanto, e deixou a mudança de quantidade para a próxima sprint. [[acervo/source/2026-12-14-planning-da-sprint-12.md#L63-L86]] Tirar o último item deve mostrar o aviso de carrinho vazio. [[acervo/source/2026-12-14-planning-da-sprint-12.md#L88-L90]] Tirar um item deve atualizar o total e o contador na hora. [[acervo/source/2026-12-14-planning-da-sprint-12.md#L132-L134]] O código ainda não tem esse botão. [[aurora-cart/source/src/components/Cart.tsx#L29-L45]]
- O time aceitou um critério para o carrinho fora do ar: a loja abre, o cabeçalho aparece sem o número e a vitrine funciona. [[acervo/source/2026-12-14-planning-da-sprint-12.md#L128-L132]] Hoje a página fica em branco. [Simular](recipe:down%3Amodule%3Acart)
- O time deixou em aberto o que fazer quando o preço muda com o item no carrinho: avisar o cliente ou segurar o preço antigo. A decisão ficou para o refinamento, após consulta ao jurídico. [[acervo/source/2026-12-14-planning-da-sprint-12.md#L138-L144]]

## Defeitos para simular

O pior resultado é a página inteira em branco: a pessoa perde também o cabeçalho e o resto da loja. Isso aconteceu na página inicial com o carrinho fora do ar. [Simular](recipe:down%3Amodule%3Acart) O contador do cabeçalho vem do carrinho e não tem proteção contra essa falha. [[aurora-shell/import/cart/Badge]]

Um conteúdo corrompido em `aurora.cart` também deixa a página em branco. [Simular](recipe:invalid%3Aaurora.cart)

{{recipes journey:aurora-shell:/carrinho}}

## Pontos de atenção

{{findings journey:aurora-shell:/carrinho}}
