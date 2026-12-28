---
id: what-to-test
section: tests
title: What to test first
summary: Where the store's biggest risk is, how to cause each failure and what should show up.
audience:
  - qa
  - dev
author: agent
written: 21fe9c1a964b
review:
  runtime: assistant
  rounds: 1
  claims:
    supported: 44
    partial: 0
read:
  2ab1e4b0e602: 2026-12-14-sprint-12-planning.md
basis:
  aurora-shell/import/cart/Badge: dee08d2ad62c
  recipe:down:module:cart: dc560d78ab09
  aurora-cart/call/POST_/api/orders: 20ad2d253af6
  recipe:error:POST /api/orders: 7dc39065bfde
  material/source/2026-12-14-sprint-12-planning.md#L107-L109: 893ffb5b4c37
  recipe:missing:module:cart: 9b1d7786ea06
  material/source/2026-11-09-support-issues.md#L17-L18: 584f7028ffd9
  aurora-cart/storage/read_aurora.cart: dc5b13b2021f
  recipe:invalid:aurora.cart: e7fb448857ea
  recipe:expired:POST /api/orders: f2d0478c2c77
  recipe:invalid:POST /api/orders: 5a44ecff6bed
  aurora-cart/subscribe/cart:add: c73c7491e528
  recipe:missing:cart:add: 257891f286b5
  recipe:duplicate:cart:add: bd9e8e9a7eaa
  aurora-shell/import/cart/Cart: 95bf9643ab7e
  aurora-catalog/testid/add-{id}: 370f2629a0b2
  aurora-catalog/publish/cart:add: 4859db768044
  aurora-shell/import/catalog/Showcase: 8494f343bec3
  aurora-shell/import/catalog/Product: b02235d9c278
  aurora-catalog/call/GET_/api/products: ec8fe9b1e09c
  aurora-catalog/call/GET_/api/products/:id: 1833f9e0f5cc
  aurora-cart/testid/order-confirmation: ad978bf924f0
  aurora-shell/testid/greeting: 3267b8bc147f
  aurora-shell/storage/write_aurora.session: c40a4320b180
  aurora-account/storage/read_aurora.session: e94d3fc00a35
  aurora-account/call/GET_/api/account: a7ddf34d3da3
  aurora-account/testid/account-anonymous: cc1acfada70b
  aurora-shell/testid/sign-in: 4d3165115572
  aurora-cart/testid/checkout: 5b0b38e4aa10
  aurora-account/testid/account-error: b9d9a0d2ebe8
  aurora-shell/test/e2e/purchase.spec.ts: 112fc378338f
  aurora-catalog/test/src/events/addToCart.test.ts: c8b25a98bb1f
  aurora-cart/test/src/store/cartStore.test.ts: 9f25919fcc52
  aurora-shell/command/e2e: ee2815e18fd2
  analysis/62ec9547699d: "Severity 1: the whole page goes blank. cart is down; cart is redeployed while the screen is open; aurora.cart is stored with corrupted content."
  analysis/2b4c70ba77ed: In these cases the lab showed that the screen does not recover.
  analysis/fadef3dcc280: "No server changes: the defect happens only in your browser."
  analysis/4e58e175deaa: 2. Follow the steps by hand, paste the snippet in the console or take the Playwright test.
  analysis/bed8789e107f: "- **The aurora-shell pipeline does not run the e2e test.** It only protects the product when someone remembers to run it locally. [[aurora-shell/command/e2e]]"
  analysis/a3f85fa86cc8: "API POST /api/orders: from aurora-cart to aurora-api. Does not appear in any test."
  analysis/9ce2718b5989: "Finding: 10 of 11 contracts between repositories appear in no test. When one side changes, the other only finds out in production or in manual testing. Suggested fix: Start with the contracts on the most used screens. The lab already has the scenarios ready."
  analysis/c53552c8b7d7: "The most urgent contracts to test, because they broke in the lab and do not appear in any test: POST /api/orders, cart/Badge and cart/Cart."
---

The biggest risk today is in the cart: if it does not load, the whole page goes blank and the user cannot use the store. [[aurora-shell/import/cart/Badge]] [Simulate](recipe:down%3Amodule%3Acart) When placing the order, an API error leaves the screen stuck, with no message. [[aurora-cart/call/POST_/api/orders]] [Simulate](recipe:error%3APOST%20%2Fapi%2Forders)

## What was agreed

- At the Dec 14, 2026 planning, the team considered the blank store the worst of three problems, because it takes down the whole store. [[material/source/2026-12-14-sprint-12-planning.md#L107-L109]]

## Start here

The cases go from most to least serious. In these cases the lab showed that the screen does not recover.

1. **Take `cart` down.** Today the whole page goes blank at `/`. The rest of the store should keep working, with a notice where the cart would be. The header counter is loaded without protection. [[aurora-shell/import/cart/Badge]] [Simulate](recipe:down%3Amodule%3Acart)
2. **Redeploy `cart` with the screen open.** Today the whole page goes blank at `/`. The screen should say there is a new version and offer to reload. [Simulate](recipe:missing%3Amodule%3Acart) The support issues list updated on Nov 9, 2026 says a blank store almost always happens right after a cart release. [[material/source/2026-11-09-support-issues.md#L17-L18]]
3. **Corrupt the content of `aurora.cart`.** Today the whole page goes blank at `/`. The store should open normally, with the bad value replaced by a valid one. The stored value is read without protection. [[aurora-cart/storage/read_aurora.cart]] [Simulate](recipe:invalid%3Aaurora.cart)
4. **Make `POST /api/orders` return a 500 error when placing the order.** The screen stops at "Sending order…". It should be clear that the order did not go through, and the button should work again. [[aurora-cart/call/POST_/api/orders]] [Simulate](recipe:error%3APOST%20%2Fapi%2Forders)
5. **Expire the session during the same request.** The screen stops at "Sending order…", with no message. It should ask the user to sign in again and bring them back to the same point. [[aurora-cart/call/POST_/api/orders]] [Simulate](recipe:expired%3APOST%20%2Fapi%2Forders)
6. **Make the API answer the order in a different format.** The screen stops at the same point, with no message. It should treat the response as a failure. [[aurora-cart/call/POST_/api/orders]] [Simulate](recipe:invalid%3APOST%20%2Fapi%2Forders)
7. **Keep aurora-cart from receiving `cart:add`.** A number shows 0 instead of 1, with no warning. The user should see that the action had no effect. [[aurora-cart/subscribe/cart:add]] [Simulate](recipe:missing%3Acart%3Aadd)
8. **Deliver `cart:add` twice.** The repeat changes the result: a number goes from 1 to 2. The result should be the same as with a single event. [[aurora-cart/subscribe/cart:add]] [Simulate](recipe:duplicate%3Acart%3Aadd)

## What to test with each change

- **Only the cart shipped:** check the header counter and the cart screen. Both are loaded by the shell application, which is in another repository. [[aurora-shell/import/cart/Badge]] [[aurora-shell/import/cart/Cart]]
- **The `cart:add` event changed:** add an item from the storefront and from the product page, then check the counter and the cart. The catalog sends `id`, `name` and `price`, and the cart receives it. [[aurora-catalog/testid/add-{id}]] [[aurora-catalog/publish/cart:add]] [[aurora-cart/subscribe/cart:add]]
- **Only the catalog shipped:** open the home page and a product page. [[aurora-shell/import/catalog/Showcase]] [[aurora-shell/import/catalog/Product]]
- **Products changed in the API:** check the storefront list and the product details. [[aurora-catalog/call/GET_/api/products]] [[aurora-catalog/call/GET_/api/products/:id]]
- **The order changed in the API:** place an order and check the confirmation notice with the order code. [[aurora-cart/call/POST_/api/orders]] [[aurora-cart/testid/order-confirmation]]
- **The session (`aurora.session`) changed:** check the header greeting and the account page. The shell writes the session and the account reads its `token`. [[aurora-shell/testid/greeting]] [[aurora-shell/storage/write_aurora.session]] [[aurora-account/storage/read_aurora.session]]
- **The account or `GET /api/account` changed:** open the account page with and without a session. [[aurora-account/call/GET_/api/account]] [[aurora-account/testid/account-anonymous]]
- **`Button` or `Notice` changed:** check the sign in button, the add buttons, the cart and the account notices. [[aurora-shell/testid/sign-in]] [[aurora-catalog/testid/add-{id}]] [[aurora-cart/testid/checkout]] [[aurora-account/testid/account-error]]

## How to simulate a defect

No server changes: the defect happens only in your browser.

1. Pick a defect in the [lab](view:lab).
2. Follow the steps by hand, paste the snippet in the console or take the Playwright test.
3. Compare what you see with what should happen.

## Existing tests

{{tests}}

The end-to-end test adds a product and places the order. [[aurora-shell/test/e2e/purchase.spec.ts]] The `cart:add` event has a unit test on each side. [[aurora-catalog/test/src/events/addToCart.test.ts]] [[aurora-cart/test/src/store/cartStore.test.ts]] A test on one side does not protect the contract.

- **The aurora-shell pipeline does not run the e2e test.** It only protects the product when someone remembers to run it locally. [[aurora-shell/command/e2e]]

The order failure is one of the gaps. The request does not handle the error, and `POST /api/orders` does not appear in any test. [[aurora-cart/call/POST_/api/orders]] [Simulate](recipe:error%3APOST%20%2Fapi%2Forders)

## Contracts and tests

{{contracts}}

Of the 11 contracts between repositories, 10 appear in no test. Test `POST /api/orders`, `cart/Badge` and `cart/Cart` first: they broke in the lab and no test covers them. [[aurora-cart/call/POST_/api/orders]] [[aurora-shell/import/cart/Badge]] [[aurora-shell/import/cart/Cart]] [Simulate](recipe:error%3APOST%20%2Fapi%2Forders) [Simulate](recipe:down%3Amodule%3Acart)
