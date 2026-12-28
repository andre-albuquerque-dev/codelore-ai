---
id: overview
section: start
title: Aurora Store on one page
summary: What Aurora Store does, which parts make it up and where to start.
audience:
  - dev
  - qa
  - manager
author: agent
written: b88a86e1a1bb
review:
  runtime: assistant
  rounds: 1
  claims:
    supported: 16
    partial: 0
read:
  42d980947423: 2026-03-02-visual-identity.md
basis:
  aurora-shell/route//: acfe3ea0ee82
  aurora-shell/route//product/:id: 1329b2e6703b
  aurora-shell/route//cart: "672453149593"
  aurora-shell/route//account: c5f13a8196ce
  aurora-catalog/container/catalog: c313d9188daf
  aurora-cart/container/cart: 3c0329f9bab3
  aurora-account/container/account: 5fd978341964
  aurora-shell/container/shell: b703c3ace90d
  aurora-catalog/expose/./Showcase: 294c0171b581
  aurora-catalog/expose/./Product: bd63e58f2afd
  aurora-cart/expose/./Cart: 73497c66cc7f
  aurora-cart/expose/./Badge: de0b8d858c60
  aurora-account/expose/./Profile: 85659bc16776
  recipe:down:module:cart: dc560d78ab09
  recipe:down:module:catalog: 29fa7d33a46c
  recipe:missing:cart:add: 257891f286b5
  analysis/623ec6d85e14: Made-up online store split into microfrontends. It shows what CodeLore does, with defects planted on purpose.
  analysis/afe99afee01a: "Defect `recipe:down%3Amodule%3Acart`: cart is down. Seen in the lab at /: The whole page goes blank. Expected: The header and the navigation keep working. A message shows where cart should be, not an empty space. The failure is recorded in monitoring."
  analysis/2b2246691263: 'Defect `recipe:down%3Amodule%3Acatalog`: catalog is down. Seen in the lab at /: Part of the screen is lost, and it says so: "The catalog is unavailable right now. Try again in a few minutes". Expected: The header and the navigation keep working. A message shows where catalog should be, not an empty space. The failure is recorded in monitoring.'
---

Aurora Store is an online store. The customer gets a home page [[aurora-shell/route//]], a page for each product [[aurora-shell/route//product/:id]], a cart [[aurora-shell/route//cart]] and an account area [[aurora-shell/route//account]].

The store is split into microfrontends, which are pieces of the screen built in separate projects. Catalog [[aurora-catalog/container/catalog]], cart [[aurora-cart/container/cart]] and account [[aurora-account/container/account]] join the shell application [[aurora-shell/container/shell]] with a technique called Module Federation.

On the map below, look for who puts the page together, who delivers each piece and where the data comes from.

{{map}}

## What each part does

A customer who enters the store lands on the home page, which belongs to the shell application, `aurora-shell` [[aurora-shell/route//]]. The catalog offers the `Showcase` piece [[aurora-catalog/expose/./Showcase]]. For the details of one product, the catalog offers the `Product` piece [[aurora-catalog/expose/./Product]].

The cart belongs to `aurora-cart`, which offers the cart screen [[aurora-cart/expose/./Cart]] and the `Badge` [[aurora-cart/expose/./Badge]]. The account area comes from `aurora-account`, in the `Profile` piece [[aurora-account/expose/./Profile]].

{{repos}}

## What is different here

Keep three behaviors in mind:

- One part can take down the whole screen. With the cart down, the whole page goes blank. [Simulate](recipe:down%3Amodule%3Acart)
- Not every failure is the same size. With the catalog down, the screen loses only one part and says so: "The catalog is unavailable right now. Try again in a few minutes". [Simulate](recipe:down%3Amodule%3Acatalog)
- The parts also depend on messages between them. If `aurora-cart` does not receive the `cart:add` event, a number ends up wrong, with no warning: it shows 0 instead of 1. [Simulate](recipe:missing%3Acart%3Aadd)

## Where to start

- **Writing code?** Start with [Run it locally](page:run-locally).
- **Testing?** See [What to test first](page:what-to-test) and pick a defect in the [lab](view:lab).
- **Making a call?** The [dashboard](view:panel) shows what is documented and where the risks are.
