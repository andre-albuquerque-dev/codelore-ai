---
id: repo-aurora-catalog
section: repos
title: Catálogo
summary: Mostra os produtos da loja e o detalhe de cada um, para o cliente escolher o que colocar no carrinho.
audience:
  - dev
  - qa
author: agent
written: f82aff0acb6d
review:
  runtime: assistente
  rounds: 0
  claims:
    supported: 46
    partial: 0
basis:
  aurora-catalog/source/src/components/Showcase.tsx#L23-L47: 08ac3c241283
  aurora-catalog/source/src/components/Product.tsx#L19-L31: 46fa19156456
  aurora-shell/remote/catalog: 4475cce6ee38
  aurora-catalog/call/GET_/api/products: ec8fe9b1e09c
  aurora-catalog/publish/cart:add: 4859db768044
  aurora-catalog/dependency/@aurora/ui: ce40b1fb381b
  aurora-catalog/source/src/components/Showcase.tsx#L9-L21: 83dd58e2d79d
  aurora-catalog/source/src/api/products.ts#L10-L24: 798d8c65e1c2
  aurora-catalog/source/src/events/addToCart.ts#L3-L5: 8d9279b6de29
  aurora-catalog/source/src/components/useRequest.ts#L5-L22: 77502208c105
  aurora-catalog/source/src/components/Showcase.tsx#L7-L7: 25693f0aab67
  aurora-catalog/source/src/components/Product.tsx#L7-L7: e36dbe6a4c31
  aurora-catalog/runtime/node: 26b5b6271a3a
  aurora-catalog/command/start: 51428a872890
  aurora-catalog/port/3001: 36cdbfa1c120
  aurora-catalog/source/src/api/products.ts#L10-L16: 3926321967cc
  aurora-catalog/source/rspack.config.mjs#L23-L25: 5cfd5e1b828c
  aurora-catalog/source/README.md#L14-L18: 13a4134013b0
  aurora-catalog/env/API_URL: d32b5d61b21e
  aurora-cart/source/src/events.ts#L5-L9: 4fc3bbf07167
  aurora-cart/source/src/store/cartStore.ts#L29-L31: 337fb532a5ac
  aurora-cart/source/src/store/items.ts#L7-L11: 15235eb23483
  aurora-shell/import/catalog/Showcase: 8494f343bec3
  aurora-shell/import/catalog/Product: b02235d9c278
  aurora-shell/source/src/pages/ProductPage.tsx#L8-L12: e2e64a834598
  aurora-shell/source/src/pages/HomePage.tsx#L12-L12: 5fcefe82d9e9
  aurora-catalog/source/src/api/products.ts#L12-L22: e6b93d18179b
  aurora-api/endpoint/GET_/api/products: 6984689a75b3
  aurora-api/endpoint/GET_/api/products/:id: 13e6c74bd893
  aurora-catalog/source/src/api/products.ts#L13-L23: 2ae13a5f7a7c
  recipe:duplicate:cart:add: 01bfde6c72f6
  aurora-cart/source/src/store/items.ts#L7-L10: 6044babbe277
  recipe:missing:cart:add: 4e9a95ce4977
  aurora-catalog/source/src/components/Showcase.tsx#L11-L17: e3f99f27dc5e
  aurora-catalog/source/src/components/Product.tsx#L11-L17: 7b513bcb89a7
  recipe:error:GET /api/products: 297aa17f6e13
  recipe:error:GET /api/products/:id: 92eaf1e3c1b7
  aurora-catalog/shared/react: 2bd25812ca15
  aurora-catalog/shared/react-dom: 498029a564e6
  aurora-catalog/test/src/events/addToCart.test.ts: c8b25a98bb1f
  aurora-catalog/pipeline/CI: 4b32b6026eaf
  aurora-catalog/owner/*: eaf6f8c19b7f
  aurora-catalog/owner//src/api/: 9b8e71bb52d0
  aurora-catalog/doc/README.md: 0a41d0f0d9b3
  analise/cb7a755b5a21: "Repositório aurora-catalog (Catálogo): microfrontend, área Compra."
  analise/67b496c4d1a0: "API GET /api/products: de aurora-catalog para aurora-api. Não aparece em nenhum teste."
  analise/f891a9c9f808: "Evento cart:add: de aurora-catalog para aurora-cart. Aparece em teste."
  analise/27a54cdde6b0: "Problema: aurora-catalog tem um .env.example, mas nada nele carrega o arquivo .env. Quem copia o exemplo e muda um valor não vê diferença: o código só enxerga as variáveis do terminal. Correção sugerida: Defina a variável no terminal antes do comando, ou faça o comando carregar o arquivo, por exemplo com node --env-file=.env."
  analise/75667772ff74: 'Defeito `recipe:invalid%3AGET%20%2Fapi%2Fproducts`: GET /api/products responde num formato diferente. Visto no laboratório em /: Perde uma parte e avisa: "Não foi possível carregar os produtos" e "Tentar de novo". Esperado: A tela trata a resposta como falha. Não aparece "undefined", "NaN" nem um valor vazio como se fosse real.'
  analise/b8a0b1fda522: 'Defeito `recipe:invalid%3AGET%20%2Fapi%2Fproducts%2F%3Aid`: GET /api/products/:id responde num formato diferente. Visto no laboratório em /produto/p1: Perde uma parte e avisa: "Não foi possível carregar este produto" e "Tentar de novo". Esperado: A tela trata a resposta como falha. Não aparece "undefined", "NaN" nem um valor vazio como se fosse real.'
  analise/d8a4428fbd56: "API GET /api/products/:id: de aurora-catalog para aurora-api. Não aparece em nenhum teste."
  analise/7e5cdca93a0f: "Módulo remoto catalog/Product: de aurora-shell para aurora-catalog. Não aparece em nenhum teste."
  analise/a14e46574aaf: "Módulo remoto catalog/Showcase: de aurora-shell para aurora-catalog. Não aparece em nenhum teste."
---

Este repositório entrega a lista de produtos e o detalhe de cada produto, os dois com o botão "Adicionar ao carrinho". [[aurora-catalog/source/src/components/Showcase.tsx#L23-L47]] [[aurora-catalog/source/src/components/Product.tsx#L19-L31]]

Quem carrega essas telas é o `aurora-shell`. O catálogo busca os produtos no `aurora-api`, avisa o `aurora-cart` quando algo é adicionado e usa componentes do `aurora-ui`. [[aurora-shell/remote/catalog]] [[aurora-catalog/call/GET_/api/products]] [[aurora-catalog/publish/cart:add]] [[aurora-catalog/dependency/@aurora/ui]]

## Onde fica cada coisa

- **Mudar a lista, o aviso de lista vazia ou de erro:** `src/components/Showcase.tsx`. [[aurora-catalog/source/src/components/Showcase.tsx#L9-L21]]
- **Mudar o detalhe de um produto:** `src/components/Product.tsx`. [[aurora-catalog/source/src/components/Product.tsx#L19-L31]]
- **Mudar a busca na API ou o que conta como resposta válida:** `src/api/products.ts`. [[aurora-catalog/source/src/api/products.ts#L10-L24]]
- **Mudar o que é enviado ao carrinho:** `src/events/addToCart.ts`. [[aurora-catalog/source/src/events/addToCart.ts#L3-L5]]
- **Mudar o carregamento e o "Tentar de novo":** as duas telas usam `src/components/useRequest.ts`. [[aurora-catalog/source/src/components/useRequest.ts#L5-L22]] [[aurora-catalog/source/src/components/Showcase.tsx#L7-L7]] [[aurora-catalog/source/src/components/Product.tsx#L7-L7]]

## Comandos

{{commands aurora-catalog}}

É preciso Node 20 ou mais novo. [[aurora-catalog/runtime/node]]

O `npm start` sobe o catálogo na porta 3001, o endereço que o `aurora-shell` procura. [[aurora-catalog/command/start]] Para ver produtos, o `aurora-api` também precisa estar no ar. [[aurora-catalog/port/3001]] [[aurora-shell/remote/catalog]] [[aurora-catalog/source/src/api/products.ts#L10-L16]]

## O que configurar

{{env aurora-catalog}}

Sem `API_URL`, o catálogo chama `http://localhost:4000`. O endereço é gravado no pacote durante o build, então defina a variável antes de gerar a versão que vai publicar. [[aurora-catalog/source/rspack.config.mjs#L23-L25]]

**O `README.md` manda copiar `.env.example` para `.env`, mas a cópia não muda nada.** Nada no repositório carrega o arquivo `.env`. [[aurora-catalog/source/README.md#L14-L18]] [[aurora-catalog/env/API_URL]] Defina a variável no terminal antes do comando, ou faça o comando carregar o arquivo, por exemplo com `node --env-file=.env`. [[aurora-catalog/env/API_URL]]

## Contratos com outros repositórios

{{contracts aurora-catalog}}

- **Evento `cart:add`:** leva `id`, `name` e `price`. Quando o produto ainda não está no carrinho, ele guarda o que recebe. Mudar um desses nomes só aqui deixa o carrinho com dados errados. [[aurora-catalog/publish/cart:add]] [[aurora-cart/source/src/events.ts#L5-L9]] [[aurora-cart/source/src/store/cartStore.ts#L29-L31]] [[aurora-cart/source/src/store/items.ts#L7-L11]]
- **Módulos `./Showcase` e `./Product`:** o `aurora-shell` os pede por esses nomes. Renomear um quebra a página inicial ou a de produto. [[aurora-shell/import/catalog/Showcase]] [[aurora-shell/import/catalog/Product]]
- **Propriedades das telas:** a casca entrega o `id` ao detalhe e recebe da vitrine, por `onSelect`, o `id` do produto escolhido. [[aurora-shell/source/src/pages/ProductPage.tsx#L8-L12]] [[aurora-shell/source/src/pages/HomePage.tsx#L12-L12]]
- **Respostas da API:** a lista precisa vir como uma lista, e o detalhe precisa ter `price` numérico. Fora disso, o cliente vê o aviso de erro. [[aurora-catalog/source/src/api/products.ts#L12-L22]] [[aurora-api/endpoint/GET_/api/products]] [[aurora-api/endpoint/GET_/api/products/:id]]

## Antes de mudar

**A validação da resposta é rasa.** Na lista, o código só confere se veio uma lista, não o conteúdo de cada item. No detalhe, só o `price` é conferido. Um `name` ou `description` ausente passa sem erro. [[aurora-catalog/source/src/api/products.ts#L13-L23]]

**Cada `cart:add` conta.** Se o evento sair duas vezes, o carrinho soma duas unidades: no laboratório, [o evento repetido](recipe:duplicate%3Acart%3Aadd) levou de "Carrinho 1" a "Carrinho 2". [[aurora-cart/source/src/store/items.ts#L7-L10]]

**Ninguém avisa se o carrinho não ouvir.** O catálogo dispara o evento e não espera resposta. [[aurora-catalog/source/src/events/addToCart.ts#L3-L5]] Quando [o carrinho não recebeu o evento](recipe:missing%3Acart%3Aadd) no laboratório, o contador ficou em "Carrinho 0", sem mensagem.

**A falha da API tem saída para o cliente.** Vitrine e detalhe mostram um aviso com "Tentar de novo". [[aurora-catalog/source/src/components/Showcase.tsx#L11-L17]] [[aurora-catalog/source/src/components/Product.tsx#L11-L17]] Para ver, simule [erro na lista](recipe:error%3AGET%20%2Fapi%2Fproducts) e [erro no detalhe](recipe:error%3AGET%20%2Fapi%2Fproducts%2F%3Aid).

**O React é compartilhado.** O catálogo pede uma cópia única de `react` e de `react-dom`, na faixa `^18.3.1`. [[aurora-catalog/shared/react]] [[aurora-catalog/shared/react-dom]]

## Testes que já existem

{{tests aurora-catalog}}

O teste listado protege o conteúdo do evento: só `id`, `name` e `price` são publicados. Ele não cobre as telas, as chamadas à API nem os módulos usados pela casca. [[aurora-catalog/test/src/events/addToCart.test.ts]]

## Como uma mudança é publicada

{{pipelines aurora-catalog}}

O fluxo `CI` roda em cada push e pull request, com um único job chamado `build`. Esse job roda os comandos `test` e `build`, então os testes rodam sozinhos quando você abre um pull request. [[aurora-catalog/pipeline/CI]]

## Quem responde por ele

O `CODEOWNERS` tem uma regra para o repositório inteiro e outra para a pasta `src/api/`, cada uma com um e-mail. [[aurora-catalog/owner/*]] [[aurora-catalog/owner//src/api/]]

## Documentos do próprio repositório

{{documents aurora-catalog}}

O `README.md` explica para que o repositório serve, como configurar e como publicar. A análise não achou nele nenhuma referência quebrada. [[aurora-catalog/doc/README.md]]

## Pontos de atenção

{{findings aurora-catalog}}
