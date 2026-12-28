---
id: screen-aurora-shell-product-id
section: features
title: Product page
summary: How the user sees a product and adds it to the cart, what shows when something fails and how to test it.
audience:
  - dev
  - qa
author: agent
written: 2571e510c9df
review:
  runtime: assistant
  rounds: 1
  claims:
    supported: 45
    partial: 0
basis:
  aurora-catalog/source/src/components/Product.tsx#L19-L31: 027b494fe021
  aurora-catalog/source/src/components/Showcase.tsx#L27-L37: f33b585c09e4
  aurora-shell/source/src/pages/HomePage.tsx#L12: 5cc332374980
  aurora-shell/import/catalog/Product: b02235d9c278
  aurora-catalog/call/GET_/api/products/:id: 1833f9e0f5cc
  aurora-shell/source/src/pages/ProductPage.tsx#L11-L13: ea5bc46b3850
  aurora-catalog/source/src/components/Product.tsx#L9: 8fde81b54267
  aurora-catalog/source/src/components/Product.tsx#L20-L30: b6fc5f3004e8
  aurora-catalog/publish/cart:add: 4859db768044
  aurora-catalog/source/src/components/Product.tsx#L27-L29: 619ad8b3d808
  aurora-shell/source/src/components/Header.tsx#L23-L28: aa6a0a17a52b
  aurora-catalog/source/src/components/Product.tsx#L11-L16: 2e2970dca6af
  aurora-catalog/source/src/components/useRequest.ts#L9-L20: 91f3f58beed2
  recipe:missing:cart:add: 257891f286b5
  aurora-catalog/source/src/events/addToCart.ts#L3-L5: 8d9279b6de29
  aurora-cart/source/src/store/items.ts#L7-L11: 15235eb23483
  recipe:duplicate:cart:add: bd9e8e9a7eaa
  aurora-api/endpoint/GET_/api/products/:id: 13e6c74bd893
  aurora-catalog/source/src/api/products.ts#L19-L20: b3ffad6f17a0
  aurora-catalog/source/src/api/products.ts#L21-L23: 4c7ca0a4a0bf
  aurora-catalog/source/src/api/products.ts#L18-L24: 24e66204c740
  aurora-cart/source/src/store/cartStore.ts#L7-L22: 62947d68c792
  aurora-shell/source/src/pages/ProductPage.tsx#L8-L10: 21ad2189615d
  aurora-cart/subscribe/cart:add: c73c7491e528
  aurora-cart/source/src/store/cartStore.ts#L29-L31: 337fb532a5ac
  aurora-cart/source/src/events.ts#L1-L9: c9287e0fa561
  recipe:invalid:GET /api/products/:id: 5f041644de10
  aurora-api/source/src/data/products.ts#L2: aff8c57c4390
  aurora-api/source/src/routes/products.ts#L10-L13: b1b9bb6542fb
  aurora-catalog/source/src/api/products.ts#L20: d9d4679ff2e7:0da718a24d8d
  aurora-cart/source/src/store/items.ts#L9: 25ff23ee671e
  material/source/2026-08-17-cart-test-cases.md#L14: 2ca09695567f
  recipe:error:GET /api/products/:id: 42887e1ed080
  recipe:expired:GET /api/products/:id: e4f78cc23f08
  recipe:slow:GET /api/products/:id: fb650355e827
  aurora-catalog/testid/product: 432496297d42
  aurora-catalog/testid/product-error: fc89bb4aaa21
  aurora-catalog/testid/add-{id}: 370f2629a0b2
  aurora-catalog/source/src/components/Showcase.tsx#L42: b0400b46d5c0
  aurora-shell/source/src/pages/ProductPage.tsx#L10-L14: 86b88bc4e3fd
  recipe:down:module:catalog: 29fa7d33a46c
  analysis/32de09ceb8e6: "API GET /api/products/:id: from aurora-catalog to aurora-api. Does not appear in any test."
  analysis/28b8267a359f: "Severity 1: something is lost and the screen does not say so. aurora-cart does not receive cart:add; cart:add arrives twice."
  analysis/256c531d2194: Anything not in the list has no id of its own. Find it by its text or role, as with `getByRole`.
  analysis/2b2246691263: 'Defect `recipe:down%3Amodule%3Acatalog`: catalog is down. Seen in the lab at /: Part of the screen is lost, and it says so: "The catalog is unavailable right now. Try again in a few minutes". Expected: The header and the navigation keep working. A message shows where catalog should be, not an empty space. The failure is recorded in monitoring.'
---

On this screen the user reads about a product, sees the price and can put it in the cart. [[aurora-catalog/source/src/components/Product.tsx#L19-L31]] One way to get here is to click the product name in the storefront on the home page. [[aurora-catalog/source/src/components/Showcase.tsx#L27-L37]] [[aurora-shell/source/src/pages/HomePage.tsx#L12]]

aurora-shell builds the route and loads the screen from aurora-catalog. [[aurora-shell/import/catalog/Product]] The product data comes from aurora-api. [[aurora-catalog/call/GET_/api/products/:id]]

## What happens

First the user may see "Loading…", while the screen is downloaded. [[aurora-shell/source/src/pages/ProductPage.tsx#L11-L13]] Then comes "Loading product…", while the API responds. [[aurora-catalog/source/src/components/Product.tsx#L9]]

When it works, the name, description, price and the "Add to cart" button show up. [[aurora-catalog/source/src/components/Product.tsx#L20-L30]] The click tells the cart the product's identifier, name and price. [[aurora-catalog/publish/cart:add]] The button does not change its text or become disabled, so the sign to watch is the counter in the header. [[aurora-catalog/source/src/components/Product.tsx#L27-L29]] [[aurora-shell/source/src/components/Header.tsx#L23-L28]]

When the request fails, the screen shows "Could not load this product." with the "Try again" button, which repeats the request. [[aurora-catalog/source/src/components/Product.tsx#L11-L16]] [[aurora-catalog/source/src/components/useRequest.ts#L9-L20]]

If the event does not reach the cart, the counter shows 0 instead of 1 and no message appears. The lab saw this on the home page, which publishes the same event. [Simulate](recipe:missing%3Acart%3Aadd) [[aurora-catalog/publish/cart:add]]

## Rules

- Each click on "Add to cart" sends a new event. [[aurora-catalog/source/src/components/Product.tsx#L27-L29]] If the product is already in the cart, its quantity goes up by 1. [[aurora-catalog/source/src/events/addToCart.ts#L3-L5]] [[aurora-cart/source/src/store/items.ts#L7-L11]]
- The cart does not discard repeated events. On the home page, the lab repeated an event and a number went from 1 to 2. [Simulate](recipe:duplicate%3Acart%3Aadd)
- An identifier that does not exist gets status 404 from the API. [[aurora-api/endpoint/GET_/api/products/:id]] The screen treats any response without success as a loading error. [[aurora-catalog/source/src/api/products.ts#L19-L20]]
- The response is only accepted if the price is a number. [[aurora-catalog/source/src/api/products.ts#L21-L23]] Name and description are not checked. [[aurora-catalog/source/src/api/products.ts#L18-L24]]
- The cart is stored in the browser, so what was added is still there after a reload. [[aurora-cart/source/src/store/cartStore.ts#L7-L22]]
- The protection against a failure to open the screen is created again for each product identifier. [[aurora-shell/source/src/pages/ProductPage.tsx#L8-L10]]

## The path inside

The block below goes from the route to the cart, through the product request. The most delicate step is the event to the cart: the catalog fires it and does not wait for confirmation. [[aurora-catalog/source/src/events/addToCart.ts#L3-L5]] The cart only receives what arrives while it is listening. [[aurora-cart/subscribe/cart:add]]

{{journey aurora-shell:/product/:id}}

## Contracts along the way

Before changing the name of the `cart:add` event or its fields, agree with whoever maintains aurora-cart, which stores what it receives. [[aurora-cart/source/src/store/cartStore.ts#L29-L31]] [[aurora-cart/source/src/events.ts#L1-L9]]

The response of `GET /api/products/:id` also needs care. In a different format, the user sees the loading error instead of the product. [Simulate](recipe:invalid%3AGET%20%2Fapi%2Fproducts%2F%3Aid)

{{contracts journey:aurora-shell:/product/:id}}

## What to test

| Do this | What happens today |
| --- | --- |
| Open product `p1` | Boreal Lamp with description, price and button [[aurora-api/source/src/data/products.ts#L2]] [[aurora-catalog/source/src/components/Product.tsx#L20-L30]] |
| Open an identifier that does not exist | The error notice with "Try again" [[aurora-api/source/src/routes/products.ts#L10-L13]] [[aurora-catalog/source/src/api/products.ts#L20]] [[aurora-catalog/source/src/components/Product.tsx#L11-L16]] |
| With an empty cart, click "Add to cart" once | Quantity 1 in the cart [[aurora-cart/source/src/store/items.ts#L9]] |
| With an empty cart, add the product twice | One line with quantity 2 [[aurora-cart/source/src/store/items.ts#L7-L11]] [[material/source/2026-08-17-cart-test-cases.md#L14]] |
| Reload the page after adding | The item is still stored [[aurora-cart/source/src/store/cartStore.ts#L7-L22]] |
| Make the API respond with error 500 | "Could not load this product" and the "Try again" button [Simulate](recipe:error%3AGET%20%2Fapi%2Fproducts%2F%3Aid) |
| Expire the session during the request | The same error notice [Simulate](recipe:expired%3AGET%20%2Fapi%2Fproducts%2F%3Aid) |
| Delay the API by 5 seconds | "Loading product…" during the wait [Simulate](recipe:slow%3AGET%20%2Fapi%2Fproducts%2F%3Aid) |
| Delay aurora-catalog by 5 seconds | "Loading…" during the wait [[aurora-shell/source/src/pages/ProductPage.tsx#L11-L13]] |

## How to find the elements in a test

The loaded product and the error have separate test ids, and the button carries the product identifier in its name. [[aurora-catalog/testid/product]] [[aurora-catalog/testid/product-error]] [[aurora-catalog/testid/add-{id}]] The storefront uses the same pattern on its button, so check which screen the test is on. [[aurora-catalog/source/src/components/Showcase.tsx#L42]]

{{testids journey:aurora-shell:/product/:id}}

Anything not in the list has no test id. That is the case of the "Try again" button: find it by its role, with `getByRole`. [[aurora-catalog/source/src/components/Product.tsx#L11-L16]]

## Defects to simulate

The worst case for the user is the silent one: they add the product, the counter shows 0 instead of 1 and nothing explains it. The lab saw it on the home page. [Simulate](recipe:missing%3Acart%3Aadd)

With aurora-catalog down, the code of this screen shows "Could not open this product right now.". [[aurora-shell/source/src/pages/ProductPage.tsx#L10-L14]] The lab caused this failure only on the home page, where the notice is different. [Simulate](recipe:down%3Amodule%3Acatalog)

{{recipes journey:aurora-shell:/product/:id}}
