---
id: repo-aurora-ui
section: repos
title: Components
summary: The visual pieces the store screens share, for buttons, prices and messages.
audience:
  - dev
  - qa
author: agent
written: 4c55a14767b5
review:
  runtime: assistant
  rounds: 1
  claims:
    supported: 29
    partial: 0
read:
  42d980947423: 2026-03-02-visual-identity.md
basis:
  aurora-ui/source/README.md#L3: 23988aa6df8c
  aurora-shell/use/@aurora/ui/Button: 4c7ae1c0cc26
  aurora-cart/use/@aurora/ui/Price: 4d32ef8a14ef
  aurora-account/use/@aurora/ui/Notice: 00bf54f5c1fd
  aurora-shell/dependency/@aurora/ui: ce40b1fb381b
  aurora-catalog/dependency/@aurora/ui: ce40b1fb381b
  aurora-cart/dependency/@aurora/ui: ce40b1fb381b
  aurora-account/dependency/@aurora/ui: ce40b1fb381b
  aurora-ui/test/src/Price.test.ts: f4722f63ac59
  aurora-ui/dependency/react: cc74bfbff5a2
  aurora-ui/dependency/vitest: dc0fcd0e6662
  aurora-ui/owner/*: 78e03a57fa4c
  aurora-ui/runtime/node: 26b5b6271a3a
  aurora-ui/command/test: 177d987bfea4
  aurora-catalog/use/@aurora/ui/Price: 8afa03e2f816
  aurora-catalog/use/@aurora/ui/Button: 3ac34f4d0d69
  aurora-cart/use/@aurora/ui/Button: f9d58fd5929c
  aurora-shell/use/@aurora/ui/Notice: aa2e71bf29fe
  aurora-catalog/use/@aurora/ui/Notice: e9819b2d602b
  aurora-cart/use/@aurora/ui/Notice: 197904a7b7ca
  material/source/2026-03-02-visual-identity.md#L13: bf7807dd4ed3
  material/source/2026-03-02-visual-identity.md#L27: 7ec10df3099e
  material/source/2026-03-02-visual-identity.md#L36: 6d928cfeb6eb
  material/source/2026-03-02-visual-identity.md#L17-L23: 8125a660b196
  material/source/2026-03-02-visual-identity.md#L31-L32: c4a459c4ad70
  aurora-ui/source/README.md#L13-L16: e7002879e5a3
  aurora-ui/doc/README.md: 9b9cc83aabb4
  analysis/2723654e159b: "Who depends on it: aurora-account, aurora-cart, aurora-catalog and aurora-shell. It does not depend on any other."
  analysis/a7a5d49a94e0: The code reads no environment variables.
  analysis/5a303ef54a9f: No pipeline was found in the repository, for tests or for releases.
---

This repository delivers `Button`, `Price` and `Notice`, the shared components of Aurora Store. [[aurora-ui/source/README.md#L3]] For example, the shell imports the button, the cart imports the price and the account imports the message. [[aurora-shell/use/@aurora/ui/Button]] [[aurora-cart/use/@aurora/ui/Price]] [[aurora-account/use/@aurora/ui/Notice]]

`aurora-shell`, `aurora-catalog`, `aurora-cart` and `aurora-account` depend on it through the `@aurora/ui` package. It depends on no other analyzed repository. [[aurora-shell/dependency/@aurora/ui]] [[aurora-catalog/dependency/@aurora/ui]] [[aurora-cart/dependency/@aurora/ui]] [[aurora-account/dependency/@aurora/ui]]

## Who uses each part

The list below shows which repositories import `Button`, `Price` and `Notice`. Check it before you change one of them. [[aurora-shell/use/@aurora/ui/Button]] [[aurora-cart/use/@aurora/ui/Price]] [[aurora-account/use/@aurora/ui/Notice]]

{{uses aurora-ui}}

## Where things live

- **Change the price formatting:** start with the test in `src/Price.test.ts`, which describes the `formatPrice` function. [[aurora-ui/test/src/Price.test.ts]]
- **Change the version of React or of the test tools:** `package.json`. [[aurora-ui/dependency/react]] [[aurora-ui/dependency/vitest]]
- **Find who to ask for a review:** the `CODEOWNERS` file. [[aurora-ui/owner/*]]

## Commands

{{commands aurora-ui}}

You need Node 20 or newer. [[aurora-ui/runtime/node]]

To see a component on screen, use one of the repositories that consume it. [[aurora-ui/command/test]] [[aurora-shell/dependency/@aurora/ui]]

## What to configure

The code reads no environment variables. [[aurora-ui/runtime/node]]

## Contracts with other repositories

{{contracts aurora-ui}}

- **The names `Button`, `Price` and `Notice`:** they are what this package offers. Removing or renaming one of them can break the repositories that import it. [[aurora-ui/source/README.md#L3]] `Price`, for example, is imported by the catalog and the cart. [[aurora-catalog/use/@aurora/ui/Price]] [[aurora-cart/use/@aurora/ui/Price]]
- **Package version:** the four consumers ask for `^1.4.0`. A breaking change published within series 1 can reach them on a later install, without anyone editing `package.json`. [[aurora-shell/dependency/@aurora/ui]] [[aurora-catalog/dependency/@aurora/ui]] [[aurora-cart/dependency/@aurora/ui]] [[aurora-account/dependency/@aurora/ui]]

## Before you change it

**Check the screens of whoever imports what you changed.** `Button` is imported by the shell, the catalog and the cart. [[aurora-shell/use/@aurora/ui/Button]] [[aurora-catalog/use/@aurora/ui/Button]] [[aurora-cart/use/@aurora/ui/Button]] `Notice` is imported by the shell, the catalog, the cart and the account. [[aurora-shell/use/@aurora/ui/Notice]] [[aurora-catalog/use/@aurora/ui/Notice]] [[aurora-cart/use/@aurora/ui/Notice]] [[aurora-account/use/@aurora/ui/Notice]]

**Check the store's visual identity.** According to the visual identity document of March 2, 2026, buttons start with a verb, such as “Place order” or “Try again”. [[material/source/2026-03-02-visual-identity.md#L13]] [[material/source/2026-03-02-visual-identity.md#L27]] The document says prices are in US dollars with two decimal places, such as $189.90, in bold and never in red. [[material/source/2026-03-02-visual-identity.md#L36]]

The same document lists #8a5a00 as the warning color. [[material/source/2026-03-02-visual-identity.md#L17-L23]] It asks that each error message say, in this order, what happened, what is still saved and what the person can do now. The document also says never to blame the customer or show technical codes in an error message. [[material/source/2026-03-02-visual-identity.md#L31-L32]]

## Existing tests

{{tests aurora-ui}}

The listed case protects the price formatting in US dollars. [[aurora-ui/test/src/Price.test.ts]]

## How a change ships

No pipeline was found in the repository, for tests or for releases. Run `npm test` before you deliver. [[aurora-ui/command/test]] [[aurora-ui/source/README.md#L13-L16]]

## Who owns it

`CODEOWNERS` names two people by email. The addresses are in the repository file. [[aurora-ui/owner/*]]

## The repository's own documents

{{documents aurora-ui}}

The `README.md` says what the package is for. The analysis found no broken reference in it. [[aurora-ui/doc/README.md]]

## Things to watch

{{findings aurora-ui}}

## What only a person can answer

{{questions aurora-ui}}
