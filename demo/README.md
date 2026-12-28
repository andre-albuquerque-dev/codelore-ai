# Aurora Store (CodeLore demo)

A **made-up** online store, split into six small repositories, with defects planted on purpose. It is the answer key for the scanner tests (`truth.json`) and a live demo for simulating failures.

| Repository       | Role                                  | Port |
| ---------------- | ------------------------------------- | ---- |
| `aurora-shell`   | Shell application (React, routes)     | 3000 |
| `aurora-catalog` | Remote `catalog`: storefront, product | 3001 |
| `aurora-cart`    | Remote `cart`: cart and counter       | 3002 |
| `aurora-account` | Remote `account`: profile             | 3003 |
| `aurora-ui`      | Library `@aurora/ui`                  | n/a  |
| `aurora-api`     | Express API with in-memory data       | 4000 |

## Run it locally

You need Node 22.18 or newer. Install only here, never inside each repository.

```bash
cd demo
npm install
npm run serve        # store at http://localhost:3000, Ctrl+C stops it
npm run materialize  # creates the git repositories in ../.codelore/demo/repos
```

`node materialize.mjs <folder>` uses another target folder. It only deletes repositories that the script itself created.

## Meetings and documents

The `files/` folder has one transcribed planning meeting and four loose documents (Word, PDF, Excel, and text), all made up. To see what `add` does with them:

```bash
node ../src/cli.ts add files -C docs
```

They were already brought into `docs/material/`, so the answer is that they are already there. To watch a file being read, delete one of those first.

## Planted defects

1. The shell loads `cart/Badge` without an error boundary: with the cart down, the page goes blank.
2. The shell guards `catalog/Showcase` and `catalog/Product`: the page survives without the catalog (correct behavior, for comparison).
3. `cart/LegacySummary` is exposed and nobody imports it.
4. `cart:cleared` has no listener; `session:expired` has no publisher.
5. `account` asks for React `^17.0.2` as a singleton; the others ask for `^18.3.1` (only a console warning).
6. `cart` reads `API_URL` without documenting it; in `catalog` it is in `.env.example`.
7. `cart` and `account` use port 3002; the shell expects the account on 3003.
8. The shell README mentions the `start:all` script and the `src/bootstrap/registerRemotes.ts` file, which no longer exist.
9. `account` has no README, the one in `cart` has one line, and the API one does not say how to install.
10. `POST /api/orders` has no error handling: the button stays on "Sending order…".
11. `GET /api/products` handles errors (with "Try again") and an empty list (correct behavior).
12. The cart runs `JSON.parse` directly on `aurora.cart`: corrupted content leaves the page blank.
13. `aurora-api` uses Node `18.x`; the others ask for `>=20`.
14. Only the `cart:add` contract appears in tests of more than one repository.
15. The shell pipeline runs `test` and `build`, but never the `e2e` test.
16. `api` and `catalog` have `.env.example`, and the `catalog` README says to copy it, but nothing loads `.env`.

In the generated history, `aurora-cart` depends on one person, `aurora-catalog` is shared by three, and `aurora-account` was written by someone with no commits in more than a year.
