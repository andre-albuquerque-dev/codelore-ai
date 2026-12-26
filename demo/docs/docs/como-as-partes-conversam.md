---
id: como-as-partes-conversam
section: architecture
title: Como as partes conversam
summary: As ligações entre os repositórios, o que acontece quando falham e o que combinar antes de mudar.
audience:
  - dev
  - qa
  - manager
author: agent
written: a733e601436b
review:
  runtime: assistente
  rounds: 0
  claims:
    supported: 38
    partial: 0
basis:
  aurora-shell/import/cart/Badge: dee08d2ad62c
  aurora-cart/call/POST_/api/orders: 20ad2d253af6
  aurora-catalog/publish/cart:add: 4859db768044
  aurora-shell/storage/write_aurora.session: c40a4320b180
  aurora-shell/dependency/@aurora/ui: ce40b1fb381b
  recipe:down:module:cart: 879a3dc27fe2
  aurora-shell/import/catalog/Showcase: 8494f343bec3
  aurora-shell/import/cart/Cart: 95bf9643ab7e
  aurora-shell/import/account/Profile: 68250ce4e3c1
  aurora-catalog/call/GET_/api/products: ec8fe9b1e09c
  aurora-account/call/GET_/api/account: a7ddf34d3da3
  aurora-catalog/expose/./Showcase: 294c0171b581
  recipe:down:module:catalog: 49fc185c07d3
  recipe:down:module:account: 40426e48e84d
  recipe:missing:module:cart: 42c5ac0e28ab
  aurora-api/endpoint/GET_/api/account: 395af0916eb3
  recipe:error:GET /api/products: 297aa17f6e13
  recipe:error:POST /api/orders: fe2bd93832ff
  aurora-api/endpoint/POST_/api/orders: 25587b09fc00
  aurora-cart/subscribe/cart:add: c73c7491e528
  recipe:missing:cart:add: 4e9a95ce4977
  recipe:duplicate:cart:add: 01bfde6c72f6
  aurora-account/storage/read_aurora.session: e94d3fc00a35
  recipe:invalid:aurora.session: 0c2f4c3dab2a
  recipe:missing:aurora.session: bda7dfd63079
  aurora-catalog/dependency/@aurora/ui: ce40b1fb381b
  aurora-cart/dependency/@aurora/ui: ce40b1fb381b
  aurora-account/dependency/@aurora/ui: ce40b1fb381b
  aurora-catalog/use/@aurora/ui/Price: 8afa03e2f816
  aurora-cart/use/@aurora/ui/Price: 4d32ef8a14ef
  aurora-shell/remote/catalog: 4475cce6ee38
  aurora-shell/remote/cart: e6ac7420182b
  aurora-shell/remote/account: 3c6295768174
  aurora-shell/shared/react: 2bd25812ca15
  aurora-account/shared/react: a6dd1e7724d2
  aurora-account/shared/react-dom: 5fbfe06add91
  aurora-shell/shared/react-dom: 498029a564e6
  analise/74db0440c67f: São 5 tipos de ligação entre os repositórios. Cada tipo quebra de um jeito, por isso vale saber qual deles está em jogo antes de mudar algo.
  analise/b37b4d327b17: "Gravidade 1: a página inteira fica em branco. cart fora do ar; cart publicado de novo com a tela aberta; aurora.cart guardado com conteúdo corrompido."
  analise/fcb1925f3c38: "Problema: 10 de 11 contratos entre repositórios não aparecem em nenhum teste. Quando um lado muda, o outro só descobre em produção ou no teste manual. Correção sugerida: Comece pelos contratos das telas mais usadas. O laboratório já traz os cenários prontos."
  analise/7eeca597ef56: Um repositório carrega o código de outro no navegador, com a página já aberta. Se o endereço não responder, a parte da tela que depende dele não existe.
  analise/77301c5f2c1a: "Problema: Se cart/Badge não carregar, a tela inteira do aurora-shell pode cair. Nenhum error boundary cobre todos os lugares que usam esse módulo. Suspense só cobre a espera, não a falha. Correção sugerida: Envolva o módulo em um error boundary com uma mensagem de reserva, como nas demais telas protegidas."
  analise/2c7ea0c98a94: Uma tela pede ou envia dados a um serviço. Os dois lados combinam endereço e formato, mas nada no código obriga que continuem combinando.
  analise/046d1e847b1b: "API POST /api/orders: de aurora-cart para aurora-api. Não aparece em nenhum teste."
  analise/79ac9d79766f: 'Defeito `recipe:error%3AGET%20%2Fapi%2Fproducts`: GET /api/products responde erro 500. Visto no laboratório em /: Perde uma parte e avisa: "Não foi possível carregar os produtos" e "Tentar de novo". Esperado: Aparece uma mensagem que não culpa a pessoa. Existe um jeito de tentar de novo. O resto da tela continua utilizável.'
  analise/a428ea842fd4: 'Defeito `recipe:expired%3AGET%20%2Fapi%2Fproducts`: Sessão expira durante GET /api/products. Visto no laboratório em /: Perde uma parte e avisa: "Não foi possível carregar os produtos" e "Tentar de novo". Esperado: A tela pede para entrar de novo. Depois do login, a pessoa volta ao mesmo ponto. Não há repetição infinita de chamadas.'
  analise/75667772ff74: 'Defeito `recipe:invalid%3AGET%20%2Fapi%2Fproducts`: GET /api/products responde num formato diferente. Visto no laboratório em /: Perde uma parte e avisa: "Não foi possível carregar os produtos" e "Tentar de novo". Esperado: A tela trata a resposta como falha. Não aparece "undefined", "NaN" nem um valor vazio como se fosse real.'
  analise/fa4907f15671: "Problema: Ninguém trata a falha de POST /api/orders no aurora-cart. Se a API falhar, a pessoa não sabe se a ação foi concluída e pode repeti-la. Correção sugerida: Trate o erro perto da chamada ou em quem a usa, com uma mensagem e uma forma de tentar de novo."
  analise/f8c25587b4ca: "Problema: aurora-shell procura account na porta 3003, mas aurora-account abre na 3002. Com os dois rodando na mesma máquina, o módulo não é encontrado e a tela dele não abre. Correção sugerida: Use a porta 3003 no aurora-account ou mude o endereço no aurora-shell."
  analise/a5f2b0d07e40: "Problema: aurora-account pede react ^17.0.2, mas o produto roda com ^18.3.1. A página carrega uma versão que este repositório não declara suportar. Às vezes funciona, às vezes só avisa no console. Correção sugerida: Alinhe a versão de react com a do aurora-shell e teste as telas do aurora-account."
  analise/e595c4ae461a: "Problema: aurora-account pede react-dom ^17.0.2, mas o produto roda com ^18.3.1. A página carrega uma versão que este repositório não declara suportar. Às vezes funciona, às vezes só avisa no console. Correção sugerida: Alinhe a versão de react-dom com a do aurora-shell e teste as telas do aurora-account."
---

São 5 tipos de ligação entre os repositórios: módulo remoto [[aurora-shell/import/cart/Badge]], API [[aurora-cart/call/POST_/api/orders]], evento [[aurora-catalog/publish/cart:add]], dado no navegador [[aurora-shell/storage/write_aurora.session]] e pacote [[aurora-shell/dependency/@aurora/ui]].

No módulo remoto vimos uma das falhas mais graves: com o carrinho fora do ar, a página inteira fica em branco. [Simular](recipe:down%3Amodule%3Acart) Além disso, 10 de 11 contratos entre repositórios não aparecem em nenhum teste, então quem muda um lado pode quebrar o outro sem aviso.

No mapa, repare que a aplicação principal carrega peças do catálogo [[aurora-shell/import/catalog/Showcase]], do carrinho [[aurora-shell/import/cart/Cart]] e da conta [[aurora-shell/import/account/Profile]]. Já a API é chamada pelo catálogo [[aurora-catalog/call/GET_/api/products]], pelo carrinho [[aurora-cart/call/POST_/api/orders]] e pela conta [[aurora-account/call/GET_/api/account]].

{{map}}

## Módulo remoto

A aplicação principal busca o código de outro repositório no navegador, com a página já aberta. Por exemplo, a página inicial pede a peça `catalog/Showcase` [[aurora-shell/import/catalog/Showcase]], e o catálogo a oferece com o nome `./Showcase` [[aurora-catalog/expose/./Showcase]].

{{contracts kind:module}}

O estrago de uma falha depende de haver proteção em volta da peça. Sem o catálogo, a tela perde só uma parte e avisa que ele está indisponível. [Simular](recipe:down%3Amodule%3Acatalog) Com a conta fora do ar acontece o mesmo com a área da conta. [Simular](recipe:down%3Amodule%3Aaccount)

O `cart/Badge`, usado no cabeçalho, não tem essa proteção [[aurora-shell/import/cart/Badge]]. Quando o carrinho é publicado de novo com a tela aberta, a página inteira fica em branco. [Simular](recipe:missing%3Amodule%3Acart)

Antes de renomear ou tirar uma peça, combine com o time da aplicação principal, que a pede pelo nome [[aurora-shell/import/cart/Cart]].

## API

Uma tela pede ou envia dados ao `aurora-api`. A conta, por exemplo, envia o token da pessoa ao pedir os dados [[aurora-account/call/GET_/api/account]], e o serviço responde `401` se o token não for o esperado [[aurora-api/endpoint/GET_/api/account]].

{{contracts kind:api}}

Quando a lista de produtos falha, a tela mostra os textos "Não foi possível carregar os produtos" e "Tentar de novo". [Simular](recipe:error%3AGET%20%2Fapi%2Fproducts) O pedido é diferente: o carrinho não trata a falha [[aurora-cart/call/POST_/api/orders]].

Com erro 500 no envio, a tela para em "Enviando pedido…", sem mensagem. A pessoa não sabe se o pedido foi feito e pode repeti-lo. [Simular](recipe:error%3APOST%20%2Fapi%2Forders)

Antes de mudar o endereço ou o formato, combine com quem chama. O serviço recebe os itens do pedido em `items` e recusa uma lista vazia [[aurora-api/endpoint/POST_/api/orders]]. O carrinho monta essa lista com `id` e `quantity` [[aurora-cart/call/POST_/api/orders]].

## Evento

Um módulo avisa que algo aconteceu e outro reage, sem que o primeiro saiba se alguém ouviu. O catálogo dispara `cart:add` com `id`, `name` e `price` [[aurora-catalog/publish/cart:add]], e o carrinho escuta e guarda o item [[aurora-cart/subscribe/cart:add]].

{{contracts kind:event}}

Se o aviso não chega, a tela para em "Carrinho 0", sem mensagem de erro. [Simular](recipe:missing%3Acart%3Aadd) Se chega duas vezes, o que era "Carrinho 1" vira "Carrinho 2". [Simular](recipe:duplicate%3Acart%3Aadd)

Antes de mudar o nome do aviso ou seus campos, combine com o time do outro lado, porque o carrinho usa o que vem no aviso para incluir o item [[aurora-cart/subscribe/cart:add]].

## Dado no navegador

Um módulo grava no navegador e outro lê. A aplicação principal grava a sessão em `aurora.session` [[aurora-shell/storage/write_aurora.session]], e a conta lê dali o `token` [[aurora-account/storage/read_aurora.session]].

{{contracts kind:storage}}

Com esse dado corrompido, o laboratório viu a tela da conta abrir como em um primeiro acesso. [Simular](recipe:invalid%3Aaurora.session) O mesmo aconteceu com o dado apagado. [Simular](recipe:missing%3Aaurora.session)

Antes de mudar o nome da chave ou o campo `token`, avise o time da conta, que depende dos dois [[aurora-account/storage/read_aurora.session]].

## Pacote

O `@aurora/ui` é código compartilhado como dependência, pedido na versão `^1.4.0` pela aplicação principal [[aurora-shell/dependency/@aurora/ui]], pelo catálogo [[aurora-catalog/dependency/@aurora/ui]], pelo carrinho [[aurora-cart/dependency/@aurora/ui]] e pela conta [[aurora-account/dependency/@aurora/ui]].

{{contracts kind:package}}

### Quem usa cada parte

A lista abaixo mostra quais repositórios importam cada componente compartilhado, como o `Price`, usado pelo catálogo e pelo carrinho. [[aurora-catalog/use/@aurora/ui/Price]] [[aurora-cart/use/@aurora/ui/Price]]

{{uses}}

Antes de mudar um componente, avise quem o importa e combine quando cada projeto vai atualizar. [[aurora-catalog/use/@aurora/ui/Price]] [[aurora-shell/dependency/@aurora/ui]]

## Incluir um microfrontend novo

O shell registra o nome e o endereço de cada microfrontend em `rspack.config.mjs`, como faz com o catálogo [[aurora-shell/remote/catalog]], o carrinho [[aurora-shell/remote/cart]] e a conta [[aurora-shell/remote/account]]. A tabela mostra cada passo, com o arquivo e a linha que servem de modelo.

{{newmodule}}

Confira a porta ao copiar o modelo: o shell procura a conta na 3003 [[aurora-shell/remote/account]], mas o `aurora-account` abre na 3002. Com os dois na mesma máquina, a tela da conta não abre.

## Bibliotecas que dividem a mesma página

`react` e `react-dom` são carregadas uma vez só na página. A aplicação principal pede `^18.3.1` [[aurora-shell/shared/react]], mas a conta pede `^17.0.2` para as duas [[aurora-account/shared/react]] [[aurora-account/shared/react-dom]].

{{shared}}

O produto roda com a `^18.3.1`, que a conta não declara suportar [[aurora-account/shared/react]]. Às vezes funciona, às vezes só aparece um aviso no console. Alinhe a versão com a da aplicação principal [[aurora-shell/shared/react-dom]] e teste as telas da conta.
