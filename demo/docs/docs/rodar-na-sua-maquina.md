---
id: rodar-na-sua-maquina
section: start
title: Rodar na sua máquina
summary: O que instalar, o que configurar e em que ordem subir os projetos da loja.
audience:
  - dev
  - qa
author: agent
written: da380544a768
review:
  runtime: assistente
  rounds: 1
  claims:
    supported: 34
    partial: 0
read:
  e0caefffab25: 2026-05-04-guia-de-acesso-para-quem-chega.md
basis:
  aurora-shell/command/start: 51428a872890
  aurora-catalog/command/start: 51428a872890
  acervo/source/2026-05-04-guia-de-acesso-para-quem-chega.md#L13-L13: 26f0177589ef
  acervo/source/2026-05-04-guia-de-acesso-para-quem-chega.md#L32-L32: 7e52cd6d4403
  acervo/source/2026-05-04-guia-de-acesso-para-quem-chega.md#L26-L28: 5aa52243b7ee
  aurora-api/runtime/node: 28ac18520cca
  aurora-shell/runtime/node: 304fcd122a5f
  aurora-catalog/env/API_URL: d32b5d61b21e
  aurora-cart/env/API_URL: 80fa8b8d12e6
  aurora-api/env/PORT: 2bb665285009
  aurora-catalog/source/README.md#L14-L18: 13a4134013b0
  aurora-ui/doc/README.md: 9b9cc83aabb4
  aurora-shell/port/3000: 98da25575b94
  aurora-catalog/port/3001: 36cdbfa1c120
  aurora-shell/doc/README.md: 03c5a9159801
  aurora-shell/remote/account: 3c6295768174
  aurora-cart/port/3002: ece22c6d3b9d
  aurora-account/port/3002: ece22c6d3b9d
  aurora-cart/runtime/node: 26b5b6271a3a
  acervo/source/2026-05-04-guia-de-acesso-para-quem-chega.md#L36-L38: 3cd3b0c1dc93
  analise/a8213064f60e: Você não precisa subir tudo. Escolha a tela em que vai trabalhar e rode só o que ela usa.
  analise/6d4e662829f7: "- **aurora-api tem um .env.example, mas nada nele carrega o arquivo .env.** Defina a variável no terminal antes do comando, ou faça o comando carregar o arquivo, por exemplo com node --env-file=.env. [[aurora-api/env/PORT]]"
  analise/0938b8b7ac93: "- **aurora-catalog tem um .env.example, mas nada nele carrega o arquivo .env.** Defina a variável no terminal antes do comando, ou faça o comando carregar o arquivo, por exemplo com node --env-file=.env. [[aurora-catalog/env/API_URL]]"
  analise/27a54cdde6b0: "Problema: aurora-catalog tem um .env.example, mas nada nele carrega o arquivo .env. Quem copia o exemplo e muda um valor não vê diferença: o código só enxerga as variáveis do terminal. Correção sugerida: Defina a variável no terminal antes do comando, ou faça o comando carregar o arquivo, por exemplo com node --env-file=.env."
  analise/3c8850daa01c: Em cada pasta, instale as dependências uma vez e depois rode o comando da tabela. Os serviços vêm primeiro, para que as telas já encontrem os dados. aurora-ui é biblioteca e não precisa ser iniciada.
  analise/bfbd4fc79ddd: "Repositório aurora-shell (Casca da loja): aplicação principal, área Navegação, time Plataforma."
  analise/19eb6d501d9f: "Problema: aurora-cart e aurora-account usam a mesma porta 3002. Os dois não sobem juntos na mesma máquina, e a mensagem de erro não diz qual é o outro. Correção sugerida: Reserve uma porta para cada repositório e registre a tabela na documentação."
  analise/f8c25587b4ca: "Problema: aurora-shell procura account na porta 3003, mas aurora-account abre na 3002. Com os dois rodando na mesma máquina, o módulo não é encontrado e a tela dele não abre. Correção sugerida: Use a porta 3003 no aurora-account ou mude o endereço no aurora-shell."
---

No fim, você terá rodando no seu computador a tela em que vai trabalhar. Não precisa subir tudo: rode só o que a sua tela usa. A aplicação principal [[aurora-shell/command/start]] e o catálogo [[aurora-catalog/command/start]], por exemplo, têm cada um o seu comando de início.

Primeiro, escolha a sua tela e anote quais projetos ela usa.

{{screens}}

## O que pedir antes

Segundo o guia de acesso, de 04/05/2026, peça acesso à organização da loja no GitHub pelo canal #acessos. Segundo esse guia, a liberação sai no mesmo dia, até as 17h. [[acervo/source/2026-05-04-guia-de-acesso-para-quem-chega.md#L13-L13]] O mesmo guia manda clonar os repositórios lado a lado, na mesma pasta. [[acervo/source/2026-05-04-guia-de-acesso-para-quem-chega.md#L32-L32]] Para conta de teste, ele indica a da cliente Lia. [[acervo/source/2026-05-04-guia-de-acesso-para-quem-chega.md#L26-L28]]

## O que instalar antes

Confira a versão do Node antes de instalar qualquer coisa. O `aurora-api` pede a `18.x` [[aurora-api/runtime/node]], e projetos como a aplicação principal pedem `>=20` [[aurora-shell/runtime/node]].

{{runtime}}

## Variáveis de ambiente

Confira as variáveis dos projetos que vai rodar. No catálogo, a `API_URL` está no `.env.example` e aponta para `http://localhost:4000` [[aurora-catalog/env/API_URL]]. O carrinho também usa a `API_URL`, mas ela não está documentada lá [[aurora-cart/env/API_URL]].

O `aurora-api` e o `aurora-catalog` têm um `.env.example`, mas nada neles carrega o arquivo `.env`. [[aurora-api/env/PORT]] [[aurora-catalog/env/API_URL]] O `README.md` do catálogo ainda manda copiar o exemplo, e a cópia não muda nada. [[aurora-catalog/source/README.md#L14-L18]] [[aurora-catalog/env/API_URL]] Para mudar um valor, defina a variável no terminal antes do comando, ou faça o comando carregar o arquivo, por exemplo com `node --env-file=.env`. [[aurora-catalog/env/API_URL]]

{{env}}

## Subir os projetos

Em cada pasta, instale as dependências uma vez e depois rode o comando da tabela. Suba os serviços primeiro. Sem a `API_URL`, o catálogo, por exemplo, busca os dados na porta `4000` [[aurora-catalog/env/API_URL]]. O `.env.example` do `aurora-api` indica a mesma porta [[aurora-api/env/PORT]].

O `aurora-ui` é uma biblioteca de componentes e não precisa ser iniciada [[aurora-ui/doc/README.md]].

{{setup}}

Para conferir a loja, abra `http://localhost:3000`, a porta da aplicação principal [[aurora-shell/port/3000]]. O catálogo usa a porta `3001` [[aurora-catalog/port/3001]].

## Onde as pessoas travam

- **O comando `npm run start:all` não funciona.** O `README.md` da aplicação principal ainda o ensina, mas ele não existe mais [[aurora-shell/doc/README.md]]. O guia de acesso, de 04/05/2026, também manda rodar esse comando. [[acervo/source/2026-05-04-guia-de-acesso-para-quem-chega.md#L32-L32]] Suba cada projeto pelo comando da tabela acima.
- **Você não acha o arquivo `src/bootstrap/registerRemotes.ts`.** O mesmo `README.md` manda registrar ali as partes novas, mas o arquivo não existe mais [[aurora-shell/doc/README.md]]. Não perca tempo procurando: o endereço da conta, por exemplo, fica em `rspack.config.mjs` da aplicação principal. [[aurora-shell/remote/account]]
- **Carrinho e conta disputam a porta `3002`.** O carrinho [[aurora-cart/port/3002]] e a conta [[aurora-account/port/3002]] usam a mesma porta, então os dois não sobem juntos na mesma máquina. A mensagem de erro não diz qual é o outro. Pare um antes de subir o outro.
- **A tela da conta não abre na loja.** A aplicação principal procura a conta na porta `3003` [[aurora-shell/remote/account]], mas o `aurora-account` abre na `3002` [[aurora-account/port/3002]]. Use a porta `3003` no `aurora-account` ou mude o endereço na aplicação principal.
- **Sua API está em outro endereço.** Sem a `API_URL`, o carrinho usa `http://localhost:4000` [[aurora-cart/env/API_URL]]. Defina essa variável, mesmo que ela não esteja documentada.
- **A versão do Node muda de um projeto para outro.** O `aurora-api` pede a `18.x` [[aurora-api/runtime/node]] e o carrinho pede `>=20` [[aurora-cart/runtime/node]]. Troque de versão ao entrar e ao sair da pasta do `aurora-api`.

## Com quem falar

Segundo o guia de acesso, de 04/05/2026, dúvidas de carrinho e pedidos vão para o canal #loja-carrinho. Segundo o mesmo guia, cabeçalho, rotas e publicação ficam no #loja-plataforma. O guia de acesso também indica o #loja-api para a API, com resposta até o fim do dia seguinte. [[acervo/source/2026-05-04-guia-de-acesso-para-quem-chega.md#L36-L38]]
