---
id: quando-algo-falha
section: operation
title: Quando algo falha
summary: Para cada sintoma na tela, as causas possíveis, como confirmar cada uma e onde corrigir.
audience:
  - dev
  - qa
author: agent
written: 8d2b940aec61
review:
  runtime: assistente
  rounds: 0
  claims:
    supported: 33
    partial: 0
basis:
  aurora-shell/import/cart/Badge: dee08d2ad62c
  aurora-shell/remote/cart: e6ac7420182b
  recipe:down:module:cart: 879a3dc27fe2
  recipe:missing:module:cart: 42c5ac0e28ab
  aurora-cart/storage/read_aurora.cart: dc5b13b2021f
  recipe:invalid:aurora.cart: be9efae3b3df
  aurora-cart/call/POST_/api/orders: 20ad2d253af6
  recipe:error:POST /api/orders: fe2bd93832ff
  recipe:expired:POST /api/orders: 3ef97d6d480d
  recipe:invalid:POST /api/orders: be98789c5e86
  aurora-api/endpoint/POST_/api/orders: 25587b09fc00
  aurora-cart/subscribe/cart:add: c73c7491e528
  recipe:missing:cart:add: 4e9a95ce4977
  aurora-catalog/publish/cart:add: 4859db768044
  recipe:duplicate:cart:add: 01bfde6c72f6
  analise/77301c5f2c1a: "Problema: Se cart/Badge não carregar, a tela inteira do aurora-shell pode cair. Nenhum error boundary cobre todos os lugares que usam esse módulo. Suspense só cobre a espera, não a falha. Correção sugerida: Envolva o módulo em um error boundary com uma mensagem de reserva, como nas demais telas protegidas."
  analise/17eeb3e49680: "Problema: Um valor corrompido em aurora.cart derruba o aurora-cart. O texto guardado no navegador vai direto para JSON.parse, sem proteção. Basta uma gravação interrompida ou de uma versão antiga. Correção sugerida: Coloque a leitura em um try/catch e recomece com um valor vazio quando ela falhar."
  analise/2ae884b72195: 'Defeito `recipe:error%3APOST%20%2Fapi%2Forders`: POST /api/orders responde erro 500. Visto no laboratório em /carrinho: A tela para em "Enviando pedido…", sem nenhuma mensagem de erro. Esperado: Fica claro que a ação não foi concluída. O que a pessoa digitou ou escolheu não se perde. O botão volta a funcionar.'
  analise/f9fc0aab1c4d: 'Defeito `recipe:expired%3APOST%20%2Fapi%2Forders`: Sessão expira durante POST /api/orders. Visto no laboratório em /carrinho: A tela para em "Enviando pedido…", sem nenhuma mensagem de erro. Esperado: A tela pede para entrar de novo. Depois do login, a pessoa volta ao mesmo ponto. Não há repetição infinita de chamadas.'
  analise/6db666625c17: 'Defeito `recipe:slow%3APOST%20%2Fapi%2Forders`: POST /api/orders demora 5 segundos. Visto no laboratório em /carrinho: Chega ao fim. Durante a espera aparece "Enviando pedido…". Esperado: O botão fica desabilitado enquanto envia. Um segundo clique não cria outro registro.'
  analise/5e1217d4a389: 'Defeito `recipe:invalid%3APOST%20%2Fapi%2Forders`: POST /api/orders responde num formato diferente. Visto no laboratório em /carrinho: A tela para em "Enviando pedido…", sem nenhuma mensagem de erro. Esperado: A tela trata a resposta como falha. Não aparece "undefined", "NaN" nem um valor vazio como se fosse real.'
  analise/fa4907f15671: "Problema: Ninguém trata a falha de POST /api/orders no aurora-cart. Se a API falhar, a pessoa não sabe se a ação foi concluída e pode repeti-la. Correção sugerida: Trate o erro perto da chamada ou em quem a usa, com uma mensagem e uma forma de tentar de novo."
  analise/5005af495b59: "Defeito `recipe:duplicate%3Acart%3Aadd`: cart:add chega duas vezes. Visto no laboratório em /: A repetição mudou o resultado: um número foi de 1 para 2. Esperado: O resultado é o mesmo de um aviso só."
---

Procure abaixo o que você vê na tela. Em cada caso, confirme a causa antes de mudar o código.

## A página inteira fica em branco

**O carrinho não carregou.** O contador do cabeçalho vem do módulo `cart/Badge`, carregado sem proteção contra falha. [[aurora-shell/import/cart/Badge]] Na aba de rede, veja se `http://localhost:3002/remoteEntry.js` falhou. [[aurora-shell/remote/cart]] [Simular para confirmar](recipe:down%3Amodule%3Acart)

**O carrinho foi publicado de novo com a tela aberta.** O sintoma é o mesmo. O que diferencia este caso é uma publicação do `cart` enquanto a aba já estava aberta. [[aurora-shell/import/cart/Badge]] [Simular para confirmar](recipe:missing%3Amodule%3Acart)

A correção dos dois casos fica no `aurora-shell`: envolver o contador em um error boundary, que mostra uma mensagem de reserva no lugar dele. [[aurora-shell/import/cart/Badge]]

**O conteúdo guardado do carrinho está corrompido.** Olhe a chave `aurora.cart` no armazenamento local do navegador e veja se o texto é um JSON válido. O carrinho lê esse valor sem proteção. [[aurora-cart/storage/read_aurora.cart]] [Simular para confirmar](recipe:invalid%3Aaurora.cart)

A correção fica no `aurora-cart`: tratar a falha da leitura e recomeçar com o carrinho vazio. [[aurora-cart/storage/read_aurora.cart]]

## A tela parou em "Enviando pedido…" e nada acontece

A tela fica em "Enviando pedido…", sem mensagem de erro. Abra a aba de rede e veja a resposta de `POST /api/orders`. O carrinho não trata a falha dessa chamada. [[aurora-cart/call/POST_/api/orders]]

- **A API respondeu erro 500.** A aba de rede mostra o status. [[aurora-cart/call/POST_/api/orders]] [Simular para confirmar](recipe:error%3APOST%20%2Fapi%2Forders)
- **A sessão expirou durante o envio.** Confira se a sessão da pessoa ainda era válida no momento do pedido. [[aurora-cart/call/POST_/api/orders]] [Simular para confirmar](recipe:expired%3APOST%20%2Fapi%2Forders)
- **A resposta veio num formato diferente.** Compare o corpo da resposta com o que o carrinho espera. [[aurora-cart/call/POST_/api/orders]] [Simular para confirmar](recipe:invalid%3APOST%20%2Fapi%2Forders)

O código da API também recusa um pedido sem itens, com status 400. O laboratório não testou esse caso. [[aurora-api/endpoint/POST_/api/orders]]

A correção da tela fica no `aurora-cart`: mostrar uma mensagem e uma forma de tentar de novo. Sem isso, a pessoa não sabe se o pedido foi feito e pode repeti-lo. [[aurora-cart/call/POST_/api/orders]]

## Adicionei um produto e o contador continua em "Carrinho 0"

A causa que o laboratório reproduziu é o carrinho não receber o aviso `cart:add`. Nenhuma mensagem de erro aparece. [[aurora-cart/subscribe/cart:add]] [Simular para confirmar](recipe:missing%3Acart%3Aadd)

Para confirmar, registre no console um ouvinte para `cart:add` e adicione o produto de novo. O catálogo envia esse aviso no `window`. [[aurora-catalog/publish/cart:add]]

Se o aviso não aparecer, comece pelo `aurora-catalog`, que o envia. Se aparecer, comece pelo `aurora-cart`, que o recebe. [[aurora-catalog/publish/cart:add]] [[aurora-cart/subscribe/cart:add]]

## Adicionei um produto e o contador subiu duas vezes

Depois do primeiro produto, o contador deveria mostrar "Carrinho 1" e mostra "Carrinho 2". No laboratório, isso aconteceu quando `cart:add` chegou duas vezes. [[aurora-cart/subscribe/cart:add]] [Simular para confirmar](recipe:duplicate%3Acart%3Aadd)

Com um ouvinte no console, conte quantos avisos saem a cada clique. Dois avisos apontam para o `aurora-catalog`, que os envia. [[aurora-catalog/publish/cart:add]]

Um aviso só com contagem dobrada aponta para o `aurora-cart`, que soma cada aviso recebido. [[aurora-cart/subscribe/cart:add]]

## Quem chamar

{{repos}}
