# Configuração

Tudo fica em uma pasta só, a da documentação, criada com `codelore init`. Ela pode ser um repositório novo ou uma pasta dentro de um que já existe. Só não pode ser a raiz de um repositório que ela descreve, porque os arquivos dos dois se misturariam.

O CodeLore lê o último commit da cópia que está na sua máquina e nunca escreve nos repositórios do produto. O que ainda não tem commit fica de fora. Uma pasta sem git é lida inteira.

| Arquivo            | Quem escreve       | Para que serve                                                                                    |
| ------------------ | ------------------ | ------------------------------------------------------------------------------------------------- |
| `codelore.yml`     | Você               | Quais repositórios entram e como o time chama cada coisa.                                         |
| `docs/`            | Agentes e pessoas  | [Páginas salvas](#páginas-em-docs). As outras são montadas do código na hora.                     |
| `acervo/`          | `codelore add`     | Reuniões e documentos soltos, já em texto limpo. Também aceita um `.md` ou `.txt` colocado à mão. |
| `destinos.yml`     | Agente e pessoas   | A que páginas interessa cada documento do acervo.                                                 |
| `respostas.yml`    | Pessoas            | Respostas ao que o código não diz.                                                                |
| `perguntas.yml`    | Pessoas            | Dúvidas reais do time, para o `codelore exam` medir a documentação.                               |
| `laboratorio.json` | `codelore lab`     | O que aconteceu quando cada defeito foi provocado. Vale até o código daquela ligação mudar.       |
| `prova.json`       | `codelore exam`    | Quantas dúvidas a documentação respondeu, antes e depois. Vale até as perguntas mudarem.          |
| `.codelore/`       | CodeLore           | Arquivos de trabalho. Fica fora do git.                                                           |
| `portal/`, `out/`  | `build` e `export` | O que foi gerado para publicar. Fica fora do git.                                                 |

## `codelore.yml`

Só `name` e `repos` são obrigatórios.

```yaml
name: Loja Aurora
summary: Loja virtual dividida em microfrontends.

repos:
  - path: ../aurora-shell # pasta já clonada, relativa a este arquivo
    title: Casca da loja # como o time chama
    domain: Navegação # área do produto. Agrupa no mapa e no painel
    team: Plataforma # quem responde
  - path: ../aurora-cart
    title: Carrinho
    domain: Compra
```

### `repos`

| Campo      | O que é                                                                                                                                                                                                                                                        |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `path`     | Pasta do repositório. Em um monorepo, use um item por pacote.                                                                                                                                                                                                  |
| `id`       | Nome usado nos endereços e nas citações. Padrão: o nome da pasta.                                                                                                                                                                                              |
| `title`    | Nome que as pessoas usam.                                                                                                                                                                                                                                      |
| `summary`  | Para que serve, em uma frase. Vale mais do que o que a ferramenta deduzir.                                                                                                                                                                                     |
| `role`     | `shell` (aplicação principal), `microfrontend`, `library`, `service` ou `other`. Só preencha se a dedução estiver errada.                                                                                                                                      |
| `domain`   | Área do produto.                                                                                                                                                                                                                                               |
| `team`     | Time responsável.                                                                                                                                                                                                                                              |
| `provides` | Nomes que outros repositórios usam para este, quando o código não diz. Exemplos: `pedidos`, um remoto que só existe no ambiente, e `/api/v1`, o começo que o gateway põe nas rotas da API. Também serve para confirmar uma ligação marcada como "a confirmar". |

### `glossary`

As palavras do time. Entram na página de glossário e na busca: quem procura pelo apelido encontra o nome que está no código.

```yaml
glossary:
  - term: Vitrine
    meaning: Lista de produtos da página inicial.
    aliases: [showcase, home]
```

### `lab`

Usado por `codelore lab`, que abre o produto em um navegador e provoca os defeitos. Precisa do Chrome ou do Edge instalado.

```yaml
lab:
  url: http://localhost:3000 # ambiente de teste, nunca produção. Pode ter pasta (/loja) ou # (/loja/#)
  examples:
    id: p1 # abre /produto/:id como /produto/p1
  remotes:
    cart: https://cart.homolog.exemplo.com # onde cada remoto está, se o código não diz
  paths: # como chegar ao ponto que falha, pelo nome do contrato
    POST /api/orders: [open /produto/p1, click add-p1, click nav-cart, click checkout]
    GET /api/account: [open /, type email teste@exemplo.com, click entrar, open /conta]
    aurora.cart: [open /produto/p1, click add-p1] # para um dado do navegador, um caminho que o grave
```

Os passos são `open <endereço>`, `click <alvo>` e `type <data-testid> <texto>`. O alvo do `click` é um `data-testid` ou o texto de um botão ou link. Não coloque senhas aqui: o arquivo vai para o git.

**Produto com login.** Rode `codelore lab --login`. Uma janela abre, você entra na sua conta e tecla Enter no terminal. A sessão fica só na memória e acaba junto com o laboratório.

**O que é provocado.** O defeito acontece no navegador que o laboratório abre. Nenhum servidor é alterado, mas os passos são reais: finalizar um pedido no ambiente de teste cria um pedido nele.

**O que é comparado.** Cada tela é vista duas vezes sem defeito e uma vez com ele. O que já muda sozinho entre as duas primeiras, como um relógio, não conta. Os resultados possíveis:

| Resultado  | O que quer dizer                                                                                          |
| ---------- | --------------------------------------------------------------------------------------------------------- |
| Resistiu   | A tela continuou funcionando como deveria.                                                                |
| Avisou     | Perdeu uma parte e explicou o que houve.                                                                  |
| Quebrou    | Ficou em branco, perdeu algo ou mostrou um valor errado, sem avisar.                                      |
| Não chegou | O defeito não foi provocado, e o motivo aparece. Um resultado anterior do mesmo defeito continua valendo. |

**O que é guardado.** Frases da tela com aviso ou erro, e os erros do navegador. O texto que some da tela não é guardado, só quantas linhas sumiram. E-mails, números longos, credenciais e parâmetros de endereço são trocados por marcas. Um nome dentro de um aviso ainda pode aparecer: use dados de teste.

### `ai`

Sem esta parte, o CodeLore prepara as ordens de trabalho e quem escreve é o assistente que você já usa. Com ela, `codelore write` e `codelore exam` rodam sozinhos.

```yaml
ai:
  runtime: none
```

| `runtime` | Quem escreve                                                                           | O que preencher                                                                       |
| --------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `none`    | O assistente aberto na pasta da documentação, com a habilidade `documentar`.           | Nada.                                                                                 |
| `claude`  | O Claude Code instalado na máquina, pela sua assinatura.                               | `model`, se quiser outro.                                                             |
| `openai`  | Um servidor compatível com a API da OpenAI: o da sua empresa ou um modelo local.       | `baseUrl` (https, menos na sua máquina) e `model`. A chave vai em `CODELORE_API_KEY`. |
| `command` | Qualquer programa que leia a ordem na entrada padrão e escreva a resposta na de saída. | `command`, com o programa e os argumentos.                                            |

As ordens levam trechos do código, dos documentos e das reuniões para o modelo escolhido. Use só um que a sua empresa já aprovou.

Com `claude`, o CodeLore ignora chaves de API do ambiente e para se o uso for cobrado à parte.

## Páginas em `docs/`

O nome do arquivo é o identificador da página. `codelore edit <página>` copia para cá uma página montada do código, para você editar. Um arquivo com um nome novo vira uma página nova:

```markdown
---
title: Decisões do time
summary: O que foi decidido e por quê.
section: architecture # ou start, features, repos, tests, operation
---

O carrinho fica guardado no navegador. [[aurora-cart/source/src/store/cartStore.ts#L5-L9]]
```

- **Quem edita vira autor.** Depois de uma edição, a IA não escreve mais por cima da página. Ela só avisa quando o código muda.
- **Aprovar é confirmar.** `codelore approve <página> --by "Nome"` registra quem leu e anota como está hoje cada prova citada. Uma edição posterior pede outra aprovação.
- **Só o que tem citação é acompanhado.** Em um texto escrito por uma pessoa, o CodeLore não sabe quando uma frase sem `[[...]]` deixou de valer.

## `destinos.yml`

Diz quais páginas recebem cada documento. O `codelore write` pede a sugestão a um agente e guarda aqui. Corrija à vontade: o que já está no arquivo não é trocado. Uma lista vazia deixa o documento só na busca.

```yaml
guia-de-acesso.md: [rodar-na-sua-maquina, como-publicar]
```

As reuniões não entram aqui. Quem liga cada decisão à página é o resumo da reunião.

## `respostas.yml`

O portal lista o que ninguém respondeu e monta o trecho para copiar.

```yaml
aurora-cart:purpose:
  answer: Guarda os itens escolhidos e envia o pedido.
  by: Ana Prado
  at: 2026-12-25
```

## `perguntas.yml`

Escreva as dúvidas antes de olhar a documentação, de preferência com quem acabou de chegar.

```yaml
- question: Em que porta a API responde e como eu troco?
  must: ['4000', 'PORT'] # o que uma resposta certa precisa citar
- question: O script start:all ainda funciona?
  must: ['não|remov*'] # `|` separa formas aceitas e `*` aceita qualquer final
```

`codelore exam` faz as mesmas perguntas duas vezes: só com os documentos que já existiam e com a documentação inteira. Quem corrige é o código, que procura em cada resposta as palavras de `must`. Ele não entende negação: escolha palavras que só uma resposta certa teria.

## Variáveis de ambiente

| Variável            | Usada por                     | O que é                                                            |
| ------------------- | ----------------------------- | ------------------------------------------------------------------ |
| `CODELORE_API_KEY`  | `ai.runtime: openai`          | Chave do servidor.                                                 |
| `CONFLUENCE_URL`    | `export confluence`           | Endereço do Confluence.                                            |
| `CONFLUENCE_SPACE`  | `export confluence`           | Chave do espaço.                                                   |
| `CONFLUENCE_TOKEN`  | `export confluence --publish` | Token de quem publica.                                             |
| `CONFLUENCE_USER`   | `export confluence --publish` | E-mail, só no Confluence Cloud. No Data Center, deixe sem definir. |
| `CONFLUENCE_PARENT` | `export confluence`           | Página que vai receber as outras. Opcional.                        |

Credenciais só vêm do ambiente. O CodeLore não aceita senhas nos arquivos e esconde as que encontra no código que lê. Dos e-mails do `CODEOWNERS`, ele guarda só o domínio.
