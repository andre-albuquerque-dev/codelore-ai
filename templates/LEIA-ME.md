# Modelos para o repositório de documentação

Copie o que for usar. Nada aqui publica algo sozinho antes de você copiar, ajustar e enviar.

| Arquivo            | Para onde copiar     | O que faz                                                                                                 |
| ------------------ | -------------------- | --------------------------------------------------------------------------------------------------------- |
| `github-pages.yml` | `.github/workflows/` | Lê os repositórios, monta o portal e publica no GitHub Pages.                                             |
| `verificar.yml`    | `.github/workflows/` | Toda segunda-feira (ou quando você pedir) confere a documentação e abre uma issue se ela ficou para trás. |

Nos dois fluxos, troque os itens marcados com `AJUSTE`. As ações estão presas pelo SHA do commit, com a versão no comentário: ao atualizar, troque os dois juntos.

## Antes de publicar: quem vai poder ler

O portal mostra trechos de código, falas de reuniões, nomes de serviços e pontos fracos do produto. Confira quem enxerga o site antes do primeiro envio.

- **GitHub Enterprise Cloud:** o site de um repositório privado ou interno pode ser privado. Só vê quem tem leitura no repositório. Escolha em Settings > Pages > Visibility, pois o padrão pode ser público.
- **GitHub Enterprise Server:** não existe esse controle por repositório. Quem alcança o site depende de como a instância foi configurada (modo privado e páginas públicas). Pergunte a quem administra.
- **Outros planos:** o site do Pages é público, mesmo que o repositório seja privado. Não publique ali documentação de um produto fechado.

No Enterprise Server as versões das ações são outras: as deste modelo não são aceitas. A documentação do GitHub usa `upload-pages-artifact@v2` e `deploy-pages@v3` (confirme a versão da sua instância e prenda pelo SHA).

## Repositórios privados

O `github-pages.yml` não usa segredos, então só consegue ler repositórios públicos. Para repositórios privados há dois caminhos:

1. Rodar `codelore build` na sua máquina, enviar a pasta `portal/` junto com a documentação (tire `portal/` do `.gitignore`) e apagar do fluxo os passos que baixam o CodeLore e os repositórios e montam o portal.
2. Usar um token somente de leitura, como explicado no começo do `verificar.yml`.

## Assistente de IA (MCP)

O `codelore init` já cria `.mcp.json` (Claude Code e GitHub Copilot CLI) e `.vscode/mcp.json` (VS Code), então quem abre a pasta da documentação pode perguntar ao assistente. O servidor roda na sua máquina e lê o que o último `codelore scan` gerou. Ele só escreve em `.codelore/gaps.jsonl`, com as perguntas que a documentação não respondeu.

O caminho gravado supõe que cada pessoa clona o CodeLore no mesmo lugar em relação à documentação. Se não for assim, ajuste. A sua empresa pode exigir que servidores MCP sejam liberados antes do uso.

## Markdown

`codelore export markdown` grava as páginas em `out/markdown`, prontas para um repositório ou uma wiki. Se alguém editar um arquivo ali, a próxima exportação para e diz qual, para a edição não se perder. Uma página que deixou de existir sai da pasta.

## Confluence

Não precisa de fluxo. `codelore export confluence` grava as páginas em uma pasta e, se as credenciais estiverem definidas, consulta o Confluence e diz o que criaria ou atualizaria. Só envia com `--publish`. As credenciais vêm só de variáveis de ambiente: `CONFLUENCE_URL`, `CONFLUENCE_SPACE`, `CONFLUENCE_TOKEN`, `CONFLUENCE_PARENT` (opcional) e `CONFLUENCE_USER` (e-mail, somente no Confluence Cloud; no Data Center deixe sem definir).

- O CodeLore nunca apaga páginas. Uma página que deixou de existir na documentação continua no Confluence até alguém removê-la.
- Se uma pessoa editar uma página no Confluence, o CodeLore não a sobrescreve e avisa. Para devolver a página a ele, leve a mudança para a documentação e salve a página com o comentário de versão `codelore pode atualizar`.
- Os diagramas aparecem como tabelas.
