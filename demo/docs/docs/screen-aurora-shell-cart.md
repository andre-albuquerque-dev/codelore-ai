---
id: screen-aurora-shell-cart
section: features
title: Cart
summary: What the user does in the cart, the order rules, what fails without warning and how to test it.
audience:
  - dev
  - qa
author: agent
written: 1ca3820341da
review:
  runtime: assistant
  rounds: 2
  claims:
    supported: 61
    partial: 0
read:
  88a67dc2c156: 2026-12-14-sprint-12-planning.md
  c702c548a240: 2026-12-14-sprint-12-planning.md
  3f639f6acd72: 2026-12-14-sprint-12-planning.md
  88755a056754: 2026-12-14-sprint-12-planning.md
  52bbf976c3fa: 2026-12-14-sprint-12-planning.md
  ba1f269114c3: 2026-12-14-sprint-12-planning.md
  9df1db6ef982: 2026-12-14-sprint-12-planning.md
  4fd8ec4af245: 2026-12-14-sprint-12-planning.md
  fce164ed4b8f: 2026-12-14-sprint-12-planning.md
  369ef1a55275: 2026-12-14-sprint-12-planning.md
  8f893482446e: 2026-12-14-sprint-12-planning.md
  68d72abe59c0: 2026-08-17-cart-test-cases.md
basis:
  aurora-cart/source/src/components/Cart.tsx#L27-L45: 0d1d957677ea
  aurora-shell/source/src/components/Header.tsx#L23-L28: aa6a0a17a52b
  aurora-cart/source/src/components/Cart.tsx#L20-L22: f1b019b68b2e
  aurora-shell/route//cart: "672453149593"
  aurora-shell/source/src/pages/CartPage.tsx#L6-L13: 5fa590353109
  aurora-cart/source/src/components/Cart.tsx#L20-L24: fbcf6ac11793
  aurora-cart/source/src/components/Cart.tsx#L29-L38: 52bdba454b08
  aurora-cart/source/src/components/Cart.tsx#L39-L44: 939027aa056c
  aurora-cart/source/src/components/Cart.tsx#L12-L22: c9e1801f78eb
  recipe:error:POST /api/orders: 7dc39065bfde
  material/source/2026-11-09-support-issues.md#L12-L15: 84051943292c
  aurora-cart/source/src/store/items.ts#L7-L11: 15235eb23483
  aurora-cart/source/src/store/items.ts#L17-L19: ae83e83866da
  aurora-cart/call/POST_/api/orders: 20ad2d253af6
  aurora-api/source/src/orderTotal.ts#L8-L13: ea8f483c8a04
  aurora-api/source/src/routes/orders.ts#L9-L12: d75fdd26c613
  aurora-api/source/src/routes/orders.ts#L6-L14: 3b8e3fd6e0e0
  aurora-cart/storage/write_aurora.cart: 71dae61e289e
  aurora-cart/source/src/components/Cart.tsx#L12-L18: bf4543c7cf60
  aurora-cart/source/src/components/Cart.tsx#L42-L44: d21d42ba3630
  aurora-cart/source/src/store/cartStore.ts#L24-L27: 0f9da94080b0
  aurora-cart/source/src/components/Cart.tsx#L14-L15: a4ca2ce624bf
  recipe:invalid:POST /api/orders: 5a44ecff6bed
  aurora-shell/source/src/components/Header.tsx#L6: 709b3005225e
  aurora-shell/source/src/components/Header.tsx#L25-L27: 01269c05411d
  aurora-shell/source/src/App.tsx#L22-L33: 058dd948861c
  aurora-cart/source/rspack.config.mjs#L29-L33: 531a7c5f91f1
  aurora-cart/testid/cart-empty: 5039001f1338
  aurora-cart/source/src/store/cartStore.ts#L7-L20: 25a404cbad1d
  aurora-cart/source/src/store/cartStore.ts#L11-L40: 18f9f899b55d
  material/source/2026-08-17-cart-test-cases.md#L16: 6093eb648e37
  aurora-cart/source/src/components/Cart.tsx#L24: b00863030c49
  aurora-shell/source/src/pages/CartPage.tsx#L8: 463f1f6c35af
  aurora-shell/source/src/components/RemoteBoundary.tsx#L17: 092252930be8
  material/source/2026-12-14-sprint-12-planning.md#L33-L54: e428b5e37efc
  material/source/2026-12-14-sprint-12-planning.md#L62-L83: be8bd502e350
  material/source/2026-12-14-sprint-12-planning.md#L87-L89: d53a2dbfd0e2
  material/source/2026-12-14-sprint-12-planning.md#L131: 77dd29c1c919
  aurora-cart/source/src/components/Cart.tsx#L29-L45: 9e6bc2304da3
  material/source/2026-12-14-sprint-12-planning.md#L127-L131: 7fab1d2a5ed7
  recipe:down:module:cart: dc560d78ab09
  material/source/2026-12-14-sprint-12-planning.md#L137-L143: b1b923119f8d
  recipe:invalid:aurora.cart: e7fb448857ea
  analysis/3eee3001eb0c: aurora-shell builds this screen [[aurora-shell/route//cart]]. For the whole screen to work, aurora-api and aurora-cart also have to be running.
  analysis/0e51f4ad2bc1: "Finding: Nothing in aurora-cart handles a failure of POST /api/orders. If the API fails, the person cannot tell whether the action went through and may repeat it. Suggested fix: Handle the error at the call or in its caller, with a message and a way to retry."
  analysis/1e42d148f865: aurora.cart is kept in localStorage, which stays in the browser after the tab or the browser is closed.
  analysis/afe99afee01a: "Defect `recipe:down%3Amodule%3Acart`: cart is down. Seen in the lab at /: The whole page goes blank. Expected: The header and the navigation keep working. A message shows where cart should be, not an empty space. The failure is recorded in monitoring."
  analysis/256c531d2194: Anything not in the list has no id of its own. Find it by its text or role, as with `getByRole`.
  analysis/62ec9547699d: "Severity 1: the whole page goes blank. cart is down; cart is redeployed while the screen is open; aurora.cart is stored with corrupted content."
---

Here the user checks the chosen items, sees the total, and places the order or empties the cart. [[aurora-cart/source/src/components/Cart.tsx#L27-L45]] They arrive through the "Cart" link in the store header. [[aurora-shell/source/src/components/Header.tsx#L23-L28]] After the order, the confirmation takes the place of the list. [[aurora-cart/source/src/components/Cart.tsx#L20-L22]]

aurora-shell builds this screen [[aurora-shell/route//cart]]. For the whole screen to work, aurora-api and aurora-cart also have to be running.

## What happens

While the cart loads, the user sees "Loading…". The code also has the notice "The cart is unavailable right now." for when this part fails. [[aurora-shell/source/src/pages/CartPage.tsx#L6-L13]]

With no items and no just-confirmed order, the screen shows "Your cart is empty.". [[aurora-cart/source/src/components/Cart.tsx#L20-L24]] With items, each line shows quantity, name and line amount, and the total comes below. [[aurora-cart/source/src/components/Cart.tsx#L29-L38]]

When the user places the order, the button changes to "Sending order…" and both buttons are disabled. [[aurora-cart/source/src/components/Cart.tsx#L39-L44]] When the response brings the order code, the cart is emptied and the user reads "Order (code) confirmed. Thank you.". [[aurora-cart/source/src/components/Cart.tsx#L12-L22]]

Today, if the order request returns a 500 error, the screen stops at "Sending order…" with no error message. The user does not know whether the order went through. [Simulate](recipe:error%3APOST%20%2Fapi%2Forders) The support issues list updated on Nov 9, 2026 reports 3 duplicate orders in October from customers stuck there who bought again. [[material/source/2026-11-09-support-issues.md#L12-L15]]

## Rules

- Adding a product that is already in the cart adds 1 to its quantity. A new product enters with quantity 1. [[aurora-cart/source/src/store/items.ts#L7-L11]]
- The total on screen is the sum of price times quantity, using the prices stored with each item. [[aurora-cart/source/src/store/items.ts#L17-L19]]
- The order sends the identifier and quantity of each item. [[aurora-cart/call/POST_/api/orders]]
- The API recalculates the total with its own prices, and an identifier it does not know counts as zero. [[aurora-api/source/src/orderTotal.ts#L8-L13]]
- The API rejects an order with no items with status 400. [[aurora-api/source/src/routes/orders.ts#L9-L12]]
- The order code starts with `AUR-` and follows a count that starts at 1000 and lives in the API's memory. [[aurora-api/source/src/routes/orders.ts#L6-L14]]
- Items are stored in the browser under the `aurora.cart` key and are still there after a reload. [[aurora-cart/storage/write_aurora.cart]]
- When an order is placed, the cart is emptied after the response brings a code. [[aurora-cart/source/src/components/Cart.tsx#L12-L18]] The "Empty cart" button empties the cart without calling the API. [[aurora-cart/source/src/components/Cart.tsx#L42-L44]] [[aurora-cart/source/src/store/cartStore.ts#L24-L27]]

## The path inside

The block below follows the screen from loading to the order. The delicate step is sending: no failure handling sits between the response and the confirmation. [[aurora-cart/source/src/components/Cart.tsx#L12-L18]]

{{journey aurora-shell:/cart}}

## Contracts along the way

Take care when changing the response of `POST /api/orders`. The screen reads the `code` field of the response. [[aurora-cart/source/src/components/Cart.tsx#L14-L15]] With a different format, it stays stuck sending, with no message. [Simulate](recipe:invalid%3APOST%20%2Fapi%2Forders)

The header also imports `cart/Badge` from aurora-cart. [[aurora-shell/source/src/components/Header.tsx#L6]] It has a `Suspense` for the wait, with no `RemoteBoundary` around it for a failure. [[aurora-shell/source/src/components/Header.tsx#L25-L27]] [[aurora-shell/source/src/App.tsx#L22-L33]] When you change what aurora-cart exposes, test the header along with the screen. [[aurora-cart/source/rspack.config.mjs#L29-L33]]

{{contracts journey:aurora-shell:/cart}}

## What to test

| Do this | What happens today |
| --- | --- |
| Open the cart with no items | "Your cart is empty." [[aurora-cart/testid/cart-empty]] |
| Add the same product twice | One line with quantity 2 [[aurora-cart/source/src/store/items.ts#L7-L11]] |
| Reload the page with items in the cart | The items are still there [[aurora-cart/source/src/store/cartStore.ts#L7-L20]] |
| With two tabs open, add an item in one | The other shows the item after a reload [[aurora-cart/source/src/store/cartStore.ts#L11-L40]], behavior the product team accepted in August 2026 [[material/source/2026-08-17-cart-test-cases.md#L16]] |
| Click "Empty cart" | The empty cart notice [[aurora-cart/source/src/components/Cart.tsx#L42-L44]] [[aurora-cart/source/src/store/cartStore.ts#L24-L27]] [[aurora-cart/source/src/components/Cart.tsx#L24]] |
| Place an order with the API up | Confirmation with the code in uppercase [[aurora-cart/source/src/components/Cart.tsx#L12-L22]] |
| Reload while the button says "Sending order…" | The items are still in the cart; check in the API whether the order was created [[aurora-cart/source/src/components/Cart.tsx#L12-L18]] |
| Change a price in the API with the item in the cart, then order | The screen shows the stored price and the API calculates with its own [[aurora-cart/source/src/store/items.ts#L17-L19]] [[aurora-api/source/src/orderTotal.ts#L8-L13]] |

## How to find the elements in a test

{{testids journey:aurora-shell:/cart}}

Anything not in the list has no id of its own. Find it by its text or role, as with `getByRole`. One of them is the "The cart is unavailable right now." notice, which you find by its text. [[aurora-shell/source/src/pages/CartPage.tsx#L8]] [[aurora-shell/source/src/components/RemoteBoundary.tsx#L17]]

## What was agreed

- At the Dec 14, 2026 planning, the team decided to warn the user when sending fails, without retrying automatically, to avoid creating two orders. The message is "We couldn't send your order. Your items are still in your cart.", with a "Try again" button under it, after ten seconds. [[material/source/2026-12-14-sprint-12-planning.md#L33-L54]] The code does not handle this failure yet. [[aurora-cart/source/src/components/Cart.tsx#L12-L18]]
- The team decided to add a "Remove" button to each line, with no confirmation and no "Undo" for now, and left quantity changes for the next sprint. [[material/source/2026-12-14-sprint-12-planning.md#L62-L83]] Removing the last item should show the empty cart notice. [[material/source/2026-12-14-sprint-12-planning.md#L87-L89]] Removing an item should update the total and the counter right away. [[material/source/2026-12-14-sprint-12-planning.md#L131]] The code does not have this button yet. [[aurora-cart/source/src/components/Cart.tsx#L29-L45]]
- The team agreed on how it will know the fix is done: with the cart down, the store opens and the header shows up without the number. [[material/source/2026-12-14-sprint-12-planning.md#L127-L131]] Today the page goes blank. [Simulate](recipe:down%3Amodule%3Acart)
- The team left open what to do when a price changes with the item in the cart: warn the customer or hold the old price. They planned to ask Legal and decide at refinement. [[material/source/2026-12-14-sprint-12-planning.md#L137-L143]]

## Defects to simulate

The worst result is a blank page: the user also loses the header and the rest of the store. The lab saw this at `/` with the cart down. [Simulate](recipe:down%3Amodule%3Acart) The header counter comes from the cart and has no protection against this failure. [[aurora-shell/source/src/components/Header.tsx#L25-L27]] [[aurora-shell/source/src/components/Header.tsx#L6]]

Corrupted content in `aurora.cart` also left the page at `/` blank. [Simulate](recipe:invalid%3Aaurora.cart)

{{recipes journey:aurora-shell:/cart}}

## Things to watch

{{findings journey:aurora-shell:/cart}}
