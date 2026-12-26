---
id: tela-aurora-shell-conta
section: features
title: Minha conta
summary: Os dados que a pessoa vê sobre a própria conta, como a sessão decide o que aparece e como testar.
audience:
  - dev
  - qa
author: agent
written: ce4119edbf2f
review:
  runtime: assistente
  rounds: 0
  claims:
    supported: 47
    partial: 0
basis:
  aurora-account/source/src/components/Profile.tsx#L30-L37: 65b77721ae01
  aurora-shell/source/src/components/Header.tsx#L20-L22: c285da8b92c5
  aurora-account/source/src/components/Profile.tsx#L26-L38: 34dbe9adaf54
  aurora-shell/import/account/Profile: 68250ce4e3c1
  aurora-account/call/GET_/api/account: a7ddf34d3da3
  aurora-account/source/src/components/Profile.tsx#L19-L26: 7b7388083bdc
  aurora-shell/source/src/session.ts#L17-L21: 2be81ac4c824
  aurora-shell/source/src/components/Header.tsx#L29-L35: f3bf4b9c5788
  aurora-shell/route//conta: 93affcab3199
  aurora-shell/source/src/pages/AccountPage.tsx#L9-L11: e80bf6e7c94b
  aurora-account/source/src/components/Profile.tsx#L28: a4a83242f890
  aurora-account/source/src/api/account.ts#L13-L16: 38eeebc08803
  aurora-account/source/src/components/Profile.tsx#L27: 35f40f5d5c42
  aurora-shell/source/src/pages/AccountPage.tsx#L8-L12: 51e562fd5df0
  aurora-account/source/src/components/Profile.tsx#L19-L24: 1120eb0c9560
  aurora-api/source/src/routes/account.ts#L6-L9: 19d6f80297d3
  aurora-account/source/src/components/Profile.tsx#L6-L12: 8498d9184a8a
  aurora-shell/source/src/session.ts#L9-L15: 7b124b6071a1
  aurora-account/source/src/format/initials.ts#L1-L8: e9f0db69b02b
  aurora-shell/source/src/components/Header.tsx#L29-L30: 895621c86220
  aurora-account/source/src/api/account.ts#L1: 0dad7c004038
  aurora-shell/subscribe/session:expired: 1a4069147f97
  aurora-shell/source/src/App.tsx#L13-L20: 33db857d6ca6
  aurora-account/source/src/api/account.ts#L9-L17: 402ae7263f77
  aurora-account/source/src/components/Profile.tsx#L21-L27: f915e65763c7
  aurora-shell/source/src/session.ts#L17-L20: d1e14513a040
  aurora-account/storage/read_aurora.session: e94d3fc00a35
  aurora-account/source/src/components/Profile.tsx#L26: 0770f24014c5
  aurora-account/source/rspack.config.mjs#L29-L32: 1a7725970c9e
  aurora-account/testid/account-anonymous: 2ee734ba6823
  aurora-api/endpoint/GET_/api/account: 395af0916eb3
  aurora-account/source/src/format/initials.ts#L2-L7: f4d39425a53e
  aurora-api/source/src/routes/account.ts#L10: 88d22be1a2f8
  aurora-account/source/src/components/Profile.tsx#L15-L24: 9244e05349f1
  aurora-api/source/src/routes/account.ts#L7-L8: 1706ead534c2
  recipe:error:GET /api/account: b62b38320ced
  recipe:expired:GET /api/account: ce94d8618ce2
  recipe:slow:GET /api/account: 498b2b1305d4
  recipe:slow:module:account: 87b7bda285e8
  aurora-account/testid/account-error: 8e6eb7f83985
  aurora-account/testid/account: 9dc8f40664c9
  recipe:down:module:account: 40426e48e84d
  recipe:missing:module:account: 10882509b4be
  recipe:invalid:GET /api/account: 9aae9e23b64a
  recipe:invalid:aurora.session: 0c2f4c3dab2a
  recipe:missing:aurora.session: bda7dfd63079
  analise/b8d51f392725: "API GET /api/account: de aurora-account para aurora-api. Não aparece em nenhum teste."
---

Aqui a pessoa vê seu nome, seu e-mail e quantos pedidos já fez. [[aurora-account/source/src/components/Profile.tsx#L30-L37]] Ela chega pelo link "Minha conta", no cabeçalho. [[aurora-shell/source/src/components/Header.tsx#L20-L22]] A tela só consulta: ela não tem botão nem campo para alterar esses dados. [[aurora-account/source/src/components/Profile.tsx#L26-L38]]

O aurora-shell monta a rota e carrega o perfil do aurora-account. [[aurora-shell/import/account/Profile]] Os dados vêm do aurora-api. [[aurora-account/call/GET_/api/account]]

## O que acontece

O que a pessoa vê depende da sessão guardada no navegador. Sem sessão, aparece "Entre para ver sua conta.". [[aurora-account/source/src/components/Profile.tsx#L19-L26]] O botão "Entrar", no cabeçalho, não pede senha: ele guarda uma sessão fixa com o nome Lia. [[aurora-shell/source/src/session.ts#L17-L21]] [[aurora-shell/source/src/components/Header.tsx#L29-L35]] Se a pessoa entra estando nesta tela, o perfil é montado de novo e passa a buscar a conta. [[aurora-shell/route//conta]]

Com sessão, a pessoa pode ver "Carregando…" e depois "Carregando conta…". [[aurora-shell/source/src/pages/AccountPage.tsx#L9-L11]] [[aurora-account/source/src/components/Profile.tsx#L28]] Quando chega uma resposta com status de sucesso e nome em texto, aparecem as iniciais, o nome, o e-mail e "Pedidos realizados". [[aurora-account/source/src/api/account.ts#L13-L16]] [[aurora-account/source/src/components/Profile.tsx#L30-L37]]

Se a busca falha, fica só "Não foi possível carregar sua conta.", sem botão para tentar de novo. [[aurora-account/source/src/components/Profile.tsx#L27]] Se o próprio perfil não carrega, o aviso é "A área da conta está indisponível no momento.". [[aurora-shell/source/src/pages/AccountPage.tsx#L8-L12]]

## Regras

- A busca só é feita quando existe um token na sessão. [[aurora-account/source/src/components/Profile.tsx#L19-L24]]
- Ao buscar a conta, a API só aceita o token `demo-token`. Com qualquer outro, essa busca recebe o status 401. [[aurora-api/source/src/routes/account.ts#L6-L9]]
- A sessão fica na chave `aurora.session` do navegador. Um conteúdo que não pode ser lido vale como sessão nenhuma. [[aurora-account/source/src/components/Profile.tsx#L6-L12]] [[aurora-shell/source/src/session.ts#L9-L15]]
- Uma resposta só é aceita com status de sucesso e nome em texto. E-mail e número de pedidos não são conferidos. [[aurora-account/source/src/api/account.ts#L13-L16]]
- As iniciais são a primeira letra das duas primeiras palavras do nome, em maiúsculas. [[aurora-account/source/src/format/initials.ts#L1-L8]]
- O nome na saudação do cabeçalho vem da sessão guardada, e não da conta buscada na API. [[aurora-shell/source/src/components/Header.tsx#L29-L30]]
- O endereço da API está fixo em `http://localhost:4000` no aurora-account. [[aurora-account/source/src/api/account.ts#L1]]

Uma resposta 401 não encerra a sessão por aqui. [[aurora-api/source/src/routes/account.ts#L6-L9]] O shell encerra a sessão quando recebe o aviso `session:expired`. [[aurora-shell/subscribe/session:expired]] [[aurora-shell/source/src/App.tsx#L13-L20]] A busca da conta apenas gera um erro, sem emitir esse aviso. [[aurora-account/source/src/api/account.ts#L9-L17]] Pelo código, a pessoa continua com a saudação no cabeçalho e vê o erro na tela. [[aurora-shell/source/src/components/Header.tsx#L29-L30]] [[aurora-account/source/src/components/Profile.tsx#L21-L27]]

## O caminho por dentro

O bloco abaixo vai da rota à leitura da sessão e à busca da conta. No caminho do token, o shell o grava e o aurora-account o lê direto do navegador. [[aurora-shell/source/src/session.ts#L17-L20]] [[aurora-account/storage/read_aurora.session]]

{{journey aurora-shell:/conta}}

## Contratos no caminho

Antes de mudar o formato de `aurora.session`, mude os dois lados juntos. O perfil procura o campo `token` e, sem ele, pede para a pessoa entrar. [[aurora-account/source/src/components/Profile.tsx#L6-L12]] [[aurora-account/source/src/components/Profile.tsx#L26]]

O aurora-account declara o React `^17.0.2` como instância única compartilhada. [[aurora-account/source/rspack.config.mjs#L29-L32]] Confira a versão usada pelo shell antes de atualizar um dos lados.

{{contracts journey:aurora-shell:/conta}}

## O que testar

| Faça | O que aparece hoje |
| --- | --- |
| Abra a tela sem sessão | "Entre para ver sua conta." [[aurora-account/testid/account-anonymous]] |
| Clique em "Entrar" estando na tela | Lia Moraes, o e-mail e 3 pedidos [[aurora-shell/route//conta]] [[aurora-api/endpoint/GET_/api/account]] |
| Confira as iniciais dessa conta | LM [[aurora-account/source/src/format/initials.ts#L2-L7]] [[aurora-api/source/src/routes/account.ts#L10]] |
| Recarregue com a sessão guardada | A conta é buscada de novo [[aurora-account/source/src/components/Profile.tsx#L15-L24]] |
| Troque o token guardado por outro | O erro de carregamento [[aurora-api/source/src/routes/account.ts#L7-L8]] [[aurora-account/source/src/components/Profile.tsx#L27]] |
| Grave um texto inválido em `aurora.session` e recarregue | "Entre para ver sua conta." [[aurora-account/source/src/components/Profile.tsx#L6-L12]] [[aurora-account/source/src/components/Profile.tsx#L26]] |
| Faça a API responder erro 500 | "Não foi possível carregar sua conta" [Simular](recipe:error%3AGET%20%2Fapi%2Faccount) |
| Expire a sessão durante a busca | O mesmo aviso de erro [Simular](recipe:expired%3AGET%20%2Fapi%2Faccount) |
| Atrase a API em 5 segundos | "Carregando conta…" durante a espera [Simular](recipe:slow%3AGET%20%2Fapi%2Faccount) |
| Atrase o aurora-account em 5 segundos | "Carregando…" durante a espera [Simular](recipe:slow%3Amodule%3Aaccount) |

## Como localizar os elementos em um teste

Dentro do perfil, três identificadores separam os estados sem sessão, com erro e com a conta carregada. [[aurora-account/testid/account-anonymous]] [[aurora-account/testid/account-error]] [[aurora-account/testid/account]]

{{testids journey:aurora-shell:/conta}}

## Defeitos para simular

Com o aurora-account fora do ar, a pessoa perde essa parte da tela e lê que a conta está indisponível. [Simular](recipe:down%3Amodule%3Aaccount) O mesmo apareceu com o perfil publicado de novo com a tela aberta. [Simular](recipe:missing%3Amodule%3Aaccount)

Numa resposta em formato diferente, a pessoa vê "Não foi possível carregar sua conta". [Simular](recipe:invalid%3AGET%20%2Fapi%2Faccount)

Com a sessão corrompida ou apagada, esta tela abre como em um primeiro acesso. [Simular](recipe:invalid%3Aaurora.session) [Simular](recipe:missing%3Aaurora.session)

{{recipes journey:aurora-shell:/conta}}
