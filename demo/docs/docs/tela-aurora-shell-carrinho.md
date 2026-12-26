---
id: tela-aurora-shell-carrinho
section: features
title: Carrinho
summary: O que a pessoa faz no carrinho, as regras do pedido, o que falha sem aviso e como testar.
audience:
  - dev
  - qa
author: agent
written: efbe81df3b8c
review:
  runtime: assistente
  rounds: 0
  claims:
    supported: 60
    partial: 0
basis:
  aurora-cart/source/src/components/Cart.tsx#L27-L45: 641e6c6112dc
  aurora-shell/source/src/components/Header.tsx#L23-L28: 1a6bce760329
  aurora-cart/source/src/components/Cart.tsx#L20-L22: 2affef436579
  aurora-shell/import/cart/Cart: 95bf9643ab7e
  aurora-cart/call/POST_/api/orders: 20ad2d253af6
  aurora-shell/source/src/pages/CartPage.tsx#L6-L13: 1fbd79f9b9bf
  aurora-cart/source/src/components/Cart.tsx#L20-L24: eaeffc0b7d65
  aurora-cart/source/src/components/Cart.tsx#L29-L38: 05df04320eb1
  aurora-cart/source/src/components/Cart.tsx#L39-L44: 5c823b2f9e86
  aurora-cart/source/src/components/Cart.tsx#L12-L22: 3cf573c72132
  recipe:error:POST /api/orders: fe2bd93832ff
  aurora-cart/source/src/store/items.ts#L7-L11: 15235eb23483
  aurora-cart/source/src/store/items.ts#L17-L19: ae83e83866da
  aurora-api/source/src/orderTotal.ts#L8-L13: ea8f483c8a04
  aurora-api/source/src/routes/orders.ts#L9-L12: d75fdd26c613
  aurora-api/source/src/routes/orders.ts#L6-L14: 3b8e3fd6e0e0
  aurora-cart/source/src/components/Cart.tsx#L15: c845576016be
  aurora-cart/storage/write_aurora.cart: 71dae61e289e
  aurora-cart/source/src/store/cartStore.ts#L11-L16: b41de63d0047
  aurora-cart/source/src/components/Cart.tsx#L9-L10: 815a875f4ae5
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
  aurora-cart/source/src/components/Cart.tsx#L24: 7f7ac2f72d5b
  aurora-cart/source/src/components/Cart.tsx#L8-L24: 3fcf87d87b91
  recipe:slow:POST /api/orders: c5363b1c275d
  recipe:expired:POST /api/orders: 3ef97d6d480d
  aurora-cart/source/src/store/cartStore.ts#L7-L16: c7fdb8d376f9
  aurora-cart/source/src/components/Cart.tsx#L20-L27: 40c4c1bff70d
  recipe:down:module:cart: 879a3dc27fe2
  aurora-shell/import/cart/Badge: dee08d2ad62c
  recipe:missing:module:cart: 42c5ac0e28ab
  recipe:invalid:aurora.cart: be9efae3b3df
  aurora-cart/storage/read_aurora.cart: dc5b13b2021f
  analise/046d1e847b1b: "API POST /api/orders: de aurora-cart para aurora-api. Não aparece em nenhum teste."
  analise/fa4907f15671: "Problema: Ninguém trata a falha de POST /api/orders no aurora-cart. Se a API falhar, a pessoa não sabe se a ação foi concluída e pode repeti-la. Correção sugerida: Trate o erro perto da chamada ou em quem a usa, com uma mensagem e uma forma de tentar de novo."
  analise/e605564a369c: aurora.cart fica em localStorage, que continua no navegador depois de fechar a aba ou o próprio navegador.
  analise/b37b4d327b17: "Gravidade 1: a página inteira fica em branco. cart fora do ar; cart publicado de novo com a tela aberta; aurora.cart guardado com conteúdo corrompido."
---

Aqui a pessoa confere os itens escolhidos, vê o total e finaliza o pedido ou esvazia o carrinho. [[aurora-cart/source/src/components/Cart.tsx#L27-L45]] Ela chega pelo link "Carrinho", no cabeçalho da loja. [[aurora-shell/source/src/components/Header.tsx#L23-L28]] Depois do pedido, a confirmação aparece no lugar da lista. [[aurora-cart/source/src/components/Cart.tsx#L20-L22]]

A tela é montada pelo aurora-shell, mas o conteúdo vem do aurora-cart. [[aurora-shell/import/cart/Cart]] O pedido vai para o aurora-api. [[aurora-cart/call/POST_/api/orders]]

## O que acontece

Enquanto o carrinho carrega, a pessoa vê "Carregando…". O código também prevê o aviso "O carrinho está indisponível no momento." para quando essa parte falha. [[aurora-shell/source/src/pages/CartPage.tsx#L6-L13]]

Sem itens e sem um pedido recém-confirmado, aparece só "Seu carrinho está vazio.". [[aurora-cart/source/src/components/Cart.tsx#L20-L24]] Com itens, cada linha mostra quantidade, nome e valor da linha, e abaixo vem o total. [[aurora-cart/source/src/components/Cart.tsx#L29-L38]] Não há botão para tirar um item só nem para mudar a quantidade: os únicos botões são "Finalizar pedido" e "Esvaziar". [[aurora-cart/source/src/components/Cart.tsx#L27-L45]]

Ao finalizar, o botão passa a dizer "Enviando pedido…" e os dois botões ficam desativados. [[aurora-cart/source/src/components/Cart.tsx#L39-L44]] Quando a resposta traz o código do pedido, o carrinho é esvaziado e a pessoa lê "Pedido (código) confirmado. Obrigado!". [[aurora-cart/source/src/components/Cart.tsx#L12-L22]]

Hoje, se o envio responde com erro 500, a tela para em "Enviando pedido…" e nada avisa. A pessoa não sabe se o pedido foi feito. [Simular](recipe:error%3APOST%20%2Fapi%2Forders)

## Regras

- Adicionar um produto que já está no carrinho soma 1 à quantidade. Um produto novo entra com quantidade 1. [[aurora-cart/source/src/store/items.ts#L7-L11]]
- O total da tela é a soma de preço vezes quantidade, com os preços guardados junto de cada item. [[aurora-cart/source/src/store/items.ts#L17-L19]]
- O pedido envia só o identificador e a quantidade de cada item. Nenhum dado de sessão vai nos cabeçalhos definidos pela chamada. [[aurora-cart/call/POST_/api/orders]]
- A API recalcula o total com os preços dela, e um identificador que ela não conhece conta como zero. [[aurora-api/source/src/orderTotal.ts#L8-L13]] A tela de confirmação não mostra esse total. [[aurora-cart/source/src/components/Cart.tsx#L20-L22]]
- A API recusa um pedido sem itens com o status 400. [[aurora-api/source/src/routes/orders.ts#L9-L12]]
- O código do pedido começa com `AUR-` e segue uma contagem que parte de 1000 e fica na memória da API. [[aurora-api/source/src/routes/orders.ts#L6-L14]] A tela o mostra em maiúsculas. [[aurora-cart/source/src/components/Cart.tsx#L15]]
- Os itens ficam guardados no navegador, na chave `aurora.cart`, e continuam lá depois de recarregar. Se a pessoa coloca itens no carrinho, fecha o navegador e volta, os itens continuam lá. [[aurora-cart/storage/write_aurora.cart]] A leitura acontece uma vez por carregamento da página. [[aurora-cart/source/src/store/cartStore.ts#L11-L16]]
- A confirmação não é guardada no navegador. Ela existe só enquanto a tela do carrinho está aberta. [[aurora-cart/source/src/components/Cart.tsx#L9-L10]]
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
| Feche o navegador com itens no carrinho e volte | Os itens continuam [[aurora-cart/storage/write_aurora.cart]] |
| Clique em "Esvaziar" | O aviso de carrinho vazio [[aurora-cart/source/src/components/Cart.tsx#L42-L44]] [[aurora-cart/source/src/store/cartStore.ts#L24-L27]] [[aurora-cart/source/src/components/Cart.tsx#L24]] |
| Finalize um pedido com a API no ar | Confirmação com o código em maiúsculas [[aurora-cart/source/src/components/Cart.tsx#L12-L22]] |
| Saia da tela depois da confirmação e volte | Carrinho vazio, sem o código do pedido [[aurora-cart/source/src/components/Cart.tsx#L8-L24]] |
| Recarregue enquanto o botão diz "Enviando pedido…" | Os itens ainda no carrinho; confira na API se o pedido já foi criado [[aurora-cart/source/src/components/Cart.tsx#L12-L18]] |
| Atrase o envio em 5 segundos | "Enviando pedido…" durante a espera [Simular](recipe:slow%3APOST%20%2Fapi%2Forders) |
| Expire a sessão durante o envio | Defeito: a tela para em "Enviando pedido…", sem erro [Simular](recipe:expired%3APOST%20%2Fapi%2Forders) |
| Apague `aurora.cart` do navegador e recarregue | "Seu carrinho está vazio." [[aurora-cart/source/src/store/cartStore.ts#L7-L16]] [[aurora-cart/source/src/components/Cart.tsx#L24]] |

## Como localizar os elementos em um teste

A confirmação, o carrinho vazio e a lista com itens têm identificadores diferentes, então um teste consegue saber em qual dos três estados a tela está. [[aurora-cart/source/src/components/Cart.tsx#L20-L27]]

{{testids journey:aurora-shell:/carrinho}}

## Defeitos para simular

O pior resultado é a página inteira em branco: a pessoa perde também o cabeçalho e o resto da loja. Isso aconteceu na página inicial com o carrinho fora do ar. [Simular](recipe:down%3Amodule%3Acart) O contador do cabeçalho vem do carrinho e não tem proteção contra essa falha. [[aurora-shell/import/cart/Badge]]

O mesmo aconteceu quando o carrinho foi publicado de novo com a tela aberta. [Simular](recipe:missing%3Amodule%3Acart)

Um conteúdo corrompido em `aurora.cart` também deixa a página em branco. [Simular](recipe:invalid%3Aaurora.cart) O texto guardado é interpretado sem nenhuma proteção. [[aurora-cart/storage/read_aurora.cart]]

{{recipes journey:aurora-shell:/carrinho}}

## Pontos de atenção

Antes de mexer no envio, saiba que uma falha deixa a pessoa sem resposta e ela pode repetir o pedido. A correção sugerida é tratar o erro, mostrar uma mensagem e permitir tentar de novo. [[aurora-cart/call/POST_/api/orders]]

{{findings journey:aurora-shell:/carrinho}}
