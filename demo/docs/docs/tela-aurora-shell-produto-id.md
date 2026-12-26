---
id: tela-aurora-shell-produto-id
section: features
title: Página do produto
summary: Como a pessoa vê um produto e o adiciona ao carrinho, o que aparece quando algo falha e como testar.
audience:
  - dev
  - qa
author: agent
written: f5ec5c1e05df
review:
  runtime: assistente
  rounds: 0
  claims:
    supported: 42
    partial: 0
basis:
  aurora-catalog/source/src/components/Product.tsx#L19-L31: 46fa19156456
  aurora-catalog/source/src/components/Showcase.tsx#L27-L37: 512c47b3d5ff
  aurora-shell/source/src/pages/HomePage.tsx#L12: 5fcefe82d9e9
  aurora-shell/import/catalog/Product: b02235d9c278
  aurora-catalog/call/GET_/api/products/:id: 1833f9e0f5cc
  aurora-shell/source/src/pages/ProductPage.tsx#L11-L13: fb83e366d45f
  aurora-catalog/source/src/components/Product.tsx#L9: 112fb7e61193
  aurora-catalog/source/src/components/Product.tsx#L20-L30: fddceb5bc39e
  aurora-catalog/publish/cart:add: 4859db768044
  aurora-catalog/source/src/components/Product.tsx#L27-L29: 8f95366307a5
  aurora-shell/source/src/components/Header.tsx#L23-L28: 1a6bce760329
  aurora-catalog/source/src/components/Product.tsx#L11-L16: 4aff25422b50
  aurora-catalog/source/src/components/useRequest.ts#L9-L20: 91f3f58beed2
  recipe:missing:cart:add: 4e9a95ce4977
  aurora-catalog/source/src/events/addToCart.ts#L3-L5: 8d9279b6de29
  aurora-cart/source/src/store/items.ts#L7-L11: 15235eb23483
  recipe:duplicate:cart:add: 01bfde6c72f6
  aurora-api/endpoint/GET_/api/products/:id: 13e6c74bd893
  aurora-catalog/source/src/api/products.ts#L19-L20: b3ffad6f17a0
  aurora-catalog/source/src/api/products.ts#L21-L23: 4c7ca0a4a0bf
  aurora-catalog/source/src/api/products.ts#L18-L24: 24e66204c740
  aurora-cart/source/src/store/cartStore.ts#L7-L22: 62947d68c792
  aurora-shell/source/src/pages/ProductPage.tsx#L8-L10: 8e408ab05df8
  aurora-cart/subscribe/cart:add: c73c7491e528
  aurora-cart/source/src/store/cartStore.ts#L29-L31: 337fb532a5ac
  aurora-cart/source/src/events.ts#L1-L9: c9287e0fa561
  recipe:invalid:GET /api/products/:id: 90f1e4cdeda3
  aurora-api/source/src/data/products.ts#L2: 65acf38be42d
  aurora-api/source/src/routes/products.ts#L10-L13: b1b9bb6542fb
  aurora-catalog/source/src/api/products.ts#L20: d9d4679ff2e7:0da718a24d8d
  aurora-cart/source/src/store/items.ts#L9: 25ff23ee671e
  recipe:error:GET /api/products/:id: 92eaf1e3c1b7
  recipe:expired:GET /api/products/:id: 3ca1dc87ad32
  recipe:slow:GET /api/products/:id: 92bfb06ecd05
  aurora-catalog/testid/product: 432496297d42
  aurora-catalog/testid/product-error: fc89bb4aaa21
  aurora-catalog/testid/add-{id}: 370f2629a0b2
  aurora-catalog/source/src/components/Showcase.tsx#L42: b0400b46d5c0
  aurora-shell/source/src/pages/ProductPage.tsx#L10-L14: d87e804310e9
  recipe:down:module:catalog: 49fc185c07d3
  analise/d8a4428fbd56: "API GET /api/products/:id: de aurora-catalog para aurora-api. Não aparece em nenhum teste."
  analise/ea5090fe4f1a: 'Defeito `recipe:error%3AGET%20%2Fapi%2Fproducts%2F%3Aid`: GET /api/products/:id responde erro 500. Visto no laboratório em /produto/p1: Perde uma parte e avisa: "Não foi possível carregar este produto" e "Tentar de novo". Esperado: Aparece uma mensagem que não culpa a pessoa. Existe um jeito de tentar de novo. O resto da tela continua utilizável.'
  analise/e18850312702: "Gravidade 1: algo se perde e a tela não avisa. aurora-cart não recebe cart:add; cart:add chega duas vezes."
  analise/e1a280f4a88a: 'Defeito `recipe:down%3Amodule%3Acatalog`: catalog fora do ar. Visto no laboratório em /: Perde uma parte e avisa: "O catálogo está indisponível no momento. Tente novamente em alguns minutos". Esperado: O cabeçalho e a navegação continuam funcionando. No lugar de catalog aparece uma mensagem, não um espaço vazio. A falha fica registrada no monitoramento.'
---

Nesta tela a pessoa lê sobre um produto, vê o preço e pode colocá-lo no carrinho. [[aurora-catalog/source/src/components/Product.tsx#L19-L31]] Um caminho até aqui é clicar no nome do produto na vitrine da página inicial. [[aurora-catalog/source/src/components/Showcase.tsx#L27-L37]] [[aurora-shell/source/src/pages/HomePage.tsx#L12]]

O aurora-shell monta a rota e carrega a tela do aurora-catalog. [[aurora-shell/import/catalog/Product]] Os dados do produto vêm do aurora-api. [[aurora-catalog/call/GET_/api/products/:id]]

## O que acontece

Primeiro a pessoa pode ver "Carregando…", enquanto a tela é baixada. [[aurora-shell/source/src/pages/ProductPage.tsx#L11-L13]] Depois vem "Carregando produto…", enquanto a API responde. [[aurora-catalog/source/src/components/Product.tsx#L9]]

Quando dá certo, aparecem o nome, a descrição, o preço e o botão "Adicionar ao carrinho". [[aurora-catalog/source/src/components/Product.tsx#L20-L30]] O clique avisa o carrinho com o identificador, o nome e o preço do produto. [[aurora-catalog/publish/cart:add]] O botão não muda de texto nem fica desativado, então o sinal a observar é o contador no cabeçalho. [[aurora-catalog/source/src/components/Product.tsx#L27-L29]] [[aurora-shell/source/src/components/Header.tsx#L23-L28]]

Quando a busca falha, a tela mostra "Não foi possível carregar este produto." com o botão "Tentar de novo", que repete a busca. [[aurora-catalog/source/src/components/Product.tsx#L11-L16]] [[aurora-catalog/source/src/components/useRequest.ts#L9-L20]]

Se o aviso ao carrinho não chega, o cabeçalho continua em "Carrinho 0" e nenhuma mensagem aparece. O laboratório viu isso na página inicial, que publica o mesmo aviso. [Simular](recipe:missing%3Acart%3Aadd) [[aurora-catalog/publish/cart:add]]

## Regras

- Cada clique em "Adicionar ao carrinho" envia um aviso novo. Se o produto já está no carrinho, a quantidade sobe 1. [[aurora-catalog/source/src/events/addToCart.ts#L3-L5]] [[aurora-cart/source/src/store/items.ts#L7-L11]]
- O carrinho não descarta avisos repetidos. Na página inicial, o laboratório repetiu o aviso de um produto e o contador mostrou "Carrinho 2" no lugar de "Carrinho 1". [Simular](recipe:duplicate%3Acart%3Aadd)
- Um identificador que não existe recebe o status 404 da API. [[aurora-api/endpoint/GET_/api/products/:id]] A tela trata qualquer resposta sem sucesso como erro de carregamento. [[aurora-catalog/source/src/api/products.ts#L19-L20]]
- A resposta só é aceita se o preço for um número. [[aurora-catalog/source/src/api/products.ts#L21-L23]] Nome e descrição não são conferidos. [[aurora-catalog/source/src/api/products.ts#L18-L24]]
- O carrinho fica guardado no navegador, então o que foi adicionado continua depois de recarregar. [[aurora-cart/source/src/store/cartStore.ts#L7-L22]]
- A proteção contra falha ao abrir a tela é recriada a cada identificador de produto. [[aurora-shell/source/src/pages/ProductPage.tsx#L8-L10]]

## O caminho por dentro

O bloco abaixo vai da rota até o carrinho, passando pela busca do produto. O passo mais delicado é o aviso ao carrinho: o catálogo o dispara e não espera confirmação. [[aurora-catalog/source/src/events/addToCart.ts#L3-L5]] O carrinho só recebe o que chega enquanto ele está escutando. [[aurora-cart/subscribe/cart:add]]

{{journey aurora-shell:/produto/:id}}

## Contratos no caminho

Antes de mudar o nome do aviso `cart:add` ou seus campos, combine com quem mantém o aurora-cart, que guarda o que recebe. [[aurora-cart/source/src/store/cartStore.ts#L29-L31]] [[aurora-cart/source/src/events.ts#L1-L9]]

A resposta de `GET /api/products/:id` também pede cuidado. Num formato diferente, a pessoa vê o erro de carregamento no lugar do produto. [Simular](recipe:invalid%3AGET%20%2Fapi%2Fproducts%2F%3Aid)

{{contracts journey:aurora-shell:/produto/:id}}

## O que testar

| Faça | O que aparece hoje |
| --- | --- |
| Abra o produto `p1` | Luminária Boreal com descrição, preço e botão [[aurora-api/source/src/data/products.ts#L2]] [[aurora-catalog/source/src/components/Product.tsx#L20-L30]] |
| Abra um identificador que não existe | O aviso de erro com "Tentar de novo" [[aurora-api/source/src/routes/products.ts#L10-L13]] [[aurora-catalog/source/src/api/products.ts#L20]] |
| Clique uma vez em "Adicionar ao carrinho", com o carrinho vazio | Quantidade 1 no carrinho [[aurora-cart/source/src/store/items.ts#L9]] |
| Com o carrinho vazio, adicione o produto duas vezes | Uma linha com quantidade 2 [[aurora-cart/source/src/store/items.ts#L7-L11]] |
| Recarregue a página depois de adicionar | O item continua guardado [[aurora-cart/source/src/store/cartStore.ts#L7-L22]] |
| Faça a API responder erro 500 | "Não foi possível carregar este produto" e o botão "Tentar de novo" [Simular](recipe:error%3AGET%20%2Fapi%2Fproducts%2F%3Aid) |
| Expire a sessão durante a busca | O mesmo aviso de erro [Simular](recipe:expired%3AGET%20%2Fapi%2Fproducts%2F%3Aid) |
| Atrase a API em 5 segundos | "Carregando produto…" durante a espera [Simular](recipe:slow%3AGET%20%2Fapi%2Fproducts%2F%3Aid) |
| Atrase o aurora-catalog em 5 segundos | "Carregando…" durante a espera [[aurora-shell/source/src/pages/ProductPage.tsx#L11-L13]] |

## Como localizar os elementos em um teste

O produto carregado e o erro têm identificadores separados, e o botão leva o identificador do produto no nome. [[aurora-catalog/testid/product]] [[aurora-catalog/testid/product-error]] [[aurora-catalog/testid/add-{id}]] A vitrine usa o mesmo padrão no botão, então confira em qual tela o teste está. [[aurora-catalog/source/src/components/Showcase.tsx#L42]]

{{testids journey:aurora-shell:/produto/:id}}

## Defeitos para simular

O pior caso para a pessoa é o silencioso: ela adiciona o produto, o contador fica em "Carrinho 0" e nada explica. [Simular](recipe:missing%3Acart%3Aadd)

Com o aurora-catalog fora do ar, o código desta tela mostra "Não foi possível abrir este produto agora.". [[aurora-shell/source/src/pages/ProductPage.tsx#L10-L14]] O laboratório provocou essa falha só na página inicial, onde o aviso é outro. [Simular](recipe:down%3Amodule%3Acatalog)

{{recipes journey:aurora-shell:/produto/:id}}
