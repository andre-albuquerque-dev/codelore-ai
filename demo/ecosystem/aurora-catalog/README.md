# aurora-catalog

Storefront and product page of Aurora Store, published as the `catalog` remote.

## What is it for

- `./Showcase`: list of products on the home page.
- `./Product`: details of one product.

When someone adds an item, the catalog publishes the `cart:add` event on `window`, with `{ id, name, price }`. The `aurora-cart` repository keeps the cart.

## Run it locally

```bash
npm install
cp .env.example .env
npm start
```

The remote is served at http://localhost:3001/remoteEntry.js. The API (`aurora-api`) must be running.

## Tests

```bash
npm test
```

## Environment variables

| Variable  | What is it for           | Default                 |
| --------- | ------------------------ | ----------------------- |
| `API_URL` | Address of the store API | `http://localhost:4000` |

## Deployment

`npm run build` creates the `dist/` folder. Publish its contents to a static server that allows CORS from the shell. Do not cache `remoteEntry.js`.
