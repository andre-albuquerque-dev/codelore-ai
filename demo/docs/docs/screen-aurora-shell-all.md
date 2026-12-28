---
id: screen-aurora-shell-all
section: features
title: Store header
summary: What surrounds the store screens, why a failure here blanks the whole store and how to test it.
audience:
  - dev
  - qa
author: agent
written: 507fdab3dae0
review:
  runtime: assistant
  rounds: 1
  claims:
    supported: 53
    partial: 0
read:
  1e4156deb9a8: 2026-12-14-sprint-12-planning.md
  53fc0ddc957b: 2026-12-14-sprint-12-planning.md
  6fc3cf13c863: 2026-12-14-sprint-12-planning.md
basis:
  aurora-shell/source/src/App.tsx#L22-L33: 058dd948861c
  aurora-shell/source/src/components/Header.tsx#L15-L36: d7f62fac8e29
  aurora-cart/source/src/components/Badge.tsx#L4-L7: e5452e2d9521
  aurora-cart/source/src/store/items.ts#L13-L15: f9b0d17d2c46
  aurora-shell/import/cart/Badge: dee08d2ad62c
  aurora-shell/source/src/components/Header.tsx#L23-L28: aa6a0a17a52b
  aurora-cart/source/src/store/cartStore.ts#L18-L22: 57b3b9a184f7
  aurora-cart/source/src/store/cartStore.ts#L33-L40: a551ebd7a8a2
  aurora-cart/source/src/components/Badge.tsx#L4-L6: 6f776aa1c144
  aurora-shell/source/src/components/Header.tsx#L29-L35: ad4c5f643af4
  aurora-shell/source/src/session.ts#L17-L21: 2be81ac4c824
  aurora-shell/source/src/components/Header.tsx#L13-L39: c135fa39f296
  recipe:down:module:cart: dc560d78ab09
  aurora-cart/source/src/store/cartStore.ts#L11-L16: b41de63d0047
  aurora-cart/storage/read_aurora.cart: dc5b13b2021f
  aurora-shell/source/src/App.tsx#L11: f5847f157ba9
  aurora-shell/storage/write_aurora.session: c40a4320b180
  aurora-shell/source/src/session.ts#L9-L15: 7b124b6071a1
  aurora-shell/subscribe/session:expired: 1a4069147f97
  aurora-shell/source/src/App.tsx#L13-L24: ca1775737790
  aurora-shell/source/src/components/Header.tsx#L25-L27: 01269c05411d
  aurora-cart/expose/./Badge: de0b8d858c60
  aurora-shell/source/src/pages/HomePage.tsx#L10-L14: d5561e0be9c6
  aurora-shell/source/src/pages/ProductPage.tsx#L10-L14: 86b88bc4e3fd
  aurora-shell/source/src/pages/CartPage.tsx#L8-L12: 8c6c60154f33
  aurora-shell/source/src/pages/AccountPage.tsx#L8-L12: 26999d76dcb6
  aurora-shell/source/src/App.tsx#L24: de466cdf31b2
  aurora-shell/source/src/session.ts#L17-L20: d1e14513a040
  aurora-account/source/src/components/Profile.tsx#L6-L12: 8498d9184a8a
  aurora-cart/source/src/store/items.ts#L14: 3151c18269e8
  aurora-cart/source/src/store/cartStore.ts#L8: 4e746fea7c78
  aurora-cart/source/src/store/items.ts#L8-L15: 144bf254086d
  aurora-cart/source/src/store/cartStore.ts#L7-L20: 25a404cbad1d
  aurora-shell/source/src/session.ts#L9-L19: 8301a8e92775
  aurora-shell/source/src/components/Header.tsx#L29-L30: 0c824281e112
  recipe:invalid:aurora.session: be7e304a51a1
  recipe:missing:aurora.session: f861386802c1
  recipe:missing:aurora.cart: 508994c479ee
  recipe:slow:module:cart: 4b5af1749d48
  recipe:invalid:aurora.cart: e7fb448857ea
  aurora-shell/testid/greeting: 3267b8bc147f
  aurora-shell/testid/sign-in: 4d3165115572
  aurora-cart/testid/cart-badge: 0a0980855e87
  material/source/2026-12-14-sprint-12-planning.md#L93-L107: 9d26916a14e3
  material/source/2026-12-14-sprint-12-planning.md#L99-L107: 8393d7e5428d
  material/source/2026-12-14-sprint-12-planning.md#L99-L111: 92cb5b7218de
  recipe:missing:module:cart: 9b1d7786ea06
  analysis/1e42d148f865: aurora.cart is kept in localStorage, which stays in the browser after the tab or the browser is closed.
  analysis/f797dffe22c4: "Finding: aurora-shell waits for session:expired, which nothing publishes. Whatever this event triggers never happens in the product today. Suggested fix: Check whether the publisher renamed the event, or whether the listener can be deleted."
  analysis/57d8158f9071: "Finding: If cart/Badge fails to load, the whole aurora-shell screen can go down. No error boundary covers every place that uses this module. Suspense only covers the wait, not the failure. Suggested fix: Wrap the module in an error boundary with a fallback message, as the other protected screens do."
  analysis/256c531d2194: Anything not in the list has no id of its own. Find it by its text or role, as with `getByRole`.
  analysis/d97d95074d3d: This content wraps every screen of aurora-shell. If it breaks, no screen is spared.
  analysis/62ec9547699d: "Severity 1: the whole page goes blank. cart is down; cart is redeployed while the screen is open; aurora.cart is stored with corrupted content."
  analysis/264ee913016f: "Finding: A corrupted value in aurora.cart takes down aurora-cart. The text stored in the browser goes straight into JSON.parse with no guard. One interrupted write, or data from an old version, is enough. Suggested fix: Put the read in a try/catch and start over with an empty value when it fails."
---

The header shows on the store screens. [[aurora-shell/source/src/App.tsx#L22-L33]] From it the user goes back to the start, opens "My account" or "Cart", sees how many units are in the cart and signs in. [[aurora-shell/source/src/components/Header.tsx#L15-L36]] [[aurora-cart/source/src/components/Badge.tsx#L4-L7]] [[aurora-cart/source/src/store/items.ts#L13-L15]]

The store shell, aurora-shell, draws the header, but the cart counter comes from aurora-cart. [[aurora-shell/import/cart/Badge]]

## What happens

While the counter loads, the user sees "…" next to "Cart". [[aurora-shell/source/src/components/Header.tsx#L23-L28]] Then the sum of the quantities appears, not the number of different products. [[aurora-cart/source/src/components/Badge.tsx#L4-L7]] [[aurora-cart/source/src/store/items.ts#L13-L15]] The number changes when the cart is saved in this same page. [[aurora-cart/source/src/store/cartStore.ts#L18-L22]] [[aurora-cart/source/src/store/cartStore.ts#L33-L40]] [[aurora-cart/source/src/components/Badge.tsx#L4-L6]]

Without a session, the header shows the "Sign in" button. One click replaces it with "Hi, Lia", with no password asked. [[aurora-shell/source/src/components/Header.tsx#L29-L35]] [[aurora-shell/source/src/session.ts#L17-L21]] The header has no sign out button. [[aurora-shell/source/src/components/Header.tsx#L13-L39]]

If the counter fails to load, the damage goes beyond the number: the whole page goes blank. [Simulate](recipe:down%3Amodule%3Acart)

## Rules

- The counter adds up the quantities of the items. [[aurora-cart/source/src/components/Badge.tsx#L4-L7]] [[aurora-cart/source/src/store/items.ts#L13-L15]]
- Items are read from the browser, under the `aurora.cart` key, once per page load. After that, the screen follows the notices of this window, not what another tab saved. [[aurora-cart/source/src/store/cartStore.ts#L11-L16]] [[aurora-cart/source/src/store/cartStore.ts#L33-L40]]
- Reading the cart has no protection against corrupted content. [[aurora-cart/storage/read_aurora.cart]]
- The session is stored in `aurora.session` and read when the store opens. [[aurora-shell/source/src/App.tsx#L11]] [[aurora-shell/storage/write_aurora.session]]
- A session that cannot be read counts as no session, and the "Sign in" button appears. [[aurora-shell/source/src/session.ts#L9-L15]] [[aurora-shell/source/src/App.tsx#L11]] [[aurora-shell/source/src/components/Header.tsx#L29-L35]]
- When the shell receives the `session:expired` event, it deletes the session and shows "Sign in" again. [[aurora-shell/subscribe/session:expired]] [[aurora-shell/source/src/App.tsx#L13-L24]] Nothing in the product publishes this event today. [[aurora-shell/subscribe/session:expired]]

## The path inside

The block below shows what the header loads and reads on any route. The most delicate step is the counter: it has a placeholder while loading, but nothing that catches a failure. [[aurora-shell/source/src/components/Header.tsx#L25-L27]] [[aurora-shell/import/cart/Badge]]

{{journey aurora-shell:*}}

## Contracts along the way

Changing or removing `./Badge` in aurora-cart reaches the screens that show the header, not just the cart. [[aurora-cart/expose/./Badge]] [[aurora-shell/source/src/App.tsx#L22-L33]] The screens have their own protection against failure, but the header sits outside it. [[aurora-shell/source/src/pages/HomePage.tsx#L10-L14]] [[aurora-shell/source/src/pages/ProductPage.tsx#L10-L14]] [[aurora-shell/source/src/pages/CartPage.tsx#L8-L12]] [[aurora-shell/source/src/pages/AccountPage.tsx#L8-L12]] [[aurora-shell/source/src/App.tsx#L24]]

The session is the second point. aurora-account reads `aurora.session` straight from the browser and looks for the `token` field, so change the format on both sides together. [[aurora-shell/source/src/session.ts#L17-L20]] [[aurora-account/source/src/components/Profile.tsx#L6-L12]]

{{contracts journey:aurora-shell:*}}

## What to test

| Do this | What happens today |
| --- | --- |
| Open the store with an empty cart | Counter at 0 [[aurora-cart/source/src/components/Badge.tsx#L4-L7]] [[aurora-cart/source/src/store/items.ts#L14]] [[aurora-cart/source/src/store/cartStore.ts#L8]] |
| With an empty cart, add the same product twice | Counter at 2 [[aurora-cart/source/src/components/Badge.tsx#L4-L7]] [[aurora-cart/source/src/store/items.ts#L8-L15]] |
| Reload with items in the cart | The same number as before [[aurora-cart/source/src/store/cartStore.ts#L7-L20]] [[aurora-cart/source/src/components/Badge.tsx#L4-L7]] |
| Click "Sign in" | "Hi, Lia" in place of the button [[aurora-shell/source/src/App.tsx#L24]] [[aurora-shell/source/src/session.ts#L17-L20]] [[aurora-shell/source/src/components/Header.tsx#L29-L35]] |
| Reload after signing in | The greeting stays [[aurora-shell/source/src/session.ts#L9-L19]] [[aurora-shell/source/src/App.tsx#L11]] [[aurora-shell/source/src/components/Header.tsx#L29-L30]] |
| Dispatch `session:expired` on the window | The "Sign in" button comes back [[aurora-shell/subscribe/session:expired]] [[aurora-shell/source/src/App.tsx#L13-L24]] [[aurora-shell/source/src/components/Header.tsx#L29-L35]] |
| Sign in, open `/account`, corrupt `aurora.session` and reload | The screen opens as if the value did not exist [Simulate](recipe:invalid%3Aaurora.session) |
| Sign in, open `/account`, delete `aurora.session` and reload | The screen opens without the stored value and without any error [Simulate](recipe:missing%3Aaurora.session) |
| With an item in the cart, delete `aurora.cart` and reload | The screen opens without the stored value and without any error [Simulate](recipe:missing%3Aaurora.cart) |
| Delay aurora-cart by 5 seconds | "Cart …" in the header during the wait [Simulate](recipe:slow%3Amodule%3Acart) |
| Corrupt `aurora.cart` | Defect: the whole page goes blank [Simulate](recipe:invalid%3Aaurora.cart) |

## How to find the elements in a test

{{testids journey:aurora-shell:*}}

Anything not in the list has no id of its own. Find it by its text or role, as with `getByRole`. The main one is the "…" shown while the counter loads, which you find by its text. [[aurora-shell/source/src/components/Header.tsx#L25-L27]]

To know whether the user is signed in, look for the greeting or the sign in button: the header shows one or the other. [[aurora-shell/testid/greeting]] [[aurora-shell/testid/sign-in]] [[aurora-shell/source/src/components/Header.tsx#L29-L35]] The cart number has its own id, defined in aurora-cart. [[aurora-cart/testid/cart-badge]]

## What was agreed

- At the Dec 14, 2026 planning, the team decided to put the header counter inside the same protection the storefront had. Without the cart, the header would show just the link, with no number. [[material/source/2026-12-14-sprint-12-planning.md#L93-L107]] This does not exist yet: the counter has the loading placeholder without the protection the storefront uses. [[aurora-shell/source/src/components/Header.tsx#L23-L28]] [[aurora-shell/source/src/pages/HomePage.tsx#L10-L14]]
- The team decided to put no notice in the header, because whoever clicks "Cart" already sees the unavailable notice. [[material/source/2026-12-14-sprint-12-planning.md#L99-L107]] The cart screen has that notice. [[aurora-shell/source/src/pages/CartPage.tsx#L8-L12]]
- One person on the team promised to deliver the header fix by Wednesday, the 16th. [[material/source/2026-12-14-sprint-12-planning.md#L99-L111]] In the current code, the counter still lacks that protection. [[aurora-shell/source/src/components/Header.tsx#L23-L28]]

## Defects to simulate

The worst result is a blank screen: the user loses the storefront and the account, with no notice. The lab saw this at `/` with aurora-cart down. [Simulate](recipe:down%3Amodule%3Acart)

It also happened at `/` when the cart was redeployed with the screen open. [Simulate](recipe:missing%3Amodule%3Acart)

A corrupted value in `aurora.cart` had the same effect at `/`. [Simulate](recipe:invalid%3Aaurora.cart)

{{recipes journey:aurora-shell:*}}

## Things to watch

The suggested fix for the counter is to wrap it in an error boundary, a protection that shows a fallback message when a part fails. [[aurora-shell/import/cart/Badge]] For the corrupted cart, the suggestion is to guard the read and start over with an empty value. [[aurora-cart/storage/read_aurora.cart]]

{{findings journey:aurora-shell:*}}
