---
id: repo-aurora-catalog
section: repos
title: Catalog
summary: Shows the store's products and the details of each one, so the customer can choose what to put in the cart.
audience:
  - dev
  - qa
author: agent
written: 83a01885a0ca
review:
  runtime: assistant
  rounds: 0
  claims:
    supported: 46
    partial: 0
basis:
  aurora-catalog/source/src/components/Showcase.tsx#L23-L47: 73ca0244b606
  aurora-catalog/source/src/components/Product.tsx#L19-L31: 027b494fe021
  aurora-shell/remote/catalog: 4475cce6ee38
  aurora-catalog/call/GET_/api/products: ec8fe9b1e09c
  aurora-catalog/publish/cart:add: 4859db768044
  aurora-catalog/dependency/@aurora/ui: ce40b1fb381b
  aurora-catalog/source/src/components/Showcase.tsx#L9-L21: 8e7d8d9bcc32
  aurora-catalog/source/src/api/products.ts#L10-L24: 798d8c65e1c2
  aurora-catalog/source/src/events/addToCart.ts#L3-L5: 8d9279b6de29
  aurora-catalog/source/src/components/useRequest.ts#L5-L22: 77502208c105
  aurora-catalog/source/src/components/Showcase.tsx#L7-L7: 25693f0aab67
  aurora-catalog/source/src/components/Product.tsx#L7-L7: e36dbe6a4c31
  aurora-catalog/runtime/node: 26b5b6271a3a
  aurora-catalog/command/start: 51428a872890
  aurora-catalog/port/3001: 36cdbfa1c120
  aurora-catalog/source/src/api/products.ts#L10-L16: 3926321967cc
  aurora-catalog/source/README.md#L20-L20: 9087ea2b7a6c
  aurora-catalog/source/rspack.config.mjs#L23-L25: 5cfd5e1b828c
  aurora-catalog/source/README.md#L14-L18: 13a4134013b0
  aurora-catalog/env/API_URL: d32b5d61b21e
  aurora-cart/source/src/events.ts#L5-L9: 4fc3bbf07167
  aurora-cart/source/src/store/cartStore.ts#L29-L31: 337fb532a5ac
  aurora-cart/source/src/store/items.ts#L7-L11: 15235eb23483
  aurora-shell/import/catalog/Showcase: 8494f343bec3
  aurora-shell/import/catalog/Product: b02235d9c278
  aurora-shell/source/src/pages/ProductPage.tsx#L8-L12: 409a03af902d
  aurora-shell/source/src/pages/HomePage.tsx#L12-L12: 5cc332374980
  aurora-catalog/source/src/api/products.ts#L12-L22: e6b93d18179b
  aurora-api/endpoint/GET_/api/products: 6984689a75b3
  aurora-api/endpoint/GET_/api/products/:id: 13e6c74bd893
  aurora-catalog/source/src/api/products.ts#L13-L23: 2ae13a5f7a7c
  recipe:duplicate:cart:add: bd9e8e9a7eaa
  aurora-cart/source/src/store/items.ts#L7-L10: 6044babbe277
  recipe:missing:cart:add: 257891f286b5
  aurora-catalog/source/src/components/Showcase.tsx#L11-L17: 695d22cb3935
  aurora-catalog/source/src/components/Product.tsx#L11-L17: bbffc06ffedc
  recipe:error:GET /api/products: a0e76da2f0cc
  recipe:error:GET /api/products/:id: 42887e1ed080
  aurora-catalog/shared/react: 2bd25812ca15
  aurora-catalog/shared/react-dom: 498029a564e6
  aurora-catalog/test/src/events/addToCart.test.ts: c8b25a98bb1f
  aurora-catalog/pipeline/CI: 4b32b6026eaf
  aurora-catalog/owner/*: eaf6f8c19b7f
  aurora-catalog/owner//src/api/: 9b8e71bb52d0
  aurora-catalog/doc/README.md: 96e99bb7c53e
  analysis/8c5f9371e93f: "Finding: aurora-catalog has a .env.example, but nothing in it loads the .env file. Copying the example and changing a value has no effect: the code only sees variables set in the terminal. Suggested fix: Set the variable in the terminal before the command, or have the command load the file, for example with node --env-file=.env."
  analysis/be012b7290f8: 'Defect `recipe:invalid%3AGET%20%2Fapi%2Fproducts`: GET /api/products responds in a different format. Seen in the lab at /: Part of the screen is lost, and it says so: "Could not load the products" and "Try again". Expected: The screen treats the response as a failure. No "undefined", "NaN" or empty value shows up as if it were real.'
  analysis/e5f1e92e1cb8: 'Defect `recipe:invalid%3AGET%20%2Fapi%2Fproducts%2F%3Aid`: GET /api/products/:id responds in a different format. Seen in the lab at /product/p1: Part of the screen is lost, and it says so: "Could not load this product" and "Try again". Expected: The screen treats the response as a failure. No "undefined", "NaN" or empty value shows up as if it were real.'
---

This repository delivers the product list and the details of each product, both with the "Add to cart" button. [[aurora-catalog/source/src/components/Showcase.tsx#L23-L47]] [[aurora-catalog/source/src/components/Product.tsx#L19-L31]]

`aurora-shell` loads these screens. The catalog fetches products from `aurora-api`, notifies `aurora-cart` when something is added and uses components from `aurora-ui`. [[aurora-shell/remote/catalog]] [[aurora-catalog/call/GET_/api/products]] [[aurora-catalog/publish/cart:add]] [[aurora-catalog/dependency/@aurora/ui]]

## Where things live

- **Change the list, the empty-list notice or the error notice:** `src/components/Showcase.tsx`. [[aurora-catalog/source/src/components/Showcase.tsx#L9-L21]]
- **Change the details of a product:** `src/components/Product.tsx`. [[aurora-catalog/source/src/components/Product.tsx#L19-L31]]
- **Change the API request or what counts as a valid response:** `src/api/products.ts`. [[aurora-catalog/source/src/api/products.ts#L10-L24]]
- **Change what is sent to the cart:** `src/events/addToCart.ts`. [[aurora-catalog/source/src/events/addToCart.ts#L3-L5]]
- **Change loading and "Try again":** both screens use `src/components/useRequest.ts`. [[aurora-catalog/source/src/components/useRequest.ts#L5-L22]] [[aurora-catalog/source/src/components/Showcase.tsx#L7-L7]] [[aurora-catalog/source/src/components/Product.tsx#L7-L7]]

## Commands

{{commands aurora-catalog}}

You need Node 20 or newer. [[aurora-catalog/runtime/node]]

`npm start` brings the catalog up on port 3001, the address that `aurora-shell` looks for. [[aurora-catalog/command/start]] [[aurora-catalog/port/3001]] [[aurora-shell/remote/catalog]] To see products, `aurora-api` must also be running. [[aurora-catalog/source/src/api/products.ts#L10-L16]] [[aurora-catalog/source/README.md#L20-L20]]

## What to configure

{{env aurora-catalog}}

Without `API_URL`, the catalog calls `http://localhost:4000`. The address is written into the bundle during the build, so set the variable before you build the version you will publish. [[aurora-catalog/source/rspack.config.mjs#L23-L25]]

**`README.md` tells you to copy `.env.example` to `.env`, but the copy changes nothing.** Nothing in the repository loads the `.env` file. [[aurora-catalog/source/README.md#L14-L18]] [[aurora-catalog/env/API_URL]] Set the variable in the terminal before the command, or have the command load the file, for example with `node --env-file=.env`. [[aurora-catalog/env/API_URL]]

## Contracts with other repositories

{{contracts aurora-catalog}}

- **The `cart:add` event:** it carries `id`, `name` and `price`. When the product is not yet in the cart, the cart keeps what it receives. Changing one of these names only here leaves the cart with wrong data. [[aurora-catalog/publish/cart:add]] [[aurora-cart/source/src/events.ts#L5-L9]] [[aurora-cart/source/src/store/cartStore.ts#L29-L31]] [[aurora-cart/source/src/store/items.ts#L7-L11]]
- **The `./Showcase` and `./Product` modules:** `aurora-shell` asks for them by these names. Renaming one breaks the home page or the product page. [[aurora-shell/import/catalog/Showcase]] [[aurora-shell/import/catalog/Product]]
- **Screen properties:** the shell passes the `id` to the details screen and receives from the storefront, through `onSelect`, the `id` of the chosen product. [[aurora-shell/source/src/pages/ProductPage.tsx#L8-L12]] [[aurora-shell/source/src/pages/HomePage.tsx#L12-L12]]
- **API responses:** the list must come as a list, and the details must have a numeric `price`. Otherwise the customer sees the error notice. [[aurora-catalog/source/src/api/products.ts#L12-L22]] [[aurora-api/endpoint/GET_/api/products]] [[aurora-api/endpoint/GET_/api/products/:id]]

## Before you change it

**Response validation is shallow.** For the list, the code only checks that a list arrived, not what each item holds. For the details, only `price` is checked. A missing `name` or `description` goes through without an error. [[aurora-catalog/source/src/api/products.ts#L13-L23]]

**Each `cart:add` counts.** If the event is sent twice, the cart adds two units: in the lab, [the repeated event](recipe:duplicate%3Acart%3Aadd) took a number from 1 to 2. [[aurora-cart/source/src/store/items.ts#L7-L10]]

**Nobody warns you if the cart does not listen.** The catalog fires the event and does not wait for an answer. [[aurora-catalog/source/src/events/addToCart.ts#L3-L5]] When [the cart did not receive the event](recipe:missing%3Acart%3Aadd) in the lab, a number showed 0 instead of 1, with no warning.

**An API failure gives the customer a way out.** The storefront and the details screen show a notice with "Try again". [[aurora-catalog/source/src/components/Showcase.tsx#L11-L17]] [[aurora-catalog/source/src/components/Product.tsx#L11-L17]] To see it, simulate an [error in the list](recipe:error%3AGET%20%2Fapi%2Fproducts) and an [error in the details](recipe:error%3AGET%20%2Fapi%2Fproducts%2F%3Aid).

**React is shared.** The catalog asks for a single copy of `react` and `react-dom`, in the `^18.3.1` range. [[aurora-catalog/shared/react]] [[aurora-catalog/shared/react-dom]]

## Existing tests

{{tests aurora-catalog}}

The listed test protects the content of the event: only `id`, `name` and `price` are published. It does not cover the screens, the API calls or the modules the shell uses. [[aurora-catalog/test/src/events/addToCart.test.ts]]

## How a change ships

{{pipelines aurora-catalog}}

The `CI` workflow runs on each push and pull request, with a single job called `build`. That job runs the `test` and `build` commands, so the tests run by themselves when you open a pull request. [[aurora-catalog/pipeline/CI]]

## Who owns it

`CODEOWNERS` has one rule for the whole repository and another for the `src/api/` folder, each with one email. [[aurora-catalog/owner/*]] [[aurora-catalog/owner//src/api/]]

## The repository's own documents

{{documents aurora-catalog}}

`README.md` explains what the repository is for, how to configure it and how to publish it. The analysis found no broken reference in it. [[aurora-catalog/doc/README.md]]

## Things to watch

{{findings aurora-catalog}}
