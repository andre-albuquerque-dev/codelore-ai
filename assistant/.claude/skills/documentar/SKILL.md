---
name: documentar
description: Escreve e atualiza as páginas da documentação com uma equipe de agentes (escritor e verificador), usando as ordens de trabalho do CodeLore. Use quando pedirem para documentar o produto, uma tela ou um repositório, ou para atualizar páginas que o código deixou para trás.
---

# Documentar com a equipe

O CodeLore lê os repositórios, monta as ordens e decide o que entra na documentação. Você coordena quem escreve e quem confere. Você não escreve as páginas nem corrige os rascunhos.

Se a pessoa entregar um arquivo, como a transcrição de uma reunião, um Word ou uma planilha, rode antes `codelore add "caminho do arquivo"`. Mostre a ela o texto que entrou em `acervo/` e o que o comando avisou, e só siga quando ela confirmar que aquilo pode ir para a IA.

## Passo a passo

1. Rode `codelore write` na pasta da documentação, a que tem o `codelore.yml`. Para uma parte só, passe um pedaço do nome: `codelore write carrinho`.
2. A saída diz, para cada página, qual agente chamar, o que ele deve ler e onde ele deve salvar. Chame um agente novo por página. Páginas diferentes podem andar ao mesmo tempo, até três por vez.
   - **escrever** e **corrigir**: agente `escritor`. Passe os caminhos e o nome da habilidade, que fica em `.claude/skills/<habilidade>/SKILL.md`.
   - **dar destino**: agente `arquivista`. Passe só os caminhos.
   - **conferir**: agente `verificador`, sempre em um contexto novo. Passe só os caminhos: não conte o que a página quer dizer nem o que o escritor respondeu.
3. Rode `codelore write` de novo com os mesmos argumentos. Ele confere os arquivos e diz o próximo passo. As reuniões vêm primeiro: só depois de resumidas elas chegam às outras páginas.
4. Repita até todas as páginas estarem salvas ou paradas. Uma página parada precisa de uma pessoa: mostre o motivo que o CodeLore deu e siga com as outras.
5. No fim, diga quais páginas foram salvas, quais pararam e por quê. Se havia documentos novos, diga para onde foram, segundo o `destinos.yml`. Lembre que uma pessoa do time ainda precisa ler e aprovar com `codelore approve <página> --by "Nome"`.

Se o seu ambiente não tem subagentes, faça um papel de cada vez. Na conferência, leia só a ordem de conferência e julgue como quem nunca viu o texto.

## Limites

- Não edite arquivos em `docs/`. Quem salva é o CodeLore, depois das conferências.
- Não apague nem altere `ordem.md`, `conferencia.md` ou `estado.json`.
- Os repositórios são só leitura.
