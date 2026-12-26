---
id: repo-aurora-account
section: repos
title: Conta
summary: A área da conta, onde o cliente vê seu nome, e-mail e quantos pedidos fez.
audience:
  - dev
  - qa
author: agent
written: 22eec8d8f053
review:
  runtime: assistente
  rounds: 0
  claims:
    supported: 40
    partial: 0
basis:
  aurora-account/source/src/components/Profile.tsx#L30-L38: d10eee8d3ad4
  aurora-shell/remote/account: 3c6295768174
  aurora-shell/storage/write_aurora.session: c40a4320b180
  aurora-account/call/GET_/api/account: a7ddf34d3da3
  aurora-account/source/src/components/Profile.tsx#L2-L2: 6c10eafe4bd5
  aurora-account/source/src/components/Profile.tsx#L26-L38: 34dbe9adaf54
  aurora-account/source/src/api/account.ts#L9-L16: f2647412c8bb
  aurora-account/source/src/components/Profile.tsx#L6-L12: 8498d9184a8a
  aurora-account/source/src/format/initials.ts#L1-L8: e9f0db69b02b
  aurora-account/runtime/node: 26b5b6271a3a
  aurora-account/command/start: 51428a872890
  aurora-account/port/3002: ece22c6d3b9d
  aurora-account/source/rspack.config.mjs#L7-L7: e5ce268415e7
  aurora-account/source/src/api/account.ts#L1-L1: 0dad7c004038
  aurora-shell/source/src/session.ts#L17-L21: 2be81ac4c824
  aurora-account/source/src/components/Profile.tsx#L8-L8: 8e1311121b28
  aurora-account/source/src/components/Profile.tsx#L26-L26: 0770f24014c5
  aurora-api/source/src/routes/account.ts#L5-L9: 00e1078c9507
  aurora-shell/source/src/session.ts#L18-L18: 180d8c0a2e48
  aurora-api/endpoint/GET_/api/account: 395af0916eb3
  aurora-account/source/src/components/Profile.tsx#L33-L36: cfb032c6e9ae
  aurora-shell/import/account/Profile: 68250ce4e3c1
  aurora-account/expose/./Profile: 85659bc16776
  aurora-account/dependency/react: 186fb0ac3f6c
  aurora-account/shared/react: a6dd1e7724d2
  aurora-account/shared/react-dom: 5fbfe06add91
  aurora-account/source/src/api/account.ts#L14-L16: e0aff201bd8a
  aurora-account/source/src/components/Profile.tsx#L35-L36: f1ab424a3be0
  recipe:invalid:GET /api/account: 9aae9e23b64a
  aurora-account/source/src/api/account.ts#L13-L13: 0dc1f52d334d
  aurora-account/source/src/components/Profile.tsx#L19-L27: 6521d50d8454
  recipe:expired:GET /api/account: ce94d8618ce2
  recipe:error:GET /api/account: b62b38320ced
  aurora-account/source/src/components/Profile.tsx#L6-L15: bb93e2edbd93
  recipe:down:module:account: 40426e48e84d
  aurora-shell/source/src/pages/AccountPage.tsx#L8-L12: 51e562fd5df0
  aurora-account/test/src/format/initials.test.ts: 7e2a229313a6
  aurora-account/command/test: 177d987bfea4
  analise/b8d51f392725: "API GET /api/account: de aurora-account para aurora-api. Não aparece em nenhum teste."
  analise/36f2f4f771f6: "Dado no navegador aurora.session: de aurora-shell para aurora-account. Não aparece em nenhum teste."
  analise/19eb6d501d9f: "Problema: aurora-cart e aurora-account usam a mesma porta 3002. Os dois não sobem juntos na mesma máquina, e a mensagem de erro não diz qual é o outro. Correção sugerida: Reserve uma porta para cada repositório e registre a tabela na documentação."
  analise/e405d49aa6f9: O código não lê nenhuma variável de ambiente.
  analise/6f5f10987a2a: 'Defeito `recipe:expired%3AGET%20%2Fapi%2Faccount`: Sessão expira durante GET /api/account. Visto no laboratório em /conta: Perde uma parte e avisa: "Não foi possível carregar sua conta". Esperado: A tela pede para entrar de novo. Depois do login, a pessoa volta ao mesmo ponto. Não há repetição infinita de chamadas.'
  analise/28710871001b: Nenhuma esteira foi encontrada no repositório, nem de teste nem de publicação.
  analise/c0a9555f7f87: O repositório não informa um responsável.
---

Este repositório entrega a área da conta: nome com iniciais, e-mail e total de pedidos. [[aurora-account/source/src/components/Profile.tsx#L30-L38]]

O `aurora-shell` carrega essa tela. Ela lê a sessão que a casca grava no navegador, busca os dados no `aurora-api` e usa o `aurora-ui` para os avisos. [[aurora-shell/remote/account]] [[aurora-shell/storage/write_aurora.session]] [[aurora-account/call/GET_/api/account]] [[aurora-account/source/src/components/Profile.tsx#L2-L2]]

## Onde fica cada coisa

- **Mudar o que aparece na tela ou os avisos:** `src/components/Profile.tsx`. [[aurora-account/source/src/components/Profile.tsx#L26-L38]]
- **Mudar a chamada à API, seu endereço ou o que é uma resposta válida:** `src/api/account.ts`. [[aurora-account/source/src/api/account.ts#L9-L16]]
- **Mudar como o token da sessão é lido:** a função `readToken`, no mesmo arquivo da tela. [[aurora-account/source/src/components/Profile.tsx#L6-L12]]
- **Mudar as iniciais ao lado do nome:** `src/format/initials.ts`, que usa as duas primeiras palavras do nome. [[aurora-account/source/src/format/initials.ts#L1-L8]]

## Comandos

{{commands aurora-account}}

É preciso Node 20 ou mais novo. [[aurora-account/runtime/node]]

**O `npm run start` não entrega a conta onde a casca procura.** [[aurora-account/command/start]] [[aurora-account/port/3002]] [[aurora-shell/remote/account]] Ele usa a porta 3002, mas o `aurora-shell` busca o módulo na 3003. [[aurora-account/command/start]] [[aurora-account/source/rspack.config.mjs#L7-L7]] A porta 3002 é também a do carrinho, e os dois não sobem juntos. [[aurora-account/port/3002]] [[aurora-shell/remote/account]]

## O que configurar

O código não lê variável de ambiente. O endereço da API está escrito no arquivo como `http://localhost:4000`, e mudá-lo exige editar o código. [[aurora-account/source/src/api/account.ts#L1-L1]]

## Contratos com outros repositórios

{{contracts aurora-account}}

- **Sessão `aurora.session`:** a casca grava, e a conta lê o campo `token`. Se a chave ou o campo mudar lá, a conta passa a pedir que a pessoa entre. [[aurora-shell/source/src/session.ts#L17-L21]] [[aurora-account/source/src/components/Profile.tsx#L8-L8]] [[aurora-account/source/src/components/Profile.tsx#L26-L26]]
- **Token de demonstração:** a API só aceita `demo-token`, o mesmo que a casca grava no login. Trocar em um lado só faz a conta mostrar erro. [[aurora-api/source/src/routes/account.ts#L5-L9]] [[aurora-shell/source/src/session.ts#L18-L18]]
- **Resposta da API:** a tela usa `name`, `email` e `orders`. Renomear um campo na API afeta esta tela. [[aurora-api/endpoint/GET_/api/account]] [[aurora-account/source/src/components/Profile.tsx#L33-L36]]
- **Módulo `./Profile`:** a casca o pede por esse nome. [[aurora-shell/import/account/Profile]] [[aurora-account/expose/./Profile]]

## Antes de mudar

**A versão de React está desalinhada.** O `package.json` pede `react` na versão `^18.3.1`, mas a configuração do módulo declara `^17.0.2` para `react` e `react-dom`. Teste a tela dentro da casca ao mexer nisso. [[aurora-account/dependency/react]] [[aurora-account/shared/react]] [[aurora-account/shared/react-dom]]

**Só o `name` é conferido na resposta.** Sem `email` ou `orders`, a tela abre com o dado em branco, sem aviso. [[aurora-account/source/src/api/account.ts#L14-L16]] [[aurora-account/source/src/components/Profile.tsx#L35-L36]] Com [um formato diferente](recipe:invalid%3AGET%20%2Fapi%2Faccount) no laboratório, apareceu "Não foi possível carregar sua conta".

**O aviso de erro não oferece nova tentativa.** Qualquer falha, inclusive a recusa do token, mostra o mesmo texto e não encerra a sessão. [[aurora-account/source/src/api/account.ts#L13-L13]] [[aurora-account/source/src/components/Profile.tsx#L19-L27]] Para ver, simule [sessão expirada](recipe:expired%3AGET%20%2Fapi%2Faccount) ou [erro 500](recipe:error%3AGET%20%2Fapi%2Faccount).

**O token é lido só quando a tela é montada.** Se você editar a sessão no navegador para testar, recarregue a página. Um valor ilegível é tratado como visitante. [[aurora-account/source/src/components/Profile.tsx#L6-L15]]

**Se o módulo não carregar, a casca cobre.** No laboratório, com a [conta fora do ar](recipe:down%3Amodule%3Aaccount), só essa área foi trocada por um aviso. [[aurora-shell/source/src/pages/AccountPage.tsx#L8-L12]]

## Testes que já existem

{{tests aurora-account}}

O único caso listado protege as iniciais: a primeira letra dos dois primeiros nomes. A tela, a chamada à API e a leitura da sessão não têm teste listado. [[aurora-account/test/src/format/initials.test.ts]]

## Como uma mudança é publicada

Nenhuma esteira de publicação foi encontrada no repositório. Rode `npm test` antes de entregar. [[aurora-account/command/test]]

## Quem responde por ele

O repositório não informa um responsável. Como a casca carrega esta tela, avise quem cuida dela antes de publicar uma mudança. [[aurora-shell/remote/account]]

## Pontos de atenção

{{findings aurora-account}}

## O que só uma pessoa pode responder

{{questions aurora-account}}

Dê prioridade a essas respostas.
