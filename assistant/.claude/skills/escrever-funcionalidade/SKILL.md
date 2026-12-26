---
name: escrever-funcionalidade
description: Como escrever a página de uma tela ou funcionalidade do produto, para quem programa e quem testa. Use quando a ordem de escrita do CodeLore indicar esta habilidade.
---

# Página de uma tela

Quem lê quer saber três coisas: o que a pessoa que usa o produto consegue fazer aqui, quais regras valem e como testar. Dê à página o nome que o time usaria em uma conversa ("Carrinho", "Página do produto"), nunca o endereço.

## Ordem das seções

1. **Abertura**, sem título: o que a pessoa faz nesta tela, de onde vem e para onde vai. Duas a quatro frases.
2. **`## O que acontece`**: a sequência vista por quem usa. O que aparece ao abrir, o que cada ação faz, o que muda depois. Inclua os estados que o código trata: carregando, vazio, erro.
3. **`## Regras`**: uma lista em que cada item é uma regra com condição e resultado ("Acima de X, o frete é grátis"). Procure limites, cálculos, validações, prazos, permissões e o que fica guardado. Se não houver regra, não crie a seção.
4. **`## O caminho por dentro`**: duas a quatro frases que preparam a leitura do bloco `{{journey ...}}`. Diga qual passo é o mais delicado.
5. **`## Contratos no caminho`**: qual ligação com outro repositório merece cuidado antes de mudar algo.
6. **`## O que testar`**: uma tabela com as colunas "Faça" e "O que aparece hoje". Tire os casos das regras: o caminho principal, cada limite por baixo, em cima e por cima, a lista vazia, a página recarregada no meio. Só entra o caso cujo resultado o código mostra ou o laboratório viu nesta tela. Cite a prova na segunda coluna. Quando o que aparece é um erro do produto, comece a célula com "Defeito:", para ninguém confundir com o comportamento certo.
7. As demais seções da versão atual, com seus blocos: elementos para testes, defeitos para simular, pontos de atenção. Em "Como localizar os elementos em um teste", diga depois da lista que o que não aparece nela não tem identificador, cite o aviso ou botão mais importante que ficou de fora e como localizá-lo (pelo texto ou pelo papel). Em "Defeitos para simular", destaque o pior resultado visto no laboratório e o que a pessoa que usa o produto percebe. Cada resultado diz em que endereço foi visto: se foi em outra tela, diga isso.

## O que separa uma página boa de uma comum

- A regra que ninguém encontra lendo a tela: o arredondamento, o limite escondido, o dado que sobrevive ao sair.
- O comportamento estranho dito com clareza: "Hoje, se o pedido falha, o botão continua em 'Enviando pedido…' e nada avisa".
- Nenhuma frase que valeria para qualquer sistema.
