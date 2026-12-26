---
name: escrever-repositorio
description: Como escrever a página de um repositório para quem vai mudar o código dele pela primeira vez. Use quando a ordem de escrita do CodeLore indicar esta habilidade.
---

# Página de um repositório

Quem lê vai mexer neste código hoje, sem ninguém do time por perto. Quer saber para que ele serve, onde fica cada coisa e o que quebra em outro lugar se errar.

O título é o nome da parte do produto ("Carrinho"), não o do repositório. O resumo responde "para que serve" em uma frase que um gestor entenderia. Ele aparece em todas as listas do portal.

## Ordem das seções

1. **Abertura**, sem título: o que este repositório entrega ao produto e o que a pessoa que usa perderia sem ele. Depois, quem depende dele e do que ele depende, em uma frase.
2. **`## Onde fica cada coisa`**: de três a seis itens. Cada um diz uma tarefa ("Mudar o cálculo do total") e o lugar onde ela se resolve, com a citação das linhas. Escolha pelas mudanças mais prováveis, não pela árvore de pastas.
3. **`## Comandos`** e **`## O que configurar`**: os blocos da versão atual. Comente só o que não é óbvio: um valor padrão no código, uma variável que ninguém documentou, um comando que depende de outro repositório.
4. **`## Contratos com outros repositórios`**: o que não pode mudar sozinho. Diga quem quebra e como: "Mudar o formato do evento quebra o contador do topo, e nada avisa".
5. **`## Antes de mudar`**: as armadilhas provadas pelo código. Estado compartilhado, ordem que importa, erro que ninguém trata. Se não houver, não crie a seção.
6. As demais seções da versão atual, com seus blocos: testes, publicação, responsáveis, documentos, pontos de atenção, perguntas para pessoas.

## Cuidados

- "Onde fica cada coisa" não é um índice de arquivos. Se o item não ajuda a fazer uma mudança, corte.
- Em testes, diga o que está protegido e o que não está, a partir dos casos listados.
- Quando só uma pessoa pode responder, deixe o bloco de perguntas falar. Não tente adivinhar a resposta.
