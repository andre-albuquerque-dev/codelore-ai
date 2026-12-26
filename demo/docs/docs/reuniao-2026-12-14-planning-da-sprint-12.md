---
id: reuniao-2026-12-14-planning-da-sprint-12
section: meetings
title: Planning da sprint 12
summary: O time combinou como tratar a falha no envio do pedido, a remoção de um item e a loja em branco.
audience:
  - dev
  - qa
  - manager
author: agent
written: 18721a31096c
review:
  runtime: assistente
  rounds: 3
  claims:
    supported: 32
    partial: 1
read:
  08219d19264e: 2026-12-14-planning-da-sprint-12.md
basis:
  acervo/source/2026-12-14-planning-da-sprint-12.md#L21-L23: d04bafefced8
  acervo/source/2026-12-14-planning-da-sprint-12.md#L33-L38: bfbd3967d6a7
  acervo/source/2026-12-14-planning-da-sprint-12.md#L40-L46: d86d63f26af6
  acervo/source/2026-12-14-planning-da-sprint-12.md#L46-L54: 762fcea4a8f2
  acervo/source/2026-12-14-planning-da-sprint-12.md#L63-L72: 7824e1754d74
  acervo/source/2026-12-14-planning-da-sprint-12.md#L74-L86: d3096f3a0a39
  acervo/source/2026-12-14-planning-da-sprint-12.md#L88-L90: e1c8ef8f2381
  acervo/source/2026-12-14-planning-da-sprint-12.md#L94-L108: ac1c27a26912
  acervo/source/2026-12-14-planning-da-sprint-12.md#L108-L110: f480cfb38ee8
  acervo/source/2026-12-14-planning-da-sprint-12.md#L118-L126: a55e45694153
  acervo/source/2026-12-14-planning-da-sprint-12.md#L56-L63: 2a4e8c391d54
  acervo/source/2026-12-14-planning-da-sprint-12.md#L138-L145: 6a048184e608
  acervo/source/2026-12-14-planning-da-sprint-12.md#L94-L112: b3f298f022cc
  acervo/source/2026-12-14-planning-da-sprint-12.md#L134: 091874a50699
  acervo/source/2026-12-14-planning-da-sprint-12.md#L143-L144: 84320b989423
  acervo/source/2026-12-14-planning-da-sprint-12.md#L128-L130: 22c5019959ae
  acervo/source/2026-12-14-planning-da-sprint-12.md#L129-L132: 56d480df55cc
  acervo/source/2026-12-14-planning-da-sprint-12.md#L132-L134: f9f3511587b2
---

A reunião de 14/12/2026 planejou a sprint 12, que vai até o dia 23. Os assuntos foram o pedido que trava, tirar um item do carrinho e a loja em branco. [[acervo/source/2026-12-14-planning-da-sprint-12.md#L21-L23]]

## O que foi decidido

- Se o envio do pedido falhar, o time decidiu avisar e oferecer "Tentar de novo", sem repetir o envio sozinho. O motivo: repetir poderia criar dois pedidos, caso só a resposta da API (o serviço da loja) tivesse se perdido. [[acervo/source/2026-12-14-planning-da-sprint-12.md#L33-L38]] Vale para o [Carrinho](page:tela-aurora-shell-carrinho).
- A mensagem combinada foi "Não conseguimos enviar seu pedido. Seus itens continuam no carrinho.", com o botão "Tentar de novo" embaixo. A permanência dos itens é a primeira pergunta que chega ao atendimento. [[acervo/source/2026-12-14-planning-da-sprint-12.md#L40-L46]] Vale para o [Carrinho](page:tela-aurora-shell-carrinho).
- O time combinou esperar dez segundos antes de mostrar o aviso, pois a API normalmente responde em menos de um segundo. [[acervo/source/2026-12-14-planning-da-sprint-12.md#L46-L54]] Vale para o [Carrinho](page:tela-aurora-shell-carrinho).
- Cada linha do carrinho vai ganhar um botão "Remover". Mudar a quantidade ficou para a próxima sprint, porque não caberia nesta junto com o pedido. [[acervo/source/2026-12-14-planning-da-sprint-12.md#L63-L72]] Vale para o [Carrinho](page:tela-aurora-shell-carrinho).
- A remoção ficou sem confirmação e sem "Desfazer" por enquanto. O "Desfazer" daria mais trabalho, e o time vai ver se alguém reclama. [[acervo/source/2026-12-14-planning-da-sprint-12.md#L74-L86]] Vale para o [Carrinho](page:tela-aurora-shell-carrinho).
- Ao tirar o último item, deve aparecer o mesmo aviso de carrinho vazio que já existia na data da reunião. [[acervo/source/2026-12-14-planning-da-sprint-12.md#L88-L90]] Vale para o [Carrinho](page:tela-aurora-shell-carrinho).
- Para a loja não sumir quando o carrinho sai do ar, o time decidiu proteger o contador do cabeçalho como a vitrine já era protegida. Sem o carrinho, fica só o link, sem número e sem aviso no cabeçalho. [[acervo/source/2026-12-14-planning-da-sprint-12.md#L94-L108]] Vale para o [Cabeçalho da loja](page:tela-aurora-shell-todas).
- A loja em branco foi considerada o problema mais grave dos três, porque derruba a loja toda. [[acervo/source/2026-12-14-planning-da-sprint-12.md#L108-L110]] Vale para [O que testar primeiro](page:o-que-testar).
- O teste de compra no navegador vai passar a rodar na esteira do pull request, que deve ficar uns três minutos mais lento. Ele não rodava sozinho ali, e por isso ninguém viu a loja em branco antes de publicar. [[acervo/source/2026-12-14-planning-da-sprint-12.md#L118-L126]] Vale para [Como uma mudança chega às pessoas](page:como-publicar).

## O que ficou em aberto

- Na reunião, o time apontou que tentar de novo ainda poderia duplicar o pedido, se o primeiro tivesse entrado. Uma ideia foi enviar um código para a API reconhecer o mesmo pedido, mas isso dependeria do time da API, ausente na reunião. O assunto ficou para voltar no refinamento. [[acervo/source/2026-12-14-planning-da-sprint-12.md#L56-L63]] Vale para a [API da loja](page:repo-aurora-api).
- Em 14/12/2026, relatou-se que, se o preço mudasse depois de o produto entrar no carrinho, a tela mostraria o antigo e a API cobraria o novo. Ficou por decidir se a loja avisa o cliente ou segura o preço antigo. [[acervo/source/2026-12-14-planning-da-sprint-12.md#L138-L145]] Vale para o [Carrinho](page:tela-aurora-shell-carrinho).

## Próximos passos

- Levar a questão do pedido duplicado ao time da API até o dia 16. [[acervo/source/2026-12-14-planning-da-sprint-12.md#L56-L63]] Vale para a [API da loja](page:repo-aurora-api).
- Entregar a correção do cabeçalho até o dia 16. [[acervo/source/2026-12-14-planning-da-sprint-12.md#L94-L112]] Vale para o [Cabeçalho da loja](page:tela-aurora-shell-todas).
- Colocar o teste de compra na esteira junto com a correção do cabeçalho. [[acervo/source/2026-12-14-planning-da-sprint-12.md#L118-L126]] Vale para [Como uma mudança chega às pessoas](page:como-publicar).
- Entregar o aviso do pedido e o botão de remover até o dia 21, para sobrar tempo de teste. [[acervo/source/2026-12-14-planning-da-sprint-12.md#L134]] Vale para o [Carrinho](page:tela-aurora-shell-carrinho).
- Consultar o jurídico sobre a mudança de preço e decidir no refinamento. [[acervo/source/2026-12-14-planning-da-sprint-12.md#L143-L144]] Vale para o [Carrinho](page:tela-aurora-shell-carrinho).

## Como saber que ficou pronto

- Com a API fora do ar, a mensagem aparece em até dez segundos, os itens continuam no carrinho e dá para clicar em "Tentar de novo". [[acervo/source/2026-12-14-planning-da-sprint-12.md#L128-L130]] Vale para o [Carrinho](page:tela-aurora-shell-carrinho).
- Com o carrinho fora do ar, a loja abre, o cabeçalho aparece sem o número e a vitrine funciona. [[acervo/source/2026-12-14-planning-da-sprint-12.md#L129-L132]] Vale para o [Cabeçalho da loja](page:tela-aurora-shell-todas).
- Tirar um item atualiza o total e o contador na hora. [[acervo/source/2026-12-14-planning-da-sprint-12.md#L132-L134]] Vale para o [Carrinho](page:tela-aurora-shell-carrinho).
