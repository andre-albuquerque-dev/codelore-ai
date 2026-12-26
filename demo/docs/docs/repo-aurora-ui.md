---
id: repo-aurora-ui
section: repos
title: Componentes
summary: As peças visuais que as telas da loja dividem, para botões, preços e avisos.
audience:
  - dev
  - qa
author: agent
written: a5d6a9ef0908
review:
  runtime: assistente
  rounds: 1
  claims:
    supported: 29
    partial: 0
read:
  09f35936b435: 2026-03-02-identidade-visual.md
basis:
  aurora-ui/source/README.md#L3: c3ca2d48dcdb
  aurora-shell/use/@aurora/ui/Button: 4c7ae1c0cc26
  aurora-cart/use/@aurora/ui/Price: 4d32ef8a14ef
  aurora-account/use/@aurora/ui/Notice: 00bf54f5c1fd
  aurora-shell/dependency/@aurora/ui: ce40b1fb381b
  aurora-catalog/dependency/@aurora/ui: ce40b1fb381b
  aurora-cart/dependency/@aurora/ui: ce40b1fb381b
  aurora-account/dependency/@aurora/ui: ce40b1fb381b
  aurora-ui/test/src/Price.test.ts: eae669d2d8bb
  aurora-ui/dependency/react: cc74bfbff5a2
  aurora-ui/dependency/vitest: dc0fcd0e6662
  aurora-ui/owner/*: 78e03a57fa4c
  aurora-ui/runtime/node: 26b5b6271a3a
  aurora-ui/command/test: 177d987bfea4
  aurora-catalog/use/@aurora/ui/Price: 8afa03e2f816
  aurora-catalog/use/@aurora/ui/Button: 3ac34f4d0d69
  aurora-cart/use/@aurora/ui/Button: f9d58fd5929c
  aurora-shell/use/@aurora/ui/Notice: aa2e71bf29fe
  aurora-catalog/use/@aurora/ui/Notice: e9819b2d602b
  aurora-cart/use/@aurora/ui/Notice: 197904a7b7ca
  acervo/source/2026-03-02-identidade-visual.md#L13: 6763153c1be7
  acervo/source/2026-03-02-identidade-visual.md#L27: cb7f79b85406
  acervo/source/2026-03-02-identidade-visual.md#L36: 96c87227aa01
  acervo/source/2026-03-02-identidade-visual.md#L17-L23: 66ece8093d6e
  acervo/source/2026-03-02-identidade-visual.md#L31-L32: a939fadc9bba
  aurora-ui/doc/README.md: 9b9cc83aabb4
  analise/f4d1c657612f: "Quem depende dele: aurora-account, aurora-cart, aurora-catalog e aurora-shell. Ele não depende de nenhum outro."
  analise/e405d49aa6f9: O código não lê nenhuma variável de ambiente.
  analise/28710871001b: Nenhuma esteira foi encontrada no repositório, nem de teste nem de publicação.
---

Este repositório entrega `Button`, `Price` e `Notice`, os componentes compartilhados da Loja Aurora. [[aurora-ui/source/README.md#L3]] Por exemplo: a casca importa o botão, o carrinho importa o preço e a conta importa o aviso. [[aurora-shell/use/@aurora/ui/Button]] [[aurora-cart/use/@aurora/ui/Price]] [[aurora-account/use/@aurora/ui/Notice]]

Dependem dele, pelo pacote `@aurora/ui`, o `aurora-shell`, o `aurora-catalog`, o `aurora-cart` e o `aurora-account`. Ele não depende de nenhum outro repositório analisado. [[aurora-shell/dependency/@aurora/ui]] [[aurora-catalog/dependency/@aurora/ui]] [[aurora-cart/dependency/@aurora/ui]] [[aurora-account/dependency/@aurora/ui]]

## Quem usa cada componente

A lista abaixo mostra quais repositórios importam `Button`, `Price` e `Notice`; consulte antes de mudar um deles. [[aurora-shell/use/@aurora/ui/Button]] [[aurora-cart/use/@aurora/ui/Price]] [[aurora-account/use/@aurora/ui/Notice]]

{{uses aurora-ui}}

## Onde fica cada coisa

- **Mudar a formatação de preço:** comece pelo teste em `src/Price.test.ts`, que descreve a função `formatPrice`. [[aurora-ui/test/src/Price.test.ts]]
- **Mudar a versão do React ou das ferramentas de teste:** `package.json`. [[aurora-ui/dependency/react]] [[aurora-ui/dependency/vitest]]
- **Saber a quem pedir revisão:** o arquivo `CODEOWNERS`. [[aurora-ui/owner/*]]

## Comandos

{{commands aurora-ui}}

É preciso Node 20 ou mais novo. [[aurora-ui/runtime/node]]

Para ver um componente na tela, use um dos repositórios que o consomem. [[aurora-ui/command/test]] [[aurora-shell/dependency/@aurora/ui]]

## O que configurar

O código não lê nenhuma variável de ambiente. [[aurora-ui/runtime/node]]

## Contratos com outros repositórios

{{contracts aurora-ui}}

- **Nomes `Button`, `Price` e `Notice`:** são o que este pacote oferece. Remover ou renomear um deles pode quebrar os repositórios que o importam. [[aurora-ui/source/README.md#L3]] O `Price`, por exemplo, é importado pelo catálogo e pelo carrinho. [[aurora-catalog/use/@aurora/ui/Price]] [[aurora-cart/use/@aurora/ui/Price]]
- **Versão do pacote:** os quatro pedem `^1.4.0`. Uma mudança incompatível publicada ainda na série 1 pode chegar a eles em uma próxima instalação, sem que ninguém edite o `package.json`. [[aurora-shell/dependency/@aurora/ui]] [[aurora-catalog/dependency/@aurora/ui]] [[aurora-cart/dependency/@aurora/ui]] [[aurora-account/dependency/@aurora/ui]]

## Antes de mudar

**Confira as telas de quem importa o que você mudou.** O `Button` é importado pela casca, pelo catálogo e pelo carrinho. [[aurora-shell/use/@aurora/ui/Button]] [[aurora-catalog/use/@aurora/ui/Button]] [[aurora-cart/use/@aurora/ui/Button]] O `Notice` é importado pela casca, pelo catálogo, pelo carrinho e pela conta. [[aurora-shell/use/@aurora/ui/Notice]] [[aurora-catalog/use/@aurora/ui/Notice]] [[aurora-cart/use/@aurora/ui/Notice]] [[aurora-account/use/@aurora/ui/Notice]]

**Confira a identidade visual da loja.** Segundo o documento de identidade visual, de 02/03/2026, botão começa com verbo, como “Finalizar pedido” ou “Tentar de novo”. [[acervo/source/2026-03-02-identidade-visual.md#L13]] [[acervo/source/2026-03-02-identidade-visual.md#L27]] O documento manda mostrar o preço sempre em reais, com duas casas, como R$ 189,90, em negrito e nunca em vermelho. [[acervo/source/2026-03-02-identidade-visual.md#L36]]

O mesmo documento reserva a cor #8a5a00 para aviso. [[acervo/source/2026-03-02-identidade-visual.md#L17-L23]] Ele pede que toda mensagem de erro diga, nesta ordem, o que aconteceu, o que continua salvo e o que a pessoa pode fazer agora. O documento também manda nunca culpar o cliente nem mostrar código técnico na mensagem de erro. [[acervo/source/2026-03-02-identidade-visual.md#L31-L32]]

## Testes que já existem

{{tests aurora-ui}}

O caso listado protege a formatação do preço em reais. [[aurora-ui/test/src/Price.test.ts]]

## Como uma mudança é publicada

Nenhuma esteira de publicação foi encontrada no repositório. Rode `npm test` antes de entregar. [[aurora-ui/command/test]]

## Quem responde por ele

O `CODEOWNERS` indica duas pessoas por e-mail. Os endereços estão no arquivo do repositório. [[aurora-ui/owner/*]]

## Documentos do próprio repositório

{{documents aurora-ui}}

O `README.md` diz para que o pacote serve. A análise não achou nele nenhuma referência quebrada. [[aurora-ui/doc/README.md]]

## Pontos de atenção

{{findings aurora-ui}}

## O que só uma pessoa pode responder

{{questions aurora-ui}}
