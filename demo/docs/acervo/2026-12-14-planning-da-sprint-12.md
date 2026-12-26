---
title: Planning da sprint 12
kind: meeting
date: 2026-12-14
from: arquivos/Planning da sprint 12 - 2026-12-14.vtt
mark: 04f5df173527
---

0:04 Pessoa 1: Boa tarde, gente. Estão me ouvindo?

0:07 Pessoa 2: Estou, estou te ouvindo bem.

0:09 Pessoa 3: Sim. Que chuva, hein? Levei uma hora e meia pra chegar em casa ontem.

0:15 Pessoa 4: Aqui também. Meu filho está com febre, então se eu sumir uns minutos é por isso.

0:21 Pessoa 1: Melhoras pra ele. Vamos esperar a Pessoa 5… ah, entrou.

0:26 Pessoa 5: Oi, desculpa o atraso.

0:29 Pessoa 1: Sem problema. Então vamos. Planning da sprint 12, a sprint vai de hoje, 14, até sexta que vem, dia 23.
Não, desculpa, quarta, dia 23. Eu trouxe três assuntos: o pedido que trava, tirar item do carrinho e a loja que fica em
branco. Começando pelo pedido. O atendimento recebeu 42 chamados em novembro de gente que clicou em finalizar e ficou
olhando para "Enviando pedido", sem saber se comprou ou não. A Lívia, do atendimento,

1:06 Pessoa 1: falou que isso é metade do que chega pra ela.

1:14 Pessoa 3: É, eu sei qual é. O carrinho manda o pedido e espera a resposta. Se a API falha, não tem ninguém tratando
o erro, aí o botão fica travado em "Enviando pedido" pra sempre.

1:29 Pessoa 5: Eu consigo reproduzir isso toda vez. Derruba a API, clica em finalizar e pronto.

1:36 Pessoa 1: E o que a gente faz? Tenta de novo sozinho?

1:41 Pessoa 3: Eu não tentaria sozinho. Se a API recebeu o pedido e só a resposta se perdeu, tentar de novo cria dois
pedidos. Melhor avisar e deixar a pessoa decidir.

1:55 Pessoa 2: Concordo. Mostra uma mensagem e um botão de tentar de novo.

2:01 Pessoa 1: Tá. E a mensagem tem que dizer que os itens continuam no carrinho, porque é a primeira coisa que
perguntam pro atendimento.

2:10 Pessoa 3: Pode ser assim: "Não conseguimos enviar seu pedido. Seus itens continuam no carrinho." E embaixo o botão
"Tentar de novo".

2:20 Pessoa 1: Perfeito, fechado. E quanto tempo a gente espera antes de mostrar isso? Uns 30 segundos?

2:27 Pessoa 2: Trinta é muito, a pessoa já foi embora.

2:31 Pessoa 5: Pra mim dez segundos já é bastante.

2:35 Pessoa 3: Dez dá. A API responde em menos de um segundo no normal.

2:40 Pessoa 1: Dez segundos então. Combinado.

2:44 Pessoa 5: Só uma coisa: se a pessoa clicar em tentar de novo e o primeiro pedido tinha entrado, vai duplicar do
mesmo jeito.

2:53 Pessoa 3: Vai. Pra resolver de verdade a API precisa reconhecer que é o mesmo pedido, tipo um código que a gente
manda junto. Mas isso é do lado deles.

3:05 Pessoa 1: E não tem ninguém da API aqui hoje. Vou levar isso pra eles até quarta, dia 16, e a gente volta no
refinamento. Fica em aberto. Segundo assunto. O cliente não consegue tirar um item só, tem que esvaziar tudo e começar
de novo.

3:23 Pessoa 4: E já que vai mexer, dava pra mudar a quantidade também, com mais e menos.

3:29 Pessoa 3: Dá, mas aí não cabe nesta sprint junto com o pedido.

3:34 Pessoa 1: Então nesta sprint só tirar o item. A quantidade fica pra próxima.

3:39 Pessoa 3: Fechado. Um botão "Remover" em cada linha.

3:43 Pessoa 1: E com uma confirmação antes, tipo "tem certeza?".

3:48 Pessoa 5: Ah, eu acho chato confirmar pra tirar uma caneca. Podia ser um "Desfazer" que some depois de uns cinco
segundos.

3:57 Pessoa 1: Gostei. Põe o desfazer.

4:00 Pessoa 3: O desfazer dá mais trabalho do que parece, porque eu tenho que guardar o estado anterior e o cabeçalho
precisa atualizar duas vezes. Eu deixaria sem os dois nesta sprint e a gente vê se alguém reclama.

4:14 Pessoa 1: Tá bom, faz sentido. Sem confirmação e sem desfazer por enquanto.

4:20 Pessoa 3: Beleza.

4:22 Pessoa 5: E se tirar o último item, aparece o aviso de carrinho vazio, certo?

4:27 Pessoa 3: Isso, o mesmo aviso de hoje.

4:31 Pessoa 1: Boa. Terceiro: a loja em branco. Pessoa 2?

4:35 Pessoa 2: Então, quando o carrinho sai do ar, a loja inteira some, não só o carrinho. É porque o contador ali do
cabeçalho vem do carrinho, o cart bédge, e ele não está dentro do remote baundari, que é a proteção que a vitrine já
tem.

4:54 Pessoa 4: A vitrine aguenta. Se eu derrubo o catálogo aparece o aviso e o resto continua.

5:00 Pessoa 2: Isso. A ideia é pôr o contador dentro da mesma proteção. Sem o carrinho, o cabeçalho mostra só o link,
sem o número.

5:10 Pessoa 1: E precisa de algum aviso ali?

5:13 Pessoa 2: No cabeçalho não, fica feio. Só some o número. Quem clicar em Carrinho vê o aviso de indisponível que já
existe.

5:22 Pessoa 1: Fechado. Isso é o mais grave dos três, né? Porque derruba a loja toda.

5:28 Pessoa 5: É o mais grave. Eu começaria por ele.

5:32 Pessoa 2: Eu entrego até quarta, dia 16.

5:36 Pessoa 4: A gente podia aproveitar e pôr frete grátis acima de 100 reais, todo mundo tem.

5:42 Pessoa 1: Isso é outra conversa, tem que passar pelo comercial. Vamos focar.

5:48 Pessoa 5: Sobre os testes. O teste de compra no navegador existe no repositório da casca, mas não roda sozinho no
pull request. Foi por isso que ninguém viu a loja em branco antes de publicar.

6:01 Pessoa 2: Verdade. Eu coloco o pleiráite na esteira junto com a correção do cabeçalho. Vai deixar o pull request
uns três minutos mais lento.

6:11 Pessoa 1: Por mim tudo bem.

6:13 Pessoa 3: Pode pôr.

6:15 Pessoa 5: E como eu sei que ficou pronto: com a API fora do ar, a mensagem aparece em até dez segundos, os itens
continuam e dá pra clicar em tentar de novo. Com o carrinho fora do ar, a loja abre, o cabeçalho aparece sem o número e
a vitrine funciona.

6:34 Pessoa 1: Isso. E tirar um item atualiza o total e o contador na hora.

6:40 Pessoa 3: Certo. O pedido e o remover eu entrego até segunda, dia 21, pra Pessoa 5 ter tempo de testar.

6:49 Pessoa 5: Fechado. Quinta eu saio mais cedo que tenho médico, mas dá tempo.

6:55 Pessoa 1: Ótimo. Mais alguma coisa? Ah, o preço. O Pessoa 3 comentou outro dia que, se o preço muda depois que a
pessoa pôs no carrinho, a tela mostra o antigo e a API cobra o novo.

7:09 Pessoa 3: É. A tela usa o preço guardado e a API calcula com o dela.

7:14 Pessoa 1: Isso eu não sei responder agora. Teria que avisar o cliente, ou segurar o preço antigo. Vou perguntar pro
jurídico e a gente decide no refinamento.

7:25 Pessoa 4: Anotado.

7:27 Pessoa 1: Então é isso. Obrigada, gente, boa semana.

7:31 Pessoa 2: Tchau, tchau.
