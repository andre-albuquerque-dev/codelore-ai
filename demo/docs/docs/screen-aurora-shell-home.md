---
id: screen-aurora-shell-home
section: features
title: Home page
summary: "The store's list of products: what the user sees, what happens when the list does not arrive and how to test it."
audience:
  - dev
  - qa
author: agent
written: ae5cf2da234f
review:
  runtime: assistant
  rounds: 1
  claims:
    supported: 45
    partial: 0
basis:
  aurora-catalog/source/src/components/Showcase.tsx#L23-L47: 73ca0244b606
  aurora-shell/source/src/pages/HomePage.tsx#L12: 5cc332374980
  aurora-shell/source/src/components/Header.tsx#L16-L18: 8beac757ac1a
  aurora-shell/import/catalog/Showcase: 8494f343bec3
  aurora-catalog/call/GET_/api/products: ec8fe9b1e09c
  aurora-shell/source/src/pages/HomePage.tsx#L11-L13: 70874dc0ea45
  aurora-catalog/source/src/components/Showcase.tsx#L9: 2829424070a7
  aurora-catalog/source/src/components/Showcase.tsx#L25-L45: 4d75d51ba4d9
  aurora-catalog/source/src/components/Showcase.tsx#L42-L44: eecf6c28cf83
  aurora-catalog/source/src/events/addToCart.ts#L3-L5: 8d9279b6de29
  aurora-catalog/source/src/components/Showcase.tsx#L11-L16: 49bb32b976a8
  aurora-catalog/source/src/components/useRequest.ts#L9-L20: 91f3f58beed2
  aurora-catalog/testid/showcase-empty: f15d616d545d
  aurora-shell/source/src/pages/HomePage.tsx#L10-L14: d5561e0be9c6
  aurora-shell/source/src/components/RemoteBoundary.tsx#L16-L18: 352cdb05d26d
  recipe:missing:cart:add: 257891f286b5
  aurora-catalog/source/src/api/products.ts#L11-L14: e992ed8e0022
  aurora-catalog/source/src/api/products.ts#L10-L16: 3926321967cc
  aurora-api/endpoint/GET_/api/products: 6984689a75b3
  aurora-catalog/source/src/components/Showcase.tsx#L7-L7: 25693f0aab67
  aurora-catalog/publish/cart:add: 4859db768044
  aurora-cart/source/src/store/items.ts#L7-L11: 15235eb23483
  aurora-cart/source/src/store/cartStore.ts#L7-L22: 62947d68c792
  aurora-cart/subscribe/cart:add: c73c7491e528
  recipe:invalid:GET /api/products: 8fc26b965b70
  aurora-api/source/src/data/products.ts#L1-L5: eb88ee920916
  aurora-catalog/source/src/components/Showcase.tsx#L28-L37: a6b38a97dccc
  aurora-cart/source/src/store/items.ts#L8-L10: 5b6f3897fca6
  recipe:empty:GET /api/products: e98f1bccf8d8
  recipe:error:GET /api/products: a0e76da2f0cc
  recipe:expired:GET /api/products: 717a40951c19
  recipe:slow:GET /api/products: e11fbaed13ec
  recipe:slow:module:catalog: 4a786727269c
  recipe:duplicate:cart:add: bd9e8e9a7eaa
  aurora-catalog/testid/showcase: 914107a4a286
  aurora-catalog/testid/showcase-error: 2d02b17844db
  aurora-catalog/testid/open-{id}: f2a8b073706a
  aurora-catalog/testid/add-{id}: 370f2629a0b2
  recipe:down:module:catalog: 29fa7d33a46c
  recipe:missing:module:catalog: ca9cb9f44e3e
  analysis/9291df00a69f: aurora-shell builds this screen [[aurora-shell/route//]]. For the whole screen to work, aurora-api, aurora-cart and aurora-catalog also have to be running.
  analysis/1d51e34e3eaf: "API GET /api/products: from aurora-catalog to aurora-api. Does not appear in any test."
  analysis/2b2246691263: 'Defect `recipe:down%3Amodule%3Acatalog`: catalog is down. Seen in the lab at /: Part of the screen is lost, and it says so: "The catalog is unavailable right now. Try again in a few minutes". Expected: The header and the navigation keep working. A message shows where catalog should be, not an empty space. The failure is recorded in monitoring.'
  analysis/9a4f838ffcf1: 'Defect `recipe:error%3AGET%20%2Fapi%2Fproducts`: GET /api/products returns a 500 error. Seen in the lab at /: Part of the screen is lost, and it says so: "Could not load the products" and "Try again". Expected: A message appears that does not blame the user. There is a way to try again. The rest of the screen stays usable.'
  analysis/78f056fce9cc: 'Defect `recipe:empty%3AGET%20%2Fapi%2Fproducts`: GET /api/products returns an empty list. Seen in the lab at /: Part of the screen is lost, and it says so: "No products available right now". Expected: A specific "nothing found" message appears. The message is different from the error message.'
  analysis/be012b7290f8: 'Defect `recipe:invalid%3AGET%20%2Fapi%2Fproducts`: GET /api/products responds in a different format. Seen in the lab at /: Part of the screen is lost, and it says so: "Could not load the products" and "Try again". Expected: The screen treats the response as a failure. No "undefined", "NaN" or empty value shows up as if it were real.'
  analysis/28b8267a359f: "Severity 1: something is lost and the screen does not say so. aurora-cart does not receive cart:add; cart:add arrives twice."
  analysis/256c531d2194: Anything not in the list has no id of its own. Find it by its text or role, as with `getByRole`.
---

The home page is the storefront: the user sees the products, opens one or puts it straight in the cart. [[aurora-catalog/source/src/components/Showcase.tsx#L23-L47]] Clicking a name leads to the product page. [[aurora-shell/source/src/pages/HomePage.tsx#L12]] The "Aurora Store" link in the header brings the user back here. [[aurora-shell/source/src/components/Header.tsx#L16-L18]]

aurora-shell builds the route and loads the storefront from aurora-catalog. [[aurora-shell/import/catalog/Showcase]] The list comes from aurora-api. [[aurora-catalog/call/GET_/api/products]]

## What happens

On open, the user may see "Loading…" while the storefront is downloaded, and then "Loading products…" while the list has not arrived. [[aurora-shell/source/src/pages/HomePage.tsx#L11-L13]] [[aurora-catalog/source/src/components/Showcase.tsx#L9]]

Each product shows with its name, price and the "Add to cart" button. [[aurora-catalog/source/src/components/Showcase.tsx#L25-L45]] Adding does not take the user away from the storefront: the button only sends the event to the cart. [[aurora-catalog/source/src/components/Showcase.tsx#L42-L44]] [[aurora-catalog/source/src/events/addToCart.ts#L3-L5]]

There are three different endings when the products do not show:

- The request fails: "Could not load the products.", with the "Try again" button, which requests the list once more. [[aurora-catalog/source/src/components/Showcase.tsx#L11-L16]] [[aurora-catalog/source/src/components/useRequest.ts#L9-L20]]
- The list comes back empty: "No products available right now.", with no button. [[aurora-catalog/testid/showcase-empty]]
- The storefront itself does not load: "The catalog is unavailable right now. Try again in a few minutes.", also with no button. [[aurora-shell/source/src/pages/HomePage.tsx#L10-L14]] [[aurora-shell/source/src/components/RemoteBoundary.tsx#L16-L18]]

There is also a silent failure. When the cart does not receive the event, a number on the screen shows 0 instead of 1, with no warning. [Simulate](recipe:missing%3Acart%3Aadd)

## Rules

- The list response must have a success status and be a list. Otherwise, the user sees the loading error. [[aurora-catalog/source/src/api/products.ts#L11-L14]]
- The fields of each product in the list are not checked, not even the price. [[aurora-catalog/source/src/api/products.ts#L10-L16]]
- The API returns all the products it has, in the order they are stored. [[aurora-api/endpoint/GET_/api/products]] The storefront does not filter, sort or paginate that list. [[aurora-catalog/source/src/api/products.ts#L10-L16]] [[aurora-catalog/source/src/components/Showcase.tsx#L7-L7]] [[aurora-catalog/source/src/components/useRequest.ts#L9-L20]] [[aurora-catalog/source/src/components/Showcase.tsx#L23-L47]]
- The event sent to the cart carries the product's identifier, name and price. [[aurora-catalog/publish/cart:add]]
- A product that is already in the cart gets 1 added to its quantity, instead of a new line. [[aurora-cart/source/src/store/items.ts#L7-L11]]
- What goes into the cart is stored in the browser and survives a page reload. [[aurora-cart/source/src/store/cartStore.ts#L7-L22]]

## The path inside

The block below shows the call to the API that builds the list and the handoff of the product to the cart. The most delicate step is that handoff, because the catalog fires the event without waiting for an answer. [[aurora-catalog/source/src/events/addToCart.ts#L3-L5]]

{{journey aurora-shell:/}}

## Contracts along the way

The `cart:add` event connects two repositories: aurora-catalog sends it and aurora-cart stores what it receives. [[aurora-catalog/publish/cart:add]] [[aurora-cart/subscribe/cart:add]] Before changing its name or fields, agree with whoever maintains the cart.

In the product list, the format matters. If the API responds in a different format, the user loses the list and sees an error notice. [Simulate](recipe:invalid%3AGET%20%2Fapi%2Fproducts)

{{contracts journey:aurora-shell:/}}

## What to test

| Do this | What happens today |
| --- | --- |
| Open the page with the API running | Boreal Lamp, Horizon Mug and Dawn Blanket [[aurora-api/source/src/data/products.ts#L1-L5]] |
| Click the name of a product | The page of that product [[aurora-catalog/source/src/components/Showcase.tsx#L28-L37]] [[aurora-shell/source/src/pages/HomePage.tsx#L12]] |
| With an empty cart, add one product twice | The cart adds 1 to the quantity of that product instead of creating another line [[aurora-cart/source/src/store/items.ts#L8-L10]] |
| Make the API return an empty list | "No products available right now" [Simulate](recipe:empty%3AGET%20%2Fapi%2Fproducts) |
| Make the API respond with error 500 | "Could not load the products" and the "Try again" button [Simulate](recipe:error%3AGET%20%2Fapi%2Fproducts) |
| Expire the session during the request | The same error notice [Simulate](recipe:expired%3AGET%20%2Fapi%2Fproducts) |
| Delay the list by 5 seconds | "Loading products…" during the wait [Simulate](recipe:slow%3AGET%20%2Fapi%2Fproducts) |
| Delay aurora-catalog by 5 seconds | "Loading…" during the wait [Simulate](recipe:slow%3Amodule%3Acatalog) |
| Make the event for one product arrive twice | Defect: a number on the screen goes from 1 to 2 [Simulate](recipe:duplicate%3Acart%3Aadd) |

## How to find the elements in a test

The loaded list, the error and the empty list have their own test ids, so you can wait for the right state before clicking. [[aurora-catalog/testid/showcase]] [[aurora-catalog/testid/showcase-error]] [[aurora-catalog/testid/showcase-empty]] The link and the button of each product carry its identifier. [[aurora-catalog/testid/open-{id}]] [[aurora-catalog/testid/add-{id}]]

{{testids journey:aurora-shell:/}}

Anything not in the list has no test id. That is the case of the "Try again" button: find it by its role, with `getByRole`. [[aurora-catalog/source/src/components/Showcase.tsx#L11-L16]] The notice that the catalog is unavailable has no test id either, so find it by its text. [[aurora-shell/source/src/components/RemoteBoundary.tsx#L16-L18]] [[aurora-shell/source/src/pages/HomePage.tsx#L10-L14]]

## Defects to simulate

One defect to look at first: when the cart does not receive the product, a number on the screen shows 0 instead of 1, with no error message. [Simulate](recipe:missing%3Acart%3Aadd)

With aurora-catalog down, the storefront disappears and the notice that the catalog is unavailable takes its place. [Simulate](recipe:down%3Amodule%3Acatalog) The same was seen with the catalog redeployed while the screen was open. [Simulate](recipe:missing%3Amodule%3Acatalog)

{{recipes journey:aurora-shell:/}}
