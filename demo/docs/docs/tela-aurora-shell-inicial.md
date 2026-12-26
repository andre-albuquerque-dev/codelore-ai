---
id: tela-aurora-shell-inicial
section: features
title: Página inicial
summary: "A vitrine da loja: o que a pessoa vê, o que acontece quando a lista não vem e como testar."
audience:
  - dev
  - qa
author: agent
written: 6a917d5c51c2
review:
  runtime: assistente
  rounds: 0
  claims:
    supported: 45
    partial: 0
basis:
  aurora-catalog/source/src/components/Showcase.tsx#L23-L47: 08ac3c241283
  aurora-shell/source/src/pages/HomePage.tsx#L12: 5fcefe82d9e9
  aurora-shell/source/src/components/Header.tsx#L16-L18: 39678c608712
  aurora-shell/import/catalog/Showcase: 8494f343bec3
  aurora-catalog/call/GET_/api/products: ec8fe9b1e09c
  aurora-shell/source/src/pages/HomePage.tsx#L11-L13: 121d651dd40c
  aurora-catalog/source/src/components/Showcase.tsx#L9: c305c3c27032
  aurora-catalog/source/src/components/Showcase.tsx#L25-L45: 7dc6bede44f3
  aurora-catalog/source/src/components/Showcase.tsx#L42-L44: e26249bc66d7
  aurora-catalog/source/src/events/addToCart.ts#L3-L5: 8d9279b6de29
  aurora-catalog/source/src/components/Showcase.tsx#L11-L16: 2c89f0e945ad
  aurora-catalog/source/src/components/useRequest.ts#L9-L20: 91f3f58beed2
  aurora-catalog/testid/showcase-empty: 2b4ab7d8d8dc
  aurora-shell/source/src/pages/HomePage.tsx#L10-L14: 0b4cc2cfbf51
  aurora-shell/source/src/components/RemoteBoundary.tsx#L16-L18: 352cdb05d26d
  recipe:missing:cart:add: 4e9a95ce4977
  aurora-catalog/source/src/api/products.ts#L11-L14: e992ed8e0022
  aurora-catalog/source/src/api/products.ts#L10-L16: 3926321967cc
  aurora-api/endpoint/GET_/api/products: 6984689a75b3
  aurora-catalog/source/src/components/Showcase.tsx#L7-L7: 25693f0aab67
  aurora-catalog/publish/cart:add: 4859db768044
  aurora-cart/source/src/store/items.ts#L7-L11: 15235eb23483
  aurora-cart/source/src/store/cartStore.ts#L7-L22: 62947d68c792
  aurora-cart/subscribe/cart:add: c73c7491e528
  recipe:invalid:GET /api/products: 47c27b9fcbf9
  aurora-api/source/src/data/products.ts#L1-L5: df781bcf0502
  aurora-catalog/source/src/components/Showcase.tsx#L28-L37: 52df24aba6e7
  aurora-cart/source/src/store/items.ts#L8-L10: 5b6f3897fca6
  recipe:empty:GET /api/products: e41188b16175
  recipe:error:GET /api/products: 297aa17f6e13
  recipe:expired:GET /api/products: 9a91fd771859
  recipe:slow:GET /api/products: 33b56f80c0d7
  recipe:slow:module:catalog: 8297e09d8cfd
  recipe:duplicate:cart:add: 01bfde6c72f6
  aurora-catalog/testid/showcase: 914107a4a286
  aurora-catalog/testid/showcase-error: 2d02b17844db
  aurora-catalog/testid/open-{id}: f2a8b073706a
  aurora-catalog/testid/add-{id}: 370f2629a0b2
  recipe:down:module:catalog: 49fc185c07d3
  recipe:missing:module:catalog: 90da9f99993f
  analise/67b496c4d1a0: "API GET /api/products: de aurora-catalog para aurora-api. Não aparece em nenhum teste."
  analise/e1a280f4a88a: 'Defeito `recipe:down%3Amodule%3Acatalog`: catalog fora do ar. Visto no laboratório em /: Perde uma parte e avisa: "O catálogo está indisponível no momento. Tente novamente em alguns minutos". Esperado: O cabeçalho e a navegação continuam funcionando. No lugar de catalog aparece uma mensagem, não um espaço vazio. A falha fica registrada no monitoramento.'
  analise/79ac9d79766f: 'Defeito `recipe:error%3AGET%20%2Fapi%2Fproducts`: GET /api/products responde erro 500. Visto no laboratório em /: Perde uma parte e avisa: "Não foi possível carregar os produtos" e "Tentar de novo". Esperado: Aparece uma mensagem que não culpa a pessoa. Existe um jeito de tentar de novo. O resto da tela continua utilizável.'
  analise/1fe8801e5b7e: 'Defeito `recipe:empty%3AGET%20%2Fapi%2Fproducts`: GET /api/products responde uma lista vazia. Visto no laboratório em /: Perde uma parte e avisa: "Nenhum produto disponível por enquanto". Esperado: Aparece uma mensagem própria para "nada encontrado". A mensagem é diferente da mensagem de erro.'
  analise/e18850312702: "Gravidade 1: algo se perde e a tela não avisa. aurora-cart não recebe cart:add; cart:add chega duas vezes."
  analise/3158d2e5899e: O que não está na lista não tem identificador próprio. Localize pelo texto ou pelo papel do elemento, como em `getByRole`.
---

A página inicial é a vitrine: a pessoa vê os produtos, abre um deles ou o coloca direto no carrinho. [[aurora-catalog/source/src/components/Showcase.tsx#L23-L47]] Clicar no nome leva à página do produto. [[aurora-shell/source/src/pages/HomePage.tsx#L12]] O link "Loja Aurora", no cabeçalho, traz a pessoa de volta para cá. [[aurora-shell/source/src/components/Header.tsx#L16-L18]]

O aurora-shell monta a rota e carrega a vitrine do aurora-catalog. [[aurora-shell/import/catalog/Showcase]] A lista vem do aurora-api. [[aurora-catalog/call/GET_/api/products]]

## O que acontece

Ao abrir, a pessoa pode ver "Carregando…", enquanto a vitrine é baixada, e depois "Carregando produtos…", enquanto a lista não chega. [[aurora-shell/source/src/pages/HomePage.tsx#L11-L13]] [[aurora-catalog/source/src/components/Showcase.tsx#L9]]

Cada produto aparece com nome, preço e o botão "Adicionar ao carrinho". [[aurora-catalog/source/src/components/Showcase.tsx#L25-L45]] Adicionar não tira a pessoa da vitrine: o botão só envia o aviso ao carrinho. [[aurora-catalog/source/src/components/Showcase.tsx#L42-L44]] [[aurora-catalog/source/src/events/addToCart.ts#L3-L5]]

Há três finais diferentes quando os produtos não aparecem:

- A busca falha: "Não foi possível carregar os produtos.", com o botão "Tentar de novo", que busca outra vez. [[aurora-catalog/source/src/components/Showcase.tsx#L11-L16]] [[aurora-catalog/source/src/components/useRequest.ts#L9-L20]]
- A lista vem vazia: "Nenhum produto disponível por enquanto.", sem botão. [[aurora-catalog/testid/showcase-empty]]
- A própria vitrine não carrega: "O catálogo está indisponível no momento. Tente novamente em alguns minutos.", também sem botão. [[aurora-shell/source/src/pages/HomePage.tsx#L10-L14]] [[aurora-shell/source/src/components/RemoteBoundary.tsx#L16-L18]]

Há ainda uma falha silenciosa. Se o carrinho vazio não recebe o aviso, o contador continua em "Carrinho 0" e nada explica o motivo. [Simular](recipe:missing%3Acart%3Aadd)

## Regras

- A resposta da lista precisa ter status de sucesso e ser uma lista. Fora disso, a pessoa vê o erro de carregamento. [[aurora-catalog/source/src/api/products.ts#L11-L14]]
- Os campos de cada produto da lista não são conferidos, nem o preço. [[aurora-catalog/source/src/api/products.ts#L10-L16]]
- A API devolve todos os produtos que tem, na ordem em que estão guardados. [[aurora-api/endpoint/GET_/api/products]] A vitrine não filtra, não ordena e não pagina essa lista. [[aurora-catalog/source/src/api/products.ts#L10-L16]] [[aurora-catalog/source/src/components/Showcase.tsx#L7-L7]] [[aurora-catalog/source/src/components/useRequest.ts#L9-L20]] [[aurora-catalog/source/src/components/Showcase.tsx#L23-L47]]
- O aviso ao carrinho leva o identificador, o nome e o preço do produto. [[aurora-catalog/publish/cart:add]]
- Um produto repetido no carrinho soma 1 à quantidade, em vez de criar outra linha. [[aurora-cart/source/src/store/items.ts#L7-L11]]
- O que vai para o carrinho fica guardado no navegador e sobrevive a recarregar a página. [[aurora-cart/source/src/store/cartStore.ts#L7-L22]]

## O caminho por dentro

O bloco abaixo mostra a ida à API para montar a lista e a passagem do produto ao carrinho. O passo mais delicado é essa passagem, porque o catálogo dispara o aviso sem esperar resposta. [[aurora-catalog/source/src/events/addToCart.ts#L3-L5]]

{{journey aurora-shell:/}}

## Contratos no caminho

O aviso `cart:add` liga dois repositórios: o aurora-catalog envia e o aurora-cart guarda o que recebe. [[aurora-catalog/publish/cart:add]] [[aurora-cart/subscribe/cart:add]] Antes de mudar o nome ou os campos, combine com quem mantém o carrinho.

Na lista de produtos, o formato importa. Se a API responder num formato diferente, a pessoa perde a lista e vê um aviso de erro. [Simular](recipe:invalid%3AGET%20%2Fapi%2Fproducts)

{{contracts journey:aurora-shell:/}}

## O que testar

| Faça | O que aparece hoje |
| --- | --- |
| Abra a página com a API no ar | Luminária Boreal, Caneca Horizonte e Manta Alvorada [[aurora-api/source/src/data/products.ts#L1-L5]] |
| Clique no nome de um produto | A página daquele produto [[aurora-catalog/source/src/components/Showcase.tsx#L28-L37]] [[aurora-shell/source/src/pages/HomePage.tsx#L12]] |
| Com o carrinho vazio, adicione um produto duas vezes | Quantidade 2 para ele no carrinho [[aurora-cart/source/src/store/items.ts#L8-L10]] |
| Faça a API devolver uma lista vazia | "Nenhum produto disponível por enquanto" [Simular](recipe:empty%3AGET%20%2Fapi%2Fproducts) |
| Faça a API responder erro 500 | "Não foi possível carregar os produtos" e o botão "Tentar de novo" [Simular](recipe:error%3AGET%20%2Fapi%2Fproducts) |
| Expire a sessão durante a busca | O mesmo aviso de erro [Simular](recipe:expired%3AGET%20%2Fapi%2Fproducts) |
| Atrase a lista em 5 segundos | "Carregando produtos…" durante a espera [Simular](recipe:slow%3AGET%20%2Fapi%2Fproducts) |
| Atrase o aurora-catalog em 5 segundos | "Carregando…" durante a espera [Simular](recipe:slow%3Amodule%3Acatalog) |
| Com o carrinho vazio, faça o aviso de um produto chegar duas vezes | Defeito: "Carrinho 2" no lugar de "Carrinho 1" [Simular](recipe:duplicate%3Acart%3Aadd) |

## Como localizar os elementos em um teste

A lista carregada, o erro e a lista vazia têm identificadores próprios, o que permite esperar pelo estado certo antes de clicar. [[aurora-catalog/testid/showcase]] [[aurora-catalog/testid/showcase-error]] [[aurora-catalog/testid/showcase-empty]] O link e o botão de cada produto levam o identificador dele. [[aurora-catalog/testid/open-{id}]] [[aurora-catalog/testid/add-{id}]]

{{testids journey:aurora-shell:/}}

O que não aparece nessa lista não tem identificador próprio. É o caso do botão "Tentar de novo": localize-o pelo papel do elemento, com `getByRole`. [[aurora-catalog/source/src/components/Showcase.tsx#L11-L16]] O aviso de catálogo indisponível também não tem identificador, então localize-o pelo texto. [[aurora-shell/source/src/components/RemoteBoundary.tsx#L16-L18]] [[aurora-shell/source/src/pages/HomePage.tsx#L10-L14]]

## Defeitos para simular

Quando um carrinho vazio não recebe o produto, o contador continua em "Carrinho 0", sem nenhuma mensagem de erro. [Simular](recipe:missing%3Acart%3Aadd)

Com o aurora-catalog fora do ar, a vitrine some e fica o aviso de catálogo indisponível. [Simular](recipe:down%3Amodule%3Acatalog) O mesmo foi visto com o catálogo publicado de novo com a tela aberta. [Simular](recipe:missing%3Amodule%3Acatalog)

{{recipes journey:aurora-shell:/}}
