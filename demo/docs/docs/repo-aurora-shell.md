---
id: repo-aurora-shell
section: repos
title: Casca da loja
summary: "É a moldura da loja: cabeçalho, navegação e as telas que juntam catálogo, carrinho e conta."
audience:
  - dev
  - qa
author: agent
written: 24852f478b7f
review:
  runtime: assistente
  rounds: 0
  claims:
    supported: 46
    partial: 0
basis:
  aurora-shell/source/src/App.tsx#L22-L34: 12102bece59c
  aurora-shell/remote/catalog: 4475cce6ee38
  aurora-shell/remote/cart: e6ac7420182b
  aurora-shell/remote/account: 3c6295768174
  aurora-shell/dependency/@aurora/ui: ce40b1fb381b
  aurora-shell/source/src/App.tsx#L26-L31: 30cd3f77bb7a
  aurora-shell/source/src/components/Header.tsx#L13-L39: b04e3be31982
  aurora-shell/source/src/pages/HomePage.tsx#L10-L14: 0b4cc2cfbf51
  aurora-shell/source/src/pages/ProductPage.tsx#L10-L14: d87e804310e9
  aurora-shell/source/src/pages/CartPage.tsx#L8-L12: 39da69ee595b
  aurora-shell/source/src/pages/AccountPage.tsx#L8-L12: 51e562fd5df0
  aurora-shell/source/src/session.ts#L9-L25: 0a7d20c558b7
  aurora-shell/runtime/node: 304fcd122a5f
  aurora-shell/command/start: 51428a872890
  aurora-shell/port/3000: 98da25575b94
  aurora-account/source/rspack.config.mjs#L7-L7: e5ce268415e7
  aurora-shell/import/cart/Badge: dee08d2ad62c
  aurora-shell/import/cart/Cart: 95bf9643ab7e
  aurora-shell/import/catalog/Showcase: 8494f343bec3
  aurora-shell/import/catalog/Product: b02235d9c278
  aurora-shell/import/account/Profile: 68250ce4e3c1
  aurora-shell/source/src/session.ts#L17-L21: 2be81ac4c824
  aurora-account/source/src/components/Profile.tsx#L6-L12: 8498d9184a8a
  aurora-account/source/src/components/Profile.tsx#L26-L26: 0770f24014c5
  aurora-shell/source/src/pages/HomePage.tsx#L12-L12: 5fcefe82d9e9
  aurora-shell/source/src/components/Header.tsx#L23-L28: 1a6bce760329
  recipe:down:module:cart: 879a3dc27fe2
  recipe:missing:module:cart: 42c5ac0e28ab
  aurora-shell/source/src/components/RemoteBoundary.tsx#L9-L19: fb1f29bc8753
  recipe:down:module:catalog: 49fc185c07d3
  recipe:down:module:account: 40426e48e84d
  aurora-shell/source/src/pages/ProductPage.tsx#L10-L10: 5f43a5d76ba2
  aurora-shell/source/src/App.tsx#L30-L30: 645d324f3e9f
  aurora-shell/shared/react: 2bd25812ca15
  aurora-account/source/rspack.config.mjs#L29-L32: 1a7725970c9e
  aurora-shell/source/src/App.tsx#L13-L20: 33db857d6ca6
  aurora-shell/test/src/components/RemoteBoundary.test.tsx: e5ce47dd080a
  aurora-shell/test/e2e/purchase.spec.ts: 3d22e0aa286a
  aurora-shell/pipeline/CI: d8640031ffa9
  aurora-shell/command/e2e: ee2815e18fd2
  aurora-shell/owner/*: 78e03a57fa4c
  aurora-shell/owner//src/pages/: e025b85a832b
  aurora-shell/doc/README.md: 03c5a9159801
  analise/7bef5faca98a: "Nenhum outro repositório analisado depende dele. Do que ele depende: aurora-account, aurora-cart, aurora-catalog e aurora-ui."
  analise/f8c25587b4ca: "Problema: aurora-shell procura account na porta 3003, mas aurora-account abre na 3002. Com os dois rodando na mesma máquina, o módulo não é encontrado e a tela dele não abre. Correção sugerida: Use a porta 3003 no aurora-account ou mude o endereço no aurora-shell."
  analise/e405d49aa6f9: O código não lê nenhuma variável de ambiente.
  analise/77301c5f2c1a: "Problema: Se cart/Badge não carregar, a tela inteira do aurora-shell pode cair. Nenhum error boundary cobre todos os lugares que usam esse módulo. Suspense só cobre a espera, não a falha. Correção sugerida: Envolva o módulo em um error boundary com uma mensagem de reserva, como nas demais telas protegidas."
  analise/26f30f9c52d8: "Problema: aurora-shell espera session:expired, que ninguém publica. O comportamento ligado a esse evento nunca acontece no produto de hoje. Correção sugerida: Verifique se quem publicava mudou o nome do evento ou se o código que escuta pode sair."
  analise/9d1cf2ec4abc: "Módulo remoto account/Profile: de aurora-shell para aurora-account. Não aparece em nenhum teste."
  analise/5694b4e6570a: "Módulo remoto cart/Badge: de aurora-shell para aurora-cart. Não aparece em nenhum teste."
  analise/e69c8066153d: "Módulo remoto cart/Cart: de aurora-shell para aurora-cart. Não aparece em nenhum teste."
  analise/7e5cdca93a0f: "Módulo remoto catalog/Product: de aurora-shell para aurora-catalog. Não aparece em nenhum teste."
  analise/a14e46574aaf: "Módulo remoto catalog/Showcase: de aurora-shell para aurora-catalog. Não aparece em nenhum teste."
  analise/36f2f4f771f6: "Dado no navegador aurora.session: de aurora-shell para aurora-account. Não aparece em nenhum teste."
  analise/5fac18b0b053: "Problema: A esteira do aurora-shell não roda o teste e2e. Ele só protege o produto quando alguém lembra de rodar na própria máquina. Correção sugerida: Inclua esse comando em .github/workflows/ci.yml ou registre quando ele deve ser rodado à mão."
  analise/721d7275a87a: Time Plataforma.
---

Este repositório entrega o cabeçalho, a navegação e as quatro telas da loja: início, produto, carrinho e conta. [[aurora-shell/source/src/App.tsx#L22-L34]]

Nenhum outro repositório analisado depende dele. Ele carrega telas de `aurora-catalog`, `aurora-cart` e `aurora-account` enquanto a loja roda, e usa componentes de `aurora-ui`. [[aurora-shell/remote/catalog]] [[aurora-shell/remote/cart]] [[aurora-shell/remote/account]] [[aurora-shell/dependency/@aurora/ui]]

## Onde fica cada coisa

- **Criar ou mudar um endereço da loja:** as rotas `/`, `/produto/:id`, `/carrinho` e `/conta` estão juntas em `src/App.tsx`. [[aurora-shell/source/src/App.tsx#L26-L31]]
- **Mudar o topo (links, saudação, botão Entrar):** tudo está em `src/components/Header.tsx`. [[aurora-shell/source/src/components/Header.tsx#L13-L39]]
- **Mudar o aviso de uma tela que não carregou:** cada página passa sua própria mensagem. O texto do catálogo, por exemplo, está na página inicial. [[aurora-shell/source/src/pages/HomePage.tsx#L10-L14]] [[aurora-shell/source/src/pages/ProductPage.tsx#L10-L14]] [[aurora-shell/source/src/pages/CartPage.tsx#L8-L12]] [[aurora-shell/source/src/pages/AccountPage.tsx#L8-L12]]
- **Mudar o login ou a saída:** `src/session.ts` lê, grava e apaga a sessão. O login de hoje é fictício: sempre grava o token `demo-token` e o nome `Lia`. [[aurora-shell/source/src/session.ts#L9-L25]]
- **Apontar para outro endereço de um remote (parte carregada de outro repositório):** os três endereços estão em `rspack.config.mjs`. [[aurora-shell/remote/catalog]] [[aurora-shell/remote/cart]] [[aurora-shell/remote/account]]

## Comandos

{{commands aurora-shell}}

É preciso Node 20 ou mais novo. [[aurora-shell/runtime/node]]

O `npm start` serve a casca na porta 3000. Os remotes são procurados em outras portas locais, então suba cada um no seu repositório. [[aurora-shell/command/start]] [[aurora-shell/port/3000]] [[aurora-shell/remote/catalog]] [[aurora-shell/remote/cart]] [[aurora-shell/remote/account]]

Atenção à conta: a casca a procura na porta 3003, mas o `aurora-account` está configurado para a 3002, a mesma do carrinho. [[aurora-shell/remote/account]] [[aurora-account/source/rspack.config.mjs#L7-L7]] [[aurora-shell/remote/cart]] Com a casca e a conta rodando na mesma máquina, a tela de conta não abre. [[aurora-shell/remote/account]] [[aurora-account/source/rspack.config.mjs#L7-L7]]

## O que configurar

O código não lê nenhuma variável de ambiente. Os endereços dos remotes são fixos e apontam para `localhost`. [[aurora-shell/remote/catalog]] [[aurora-shell/remote/cart]] [[aurora-shell/remote/account]]

## Contratos com outros repositórios

{{contracts aurora-shell}}

- **Nomes dos módulos:** a casca pede `cart/Badge`, `cart/Cart`, `catalog/Showcase`, `catalog/Product` e `account/Profile`. Renomear um deles no repositório de origem quebra o pedido feito aqui. [[aurora-shell/import/cart/Badge]] [[aurora-shell/import/cart/Cart]] [[aurora-shell/import/catalog/Showcase]] [[aurora-shell/import/catalog/Product]] [[aurora-shell/import/account/Profile]]
- **Sessão no navegador:** a casca grava `aurora.session` e a tela de conta lê dali o campo `token`. Mudar a chave ou o campo aqui faz a conta tratar a pessoa como visitante. [[aurora-shell/source/src/session.ts#L17-L21]] [[aurora-account/source/src/components/Profile.tsx#L6-L12]] [[aurora-account/source/src/components/Profile.tsx#L26-L26]]
- **Escolha de produto:** a vitrine avisa qual `id` foi escolhido pela função `onSelect`, e a casca abre a página do produto. [[aurora-shell/source/src/pages/HomePage.tsx#L12-L12]]

## Antes de mudar

**O contador do carrinho pode derrubar a loja inteira.** Ele fica no topo, fora de qualquer proteção contra falha: há só a espera do carregamento. [[aurora-shell/source/src/components/Header.tsx#L23-L28]] No laboratório, a página ficou em branco com o carrinho [fora do ar](recipe:down%3Amodule%3Acart) e também quando ele foi [publicado de novo com a tela aberta](recipe:missing%3Amodule%3Acart).

**Proteja todo módulo remoto novo.** As quatro páginas envolvem o conteúdo em `RemoteBoundary`, que troca a tela que falhou por um aviso. [[aurora-shell/source/src/components/RemoteBoundary.tsx#L9-L19]] [[aurora-shell/source/src/pages/HomePage.tsx#L10-L14]] [[aurora-shell/source/src/pages/ProductPage.tsx#L10-L14]] [[aurora-shell/source/src/pages/CartPage.tsx#L8-L12]] [[aurora-shell/source/src/pages/AccountPage.tsx#L8-L12]] No laboratório, o catálogo [fora do ar](recipe:down%3Amodule%3Acatalog) e a conta [fora do ar](recipe:down%3Amodule%3Aaccount) tiraram só uma parte da tela, com aviso.

**O aviso de falha não se desfaz sozinho.** Na página de produto, a proteção é recriada quando o `id` muda. Na conta, a tela é recriada quando o token da sessão muda. [[aurora-shell/source/src/components/RemoteBoundary.tsx#L9-L19]] [[aurora-shell/source/src/pages/ProductPage.tsx#L10-L10]] [[aurora-shell/source/src/App.tsx#L30-L30]]

**As versões de React não combinam com a conta.** A casca exige uma única cópia de React na faixa `^18.3.1`. O `aurora-account` declara `^17.0.2`. Confira isso antes de atualizar o React. [[aurora-shell/shared/react]] [[aurora-account/source/rspack.config.mjs#L29-L32]]

**O tratamento de sessão expirada nunca roda hoje.** A casca sai da conta ao receber `session:expired`, mas nenhum repositório analisado publica esse evento. [[aurora-shell/source/src/App.tsx#L13-L20]]

## Testes que já existem

{{tests aurora-shell}}

O teste de unidade cobre a troca para o aviso depois de um erro ao desenhar a tela. O de ponta a ponta adiciona um produto e finaliza o pedido. [[aurora-shell/test/src/components/RemoteBoundary.test.tsx]] [[aurora-shell/test/e2e/purchase.spec.ts]]

Nos testes analisados, nenhum dos cinco módulos remotos aparece, nem a chave `aurora.session`. Ao mudar um deles, teste à mão. [[aurora-shell/test/src/components/RemoteBoundary.test.tsx]] [[aurora-shell/test/e2e/purchase.spec.ts]]

## Como uma mudança é publicada

{{pipelines aurora-shell}}

O fluxo `CI` roda em cada pull request e em cada push, com um único job, `test`, que roda os comandos `test` e `build`. [[aurora-shell/pipeline/CI]]

O teste de ponta a ponta, `e2e`, fica fora da esteira: ele não roda sozinho quando você abre um pull request. Rode-o na sua máquina. [[aurora-shell/command/e2e]] [[aurora-shell/pipeline/CI]]

## Quem responde por ele

Time Plataforma. O `CODEOWNERS` indica duas pessoas para o repositório e uma para a pasta `src/pages/`, por e-mail. [[aurora-shell/owner/*]] [[aurora-shell/owner//src/pages/]]

## Documentos do próprio repositório

{{documents aurora-shell}}

Não siga o `README.md` para rodar ou incluir um remote. Ele cita `npm run start:all` e `src/bootstrap/registerRemotes.ts`, que não existem mais. [[aurora-shell/doc/README.md]]

## Pontos de atenção

{{findings aurora-shell}}

## O que só uma pessoa pode responder

{{questions aurora-shell}}
