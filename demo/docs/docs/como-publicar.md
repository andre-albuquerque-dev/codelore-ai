---
id: como-publicar
section: operation
title: Como uma mudança chega às pessoas
summary: O que roda sozinho antes de uma mudança chegar a quem usa a loja, e o que conferir antes de publicar.
audience:
  - dev
  - manager
author: agent
written: 0a9f62aad229
review:
  runtime: assistente
  rounds: 1
  claims:
    supported: 22
    partial: 0
read:
  94f49075d08f: 2026-12-14-planning-da-sprint-12.md
  e0caefffab25: 2026-05-04-guia-de-acesso-para-quem-chega.md
basis:
  aurora-shell/pipeline/CI: d8640031ffa9
  aurora-catalog/pipeline/CI: 4b32b6026eaf
  aurora-api/pipeline/Testes: 2ea72a53a290
  acervo/source/2026-05-04-guia-de-acesso-para-quem-chega.md#L19-L22: db7d7f4533b2
  acervo/source/2026-05-04-guia-de-acesso-para-quem-chega.md#L37-L37: 097da2e1762a
  aurora-cart/command/test: 177d987bfea4
  aurora-account/command/test: 177d987bfea4
  aurora-ui/command/test: 177d987bfea4
  acervo/source/2026-12-14-planning-da-sprint-12.md#L118-L126: a55e45694153
  aurora-shell/import/cart/Badge: dee08d2ad62c
  aurora-shell/command/e2e: ee2815e18fd2
  recipe:down:module:cart: 879a3dc27fe2
  recipe:missing:module:cart: 42c5ac0e28ab
  recipe:invalid:aurora.cart: be9efae3b3df
  recipe:error:POST /api/orders: fe2bd93832ff
  analise/862983c1a217: Não encontramos nenhuma esteira em aurora-cart, aurora-account e aurora-ui, nem de teste nem de publicação.
  analise/bfbd4fc79ddd: "Repositório aurora-shell (Casca da loja): aplicação principal, área Navegação, time Plataforma."
  analise/41cf568526b0: "- Cuidado especial: se cart/Badge não carregar, a tela inteira do aurora-shell pode cair [[aurora-shell/import/cart/Badge]]."
  analise/b37b4d327b17: "Gravidade 1: a página inteira fica em branco. cart fora do ar; cart publicado de novo com a tela aberta; aurora.cart guardado com conteúdo corrompido."
---

Entre aprovar uma mudança e ela chegar a quem usa a loja, parte do caminho não aparece no código. Encontramos esteiras que testam ou montam o código, mas não encontramos o passo que publica. [[aurora-shell/pipeline/CI]] [[aurora-catalog/pipeline/CI]] [[aurora-api/pipeline/Testes]]

Segundo o guia de acesso, de 04/05/2026, a homologação é atualizada todo dia, às 7h, com o que entrou na `main`. Segundo o mesmo guia, de 04/05/2026, a produção era atualizada às terças e quintas, depois do aviso no canal #loja-publicacoes. [[acervo/source/2026-05-04-guia-de-acesso-para-quem-chega.md#L19-L22]] O mesmo guia indica o canal #loja-plataforma para falar sobre publicação. [[acervo/source/2026-05-04-guia-de-acesso-para-quem-chega.md#L37-L37]]

{{pipelines}}

No `aurora-shell`, a esteira roda os comandos `test` e `build` em cada pull request (pedido de revisão) e em cada envio de código. [[aurora-shell/pipeline/CI]] No `aurora-catalog`, a esteira roda os mesmos comandos nos mesmos momentos. [[aurora-catalog/pipeline/CI]] No `aurora-api`, os testes rodam só no pull request. [[aurora-api/pipeline/Testes]]

Não encontramos nenhuma esteira em `aurora-cart`, `aurora-account` e `aurora-ui`, nem de teste nem de publicação. Pelo código, não dá para saber como eles são publicados, e os testes deles dependem de alguém rodar. [[aurora-cart/command/test]] [[aurora-account/command/test]] [[aurora-ui/command/test]]

## O que foi combinado

- Em 14/12/2026, o time decidiu colocar o teste de compra no navegador na esteira do pull request do `aurora-shell`, junto com a correção do cabeçalho. O motivo: como ele não rodava sozinho ali, ninguém viu a loja em branco antes de publicar. A previsão é que o pull request fique uns três minutos mais lento. [[acervo/source/2026-12-14-planning-da-sprint-12.md#L118-L126]] Isso ainda não aparece na esteira, que roda os comandos `test` e `build`. [[aurora-shell/pipeline/CI]]

## Antes de publicar

- **Veja quem usa o que você mudou.** Consulte o [mapa](view:map): o contador do carrinho, por exemplo, é usado no cabeçalho da aplicação principal. [[aurora-shell/import/cart/Badge]]
- **Rode os testes do repositório.** Faça isso principalmente em `aurora-cart`, `aurora-account` e `aurora-ui`, onde não encontramos esteira. [[aurora-cart/command/test]] [[aurora-account/command/test]] [[aurora-ui/command/test]]
- **No `aurora-shell`, rode você o teste de ponta a ponta.** O comando `e2e` fica fora da esteira: ele não roda sozinho quando você abre um pull request. [[aurora-shell/command/e2e]] [[aurora-shell/pipeline/CI]]
- **Se mudou o carrinho, simule a falha dele.** Com o `cart` fora do ar, a página inteira fica em branco, porque o contador do cabeçalho não tem proteção. [[aurora-shell/import/cart/Badge]] [Simular](recipe:down%3Amodule%3Acart)
- **Publique o carrinho pensando em quem já está com a tela aberta.** Nesse caso, o laboratório também viu a página inteira em branco. [[aurora-shell/import/cart/Badge]] [Simular](recipe:missing%3Amodule%3Acart)
- **Se mudou o formato de `aurora.cart`, teste um valor antigo ou inválido.** Com o conteúdo corrompido, a página inteira fica em branco. [Simular](recipe:invalid%3Aaurora.cart)
- **Se mudou o envio do pedido, force um erro.** Hoje a tela para em "Enviando pedido…", sem mensagem. [Simular](recipe:error%3APOST%20%2Fapi%2Forders)
