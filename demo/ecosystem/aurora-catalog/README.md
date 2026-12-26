# aurora-catalog

Vitrine e página de produto da Loja Aurora, publicadas como o remote `catalog`.

## Para que serve

- `./Showcase`: lista de produtos da página inicial.
- `./Product`: detalhe de um produto.

Ao adicionar um item, o catálogo publica o evento `cart:add` no `window`, com `{ id, name, price }`. Quem mantém o carrinho é o repositório `aurora-cart`.

## Como rodar

```bash
npm install
cp .env.example .env
npm start
```

O remote fica em http://localhost:3001/remoteEntry.js. A API (`aurora-api`) precisa estar no ar.

## Testes

```bash
npm test
```

## Variáveis de ambiente

| Variável  | Para que serve          | Padrão                  |
| --------- | ----------------------- | ----------------------- |
| `API_URL` | Endereço da API da loja | `http://localhost:4000` |

## Publicação

`npm run build` gera a pasta `dist/`. Publique o conteúdo dela em um servidor estático com CORS liberado para o shell. O `remoteEntry.js` não deve ficar em cache.
