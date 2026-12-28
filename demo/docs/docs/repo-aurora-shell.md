---
id: repo-aurora-shell
section: repos
title: Store shell
summary: "It is the frame of the store: header, navigation and the screens that bring together catalog, cart and account."
audience:
  - dev
  - qa
author: agent
written: 96512f8b8051
review:
  runtime: assistant
  rounds: 1
  claims:
    supported: 46
    partial: 0
basis:
  aurora-shell/source/src/App.tsx#L22-L34: 54a547899fb7
  aurora-shell/remote/catalog: 4475cce6ee38
  aurora-shell/remote/cart: e6ac7420182b
  aurora-shell/remote/account: 3c6295768174
  aurora-shell/dependency/@aurora/ui: ce40b1fb381b
  aurora-shell/source/src/App.tsx#L26-L31: 62b837e97afb
  aurora-shell/source/src/components/Header.tsx#L13-L39: c135fa39f296
  aurora-shell/source/src/pages/HomePage.tsx#L10-L14: d5561e0be9c6
  aurora-shell/source/src/pages/ProductPage.tsx#L10-L14: 86b88bc4e3fd
  aurora-shell/source/src/pages/CartPage.tsx#L8-L12: 8c6c60154f33
  aurora-shell/source/src/pages/AccountPage.tsx#L8-L12: 26999d76dcb6
  aurora-shell/source/src/session.ts#L9-L25: 0a7d20c558b7
  aurora-shell/runtime/node: 304fcd122a5f
  aurora-shell/command/start: 51428a872890
  aurora-shell/port/3000: 98da25575b94
  aurora-account/source/rspack.config.mjs#L7-L7: e5ce268415e7
  aurora-shell/import/cart/Badge: dee08d2ad62c
  aurora-shell/import/cart/Cart: 95bf9643ab7e
  aurora-shell/import/catalog/Showcase: 8494f343bec3
  aurora-shell/import/catalog/Product: b02235d9c278
  aurora-shell/import/account/Profile: 68250ce4e3c1
  aurora-shell/source/src/session.ts#L17-L21: 2be81ac4c824
  aurora-account/source/src/components/Profile.tsx#L6-L12: 8498d9184a8a
  aurora-account/source/src/components/Profile.tsx#L26-L26: b8edd8788ab9
  aurora-shell/source/src/pages/HomePage.tsx#L12-L12: 5cc332374980
  aurora-shell/source/src/components/Header.tsx#L23-L28: aa6a0a17a52b
  recipe:down:module:cart: dc560d78ab09
  recipe:missing:module:cart: 9b1d7786ea06
  aurora-shell/source/src/components/RemoteBoundary.tsx#L9-L19: fb1f29bc8753
  recipe:down:module:catalog: 29fa7d33a46c
  recipe:down:module:account: e9e5163f97e4
  aurora-shell/source/src/pages/ProductPage.tsx#L10-L10: 1d85232adfdd
  aurora-shell/source/src/App.tsx#L30-L30: 961607b91f21
  aurora-shell/shared/react: 2bd25812ca15
  aurora-account/source/rspack.config.mjs#L29-L32: 1a7725970c9e
  aurora-shell/source/src/App.tsx#L13-L20: 33db857d6ca6
  aurora-shell/test/src/components/RemoteBoundary.test.tsx: e5ce47dd080a
  aurora-shell/test/e2e/purchase.spec.ts: 112fc378338f
  aurora-shell/pipeline/CI: d8640031ffa9
  aurora-shell/command/e2e: ee2815e18fd2
  aurora-shell/owner/*: 78e03a57fa4c
  aurora-shell/owner//src/pages/: e025b85a832b
  aurora-shell/doc/README.md: d8e17f205de5
  analysis/ff908d16f3a0: "Repository aurora-shell (Store shell): shell application, area Navigation, team Platform."
  analysis/6c5a1e0fda2a: "No other analyzed repository depends on it. What it depends on: aurora-account, aurora-cart, aurora-catalog and aurora-ui."
  analysis/99568868419f: "Finding: aurora-shell looks for account on port 3003, but aurora-account starts on 3002. With both running on one machine, the module is not found and its screen does not open. Suggested fix: Use port 3003 in aurora-account, or change the address in aurora-shell."
  analysis/a7a5d49a94e0: The code reads no environment variables.
  analysis/57d8158f9071: "Finding: If cart/Badge fails to load, the whole aurora-shell screen can go down. No error boundary covers every place that uses this module. Suspense only covers the wait, not the failure. Suggested fix: Wrap the module in an error boundary with a fallback message, as the other protected screens do."
  analysis/f797dffe22c4: "Finding: aurora-shell waits for session:expired, which nothing publishes. Whatever this event triggers never happens in the product today. Suggested fix: Check whether the publisher renamed the event, or whether the listener can be deleted."
  analysis/f6a954a89930: "Remote module account/Profile: from aurora-shell to aurora-account. Does not appear in any test."
  analysis/7fa06b70728c: "Remote module cart/Badge: from aurora-shell to aurora-cart. Does not appear in any test."
  analysis/63b6cdaae4ea: "Remote module cart/Cart: from aurora-shell to aurora-cart. Does not appear in any test."
  analysis/ae13b2534207: "Remote module catalog/Product: from aurora-shell to aurora-catalog. Does not appear in any test."
  analysis/026c26a6619c: "Remote module catalog/Showcase: from aurora-shell to aurora-catalog. Does not appear in any test."
  analysis/397af45ebdb4: "Browser storage aurora.session: from aurora-shell to aurora-account. Does not appear in any test."
  analysis/ae2f2e9327bf: "Finding: The aurora-shell pipeline does not run the e2e test. It only protects the product when someone remembers to run it locally. Suggested fix: Add this command to .github/workflows/ci.yml, or write down when to run it by hand."
  analysis/284d89cc5d73: "Team: Platform."
---

This repository delivers the header, the navigation and the four screens of the store: home, product, cart and account. [[aurora-shell/source/src/App.tsx#L22-L34]]

No other analyzed repository depends on it. It loads screens from `aurora-catalog`, `aurora-cart` and `aurora-account` while the store runs, and uses components from `aurora-ui`. [[aurora-shell/remote/catalog]] [[aurora-shell/remote/cart]] [[aurora-shell/remote/account]] [[aurora-shell/dependency/@aurora/ui]]

## Where things live

- **Add or change a store address:** the routes `/`, `/product/:id`, `/cart` and `/account` are together in `src/App.tsx`. [[aurora-shell/source/src/App.tsx#L26-L31]]
- **Change the top bar (links, greeting, Sign in button):** it is all in `src/components/Header.tsx`. [[aurora-shell/source/src/components/Header.tsx#L13-L39]]
- **Change the notice for a screen that did not load:** each page passes its own message. The catalog text, for example, is on the home page. [[aurora-shell/source/src/pages/HomePage.tsx#L10-L14]] [[aurora-shell/source/src/pages/ProductPage.tsx#L10-L14]] [[aurora-shell/source/src/pages/CartPage.tsx#L8-L12]] [[aurora-shell/source/src/pages/AccountPage.tsx#L8-L12]]
- **Change sign-in or sign-out:** `src/session.ts` reads, writes and deletes the session. Sign-in today is fake: it writes the token `demo-token` and the name `Lia`. [[aurora-shell/source/src/session.ts#L9-L25]]
- **Point to another address for a remote (a part loaded from another repository):** the three addresses are in `rspack.config.mjs`. [[aurora-shell/remote/catalog]] [[aurora-shell/remote/cart]] [[aurora-shell/remote/account]]

## Commands

{{commands aurora-shell}}

You need Node 20 or newer. [[aurora-shell/runtime/node]]

The `start` script serves the shell on port 3000. The remotes are looked up on other local ports, so start each one in its own repository. [[aurora-shell/command/start]] [[aurora-shell/port/3000]] [[aurora-shell/remote/catalog]] [[aurora-shell/remote/cart]] [[aurora-shell/remote/account]]

Watch out for the account: the shell looks for it on port 3003, but `aurora-account` is set to 3002, the same as the cart. [[aurora-shell/remote/account]] [[aurora-account/source/rspack.config.mjs#L7-L7]] [[aurora-shell/remote/cart]] With the shell and the account running on the same machine, the account screen does not open. [[aurora-shell/remote/account]] [[aurora-account/source/rspack.config.mjs#L7-L7]]

## What to configure

The code reads no environment variables. The remote addresses are fixed and point to `localhost`. [[aurora-shell/remote/catalog]] [[aurora-shell/remote/cart]] [[aurora-shell/remote/account]]

## Contracts with other repositories

{{contracts aurora-shell}}

- **Module names:** the shell asks for `cart/Badge`, `cart/Cart`, `catalog/Showcase`, `catalog/Product` and `account/Profile`. Renaming one in its source repository breaks the request made here. [[aurora-shell/import/cart/Badge]] [[aurora-shell/import/cart/Cart]] [[aurora-shell/import/catalog/Showcase]] [[aurora-shell/import/catalog/Product]] [[aurora-shell/import/account/Profile]]
- **Session in the browser:** the shell writes `aurora.session`, and the account screen reads the `token` field from it. Changing the key or the field here makes the account treat the user as a visitor. [[aurora-shell/source/src/session.ts#L17-L21]] [[aurora-account/source/src/components/Profile.tsx#L6-L12]] [[aurora-account/source/src/components/Profile.tsx#L26-L26]]
- **Product choice:** the storefront reports which `id` was chosen through the `onSelect` function, and the shell opens the product page. [[aurora-shell/source/src/pages/HomePage.tsx#L12-L12]]

## Before you change it

**The cart counter can take down the whole store.** It sits in the top bar, outside any failure protection: there is only the wait for loading. [[aurora-shell/source/src/components/Header.tsx#L23-L28]] In the lab, the page went blank with the cart [down](recipe:down%3Amodule%3Acart) and also when it was [redeployed while the screen was open](recipe:missing%3Amodule%3Acart).

**Protect every new remote module.** The four pages wrap their content in `RemoteBoundary`, which swaps a failed screen for a notice. [[aurora-shell/source/src/components/RemoteBoundary.tsx#L9-L19]] [[aurora-shell/source/src/pages/HomePage.tsx#L10-L14]] [[aurora-shell/source/src/pages/ProductPage.tsx#L10-L14]] [[aurora-shell/source/src/pages/CartPage.tsx#L8-L12]] [[aurora-shell/source/src/pages/AccountPage.tsx#L8-L12]] In the lab, the catalog [down](recipe:down%3Amodule%3Acatalog) and the account [down](recipe:down%3Amodule%3Aaccount) removed only part of the screen, with a notice.

**The failure notice does not clear itself.** On the product page, the protection is recreated when the `id` changes. On the account page, the screen is recreated when the session token changes. [[aurora-shell/source/src/components/RemoteBoundary.tsx#L9-L19]] [[aurora-shell/source/src/pages/ProductPage.tsx#L10-L10]] [[aurora-shell/source/src/App.tsx#L30-L30]]

**The React versions do not match the account.** The shell requires a single copy of React in the `^18.3.1` range. `aurora-account` declares `^17.0.2`. Check this before you upgrade React. [[aurora-shell/shared/react]] [[aurora-account/source/rspack.config.mjs#L29-L32]]

**The expired-session handling never runs today.** The shell signs out when it receives `session:expired`, but no analyzed repository publishes that event. [[aurora-shell/source/src/App.tsx#L13-L20]]

## Existing tests

{{tests aurora-shell}}

The unit test covers the switch to the notice after a render error. The end-to-end test adds a product and places the order. [[aurora-shell/test/src/components/RemoteBoundary.test.tsx]] [[aurora-shell/test/e2e/purchase.spec.ts]]

In the analyzed tests, none of the five remote modules appears, and neither does the `aurora.session` key. When you change one of them, test it by hand. [[aurora-shell/test/src/components/RemoteBoundary.test.tsx]] [[aurora-shell/test/e2e/purchase.spec.ts]]

## How a change ships

{{pipelines aurora-shell}}

The `CI` workflow runs on each pull request and each push, with a single job, `test`, which runs the `test` and `build` commands. [[aurora-shell/pipeline/CI]]

The end-to-end test, `e2e`, is left out of the pipeline: it does not run by itself when you open a pull request. Run it on your machine. [[aurora-shell/command/e2e]] [[aurora-shell/pipeline/CI]]

## Who owns it

Team: Platform. `CODEOWNERS` names two people for the repository and one for the `src/pages/` folder, by email. [[aurora-shell/owner/*]] [[aurora-shell/owner//src/pages/]]

## The repository's own documents

{{documents aurora-shell}}

Do not follow `README.md` to run or add a remote. It mentions `npm run start:all` and `src/bootstrap/registerRemotes.ts`, which no longer exist. [[aurora-shell/doc/README.md]]

## Things to watch

{{findings aurora-shell}}

## What only a person can answer

{{questions aurora-shell}}
