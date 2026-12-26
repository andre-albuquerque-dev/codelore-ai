---
name: escrever-testes
description: Como escrever o guia de testes do produto, com o que testar primeiro e como provocar defeitos entre repositórios. Use quando a ordem de escrita do CodeLore indicar esta habilidade.
---

# O que testar primeiro

Quem lê é QA e tem menos tempo do que casos para testar. Quer saber onde o risco está, como provocar a falha e como provar o que viu.

## Ordem das seções

1. **Abertura**: onde está o maior risco hoje, em duas frases com prova. Diga o que quebra e o que a pessoa que usa o produto percebe.
2. **`## Comece por aqui`**: os piores casos do laboratório, do mais grave ao menos grave. Cada item diz o que provocar, o que aparece hoje, o que deveria aparecer e o link para simular. O mais grave é o que impede a pessoa de concluir o que veio fazer.
3. **`## O que testar em cada mudança`**: um item por tipo de mudança que acontece neste produto ("Mudou um evento", "Publicou só o carrinho"). Para cada um, as telas que precisam ser vistas, mesmo as de outro time. Use os contratos.
4. **`## Como simular um defeito`**: mantenha os passos da versão atual.
5. **`## Testes que já existem`**: o que eles protegem e a lacuna mais importante. Um teste só de um lado não protege um contrato.
6. **`## Contratos e testes`**: o bloco, com uma frase sobre quais contratos sem teste merecem ser os primeiros.

## Cuidados

- Resultado esperado é o que a pessoa vê na tela, não o que acontece no código.
- Não escreva "testar cenários de erro". Escreva qual erro, em qual passo e o que deve aparecer.
- Diferencie o que o laboratório viu do que o código apenas indica.
