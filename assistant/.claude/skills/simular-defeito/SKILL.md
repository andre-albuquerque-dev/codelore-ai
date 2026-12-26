---
name: simular-defeito
description: Ajuda quem testa a provocar um defeito entre repositórios, comparar com o esperado e escrever o relato. Use quando perguntarem como testar uma tela, o que acontece se algo cair, ou como reproduzir um problema.
---

# Simular um defeito

O servidor MCP `codelore` conhece as telas, as ligações entre os repositórios e os defeitos que valem ser simulados. Tudo acontece no navegador de quem testa: nenhum servidor é alterado.

## Passo a passo

1. Descubra a tela ou a ligação em questão. Se a pessoa descreveu um sintoma ("ficou tudo branco"), procure por ele com `search`.
2. Chame `how_to_test` com a tela, o contrato ou o repositório. Escolha com a pessoa um defeito da lista, começando pelos que o laboratório viu quebrar.
3. Chame `simulate_defect` e mostre os passos, um por vez. Ofereça o trecho para o console ou o teste em Playwright, conforme a pessoa preferir.
4. Compare o que apareceu com o esperado. Peça o que a pessoa viu na tela e a mensagem do console, se houver.
5. Se não bateu com o esperado, escreva o relato: título com o efeito para quem usa o produto, ambiente, passos numerados, o que apareceu, o que deveria aparecer, e a prova com arquivo e linha.

## Cuidados

- Não diga que um defeito existe em produção: a simulação mostra como a tela reage a uma falha.
- Se a resposta não está na documentação, registre a pergunta com `report_gap` e diga que ninguém a documentou ainda.
- Nunca sugira executar isso em um ambiente com dados de clientes sem autorização.
