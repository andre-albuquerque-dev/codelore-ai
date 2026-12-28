# aurora-shell

Shell application of Aurora Store. It puts together the catalog, cart, and account microfrontends with Module Federation.

## Run it locally

```bash
npm install
npm run start:all
```

The command starts the shell and every remote. The store opens at http://localhost:3000.

## Remotes

Remotes are registered in `src/bootstrap/registerRemotes.ts`. To add one, put its name and URL in that file.

## Tests

`npm test` runs the unit tests and `npm run e2e` runs the purchase flow in the browser.
