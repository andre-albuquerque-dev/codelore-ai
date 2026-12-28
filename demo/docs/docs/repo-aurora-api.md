---
id: repo-aurora-api
section: repos
title: Store API
summary: The service that provides the products, receives the orders and returns the account data.
audience:
  - dev
  - qa
author: agent
written: 8cef3d502a9f
review:
  runtime: assistant
  rounds: 0
  claims:
    supported: 52
    partial: 0
read:
  088a47740bcd: 2026-12-14-sprint-12-planning.md
  6f7ab81dc585: 2026-12-14-sprint-12-planning.md
basis:
  aurora-api/endpoint/GET_/api/products: 6984689a75b3
  aurora-api/endpoint/POST_/api/orders: 25587b09fc00
  aurora-api/endpoint/GET_/api/account: a100c782c4cc
  aurora-api/source/README.md#L3: e007d6c3716e
  aurora-catalog/call/GET_/api/products: ec8fe9b1e09c
  aurora-cart/call/POST_/api/orders: 20ad2d253af6
  aurora-account/call/GET_/api/account: a7ddf34d3da3
  aurora-api/source/src/data/products.ts#L1-L5: eb88ee920916
  aurora-api/source/src/routes/products.ts#L6-L14: 909ce428d012
  aurora-api/source/src/routes/orders.ts#L8-L15: c37c9c8bf2a6
  aurora-api/source/src/orderTotal.ts#L8-L13: ea8f483c8a04
  aurora-api/source/src/routes/account.ts#L6-L11: 4c2b6ea3fb12
  aurora-api/runtime/node: 28ac18520cca
  aurora-api/env/PORT: 2bb665285009
  aurora-catalog/source/src/api/products.ts#L1: 3731eb92ef64
  aurora-cart/source/src/api/orders.ts#L3: 15fd1b30f472
  aurora-account/source/src/api/account.ts#L1: 0dad7c004038
  aurora-catalog/source/src/api/products.ts#L12-L15: ca4158775e6d
  aurora-catalog/source/src/api/products.ts#L20-L23: cd2e1e1076d2
  aurora-cart/source/src/api/orders.ts#L11-L16: 896d10adf87c
  aurora-api/source/src/routes/orders.ts#L9-L14: a981ae295d1f
  aurora-cart/source/src/api/orders.ts#L14: fa2c945f5098
  aurora-api/source/src/routes/orders.ts#L9-L11: 63ea132dadb1
  recipe:error:POST /api/orders: 7dc39065bfde
  aurora-cart/source/src/api/orders.ts#L10-L17: 5371f81b7545
  aurora-api/source/src/routes/account.ts#L7-L10: 773707959b24
  aurora-account/source/src/api/account.ts#L3-L16: e2c29fa61db3
  material/source/2026-12-14-sprint-12-planning.md#L56-L63: d931289c9018
  material/source/2026-12-14-sprint-12-planning.md#L59-L60: 79d5508e0b78
  material/source/2026-12-14-sprint-12-planning.md#L61-L62: 09129b440a7c
  aurora-api/source/src/orderTotal.ts#L9-L12: 4108a6d382c2
  aurora-api/source/src/routes/orders.ts#L8-L14: 59be30258391
  aurora-api/source/src/orderTotal.ts#L10-L11: c14b7a2ccd5c
  aurora-api/source/src/routes/orders.ts#L14: 603f29ec440b
  aurora-api/source/src/orderTotal.ts#L1-L12: 4cf349dff8be
  aurora-cart/source/src/store/items.ts#L7-L10: 6044babbe277
  aurora-cart/source/src/store/items.ts#L17-L18: e58b701d70b5
  aurora-api/source/src/routes/orders.ts#L6-L14: 3b8e3fd6e0e0
  aurora-api/test/src/orderTotal.test.ts: 2d7a5c4f3b34
  aurora-api/pipeline/Tests: cce4a7cab03d
  material/source/2026-05-04-access-guide-for-newcomers.md#L39-L39: c4e81755a16f
  aurora-api/doc/README.md: 279ee0dc5d12
  analysis/d0be7b2c4719: "API GET /api/account: from aurora-account to aurora-api. Does not appear in any test."
  analysis/a3f85fa86cc8: "API POST /api/orders: from aurora-cart to aurora-api. Does not appear in any test."
  analysis/1d51e34e3eaf: "API GET /api/products: from aurora-catalog to aurora-api. Does not appear in any test."
  analysis/32de09ceb8e6: "API GET /api/products/:id: from aurora-catalog to aurora-api. Does not appear in any test."
  analysis/427c2f0228ef: 'Defect `recipe:error%3APOST%20%2Fapi%2Forders`: POST /api/orders returns a 500 error. Seen in the lab at /cart: The screen stops at "Sending order…", with no error message. Expected: It is clear that the action did not go through. What the user typed or picked is not lost. The button works again.'
  analysis/9a4f838ffcf1: 'Defect `recipe:error%3AGET%20%2Fapi%2Fproducts`: GET /api/products returns a 500 error. Seen in the lab at /: Part of the screen is lost, and it says so: "Could not load the products" and "Try again". Expected: A message appears that does not blame the user. There is a way to try again. The rest of the screen stays usable.'
  analysis/812c97f2fb75: "Who depends on it: aurora-account, aurora-cart and aurora-catalog. It does not depend on any other."
  analysis/3aa80224eb79: "Finding: aurora-api requires Node 18.x, the others require >=20. Anyone running the whole product has to switch versions partway through. Suggested fix: Agree on one version, or explain in the docs why this one is different."
  analysis/562595d030cf: "Finding: aurora-api has a .env.example, but nothing in it loads the .env file. Copying the example and changing a value has no effect: the code only sees variables set in the terminal. Suggested fix: Set the variable in the terminal before the command, or have the command load the file, for example with node --env-file=.env."
  analysis/be012b7290f8: 'Defect `recipe:invalid%3AGET%20%2Fapi%2Fproducts`: GET /api/products responds in a different format. Seen in the lab at /: Part of the screen is lost, and it says so: "Could not load the products" and "Try again". Expected: The screen treats the response as a failure. No "undefined", "NaN" or empty value shows up as if it were real.'
  analysis/856afb5324e8: The repository does not name an owner.
  analysis/ac9a0f6f9781: "Finding: aurora-api does not explain how to run the project. Every new person depends on someone being free to show them. Suggested fix: CodeLore already builds the steps from the code. Someone on the team needs to confirm them."
---

This repository handles products, orders and account data. Without it, the customer cannot see products, place an order or check the account. [[aurora-api/endpoint/GET_/api/products]] [[aurora-api/endpoint/POST_/api/orders]] [[aurora-api/endpoint/GET_/api/account]]

The data lives in memory and is made up. [[aurora-api/source/README.md#L3]]

Three repositories call it: `aurora-catalog`, `aurora-cart` and `aurora-account`. It depends on no other analyzed repository. [[aurora-catalog/call/GET_/api/products]] [[aurora-cart/call/POST_/api/orders]] [[aurora-account/call/GET_/api/account]]

## Where things live

- **Change a product or its price:** the list is written in `src/data/products.ts`. [[aurora-api/source/src/data/products.ts#L1-L5]]
- **Change the product list or details:** `src/routes/products.ts`. An `id` that does not exist gets a 404. [[aurora-api/source/src/routes/products.ts#L6-L14]]
- **Change what an order accepts or returns:** `src/routes/orders.ts`. [[aurora-api/source/src/routes/orders.ts#L8-L15]]
- **Change how the total is calculated:** `src/orderTotal.ts`. [[aurora-api/source/src/orderTotal.ts#L8-L13]]
- **Change the account data or the token check:** `src/routes/account.ts`. [[aurora-api/source/src/routes/account.ts#L6-L11]]

## Commands

{{commands aurora-api}}

**This repository asks for Node 18.x, and the others ask for 20 or newer.** If you run the whole store on one machine, switch versions when you start the API. [[aurora-api/runtime/node]]

## What to configure

{{env aurora-api}}

The example sets `PORT` to 4000. The other repositories look for the API on that port when nothing says otherwise. [[aurora-api/env/PORT]] [[aurora-catalog/source/src/api/products.ts#L1]] [[aurora-cart/source/src/api/orders.ts#L3]] [[aurora-account/source/src/api/account.ts#L1]]

**Copying `.env.example` to `.env` changes nothing, because nothing in the repository loads that file.** To change a value, set the variable in the terminal before the command, or have the command load the file, for example with `node --env-file=.env`. [[aurora-api/env/PORT]]

## Contracts with other repositories

{{contracts aurora-api}}

- **Product list:** it has to stay a list. If it becomes an object, the showcase shows an error. [[aurora-catalog/source/src/api/products.ts#L12-L15]]
- **Product details:** `price` has to be a number, or the catalog rejects the response. [[aurora-catalog/source/src/api/products.ts#L20-L23]]
- **Order:** the cart sends `items` with `id` and `quantity`, and the API answers with `code` and `total`. [[aurora-cart/source/src/api/orders.ts#L11-L16]] [[aurora-api/source/src/routes/orders.ts#L9-L14]] If the name `items` changes on one side, the API rejects the order as empty. [[aurora-cart/source/src/api/orders.ts#L14]] [[aurora-api/source/src/routes/orders.ts#L9-L11]]
- **Order error:** the cart does not check the status. In the lab, a [500 error](recipe:error%3APOST%20%2Fapi%2Forders) left the screen stuck at "Sending order…", with no message. [[aurora-cart/call/POST_/api/orders]] [[aurora-cart/source/src/api/orders.ts#L10-L17]]
- **Account:** the API accepts the `demo-token` token. The account checks that `name` is text, and the format it expects also has `email` and `orders`. [[aurora-api/source/src/routes/account.ts#L7-L10]] [[aurora-account/source/src/api/account.ts#L3-L16]]

## What was agreed

- At the Dec 14, 2026 planning, the team left open how to avoid a duplicate order when the user tries again and the first one had gone through. [[material/source/2026-12-14-sprint-12-planning.md#L56-L63]] The idea raised was to send a code so the API recognizes the same order, which depends on the API team. [[material/source/2026-12-14-sprint-12-planning.md#L59-L60]] Today the API does not do this: each accepted order advances the counter and gets the next code. [[aurora-api/source/src/routes/orders.ts#L9-L14]]
- At the same meeting, the plan was to take the question to the API team by Wednesday the 16th and return to it at refinement. [[material/source/2026-12-14-sprint-12-planning.md#L61-L62]]

## Before you change it

**The order is barely validated.** The API rejects it when `items` is not a list or is empty. Each `quantity` goes into the calculation as it came. [[aurora-api/source/src/routes/orders.ts#L9-L14]] [[aurora-api/source/src/orderTotal.ts#L9-L12]]

**An unknown product counts as zero.** The order is accepted, and the missing item adds nothing to the total. [[aurora-api/source/src/routes/orders.ts#L8-L14]] [[aurora-api/source/src/orderTotal.ts#L10-L11]]

**The total the API returns uses its own prices.** [[aurora-api/source/src/routes/orders.ts#L14]] [[aurora-api/source/src/orderTotal.ts#L1-L12]] The cart sends `id` and `quantity`, but totals the order with the price it stored when the item was added. When you change a price, the two values can differ. [[aurora-cart/source/src/api/orders.ts#L14]] [[aurora-cart/source/src/store/items.ts#L7-L10]] [[aurora-cart/source/src/store/items.ts#L17-L18]]

**Order codes repeat after a restart.** The counter lives in memory and starts at 1000. [[aurora-api/source/src/routes/orders.ts#L6-L14]]

## Existing tests

{{tests aurora-api}}

The listed case checks that the total ignores unknown products. It is a unit test and does not cover the four endpoints. [[aurora-api/test/src/orderTotal.test.ts]]

The four calls from the other repositories appear in no test. When you change a response, test the screen that uses it. [[aurora-api/test/src/orderTotal.test.ts]]

## How a change ships

{{pipelines aurora-api}}

The `Tests` workflow runs on pull requests, with the `test` job, which runs the `test` command. A push without a pull request does not trigger it. [[aurora-api/pipeline/Tests]]

## Who owns it

The repository does not name an owner. Since three repositories call this API, tell whoever looks after them before you change a response. [[aurora-catalog/call/GET_/api/products]] [[aurora-cart/call/POST_/api/orders]] [[aurora-account/call/GET_/api/account]]

According to the access guide of May 4, 2026, the team for the API is in the #store-api channel and replies by the end of the next day. [[material/source/2026-05-04-access-guide-for-newcomers.md#L39-L39]]

## The repository's own documents

{{documents aurora-api}}

According to the analysis, the `README.md` says what the service is for, but not how to run it. [[aurora-api/doc/README.md]]

## Things to watch

{{findings aurora-api}}

## What only a person can answer

{{questions aurora-api}}
