# Loja Aurora (demonstração do CodeLore)

Loja virtual **fictícia**, dividida em seis repositórios pequenos, com defeitos plantados de propósito. Serve como gabarito dos testes do scanner (`truth.json`) e como demonstração ao vivo para simular falhas.

| Repositório      | Papel                               | Porta |
| ---------------- | ----------------------------------- | ----- |
| `aurora-shell`   | Aplicação hospedeira (React, rotas) | 3000  |
| `aurora-catalog` | Remote `catalog`: vitrine e produto | 3001  |
| `aurora-cart`    | Remote `cart`: carrinho e contador  | 3002  |
| `aurora-account` | Remote `account`: perfil            | 3003  |
| `aurora-ui`      | Biblioteca `@aurora/ui`             | —     |
| `aurora-api`     | API em Express com dados em memória | 4000  |

## Como rodar

Precisa de Node 22.18 ou mais novo. Instale só aqui, nunca dentro de cada repositório.

```bash
cd demo
npm install
npm run serve        # loja em http://localhost:3000, Ctrl+C encerra
npm run materialize  # cria os repositórios git em ../.codelore/demo/repos
```

`node materialize.mjs <pasta>` usa outra pasta de destino. Só são apagados os repositórios que o próprio script criou.

## Reuniões e documentos

A pasta `arquivos/` tem uma planning transcrita e quatro documentos soltos (Word, PDF, Excel e texto), todos inventados. Para ver o que o `add` faz com eles:

```bash
node ../src/cli.ts add arquivos -C docs
```

Eles já foram trazidos para `docs/acervo/`, então a resposta é "Já estava aqui". Para ver a leitura acontecer, apague antes um arquivo de lá.

## Defeitos plantados

1. O shell carrega `cart/Badge` sem error boundary: com o carrinho fora do ar, a página fica em branco.
2. O shell protege `catalog/Showcase` e `catalog/Product`: a página sobrevive sem o catálogo (comportamento correto, para comparar).
3. `cart/LegacySummary` é exposto e ninguém importa.
4. `cart:cleared` não tem ouvinte; `session:expired` não tem quem publique.
5. `account` pede React `^17.0.2` como singleton; os demais pedem `^18.3.1` (só um aviso no console).
6. `cart` lê `API_URL` sem documentar; no `catalog` ela está no `.env.example`.
7. `cart` e `account` usam a porta 3002; o shell espera a conta na 3003.
8. O README do shell cita o script `start:all` e o arquivo `src/bootstrap/registerRemotes.ts`, que não existem mais.
9. `account` não tem README, o do `cart` tem uma linha e o da API não explica como instalar.
10. `POST /api/orders` sem tratamento de erro: o botão fica em "Enviando pedido…".
11. `GET /api/products` trata erro (com "Tentar de novo") e lista vazia (comportamento correto).
12. O carrinho faz `JSON.parse` direto de `aurora.cart`: conteúdo corrompido deixa a página em branco.
13. `aurora-api` usa Node `18.x`; os demais pedem `>=20`.
14. Só o contrato `cart:add` aparece em testes de mais de um repositório.
15. A esteira do shell roda `test` e `build`, mas nunca o teste `e2e`.
16. `api` e `catalog` têm `.env.example`, e o README do `catalog` manda copiar, mas nada carrega o `.env`.

No histórico gerado, `aurora-cart` depende de uma pessoa, `aurora-catalog` é dividido por três e `aurora-account` foi escrito por alguém sem commits há mais de um ano.
