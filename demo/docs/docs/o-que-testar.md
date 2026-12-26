---
id: o-que-testar
section: tests
title: O que testar primeiro
summary: Onde está o maior risco da loja, como provocar cada falha e o que deveria aparecer.
audience:
  - qa
  - dev
author: agent
written: db43b7ebba6d
review:
  runtime: assistente
  rounds: 1
  claims:
    supported: 35
    partial: 0
read:
  14ad53807dfa: 2026-12-14-planning-da-sprint-12.md
basis:
  aurora-shell/import/cart/Badge: dee08d2ad62c
  recipe:down:module:cart: 879a3dc27fe2
  aurora-cart/call/POST_/api/orders: 20ad2d253af6
  recipe:error:POST /api/orders: fe2bd93832ff
  acervo/source/2026-12-14-planning-da-sprint-12.md#L92-L110: c117f95c14f5
  recipe:missing:module:cart: 42c5ac0e28ab
  aurora-cart/storage/read_aurora.cart: dc5b13b2021f
  recipe:invalid:aurora.cart: be9efae3b3df
  recipe:expired:POST /api/orders: 3ef97d6d480d
  recipe:invalid:POST /api/orders: be98789c5e86
  aurora-cart/subscribe/cart:add: c73c7491e528
  recipe:missing:cart:add: 4e9a95ce4977
  recipe:duplicate:cart:add: 01bfde6c72f6
  aurora-shell/import/cart/Cart: 95bf9643ab7e
  aurora-catalog/testid/add-{id}: 370f2629a0b2
  aurora-catalog/publish/cart:add: 4859db768044
  aurora-shell/import/catalog/Showcase: 8494f343bec3
  aurora-shell/import/catalog/Product: b02235d9c278
  aurora-catalog/call/GET_/api/products: ec8fe9b1e09c
  aurora-catalog/call/GET_/api/products/:id: 1833f9e0f5cc
  aurora-cart/testid/order-confirmation: a12060c3ef9c
  aurora-shell/testid/greeting: 213bec14a5c8
  aurora-shell/storage/write_aurora.session: c40a4320b180
  aurora-account/storage/read_aurora.session: e94d3fc00a35
  aurora-account/call/GET_/api/account: a7ddf34d3da3
  aurora-account/testid/account-anonymous: 2ee734ba6823
  aurora-shell/testid/sign-in: 4d3165115572
  aurora-cart/testid/checkout: 5b0b38e4aa10
  aurora-account/testid/account-error: 8e6eb7f83985
  aurora-shell/test/e2e/purchase.spec.ts: 3d22e0aa286a
  aurora-catalog/test/src/events/addToCart.test.ts: c8b25a98bb1f
  aurora-cart/test/src/store/cartStore.test.ts: 9f25919fcc52
  aurora-shell/command/e2e: ee2815e18fd2
  analise/b37b4d327b17: "Gravidade 1: a página inteira fica em branco. cart fora do ar; cart publicado de novo com a tela aberta; aurora.cart guardado com conteúdo corrompido."
  analise/17eeb3e49680: "Problema: Um valor corrompido em aurora.cart derruba o aurora-cart. O texto guardado no navegador vai direto para JSON.parse, sem proteção. Basta uma gravação interrompida ou de uma versão antiga. Correção sugerida: Coloque a leitura em um try/catch e recomece com um valor vazio quando ela falhar."
  analise/fa4907f15671: "Problema: Ninguém trata a falha de POST /api/orders no aurora-cart. Se a API falhar, a pessoa não sabe se a ação foi concluída e pode repeti-la. Correção sugerida: Trate o erro perto da chamada ou em quem a usa, com uma mensagem e uma forma de tentar de novo."
  analise/acc05ab62edb: "Nenhum servidor é alterado: o defeito acontece só no seu navegador."
  analise/8c86003dc57f: "- **A esteira do aurora-shell não roda o teste e2e.** Ele só protege o produto quando alguém lembra de rodar na própria máquina. [[aurora-shell/command/e2e]]"
  analise/1139d3b77af2: "Os contratos mais urgentes para testar, porque quebraram no laboratório e não aparecem em nenhum teste: POST /api/orders, cart/Badge e cart/Cart."
  analise/046d1e847b1b: "API POST /api/orders: de aurora-cart para aurora-api. Não aparece em nenhum teste."
  analise/fcb1925f3c38: "Problema: 10 de 11 contratos entre repositórios não aparecem em nenhum teste. Quando um lado muda, o outro só descobre em produção ou no teste manual. Correção sugerida: Comece pelos contratos das telas mais usadas. O laboratório já traz os cenários prontos."
---

O maior risco hoje está no carrinho: se ele não carrega, a página inteira fica em branco e a pessoa não consegue usar a loja. [[aurora-shell/import/cart/Badge]] [Simular](recipe:down%3Amodule%3Acart) Na hora de fechar o pedido, um erro da API deixa a tela parada, sem nenhuma mensagem. [[aurora-cart/call/POST_/api/orders]] [Simular](recipe:error%3APOST%20%2Fapi%2Forders)

## O que foi combinado

- Em 14/12/2026, na planning da sprint 12, a loja em branco foi considerada o mais grave de três problemas, porque derruba a loja toda. [[acervo/source/2026-12-14-planning-da-sprint-12.md#L92-L110]]

## Comece por aqui

Os casos vão do mais grave ao menos grave.

1. **Deixe o `cart` fora do ar.** Hoje a página inteira fica em branco. O esperado é o resto da loja continuar, com um aviso no lugar do carrinho. O contador do cabeçalho é carregado sem proteção. [[aurora-shell/import/cart/Badge]] [Simular](recipe:down%3Amodule%3Acart)
2. **Publique o `cart` de novo com a tela aberta.** Hoje a página inteira fica em branco. O esperado é a tela avisar que há uma versão nova e oferecer recarregar. [[aurora-shell/import/cart/Badge]] [Simular](recipe:missing%3Amodule%3Acart)
3. **Corrompa o conteúdo de `aurora.cart`.** Hoje a página inteira fica em branco. O esperado é a loja abrir com o carrinho vazio. O valor guardado é lido sem proteção. [[aurora-cart/storage/read_aurora.cart]] [Simular](recipe:invalid%3Aaurora.cart)
4. **Faça `POST /api/orders` responder erro 500 ao finalizar.** A tela para em "Enviando pedido…". O esperado é uma mensagem de erro e uma forma de tentar de novo. [[aurora-cart/call/POST_/api/orders]] [Simular](recipe:error%3APOST%20%2Fapi%2Forders)
5. **Expire a sessão durante o mesmo envio.** A tela para em "Enviando pedido…", sem mensagem. O esperado é a tela pedir para entrar de novo e, depois do login, a pessoa voltar ao mesmo ponto. [[aurora-cart/call/POST_/api/orders]] [Simular](recipe:expired%3APOST%20%2Fapi%2Forders)
6. **Faça a API responder o pedido num formato diferente.** A tela para no mesmo ponto, sem mensagem. O esperado é um erro visível. [[aurora-cart/call/POST_/api/orders]] [Simular](recipe:invalid%3APOST%20%2Fapi%2Forders)
7. **Impeça o carrinho de receber `cart:add`.** Um número mostra 0 em vez de 1, sem nenhum aviso. O esperado é a pessoa ver que a ação não teve efeito, e os dois módulos não mostrarem informações diferentes. [[aurora-cart/subscribe/cart:add]] [Simular](recipe:missing%3Acart%3Aadd)
8. **Entregue `cart:add` duas vezes.** A repetição muda o resultado: um número vai de 1 para 2. O esperado é o mesmo resultado de um aviso só. [[aurora-cart/subscribe/cart:add]] [Simular](recipe:duplicate%3Acart%3Aadd)

## O que testar em cada mudança

- **Publicou só o carrinho:** veja o contador no cabeçalho e a tela do carrinho. Os dois são carregados pela aplicação principal, que é de outro repositório. [[aurora-shell/import/cart/Badge]] [[aurora-shell/import/cart/Cart]]
- **Mudou o evento `cart:add`:** adicione um item pela vitrine e pela página de produto, depois confira o contador e o carrinho. O catálogo envia `id`, `name` e `price`, e o carrinho guarda o que recebe. [[aurora-catalog/testid/add-{id}]] [[aurora-catalog/publish/cart:add]] [[aurora-cart/subscribe/cart:add]]
- **Publicou só o catálogo:** abra a página inicial e uma página de produto. [[aurora-shell/import/catalog/Showcase]] [[aurora-shell/import/catalog/Product]]
- **Mudou os produtos na API:** confira a lista da vitrine e o detalhe do produto. [[aurora-catalog/call/GET_/api/products]] [[aurora-catalog/call/GET_/api/products/:id]]
- **Mudou o pedido na API:** finalize uma compra e confira a confirmação "Pedido {confirmation} confirmado. Obrigado!". [[aurora-cart/call/POST_/api/orders]] [[aurora-cart/testid/order-confirmation]]
- **Mudou a sessão (`aurora.session`):** confira a saudação no cabeçalho e a página da conta. A aplicação principal grava a sessão e a conta lê o `token` dela. [[aurora-shell/testid/greeting]] [[aurora-shell/storage/write_aurora.session]] [[aurora-account/storage/read_aurora.session]]
- **Mudou a conta ou `GET /api/account`:** abra a página da conta com e sem sessão. [[aurora-account/call/GET_/api/account]] [[aurora-account/testid/account-anonymous]]
- **Mudou `Button` ou `Notice`:** veja o botão de entrar, os botões de adicionar, o carrinho e os avisos da conta. [[aurora-shell/testid/sign-in]] [[aurora-catalog/testid/add-{id}]] [[aurora-cart/testid/checkout]] [[aurora-account/testid/account-error]]

## Como simular um defeito

Nenhum servidor é alterado: o defeito acontece só no seu navegador.

1. Escolha um defeito no [laboratório](view:lab).
2. Siga os passos na mão, cole o trecho no console ou leve o teste em Playwright.
3. Compare o que aparece com o que deveria acontecer.

## Testes que já existem

{{tests}}

O teste de ponta a ponta adiciona um produto e finaliza o pedido. [[aurora-shell/test/e2e/purchase.spec.ts]] O evento `cart:add` tem um teste de unidade em cada lado. [[aurora-catalog/test/src/events/addToCart.test.ts]] [[aurora-cart/test/src/store/cartStore.test.ts]] Um teste de um lado só não protege o contrato.

O teste de ponta a ponta não roda na esteira do `aurora-shell`. Antes de publicar, confira a compra à mão ou rode o comando `e2e` na sua máquina. [[aurora-shell/command/e2e]]

A falha do pedido está entre as lacunas mais urgentes. O envio não trata o erro, e a análise não encontrou `POST /api/orders` em nenhum teste. [[aurora-cart/call/POST_/api/orders]] [Simular](recipe:error%3APOST%20%2Fapi%2Forders)

## Contratos e testes

{{contracts}}

Dos 11 contratos entre repositórios, 10 não aparecem em nenhum teste. Os mais urgentes são `POST /api/orders`, `cart/Badge` e `cart/Cart`, que quebraram no laboratório e não aparecem em nenhum teste. [[aurora-cart/call/POST_/api/orders]] [[aurora-shell/import/cart/Badge]] [[aurora-shell/import/cart/Cart]] [Simular](recipe:error%3APOST%20%2Fapi%2Forders) [Simular](recipe:down%3Amodule%3Acart)
