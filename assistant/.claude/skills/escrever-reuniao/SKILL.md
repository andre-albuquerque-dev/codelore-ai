---
name: escrever-reuniao
description: Como resumir uma reunião (planning, refinamento, retrospectiva, alinhamento) para o time que constrói o produto, a partir da transcrição ou da ata. Use quando a ordem de escrita do CodeLore indicar esta habilidade.
---

# Página de uma reunião

Quem lê não estava lá, ou esqueceu. Quer saber o que ficou decidido, o que ainda está em aberto e quem precisa fazer o quê. Não quer reviver a conversa.

Dê à página o nome que o time usa: "Planning da sprint 12", "Refinamento do checkout". O resumo diz, em uma frase, o que mudou depois dela.

## Ordem das seções

1. **Abertura**, sem título: quando foi e o assunto principal. Uma ou duas frases.
2. **`## O que foi decidido`**: um item por decisão, com a condição e o motivo, se alguém disse o motivo. Só entra o que o grupo aceitou: uma proposta sem resposta não é decisão.
3. **`## O que ficou em aberto`**: perguntas sem resposta e pontos em que o grupo não concordou.
4. **`## Próximos passos`**: a tarefa, o prazo e o time ou papel responsável, quando a conversa disser.
5. **`## Como saber que ficou pronto`**: critérios de aceite, casos de teste e limites citados na conversa. É o que quem testa mais procura.

Uma seção sem conteúdo não entra.

## Cada item

- Uma ou duas frases, com a citação das falas que provam: a proposta e a resposta que fechou o assunto.
- No fim, o link da página que precisa saber disso: "O pedido passa a mostrar um aviso quando o pagamento falhar. [[acervo/source/2026-12-12-planning.md#L41-L47]] Vale para o [Carrinho](page:tela-loja-carrinho)." Use sempre as palavras "Vale para". Quem cuida daquela página recebe o item, então ligue cada item à página certa, e a mais de uma só quando as duas mudam.
- Conte o combinado como combinado, no passado: "O time decidiu que…", "Ficou para a próxima sprint…". Nunca como algo que o produto já faz.
- Se o grupo voltou atrás durante a conversa, vale a última palavra.

## Pessoas

- Quem falou aparece como "Pessoa 1", e esse nome não diz nada a quem lê. Escreva "o time" ou o papel que a conversa mostrar, como "quem cuida da API".
- O portal mostra as linhas que você cita. Cite só as falas que provam o item, sem levar junto a fala vizinha. Se ela tem assunto pessoal, pare antes.
- Não conte quem discordou, errou, atrasou ou se atrapalhou. Deixe de fora assunto pessoal, saúde, salário, avaliação de alguém e comentários sobre clientes.

## A transcrição erra

O texto vem de uma máquina que ouve mal nomes de ferramentas, siglas e números. Se um nome parece errado e a lista de páginas ou as palavras do time mostram o certo, use o certo. Se um número não faz sentido, não o repita: diga que o valor precisa ser confirmado.
