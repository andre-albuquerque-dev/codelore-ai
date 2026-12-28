---
id: repo-aurora-cart
section: repos
title: Cart
summary: Where the customer collects products, sees the total and places the order.
audience:
  - dev
  - qa
author: agent
written: 57744438de91
review:
  runtime: assistant
  rounds: 1
  claims:
    supported: 53
    partial: 0
basis:
  aurora-cart/source/src/components/Cart.tsx#L26-L46: 239a53407159
  aurora-cart/source/src/components/Badge.tsx#L4-L7: e5452e2d9521
  aurora-shell/remote/cart: e6ac7420182b
  aurora-catalog/publish/cart:add: 4859db768044
  aurora-cart/call/POST_/api/orders: 20ad2d253af6
  aurora-cart/dependency/@aurora/ui: ce40b1fb381b
  aurora-cart/source/src/components/Cart.tsx#L12-L44: 0129dded4ba2
  aurora-cart/source/src/api/orders.ts#L10-L17: 5371f81b7545
  aurora-cart/source/src/store/items.ts#L7-L19: 0b68f29658b1
  aurora-cart/source/src/store/cartStore.ts#L5-L31: 8e83fac37153
  aurora-cart/runtime/node: 26b5b6271a3a
  aurora-cart/command/start: 51428a872890
  aurora-cart/port/3002: ece22c6d3b9d
  aurora-cart/env/API_URL: 80fa8b8d12e6
  aurora-cart/source/rspack.config.mjs#L23-L25: 5cfd5e1b828c
  aurora-cart/source/src/events.ts#L5-L9: 4fc3bbf07167
  aurora-catalog/source/src/events/addToCart.ts#L3-L5: 8d9279b6de29
  aurora-cart/source/src/store/items.ts#L9-L9: 25ff23ee671e
  aurora-cart/source/src/api/orders.ts#L14-L14: fa2c945f5098
  aurora-api/endpoint/POST_/api/orders: 25587b09fc00
  aurora-cart/source/src/components/Cart.tsx#L14-L15: a4ca2ce624bf
  aurora-api/source/src/routes/orders.ts#L14-L14: 603f29ec440b
  aurora-shell/import/cart/Cart: 95bf9643ab7e
  aurora-shell/import/cart/Badge: dee08d2ad62c
  aurora-cart/source/src/api/orders.ts#L11-L16: 896d10adf87c
  aurora-cart/source/src/components/Cart.tsx#L12-L18: bf4543c7cf60
  recipe:error:POST /api/orders: 7dc39065bfde
  recipe:invalid:POST /api/orders: 5a44ecff6bed
  material/source/2026-11-09-support-issues.md#L12-L13: e9bca1217c0a
  material/source/2026-11-09-support-issues.md#L13-L15: cfafb42f0a1f
  aurora-cart/source/src/store/cartStore.ts#L7-L9: 1fb56c909077
  aurora-cart/source/src/components/Badge.tsx#L4-L6: 6f776aa1c144
  aurora-shell/source/src/components/Header.tsx#L23-L28: aa6a0a17a52b
  recipe:invalid:aurora.cart: e7fb448857ea
  recipe:down:module:cart: dc560d78ab09
  aurora-shell/source/src/pages/CartPage.tsx#L8-L12: 8c6c60154f33
  aurora-cart/source/src/store/cartStore.ts#L11-L16: b41de63d0047
  material/source/2026-08-17-cart-test-cases.md#L16-L16: 6093eb648e37
  aurora-cart/source/src/store/items.ts#L7-L10: 6044babbe277
  aurora-cart/source/src/components/Cart.tsx#L30-L34: fd6230e1a94b
  aurora-api/source/src/orderTotal.ts#L8-L12: 85d3fc49bb19
  recipe:duplicate:cart:add: bd9e8e9a7eaa
  aurora-cart/source/src/store/cartStore.ts#L29-L31: 337fb532a5ac
  aurora-cart/expose/./LegacySummary: f6abb18722ee
  aurora-cart/publish/cart:cleared: 7d6b0dc5e288
  aurora-cart/test/src/store/cartStore.test.ts: 9f25919fcc52
  aurora-cart/test/src/store/items.test.ts: 81edadf07c00
  aurora-cart/command/test: 177d987bfea4
  aurora-cart/doc/README.md: 2a650ccc589e
  material/source/2026-05-04-access-guide-for-newcomers.md#L37-L37: 0dacfcb01a0b
  analysis/82ab2384cc16: "Finding: aurora-cart and aurora-account use the same port 3002. They cannot run together on one machine, and the error message does not say which other one holds the port. Suggested fix: Give each repository its own port and write the table down in the docs."
  analysis/e2b497e8f7e3: "Finding: aurora-cart publishes cart:cleared, but nothing listens. Either the event is no longer needed, or the screen that should react to it stopped reacting. Suggested fix: Find out who should listen. If nobody needs it, stop publishing it."
  analysis/8dfb2750b4ee: "Finding: cart/LegacySummary is exposed, but nothing uses it. Code with no consumer is still built, shipped and maintained. Suggested fix: Ask the team whether it is still needed. If not, remove it from the configuration."
  analysis/5a303ef54a9f: No pipeline was found in the repository, for tests or for releases.
  analysis/856afb5324e8: The repository does not name an owner.
---

This repository delivers the cart screen, the counter in the header and the sending of the order. [[aurora-cart/source/src/components/Cart.tsx#L26-L46]] [[aurora-cart/source/src/components/Badge.tsx#L4-L7]]

`aurora-shell` loads these screens, and products arrive through an event from `aurora-catalog`. The cart sends the order to `aurora-api` and uses components from `aurora-ui`. [[aurora-shell/remote/cart]] [[aurora-catalog/publish/cart:add]] [[aurora-cart/call/POST_/api/orders]] [[aurora-cart/dependency/@aurora/ui]]

## Where things live

- **Change the screen, "Place order" or the confirmation:** `src/components/Cart.tsx`. [[aurora-cart/source/src/components/Cart.tsx#L12-L44]]
- **Change what goes to the API:** `src/api/orders.ts`. [[aurora-cart/source/src/api/orders.ts#L10-L17]]
- **Change how a product is added, its quantity or the total:** `src/store/items.ts`. [[aurora-cart/source/src/store/items.ts#L7-L19]]
- **Change what is stored in the browser:** `src/store/cartStore.ts`, under the key `aurora.cart`. [[aurora-cart/source/src/store/cartStore.ts#L5-L31]]
- **Change the counter in the header:** `src/components/Badge.tsx`. [[aurora-cart/source/src/components/Badge.tsx#L4-L7]]

## Commands

{{commands aurora-cart}}

You need Node 20 or newer. [[aurora-cart/runtime/node]] The start command serves the cart on port 3002, where `aurora-shell` looks for it. [[aurora-cart/command/start]] [[aurora-cart/port/3002]] [[aurora-shell/remote/cart]]

`aurora-account` also uses port 3002, so the two cannot run together on one machine. [[aurora-cart/port/3002]]

## What to configure

{{env aurora-cart}}

`API_URL` is not documented in the repository. Without it, the order goes to `http://localhost:4000`. [[aurora-cart/env/API_URL]] The value is fixed during the build. [[aurora-cart/source/rspack.config.mjs#L23-L25]]

## Contracts with other repositories

{{contracts aurora-cart}}

- **Receiving `cart:add`:** the cart expects `id`, `name` and `price`. `aurora-catalog` sends them, and renaming a field on one side stores an item with missing data. [[aurora-cart/source/src/events.ts#L5-L9]] [[aurora-catalog/source/src/events/addToCart.ts#L3-L5]] [[aurora-cart/source/src/store/items.ts#L9-L9]]
- **Sending the order:** the body carries `items`, each with `id` and `quantity`. The API rejects an order without items. [[aurora-cart/source/src/api/orders.ts#L14-L14]] [[aurora-api/endpoint/POST_/api/orders]]
- **Reading the response:** the screen needs the `code` field as text. If the API changes that field, the confirmation does not appear. [[aurora-cart/source/src/components/Cart.tsx#L14-L15]] [[aurora-api/source/src/routes/orders.ts#L14-L14]]
- **Modules `./Cart` and `./Badge`:** the shell asks for them by these names. [[aurora-shell/import/cart/Cart]] [[aurora-shell/import/cart/Badge]]

## Before you change it

**A failed order leaves the screen stuck.** The code does not check the response status or handle the error. [[aurora-cart/source/src/api/orders.ts#L11-L16]] [[aurora-cart/source/src/components/Cart.tsx#L12-L18]] In the lab, with a [500 error](recipe:error%3APOST%20%2Fapi%2Forders) the screen stopped at "Sending order…", with no message. The same happened with a [response in another format](recipe:invalid%3APOST%20%2Fapi%2Forders).

According to the support list of November 9, 2026, support asks a customer stuck there not to click again or reload the page. [[material/source/2026-11-09-support-issues.md#L12-L13]] The same list reports 3 duplicate orders in October, from asking customers to buy again when the first order had gone through. [[material/source/2026-11-09-support-issues.md#L13-L15]]

**A corrupted value in `aurora.cart` blanks the store.** The read has no protection. [[aurora-cart/source/src/store/cartStore.ts#L7-L9]] The header counter reads this value and sits outside the shell's failure protection. [[aurora-cart/source/src/components/Badge.tsx#L4-L6]] [[aurora-shell/source/src/components/Header.tsx#L23-L28]] In the lab, [corrupted content](recipe:invalid%3Aaurora.cart) left the page blank.

**A cart that is down also takes the page with it.** In the lab, the home page went blank with the [module down](recipe:down%3Amodule%3Acart). The cart screen has its own message for this failure, but the header counter does not. [[aurora-shell/source/src/pages/CartPage.tsx#L8-L12]] [[aurora-shell/import/cart/Badge]]

**The browser storage is read once.** After the first read, the items stay in memory. If you edit `aurora.cart` by hand to test, reload the page. [[aurora-cart/source/src/store/cartStore.ts#L11-L16]]

According to the cart test cases of August 17, 2026, a second tab shows a new item after a reload, and Product accepted this behavior. [[material/source/2026-08-17-cart-test-cases.md#L16-L16]]

**The price on screen is the one from when the item was added.** Adding the product again raises the quantity. The API calculates the order total with its own prices. [[aurora-cart/source/src/store/items.ts#L7-L10]] [[aurora-cart/source/src/components/Cart.tsx#L30-L34]] [[aurora-api/source/src/orderTotal.ts#L8-L12]]

**Each event counts.** A repeated `cart:add` adds another unit, as you see when you [duplicate the event](recipe:duplicate%3Acart%3Aadd). [[aurora-cart/source/src/store/cartStore.ts#L29-L31]]

**There are leftovers in the contract.** The `./LegacySummary` module is exposed, but nothing uses it. The `cart:cleared` event is fired, but nothing listens. Check with the team before removing them. [[aurora-cart/expose/./LegacySummary]] [[aurora-cart/publish/cart:cleared]]

## Existing tests

{{tests aurora-cart}}

The tests protect storing the announced product and raising the quantity of a repeated product. [[aurora-cart/test/src/store/cartStore.test.ts]] [[aurora-cart/test/src/store/items.test.ts]]

The listed cases do not cover sending the order, an API failure or reading a corrupted value. [[aurora-cart/test/src/store/cartStore.test.ts]] [[aurora-cart/test/src/store/items.test.ts]]

## How a change ships

No pipeline was found in the repository, for tests or for releases. Run the test command before you deliver. [[aurora-cart/command/test]]

## Who owns it

The repository does not name an owner, and its `README.md` does not explain what it is for. [[aurora-cart/doc/README.md]] The access guide of May 4, 2026 lists the #store-cart channel for cart and orders. [[material/source/2026-05-04-access-guide-for-newcomers.md#L37-L37]]

## The repository's own documents

{{documents aurora-cart}}

## Things to watch

{{findings aurora-cart}}

## What only a person can answer

{{questions aurora-cart}}

Answer these questions first.
