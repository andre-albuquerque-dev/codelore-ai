---
id: repo-aurora-api
section: repos
title: API da loja
summary: O serviço que fornece os produtos, recebe os pedidos e informa os dados da conta.
audience:
  - dev
  - qa
author: agent
written: 707df9113b48
review:
  runtime: assistente
  rounds: 0
  claims:
    supported: 49
    partial: 0
read:
  14d71788bf58: 2026-12-14-planning-da-sprint-12.md
basis:
  aurora-api/endpoint/GET_/api/products: 6984689a75b3
  aurora-api/endpoint/POST_/api/orders: 25587b09fc00
  aurora-api/endpoint/GET_/api/account: 395af0916eb3
  aurora-api/source/README.md#L3: 0f60fbcacedb
  aurora-catalog/call/GET_/api/products: ec8fe9b1e09c
  aurora-cart/call/POST_/api/orders: 20ad2d253af6
  aurora-account/call/GET_/api/account: a7ddf34d3da3
  aurora-api/source/src/data/products.ts#L1-L5: df781bcf0502
  aurora-api/source/src/routes/products.ts#L6-L14: 909ce428d012
  aurora-api/source/src/routes/orders.ts#L8-L15: c37c9c8bf2a6
  aurora-api/source/src/orderTotal.ts#L8-L13: ea8f483c8a04
  aurora-api/source/src/routes/account.ts#L6-L11: b2ce5a08455b
  aurora-api/runtime/node: 28ac18520cca
  aurora-api/env/PORT: 2bb665285009
  aurora-catalog/source/src/api/products.ts#L1: 3731eb92ef64
  aurora-cart/source/src/api/orders.ts#L3: 15fd1b30f472
  aurora-account/source/src/api/account.ts#L1: 0dad7c004038
  aurora-catalog/source/src/api/products.ts#L12-L15: ca4158775e6d
  aurora-catalog/source/src/api/products.ts#L20-L23: cd2e1e1076d2
  aurora-cart/source/src/api/orders.ts#L11-L16: 896d10adf87c
  aurora-api/source/src/routes/orders.ts#L9-L14: a981ae295d1f
  aurora-cart/source/src/api/orders.ts#L14: fa2c945f5098
  aurora-api/source/src/routes/orders.ts#L9-L11: 63ea132dadb1
  recipe:error:POST /api/orders: fe2bd93832ff
  aurora-cart/source/src/api/orders.ts#L10-L17: 5371f81b7545
  aurora-api/source/src/routes/account.ts#L7-L10: 51eb9e15c9cd
  aurora-account/source/src/api/account.ts#L3-L16: e2c29fa61db3
  acervo/source/2026-12-14-planning-da-sprint-12.md#L56-L63: 2a4e8c391d54
  acervo/source/2026-12-14-planning-da-sprint-12.md#L59-L60: 5bc672e5d937
  acervo/source/2026-12-14-planning-da-sprint-12.md#L62-L63: a42be51ccd9e
  aurora-api/source/src/orderTotal.ts#L9-L12: 4108a6d382c2
  aurora-api/source/src/routes/orders.ts#L8-L14: 59be30258391
  aurora-api/source/src/orderTotal.ts#L10-L11: c14b7a2ccd5c
  aurora-api/source/src/routes/orders.ts#L14: 603f29ec440b
  aurora-api/source/src/orderTotal.ts#L1-L12: 4cf349dff8be
  aurora-cart/source/src/components/Cart.tsx#L30-L38: 7d87ed8161d7
  aurora-cart/source/src/store/items.ts#L7-L10: 6044babbe277
  aurora-cart/source/src/store/items.ts#L17-L18: e58b701d70b5
  aurora-api/source/src/routes/orders.ts#L6-L14: 3b8e3fd6e0e0
  aurora-api/test/src/orderTotal.test.ts: 2d7a5c4f3b34
  aurora-api/pipeline/Testes: 2ea72a53a290
  aurora-api/doc/README.md: 4418f595e576
  analise/64a9ed50a399: 'Defeito `recipe:error%3AGET%20%2Fapi%2Faccount`: GET /api/account responde erro 500. Visto no laboratório em /conta: Perde uma parte e avisa: "Não foi possível carregar sua conta". Esperado: Aparece uma mensagem que não culpa a pessoa. Existe um jeito de tentar de novo. O resto da tela continua utilizável.'
  analise/2ae884b72195: 'Defeito `recipe:error%3APOST%20%2Fapi%2Forders`: POST /api/orders responde erro 500. Visto no laboratório em /carrinho: A tela para em "Enviando pedido…", sem nenhuma mensagem de erro. Esperado: Fica claro que a ação não foi concluída. O que a pessoa digitou ou escolheu não se perde. O botão volta a funcionar.'
  analise/79ac9d79766f: 'Defeito `recipe:error%3AGET%20%2Fapi%2Fproducts`: GET /api/products responde erro 500. Visto no laboratório em /: Perde uma parte e avisa: "Não foi possível carregar os produtos" e "Tentar de novo". Esperado: Aparece uma mensagem que não culpa a pessoa. Existe um jeito de tentar de novo. O resto da tela continua utilizável.'
  analise/1f080e8064ff: "Quem depende dele: aurora-account, aurora-cart e aurora-catalog. Ele não depende de nenhum outro."
  analise/76776216ea1b: "Problema: aurora-api pede Node 18.x, os outros pedem >=20. Quem roda o produto inteiro precisa trocar de versão no meio do caminho. Correção sugerida: Combine uma versão única ou explique na documentação por que esta é diferente."
  analise/b5fd038a5f52: "Problema: aurora-api tem um .env.example, mas nada nele carrega o arquivo .env. Quem copia o exemplo e muda um valor não vê diferença: o código só enxerga as variáveis do terminal. Correção sugerida: Defina a variável no terminal antes do comando, ou faça o comando carregar o arquivo, por exemplo com node --env-file=.env."
  analise/75667772ff74: 'Defeito `recipe:invalid%3AGET%20%2Fapi%2Fproducts`: GET /api/products responde num formato diferente. Visto no laboratório em /: Perde uma parte e avisa: "Não foi possível carregar os produtos" e "Tentar de novo". Esperado: A tela trata a resposta como falha. Não aparece "undefined", "NaN" nem um valor vazio como se fosse real.'
  analise/b8d51f392725: "API GET /api/account: de aurora-account para aurora-api. Não aparece em nenhum teste."
  analise/046d1e847b1b: "API POST /api/orders: de aurora-cart para aurora-api. Não aparece em nenhum teste."
  analise/67b496c4d1a0: "API GET /api/products: de aurora-catalog para aurora-api. Não aparece em nenhum teste."
  analise/d8a4428fbd56: "API GET /api/products/:id: de aurora-catalog para aurora-api. Não aparece em nenhum teste."
  analise/c0a9555f7f87: O repositório não informa um responsável.
---

Este repositório responde pelos produtos, pelos pedidos e pelos dados da conta. Sem ele, o cliente não vê produtos, não finaliza a compra e não consulta a conta. [[aurora-api/endpoint/GET_/api/products]] [[aurora-api/endpoint/POST_/api/orders]] [[aurora-api/endpoint/GET_/api/account]]

Os dados ficam em memória e são fictícios. [[aurora-api/source/README.md#L3]]

Três repositórios o chamam: `aurora-catalog`, `aurora-cart` e `aurora-account`. Ele não depende de nenhum outro repositório analisado. [[aurora-catalog/call/GET_/api/products]] [[aurora-cart/call/POST_/api/orders]] [[aurora-account/call/GET_/api/account]]

## Onde fica cada coisa

- **Mudar um produto ou seu preço:** a lista está escrita em `src/data/products.ts`. [[aurora-api/source/src/data/products.ts#L1-L5]]
- **Mudar a lista ou o detalhe de produto:** `src/routes/products.ts`. Um `id` que não existe recebe 404. [[aurora-api/source/src/routes/products.ts#L6-L14]]
- **Mudar o que um pedido aceita ou devolve:** `src/routes/orders.ts`. [[aurora-api/source/src/routes/orders.ts#L8-L15]]
- **Mudar o cálculo do total:** `src/orderTotal.ts`. [[aurora-api/source/src/orderTotal.ts#L8-L13]]
- **Mudar os dados da conta ou a checagem do token:** `src/routes/account.ts`. [[aurora-api/source/src/routes/account.ts#L6-L11]]

## Comandos

{{commands aurora-api}}

**Este repositório pede Node 18.x, e os outros pedem 20 ou mais novo.** Se você roda a loja inteira na mesma máquina, troque de versão ao subir a API. [[aurora-api/runtime/node]]

## O que configurar

{{env aurora-api}}

O exemplo define `PORT` como 4000. É nessa porta que os outros repositórios procuram a API quando nada diz o contrário. [[aurora-api/env/PORT]] [[aurora-catalog/source/src/api/products.ts#L1]] [[aurora-cart/source/src/api/orders.ts#L3]] [[aurora-account/source/src/api/account.ts#L1]]

**Copiar o `.env.example` para `.env` não muda nada, porque nada no repositório carrega esse arquivo.** Para mudar um valor, defina a variável no terminal antes do comando, ou faça o comando carregar o arquivo, por exemplo com `node --env-file=.env`. [[aurora-api/env/PORT]]

## Contratos com outros repositórios

{{contracts aurora-api}}

- **Lista de produtos:** precisa continuar sendo uma lista. Se virar um objeto, a vitrine mostra erro. [[aurora-catalog/source/src/api/products.ts#L12-L15]]
- **Detalhe de produto:** `price` precisa ser um número, ou o catálogo recusa a resposta. [[aurora-catalog/source/src/api/products.ts#L20-L23]]
- **Pedido:** o carrinho envia `items` com `id` e `quantity`, e a API responde com `code` e `total`. [[aurora-cart/source/src/api/orders.ts#L11-L16]] [[aurora-api/source/src/routes/orders.ts#L9-L14]] Se o nome `items` mudar de um lado só, a API recusa o pedido como vazio. [[aurora-cart/source/src/api/orders.ts#L14]] [[aurora-api/source/src/routes/orders.ts#L9-L11]]
- **Erro no pedido:** o carrinho não confere o status. No laboratório, um [erro 500](recipe:error%3APOST%20%2Fapi%2Forders) deixou a tela parada em "Enviando pedido…", sem mensagem. [[aurora-cart/call/POST_/api/orders]] [[aurora-cart/source/src/api/orders.ts#L10-L17]]
- **Conta:** só o token `demo-token` é aceito. A conta confere se `name` é texto, e o formato que ela espera tem também `email` e `orders`. [[aurora-api/source/src/routes/account.ts#L7-L10]] [[aurora-account/source/src/api/account.ts#L3-L16]]

## O que foi combinado

- Em 14/12/2026, o time deixou em aberto como evitar o pedido em dobro quando a pessoa tenta de novo e o primeiro já tinha entrado. [[acervo/source/2026-12-14-planning-da-sprint-12.md#L56-L63]] A ideia levantada foi enviar um código para a API reconhecer o mesmo pedido, o que depende do time da API. [[acervo/source/2026-12-14-planning-da-sprint-12.md#L59-L60]] Hoje a API não faz esse reconhecimento: cada pedido aceito avança o contador e recebe o código seguinte. [[aurora-api/source/src/routes/orders.ts#L9-L14]]
- Na mesma reunião, de 14/12/2026, ficou combinado levar o assunto ao time da API até o dia 16 e retomá-lo no refinamento. [[acervo/source/2026-12-14-planning-da-sprint-12.md#L62-L63]]

## Antes de mudar

**O pedido quase não é validado.** A API só recusa quando `items` não é uma lista ou está vazia. Cada `quantity` entra no cálculo como veio. [[aurora-api/source/src/routes/orders.ts#L9-L14]] [[aurora-api/source/src/orderTotal.ts#L9-L12]]

**Produto desconhecido vale zero.** O pedido é aceito, e o item que não existe não soma nada ao total. [[aurora-api/source/src/routes/orders.ts#L8-L14]] [[aurora-api/source/src/orderTotal.ts#L10-L11]]

**O total que a API devolve usa os preços dela.** [[aurora-api/source/src/routes/orders.ts#L14]] [[aurora-api/source/src/orderTotal.ts#L1-L12]] O carrinho envia só `id` e `quantity`, mas exibe o preço que guardou quando o item entrou. Ao mudar um preço, os dois valores podem divergir. [[aurora-cart/source/src/api/orders.ts#L14]] [[aurora-cart/source/src/components/Cart.tsx#L30-L38]] [[aurora-cart/source/src/store/items.ts#L7-L10]] [[aurora-cart/source/src/store/items.ts#L17-L18]]

**Os códigos de pedido se repetem depois de reiniciar.** O contador fica em memória e começa em 1000. [[aurora-api/source/src/routes/orders.ts#L6-L14]]

## Testes que já existem

{{tests aurora-api}}

O caso listado garante que o total ignora produtos desconhecidos. Ele é de unidade e não cobre os quatro endpoints. [[aurora-api/test/src/orderTotal.test.ts]]

As quatro chamadas dos outros repositórios não aparecem em nenhum teste. Ao mudar uma resposta, teste a tela que a usa. [[aurora-api/test/src/orderTotal.test.ts]]

## Como uma mudança é publicada

{{pipelines aurora-api}}

O fluxo `Testes` roda só em pull request, com o job `test`, que executa o comando `test`. Um push sem pull request não o dispara. [[aurora-api/pipeline/Testes]]

## Quem responde por ele

O repositório não informa um responsável. Como três repositórios chamam esta API, avise quem cuida deles antes de mudar uma resposta. [[aurora-catalog/call/GET_/api/products]] [[aurora-cart/call/POST_/api/orders]] [[aurora-account/call/GET_/api/account]]

## Documentos do próprio repositório

{{documents aurora-api}}

Pela análise, o `README.md` responde para que o serviço serve, mas não como rodá-lo. [[aurora-api/doc/README.md]]

## Pontos de atenção

{{findings aurora-api}}

## O que só uma pessoa pode responder

{{questions aurora-api}}
