# Design do portal

As regras visuais do portal. Mude de propósito, e mude este arquivo junto. Cores, tamanhos e espaços ficam em `portal/src/styles/tokens.css`, e nenhum outro arquivo de estilo cria os seus.

## A ideia

O portal é sinalização para um código. Repositórios são estações, tipos de contrato são linhas, uma tela do produto é um caminho entre elas. Essa linguagem existe porque descreve o que os dados são. Ela não aparece nos textos: a interface diz repositório, contrato e tela.

## Cor

- A interface é tinta escura sobre placa clara. No tema escuro, o contrário. Cor só existe para as cinco linhas e os quatro resultados.
- Cada linha tem cor, forma e nome: Módulo remoto (cheia e grossa), API (vazada), Evento (pontos), Dado no navegador (tracejada), Pacote (fina). As cores foram validadas para daltonismo nos dois temas. Se trocar uma, valide de novo.
- Quebrou, Avisou, Resistiu e Não simulado têm cor reservada, sempre com sinal e palavra. Sinal preenchido foi visto no laboratório. Só o contorno é o que o código indica.
- Gravidade é texto com peso. Sem etiquetas coloridas.

## Letra

- Overpass para tudo, desenhada para placas de estrada. Overpass Mono só para código, caminhos e comandos.
- Três pesos: 400 no texto, 600 nos rótulos, 800 nos títulos.
- Texto longo com 17px, altura 1,6 e até 70 letras por linha. Números em tabela sempre alinhados.

## Estrutura

- Navegação fixa à esquerda. Até 68rem de largura ela vira barra no topo.
- Uma gaveta à direita para toda prova, aberta sempre do mesmo jeito. Até 78rem ela cobre a página.
- Listas e tabelas com linhas finas, não cartões. Caixa preenchida só para código, formulário e aviso.
- O que a pessoa escolhe fica no endereço. Voltar sempre funciona e devolve a página onde estava.
- Em um defeito, o que aconteceu vem primeiro, em letra grande.

## Mapa

- Quem usa fica à esquerda, quem fornece à direita.
- Todo nome continua legível em qualquer zoom. Quando não cabem todos, ficam os repositórios com mais ligações, e os outros aparecem no zoom, no foco e sob o ponteiro.
- A tabela mostra o mesmo que o mapa. Uma mudança em um vale para o outro.

## Acesso

- Tudo pelo teclado, com foco visível. No mapa, as setas andam entre repositórios.
- 44px para o dedo em tudo que não está dentro de uma frase (`touch.css`).
- Funciona com 320px de largura, com zoom de 200% e sem movimento.

## Não use

Grade de cartões iguais, número gigante como enfeite, borda lateral colorida, degradê, vidro, emoji como ícone, rótulo cinza em maiúsculas sobre título, seta dentro de link, travessão.

## Textos

Português do Brasil, frase curta, voz ativa. Lista vazia diz o que fazer. Número só quando vem dos dados. O que o código não mostra é dito assim, nunca como sim ou não.

## Conferir uma mudança

```bash
npm run typecheck && npm test
node src/cli.ts build -C demo/docs   # abre em demo/docs/portal/index.html
```

Olhe em 375, 768 e 1440 de largura, nos dois temas.
