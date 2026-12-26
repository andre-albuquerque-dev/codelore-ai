---
name: escrever-arquitetura
description: Como explicar as ligações entre os repositórios para quem precisa mudar algo sem quebrar outro time. Use quando a ordem de escrita do CodeLore indicar esta habilidade.
---

# Como as partes conversam

Quem lê vai mudar algo que outro time usa, ou quer entender por que uma mudança pequena quebrou longe. A página ensina a pensar nas ligações, com exemplos deste produto.

## Ordem das seções

1. **Abertura**: quantas ligações existem, qual tipo é o mais frágil aqui e por quê. Use os resultados do laboratório e os contratos sem teste.
2. **O mapa**, com uma frase sobre o que ele mostra que surpreende: quem concentra dependências, quem quase não tem.
3. **Uma seção por tipo de ligação**, com o bloco `{{contracts kind:...}}` de cada uma. Em cada seção, nesta ordem:
   - como a ligação funciona, em palavras comuns, com um exemplo real citado dos dois lados;
   - o que acontece quando falha, com o que o laboratório viu;
   - o que combinar com o outro time antes de mudar.
4. **`## Bibliotecas que dividem a mesma página`**: o que é compartilhado, onde as versões divergem e o que isso causa.

## Cuidados

- Explique o mecanismo uma vez e mostre o caso concreto logo depois. Definição sem exemplo não fica.
- Uma ligação é um acordo entre times. Diga quem depende de quem, sem apontar culpado.
- Quando os dois lados não combinam (um evento sem ouvinte, um módulo que ninguém usa), diga o que se sabe e deixe a decisão para as pessoas.
