---
name: escrever-operacao
description: Como escrever as páginas de operação, que são o guia de problemas por sintoma e o caminho de uma mudança até a produção. Use quando a ordem de escrita do CodeLore indicar esta habilidade.
---

# Páginas de operação

Quem lê está com um problema na frente ou prestes a publicar. Não vai ler do começo ao fim: vai procurar a linha que descreve a situação dele.

## Quando algo falha

1. **Abertura**: como usar a página. Uma ou duas frases.
2. **Uma seção por sintoma**, com o título escrito como a pessoa descreveria no chat: "A página inteira ficou em branco", "O botão parou em 'Enviando pedido…'". Em cada seção:
   - a causa mais provável primeiro, e o que a diferencia das outras;
   - como confirmar em menos de um minuto: o que olhar na tela, no console ou na aba de rede, e o link para simular;
   - em qual repositório a correção acontece.
3. **`## Quem chamar`**: o bloco com os repositórios.

Junte causas diferentes sob o mesmo sintoma. Quem está com o problema ainda não sabe a causa.

## Como uma mudança chega às pessoas

1. **Abertura**: o que acontece entre aprovar a mudança e ela chegar a quem usa.
2. **O bloco `{{pipelines}}`**, com uma frase sobre o que é automático e o que não é. Se um repositório não tem esteira, diga que ninguém sabe pelo código como ele é publicado.
3. **`## Antes de publicar`**: uma lista curta de conferências, cada uma ligada a um risco real deste produto.
4. **`## Se der errado`**: só se a ordem mostrar como desfazer. Se não mostrar, diga que não encontramos essa informação.

## Cuidados

- Nunca sugira um comando que apague ou altere dados.
- "Provavelmente" só quando o laboratório ou o código apontam a causa. Fora disso, liste como possibilidade.
