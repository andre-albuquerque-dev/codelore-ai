---
id: visao-geral
section: start
title: Loja Aurora em uma página
summary: O que a Loja Aurora faz, quais partes a formam e por onde começar.
audience:
  - dev
  - qa
  - manager
author: agent
written: 6b62c318a917
review:
  runtime: assistente
  rounds: 1
  claims:
    supported: 16
    partial: 0
read:
  09f35936b435: 2026-03-02-identidade-visual.md
basis:
  aurora-shell/route//: acfe3ea0ee82
  aurora-shell/route//produto/:id: 41410559721d
  aurora-shell/route//carrinho: 9d46c2eab6bd
  aurora-shell/route//conta: 93affcab3199
  aurora-catalog/container/catalog: c313d9188daf
  aurora-cart/container/cart: 3c0329f9bab3
  aurora-account/container/account: 5fd978341964
  aurora-shell/container/shell: b703c3ace90d
  aurora-catalog/expose/./Showcase: 294c0171b581
  aurora-catalog/expose/./Product: bd63e58f2afd
  aurora-cart/expose/./Cart: 73497c66cc7f
  aurora-cart/expose/./Badge: de0b8d858c60
  aurora-account/expose/./Profile: 85659bc16776
  recipe:down:module:cart: 879a3dc27fe2
  recipe:down:module:catalog: 49fc185c07d3
  recipe:missing:cart:add: 4e9a95ce4977
  analise/aa0079af3c8d: Loja virtual fictícia dividida em microfrontends. Serve para demonstrar o CodeLore com defeitos plantados de propósito.
  analise/bfbd4fc79ddd: "Repositório aurora-shell (Casca da loja): aplicação principal, área Navegação, time Plataforma."
  analise/83c105b59157: "Defeito `recipe:down%3Amodule%3Acart`: cart fora do ar. Visto no laboratório em /: A página inteira fica em branco. Esperado: O cabeçalho e a navegação continuam funcionando. No lugar de cart aparece uma mensagem, não um espaço vazio. A falha fica registrada no monitoramento."
  analise/e1a280f4a88a: 'Defeito `recipe:down%3Amodule%3Acatalog`: catalog fora do ar. Visto no laboratório em /: Perde uma parte e avisa: "O catálogo está indisponível no momento. Tente novamente em alguns minutos". Esperado: O cabeçalho e a navegação continuam funcionando. No lugar de catalog aparece uma mensagem, não um espaço vazio. A falha fica registrada no monitoramento.'
---

A Loja Aurora é uma loja virtual. A pessoa que compra tem uma página inicial [[aurora-shell/route//]], uma página para cada produto [[aurora-shell/route//produto/:id]], um carrinho [[aurora-shell/route//carrinho]] e uma área de conta [[aurora-shell/route//conta]].

A loja é dividida em microfrontends, que são pedaços de tela feitos em projetos separados. Catálogo [[aurora-catalog/container/catalog]], carrinho [[aurora-cart/container/cart]] e conta [[aurora-account/container/account]] se juntam à aplicação principal [[aurora-shell/container/shell]] com uma técnica chamada Module Federation.

No mapa abaixo, procure quem monta a página, quem entrega cada pedaço e de onde vêm os dados.

{{map}}

## O que cada parte faz

Quem entra na loja chega à página inicial, que pertence à aplicação principal, `aurora-shell` [[aurora-shell/route//]]. O catálogo oferece a peça `Showcase` [[aurora-catalog/expose/./Showcase]]. Para o detalhe de um produto, o catálogo oferece a peça `Product` [[aurora-catalog/expose/./Product]].

O carrinho é do `aurora-cart`, que oferece a tela do carrinho [[aurora-cart/expose/./Cart]] e o `Badge` [[aurora-cart/expose/./Badge]]. A área da conta vem do `aurora-account`, na peça `Profile` [[aurora-account/expose/./Profile]].

{{repos}}

## O que é diferente aqui

Quem vem de um sistema em um repositório só costuma se surpreender com três comportamentos:

- Uma parte pode derrubar a tela toda. Com o carrinho fora do ar, a página inteira fica em branco. [Simular](recipe:down%3Amodule%3Acart)
- Nem toda falha tem o mesmo tamanho. Com o catálogo fora do ar, a tela perde só uma parte e avisa: "O catálogo está indisponível no momento. Tente novamente em alguns minutos". [Simular](recipe:down%3Amodule%3Acatalog)
- As partes também dependem de avisos entre si. Se o `aurora-cart` não recebe o aviso `cart:add`, um número fica errado, sem nenhum aviso: mostra 0 em vez de 1. [Simular](recipe:missing%3Acart%3Aadd)

## Por onde começar

- **Vai programar?** Comece por [Rodar na sua máquina](page:rodar-na-sua-maquina).
- **Vai testar?** Veja [O que testar primeiro](page:o-que-testar) e escolha um defeito no [laboratório](view:lab).
- **Precisa decidir algo?** O [painel](view:panel) mostra o que está documentado e onde estão os riscos.
