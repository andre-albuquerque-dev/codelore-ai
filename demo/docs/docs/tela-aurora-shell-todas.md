---
id: tela-aurora-shell-todas
section: features
title: Cabeçalho da loja
summary: O que fica em volta de todas as telas, por que uma falha aqui apaga a loja inteira e como testar.
audience:
  - dev
  - qa
author: agent
written: 65f9254ad429
review:
  runtime: assistente
  rounds: 2
  claims:
    supported: 49
    partial: 0
read:
  942a532fa25c: 2026-12-14-planning-da-sprint-12.md
  2767a5e5bcd1: 2026-12-14-planning-da-sprint-12.md
  b290a9545bd0: 2026-12-14-planning-da-sprint-12.md
basis:
  aurora-shell/source/src/App.tsx#L22-L33: e65d6f7bf194
  aurora-shell/source/src/components/Header.tsx#L15-L36: 6433264789c7
  aurora-cart/source/src/components/Badge.tsx#L4-L7: e5452e2d9521
  aurora-cart/source/src/store/items.ts#L13-L15: f9b0d17d2c46
  aurora-shell/import/cart/Badge: dee08d2ad62c
  aurora-shell/source/src/components/Header.tsx#L23-L28: 1a6bce760329
  aurora-cart/source/src/store/cartStore.ts#L18-L22: 57b3b9a184f7
  aurora-cart/source/src/store/cartStore.ts#L33-L40: a551ebd7a8a2
  aurora-cart/source/src/components/Badge.tsx#L4-L6: 6f776aa1c144
  aurora-shell/source/src/components/Header.tsx#L29-L35: f3bf4b9c5788
  aurora-shell/source/src/session.ts#L17-L21: 2be81ac4c824
  aurora-shell/source/src/components/Header.tsx#L13-L39: b04e3be31982
  recipe:down:module:cart: 879a3dc27fe2
  aurora-cart/source/src/store/cartStore.ts#L11-L16: b41de63d0047
  aurora-cart/storage/read_aurora.cart: dc5b13b2021f
  aurora-shell/source/src/App.tsx#L11: f5847f157ba9
  aurora-shell/storage/write_aurora.session: c40a4320b180
  aurora-shell/source/src/session.ts#L9-L15: 7b124b6071a1
  aurora-shell/source/src/App.tsx#L24: de466cdf31b2
  aurora-shell/subscribe/session:expired: 1a4069147f97
  aurora-shell/source/src/App.tsx#L13-L24: ca1775737790
  aurora-shell/source/src/components/Header.tsx#L25-L27: 01269c05411d
  aurora-cart/expose/./Badge: de0b8d858c60
  aurora-shell/source/src/pages/HomePage.tsx#L10-L14: 0b4cc2cfbf51
  aurora-shell/source/src/pages/ProductPage.tsx#L10-L14: d87e804310e9
  aurora-shell/source/src/pages/CartPage.tsx#L8-L12: 39da69ee595b
  aurora-shell/source/src/pages/AccountPage.tsx#L8-L12: 51e562fd5df0
  aurora-shell/source/src/session.ts#L17-L20: d1e14513a040
  aurora-account/source/src/components/Profile.tsx#L6-L12: 8498d9184a8a
  aurora-cart/source/src/store/items.ts#L14: 3151c18269e8
  aurora-cart/source/src/store/cartStore.ts#L8: 4e746fea7c78
  aurora-cart/source/src/store/items.ts#L8-L15: 144bf254086d
  aurora-cart/source/src/store/cartStore.ts#L7-L20: 25a404cbad1d
  aurora-shell/testid/greeting: 213bec14a5c8
  aurora-shell/source/src/session.ts#L9-L19: 8301a8e92775
  aurora-shell/source/src/components/Header.tsx#L29-L30: 895621c86220
  recipe:invalid:aurora.session: 0c2f4c3dab2a
  recipe:missing:aurora.session: bda7dfd63079
  recipe:missing:aurora.cart: 0b9968541cb2
  recipe:slow:module:cart: a7d7b86a4542
  recipe:invalid:aurora.cart: be9efae3b3df
  aurora-shell/testid/sign-in: 4d3165115572
  aurora-cart/testid/cart-badge: 0a0980855e87
  acervo/source/2026-12-14-planning-da-sprint-12.md#L94-L108: ac1c27a26912
  acervo/source/2026-12-14-planning-da-sprint-12.md#L94-L112: b3f298f022cc
  recipe:missing:module:cart: 42c5ac0e28ab
  analise/77301c5f2c1a: "Problema: Se cart/Badge não carregar, a tela inteira do aurora-shell pode cair. Nenhum error boundary cobre todos os lugares que usam esse módulo. Suspense só cobre a espera, não a falha. Correção sugerida: Envolva o módulo em um error boundary com uma mensagem de reserva, como nas demais telas protegidas."
  analise/e605564a369c: aurora.cart fica em localStorage, que continua no navegador depois de fechar a aba ou o próprio navegador.
  analise/fc5a83ec5d60: "Os contratos mais urgentes para testar, porque quebraram no laboratório e não aparecem em nenhum teste: cart/Badge."
  analise/b37b4d327b17: "Gravidade 1: a página inteira fica em branco. cart fora do ar; cart publicado de novo com a tela aberta; aurora.cart guardado com conteúdo corrompido."
  analise/17eeb3e49680: "Problema: Um valor corrompido em aurora.cart derruba o aurora-cart. O texto guardado no navegador vai direto para JSON.parse, sem proteção. Basta uma gravação interrompida ou de uma versão antiga. Correção sugerida: Coloque a leitura em um try/catch e recomece com um valor vazio quando ela falhar."
---

O cabeçalho aparece em todas as telas. [[aurora-shell/source/src/App.tsx#L22-L33]] Dele a pessoa volta para o início, abre "Minha conta" ou o "Carrinho", vê quantas unidades tem no carrinho e entra na loja. [[aurora-shell/source/src/components/Header.tsx#L15-L36]] [[aurora-cart/source/src/components/Badge.tsx#L4-L7]] [[aurora-cart/source/src/store/items.ts#L13-L15]]

A casca da loja, o aurora-shell, desenha o cabeçalho, mas o contador do carrinho vem do aurora-cart. [[aurora-shell/import/cart/Badge]]

## O que acontece

Enquanto o contador carrega, a pessoa vê "…" ao lado de "Carrinho". [[aurora-shell/source/src/components/Header.tsx#L23-L28]] Depois aparece a soma das quantidades, e não o número de produtos diferentes. [[aurora-cart/source/src/components/Badge.tsx#L4-L7]] [[aurora-cart/source/src/store/items.ts#L13-L15]] O número muda quando o carrinho é salvo nesta mesma página. [[aurora-cart/source/src/store/cartStore.ts#L18-L22]] [[aurora-cart/source/src/store/cartStore.ts#L33-L40]] [[aurora-cart/source/src/components/Badge.tsx#L4-L6]]

Sem sessão, o cabeçalho mostra o botão "Entrar". Um clique troca o botão por "Olá, Lia", sem pedir senha. [[aurora-shell/source/src/components/Header.tsx#L29-L35]] [[aurora-shell/source/src/session.ts#L17-L21]] O cabeçalho não tem botão para sair. [[aurora-shell/source/src/components/Header.tsx#L13-L39]]

Se o contador não carrega, não é só ele que some: a página inteira fica em branco. [Simular](recipe:down%3Amodule%3Acart)

## Regras

- O contador soma as quantidades de todos os itens. [[aurora-cart/source/src/components/Badge.tsx#L4-L7]] [[aurora-cart/source/src/store/items.ts#L13-L15]]
- Os itens são lidos do navegador, na chave `aurora.cart`, uma vez por carregamento da página. Depois disso, a tela acompanha só os avisos desta janela, e não o que outra aba gravou. [[aurora-cart/source/src/store/cartStore.ts#L11-L16]] [[aurora-cart/source/src/store/cartStore.ts#L33-L40]]
- A leitura do carrinho não tem proteção contra conteúdo corrompido. [[aurora-cart/storage/read_aurora.cart]]
- A sessão fica guardada em `aurora.session` e é lida ao abrir a loja. [[aurora-shell/source/src/App.tsx#L11]] [[aurora-shell/storage/write_aurora.session]]
- Uma sessão que não pode ser lida vale como sessão nenhuma, e o botão "Entrar" aparece. [[aurora-shell/source/src/session.ts#L9-L15]] [[aurora-shell/source/src/App.tsx#L11]] [[aurora-shell/source/src/App.tsx#L24]] [[aurora-shell/source/src/components/Header.tsx#L29-L35]]
- Quando o shell recebe o aviso `session:expired`, ele apaga a sessão e volta a mostrar "Entrar". [[aurora-shell/subscribe/session:expired]] [[aurora-shell/source/src/App.tsx#L13-L24]] [[aurora-shell/source/src/components/Header.tsx#L29-L35]]

## O caminho por dentro

O bloco abaixo mostra o que o cabeçalho carrega e lê em qualquer rota. O passo mais delicado é o contador: ele tem espera enquanto carrega, mas nada que segure uma falha. [[aurora-shell/source/src/components/Header.tsx#L25-L27]] [[aurora-shell/import/cart/Badge]]

{{journey aurora-shell:*}}

## Contratos no caminho

Mudar ou remover `./Badge` no aurora-cart atinge todas as telas, e não só o carrinho. [[aurora-cart/expose/./Badge]] [[aurora-shell/source/src/App.tsx#L22-L33]] As telas têm proteção própria contra falha, mas o cabeçalho fica fora dela. [[aurora-shell/source/src/pages/HomePage.tsx#L10-L14]] [[aurora-shell/source/src/pages/ProductPage.tsx#L10-L14]] [[aurora-shell/source/src/pages/CartPage.tsx#L8-L12]] [[aurora-shell/source/src/pages/AccountPage.tsx#L8-L12]] [[aurora-shell/source/src/App.tsx#L24]]

A sessão é o segundo ponto. O aurora-account lê `aurora.session` direto do navegador e procura o campo `token`, então mude o formato nos dois lados juntos. [[aurora-shell/source/src/session.ts#L17-L20]] [[aurora-account/source/src/components/Profile.tsx#L6-L12]]

{{contracts journey:aurora-shell:*}}

## O que testar

| Faça | O que aparece hoje |
| --- | --- |
| Abra a loja com o carrinho vazio | Contador em 0 [[aurora-cart/source/src/components/Badge.tsx#L4-L7]] [[aurora-cart/source/src/store/items.ts#L14]] [[aurora-cart/source/src/store/cartStore.ts#L8]] |
| Com o carrinho vazio, adicione o mesmo produto duas vezes | Contador em 2 [[aurora-cart/source/src/components/Badge.tsx#L4-L7]] [[aurora-cart/source/src/store/items.ts#L8-L15]] |
| Recarregue com itens no carrinho | O mesmo número de antes [[aurora-cart/source/src/store/cartStore.ts#L7-L20]] [[aurora-cart/source/src/components/Badge.tsx#L4-L7]] |
| Clique em "Entrar" | "Olá, Lia" no lugar do botão [[aurora-shell/source/src/session.ts#L17-L20]] [[aurora-shell/testid/greeting]] |
| Recarregue depois de entrar | A saudação continua [[aurora-shell/source/src/session.ts#L9-L19]] [[aurora-shell/source/src/App.tsx#L11]] [[aurora-shell/source/src/App.tsx#L24]] [[aurora-shell/source/src/components/Header.tsx#L29-L30]] |
| Dispare `session:expired` na janela | O botão "Entrar" volta [[aurora-shell/subscribe/session:expired]] [[aurora-shell/source/src/App.tsx#L13-L24]] [[aurora-shell/source/src/components/Header.tsx#L29-L35]] |
| Entre, abra `/conta`, corrompa `aurora.session` e recarregue | A tela abre como em um primeiro acesso [Simular](recipe:invalid%3Aaurora.session) |
| Entre, abra `/conta`, apague `aurora.session` e recarregue | A tela abre como em um primeiro acesso [Simular](recipe:missing%3Aaurora.session) |
| Com um item no carrinho, apague `aurora.cart` e recarregue | A tela abre como em um primeiro acesso [Simular](recipe:missing%3Aaurora.cart) |
| Atrase o aurora-cart em 5 segundos | "Carrinho …" no cabeçalho durante a espera [Simular](recipe:slow%3Amodule%3Acart) |
| Corrompa `aurora.cart` | Defeito: a página inteira fica em branco [Simular](recipe:invalid%3Aaurora.cart) |

## Como localizar os elementos em um teste

Para saber se a pessoa entrou, procure a saudação ou o botão de entrar: o cabeçalho mostra um ou outro. [[aurora-shell/testid/greeting]] [[aurora-shell/testid/sign-in]] [[aurora-shell/source/src/components/Header.tsx#L29-L35]] O número do carrinho tem identificador próprio, definido no aurora-cart. [[aurora-cart/testid/cart-badge]]

{{testids journey:aurora-shell:*}}

## O que foi combinado

- Na planning de 14/12/2026, o time decidiu pôr o contador do cabeçalho na mesma proteção que a vitrine já tinha. Sem o carrinho, o cabeçalho ficaria só com o link, sem o número. [[acervo/source/2026-12-14-planning-da-sprint-12.md#L94-L108]] Isso ainda não existe: o contador só tem a espera do carregamento, sem a proteção que a vitrine usa. [[aurora-shell/source/src/components/Header.tsx#L23-L28]] [[aurora-shell/source/src/pages/HomePage.tsx#L10-L14]]
- O time decidiu não pôr aviso no cabeçalho, porque quem clicar em "Carrinho" já vê o aviso de indisponível. [[acervo/source/2026-12-14-planning-da-sprint-12.md#L94-L108]] A tela do carrinho tem esse aviso. [[aurora-shell/source/src/pages/CartPage.tsx#L8-L12]]
- Uma pessoa do time prometeu entregar a correção do cabeçalho até o dia 16. [[acervo/source/2026-12-14-planning-da-sprint-12.md#L94-L112]] No código atual, o contador continua sem essa proteção. [[aurora-shell/source/src/components/Header.tsx#L23-L28]]

## Defeitos para simular

O pior resultado é a tela em branco: a pessoa fica sem vitrine, sem conta e sem qualquer aviso. Foi o que se viu com o aurora-cart fora do ar. [Simular](recipe:down%3Amodule%3Acart)

Também aconteceu com o carrinho publicado de novo enquanto a tela estava aberta. [Simular](recipe:missing%3Amodule%3Acart)

Um valor corrompido em `aurora.cart` teve o mesmo efeito. [Simular](recipe:invalid%3Aaurora.cart)

{{recipes journey:aurora-shell:*}}

## Pontos de atenção

A correção sugerida para o contador é colocá-lo em um error boundary, a proteção que mostra uma mensagem de reserva quando uma parte falha. [[aurora-shell/import/cart/Badge]] Para o carrinho corrompido, a sugestão é proteger a leitura e recomeçar com um valor vazio. [[aurora-cart/storage/read_aurora.cart]]

{{findings journey:aurora-shell:*}}
