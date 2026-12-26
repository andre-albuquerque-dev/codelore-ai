# aurora-shell

Aplicação hospedeira da Loja Aurora. Monta os microfrontends de catálogo, carrinho e conta com Module Federation.

## Como rodar

```bash
npm install
npm run start:all
```

O comando sobe o shell e todos os remotes. A loja abre em http://localhost:3000.

## Remotes

Os remotes são registrados em `src/bootstrap/registerRemotes.ts`. Para incluir um novo, adicione o nome e a URL nesse arquivo.

## Testes

`npm test` roda os testes de unidade e `npm run e2e` roda o fluxo de compra no navegador.
