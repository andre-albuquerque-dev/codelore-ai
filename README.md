# CodeLore

A documentação de todos os repositórios de um produto em um lugar só, com prova no código.

O CodeLore lê os repositórios, os documentos soltos e as transcrições das reuniões, descobre como as partes se ligam, escreve as páginas com uma equipe de agentes de IA e entrega um portal em um único arquivo HTML. Foi feito para produtos divididos em microfrontends, em que cada time conhece a sua parte e ninguém vê o conjunto.

| Quem               | Pergunta                                                                        | Onde no portal        |
| ------------------ | ------------------------------------------------------------------------------- | --------------------- |
| Acabou de chegar   | O que preciso instalar e subir para abrir esta tela?                            | Comece aqui           |
| Vai mudar o código | Quem quebra se eu mexer neste módulo, nesta rota ou neste evento?               | Mapa e Contratos      |
| Vai testar         | O que testar primeiro, e como provoco o defeito sem derrubar o ambiente?        | Laboratório           |
| Faltou à reunião   | O que ficou decidido, com que prazo, e que parte do produto isso muda?          | Reuniões e documentos |
| Coordena           | O que está documentado, o que depende de uma pessoa só e o que ficou para trás? | Painel                |

## Veja funcionando

Precisa de Git e Node 22.18 ou mais novo.

```bash
git clone https://github.com/andre-albuquerque-dev/codelore-ai.git codelore
cd codelore
npm ci
npm run demo
```

Abra `demo/docs/portal/index.html`. É a Loja Aurora, um produto fictício de seis repositórios com [defeitos plantados de propósito](demo/README.md#defeitos-plantados), para você conferir se a ferramenta encontra cada um.

## Use no seu produto

Os repositórios precisam estar clonados na sua máquina. O CodeLore lê o último commit de cada um e nunca escreve neles.

```bash
cd codelore && npm link            # uma vez, para ter o comando codelore
mkdir ../documentacao && cd ../documentacao
codelore init ../pasta-dos-repositorios --name "Nome do produto"
codelore scan                      # o que ele encontrou, sem IA e sem rede
codelore build                     # portal/index.html
```

Se a sua máquina não deixa usar `npm link`, troque `codelore` por `node ../codelore/src/cli.ts`.

O portal já sai daqui com o mapa, os contratos, o preparo da máquina e os defeitos para simular. O texto que explica cada parte vem depois. Os próximos passos preenchem o que o código não diz:

1. **Dê nome às coisas.** Área, time e título de cada repositório, no [`codelore.yml`](docs/configuracao.md).
2. **Traga o que está espalhado.** `codelore add <arquivo ou pasta>` recebe documentos soltos e [transcrições de reuniões](#reuniões-e-documentos).
3. **Escreva as páginas.** Abra a pasta no seu assistente de IA e peça para documentar o produto. Ele segue as ordens que o `codelore write` prepara.
4. **Provoque os defeitos.** `codelore lab --url <ambiente de teste>` abre o produto no Chrome ou no Edge, provoca cada falha e anota o que a pessoa veria. Se ele pede login, junte `--login`.
5. **Mantenha.** `codelore check` compara a documentação com o código e aponta o que ficou para trás. Há [fluxos prontos](templates/LEIA-ME.md) para rodar isso toda semana.

## Reuniões e documentos

Depois da planning, baixe a transcrição no Teams e entregue ao CodeLore:

```bash
codelore add "Planning da sprint 12.docx"
codelore write
```

A reunião vira uma página com o que foi decidido, o que ficou em aberto, os próximos passos e os critérios de aceite. Cada item aponta a página que ele afeta, e essa página é reescrita com o combinado. Clique no número ao lado da frase para ler o que foi dito.

| O que você tem                                           | Formatos                                                     |
| -------------------------------------------------------- | ------------------------------------------------------------ |
| Transcrição do Teams ou de outra ferramenta              | `.vtt`, `.docx`, `.srt`, ou o texto colado em um `.txt`      |
| Ata ou resumo de reunião, feito por uma pessoa ou por IA | `.docx`, `.pdf`, `.md`, `.txt`                               |
| Documentos do time                                       | Word, PDF, PowerPoint, Excel, `.csv`, HTML, Markdown e texto |
| Página do Confluence                                     | A exportação em Word da própria página                       |

- **Uma reunião prova o que foi combinado, não o que o produto faz.** O texto diz "o time decidiu", com a data. Quando o código e o documento discordam, vale o código, e a página conta a diferença.
- **Um documento solto vai para as páginas certas.** Um agente sugere o destino de cada um em `destinos.yml`, que você pode corrigir.
- **Material novo não some.** A página avisa que chegou algo que ela ainda não considera, até ser reescrita ou aprovada.
- **Nomes ficam de fora.** Quem falou vira "Pessoa 1". E-mails, telefones, CPFs e senhas com formato conhecido saem antes de o arquivo ser salvo. O original não é copiado.

## Onde publicar

| Destino                          | Comando                      | Observação                                                       |
| -------------------------------- | ---------------------------- | ---------------------------------------------------------------- |
| Repositório novo de documentação | `codelore build`             | Um arquivo HTML. Abre com dois cliques ou no GitHub Pages.       |
| GitHub de cada projeto           | `codelore export markdown`   | Páginas em Markdown, com os mapas em Mermaid.                    |
| Confluence                       | `codelore export confluence` | Mostra o que faria. Só envia com `--publish`.                    |
| Testes automáticos               | `codelore export playwright` | Um teste para cada defeito do laboratório.                       |
| Assistente de IA                 | `codelore mcp`               | O assistente consulta a documentação enquanto a pessoa programa. |

Antes de publicar, leia [quem vai poder ler](templates/LEIA-ME.md#antes-de-publicar-quem-vai-poder-ler): o portal mostra trechos de código e pontos fracos do produto.

## Como funciona

```mermaid
flowchart LR
  R[Repositórios] --> L[Leitor] --> C[Cartógrafo]
  D[Reuniões e<br>documentos] --> A[Arquivista] --> E
  C --> E[Escritor]
  C --> B[Laboratório]
  B --> E
  E --> J[Juiz] --> V[Verificador]
  V -- falta prova --> E
  V --> P[Portal, Markdown,<br>Confluence, MCP]
  P --> G[Guardião]
  G -- o código mudou --> E
```

O que o produto **faz** vem do código. O **porquê** vem dos agentes, sempre com citação. A palavra final é das **pessoas**.

| Papel            | Quem faz     | O que faz                                                                                                              |
| ---------------- | ------------ | ---------------------------------------------------------------------------------------------------------------------- |
| Leitor de código | Código       | Extrai comandos, portas, variáveis, rotas, módulos, chamadas, eventos e armazenamento, com arquivo e linha.            |
| Cartógrafo       | Código       | Liga os repositórios em contratos e monta o caminho de cada tela.                                                      |
| Arquivista       | Agente de IA | Diz a que páginas interessa cada documento solto.                                                                      |
| Escritor         | Agente de IA | Escreve uma página por vez, com sete habilidades: repositório, tela, arquitetura, testes, chegada, operação e reunião. |
| Juiz             | Código       | Recusa frase sem citação, citação que não existe e número que não está na prova.                                       |
| Verificador      | Agente de IA | Em um contexto novo, confere se cada frase é sustentada pelas provas. Não vê quem escreveu nem por quê.                |
| Laboratório      | Código       | Provoca os defeitos em um navegador e registra se a tela resistiu, avisou ou quebrou.                                  |
| Leitor da prova  | Agente de IA | Responde às dúvidas do time usando só a documentação. Mede se ela serve.                                               |
| Guardião         | Código       | Guarda a impressão digital de cada prova e acusa a página cujo código mudou.                                           |

A busca usa palavras e o grafo de contratos, sem banco vetorial: cada resposta aponta para o arquivo e a linha de onde saiu.

## IA e dados

- `init`, `scan`, `add`, `build`, `check` e `export` não usam IA nem rede. A exceção é o envio ao Confluence, quando você pede.
- Com `write` e `exam`, trechos do código, dos documentos e das reuniões vão para o modelo que você escolheu. Pode ser o assistente que a sua empresa já aprovou ou um modelo na sua máquina. Veja [as opções](docs/configuracao.md#ai).
- Senhas, tokens e chaves encontrados no código são escondidos antes de qualquer uso. A busca é pelo formato e pelo nome, então uma senha sem nada que a identifique pode passar, como em um texto que só diz `admin / abc123`. Arquivos `.env` não são lidos, só os de exemplo.
- A transcrição limpa fica em `acervo/`, que vai para o git, e o portal mostra as falas citadas. Um nome que só aparece no meio da conversa, sem falar, continua lá. Avise os participantes, siga a regra da empresa para gravações e leia o arquivo antes de enviar.
- Do histórico do Git ficam só números, como quantas pessoas conhecem cada repositório. Nomes e e-mails de quem fez os commits não entram.
- O texto dos repositórios, dos documentos e das reuniões entra nas ordens marcado como dado. Um comentário que tente dar instruções ao agente não é uma instrução.

## O que ele não faz

- Lê a fundo JavaScript e TypeScript: Module Federation, Native Federation, single-spa, import maps, React, Angular, Vue, Express, Fastify, NestJS, Next.js e OpenAPI. Em outras linguagens, só enxerga documentos, histórico do Git e OpenAPI.
- Não adivinha nomes montados em tempo de execução nem o que uma biblioteca interna esconde. Essas ligações ficam de fora. Quando os nomes dos dois lados são parecidos, mas não iguais, a ligação aparece como "a confirmar".
- Uma página conferida está de acordo com o código. Se o código faz a coisa errada, só uma pessoa sabe: por isso existe `codelore approve`.
- Não grava nem transcreve reuniões: parte do texto que o Teams ou outra ferramenta gerou. Também não acompanha se o que foi combinado foi entregue.
- Não lê imagens. Um PDF escaneado é recusado, e o `add` avisa quando um documento tem figuras que ficaram de fora.
- A leitura foi testada com arquivos montados para isso, não com uma exportação real do Teams, do Word ou do Excel.
- Percebe que uma página ficou para trás pelas provas que ela cita. Em um texto escrito por uma pessoa, a frase sem citação não é acompanhada.
- O laboratório provoca a falha no navegador, em uma tela por defeito. Ele não derruba servidores nem mede carga. Entre módulos, só simula os avisos enviados pelo `window`, e não os de uma biblioteca de eventos própria.
- Escreve só em português do Brasil.
- O envio ao Confluence foi testado contra um servidor simulado, não contra uma instância real.

## Desenvolvimento

```bash
npm test             # testes
npm run check        # formato, tipos e testes
```

O código está em `src/` (leitura, contratos, agentes, laboratório e exportação), `portal/` (a interface) e `assistant/` (agentes e habilidades copiados para a pasta da documentação). O modelo de dados que todos compartilham é o [`src/model.ts`](src/model.ts).

## Licença

[MIT](LICENSE).
