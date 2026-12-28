---
id: how-parts-connect
section: architecture
title: How the parts connect
summary: The links between the repositories, what happens when they fail and what to agree on before changing them.
audience:
  - dev
  - qa
  - manager
author: agent
written: c3a6c63c93db
review:
  runtime: assistant
  rounds: 0
  claims:
    supported: 44
    partial: 0
basis:
  aurora-shell/import/cart/Badge: dee08d2ad62c
  aurora-cart/call/POST_/api/orders: 20ad2d253af6
  aurora-catalog/publish/cart:add: 4859db768044
  aurora-shell/storage/write_aurora.session: c40a4320b180
  aurora-shell/dependency/@aurora/ui: ce40b1fb381b
  recipe:down:module:cart: dc560d78ab09
  aurora-shell/import/catalog/Showcase: 8494f343bec3
  aurora-shell/import/cart/Cart: 95bf9643ab7e
  aurora-shell/import/account/Profile: 68250ce4e3c1
  aurora-catalog/call/GET_/api/products: ec8fe9b1e09c
  aurora-account/call/GET_/api/account: a7ddf34d3da3
  aurora-catalog/expose/./Showcase: 294c0171b581
  recipe:down:module:catalog: 29fa7d33a46c
  recipe:down:module:account: e9e5163f97e4
  recipe:missing:module:cart: 9b1d7786ea06
  aurora-api/endpoint/GET_/api/account: a100c782c4cc
  recipe:error:GET /api/products: a0e76da2f0cc
  recipe:error:POST /api/orders: 7dc39065bfde
  aurora-api/endpoint/POST_/api/orders: 25587b09fc00
  aurora-cart/subscribe/cart:add: c73c7491e528
  recipe:missing:cart:add: 257891f286b5
  recipe:duplicate:cart:add: bd9e8e9a7eaa
  aurora-account/storage/read_aurora.session: e94d3fc00a35
  recipe:invalid:aurora.session: be7e304a51a1
  recipe:missing:aurora.session: f861386802c1
  aurora-catalog/dependency/@aurora/ui: ce40b1fb381b
  aurora-cart/dependency/@aurora/ui: ce40b1fb381b
  aurora-account/dependency/@aurora/ui: ce40b1fb381b
  aurora-catalog/use/@aurora/ui/Price: 8afa03e2f816
  aurora-cart/use/@aurora/ui/Price: 4d32ef8a14ef
  aurora-shell/remote/catalog: 4475cce6ee38
  aurora-shell/remote/cart: e6ac7420182b
  aurora-shell/remote/account: 3c6295768174
  aurora-shell/shared/react: 2bd25812ca15
  aurora-account/shared/react: a6dd1e7724d2
  aurora-account/shared/react-dom: 5fbfe06add91
  aurora-shell/shared/react-dom: 498029a564e6
  analysis/31d7cc369448: The repositories are linked in 5 ways. Each kind breaks differently, so know which one is in play before you change something.
  analysis/62ec9547699d: "Severity 1: the whole page goes blank. cart is down; cart is redeployed while the screen is open; aurora.cart is stored with corrupted content."
  analysis/9ce2718b5989: "Finding: 10 of 11 contracts between repositories appear in no test. When one side changes, the other only finds out in production or in manual testing. Suggested fix: Start with the contracts on the most used screens. The lab already has the scenarios ready."
  analysis/291fe1365c04: One repository loads code from another in the browser, with the page already open. If the address does not respond, the part of the screen that depends on it does not exist.
  analysis/57d8158f9071: "Finding: If cart/Badge fails to load, the whole aurora-shell screen can go down. No error boundary covers every place that uses this module. Suspense only covers the wait, not the failure. Suggested fix: Wrap the module in an error boundary with a fallback message, as the other protected screens do."
  analysis/0e51f4ad2bc1: "Finding: Nothing in aurora-cart handles a failure of POST /api/orders. If the API fails, the person cannot tell whether the action went through and may repeat it. Suggested fix: Handle the error at the call or in its caller, with a message and a way to retry."
  analysis/8399e9e460f8: One module announces that something happened and another reacts. The sender does not know if anyone heard.
  analysis/77d0c1122006: Code shared as a dependency. The version is picked when each project is built, not when the page opens.
  analysis/99568868419f: "Finding: aurora-shell looks for account on port 3003, but aurora-account starts on 3002. With both running on one machine, the module is not found and its screen does not open. Suggested fix: Use port 3003 in aurora-account, or change the address in aurora-shell."
  analysis/648038aea874: "Finding: aurora-account requires react ^17.0.2, but the product runs ^18.3.1. The page loads a version this repository does not claim to support. Sometimes it works, sometimes all you get is a console warning. Suggested fix: Match the react version in aurora-shell and test the aurora-account screens."
  analysis/e3f4c0318382: "Finding: aurora-account requires react-dom ^17.0.2, but the product runs ^18.3.1. The page loads a version this repository does not claim to support. Sometimes it works, sometimes all you get is a console warning. Suggested fix: Match the react-dom version in aurora-shell and test the aurora-account screens."
---

The repositories are linked in 5 ways: remote module [[aurora-shell/import/cart/Badge]], API [[aurora-cart/call/POST_/api/orders]], event [[aurora-catalog/publish/cart:add]], browser storage [[aurora-shell/storage/write_aurora.session]] and package [[aurora-shell/dependency/@aurora/ui]].

Remote modules showed one of the most severe failures: with the cart down, the whole page goes blank. [Simulate](recipe:down%3Amodule%3Acart) Also, 10 of 11 contracts between repositories appear in no test, so whoever changes one side can break the other without warning.

On the map, notice that the shell application loads parts of the catalog [[aurora-shell/import/catalog/Showcase]], the cart [[aurora-shell/import/cart/Cart]] and the account [[aurora-shell/import/account/Profile]]. The API, in turn, is called by the catalog [[aurora-catalog/call/GET_/api/products]], the cart [[aurora-cart/call/POST_/api/orders]] and the account [[aurora-account/call/GET_/api/account]].

{{map}}

## Remote module

The shell application fetches code from another repository in the browser, with the page already open. For example, the home page asks for the `catalog/Showcase` part [[aurora-shell/import/catalog/Showcase]], and the catalog offers it under the name `./Showcase` [[aurora-catalog/expose/./Showcase]].

{{contracts kind:module}}

The damage of a failure depends on whether something protects the part. Without the catalog, the screen loses only one part and says the catalog is unavailable. [Simulate](recipe:down%3Amodule%3Acatalog) The same happens to the account area when the account is down. [Simulate](recipe:down%3Amodule%3Aaccount)

`cart/Badge`, used in the header, has no such protection [[aurora-shell/import/cart/Badge]]. When the cart is redeployed while the screen is open, the whole page goes blank. [Simulate](recipe:missing%3Amodule%3Acart)

Before you rename or remove a part, agree on it with the shell application team, which asks for it by name [[aurora-shell/import/cart/Cart]].

## API

A screen requests or sends data to `aurora-api`. The account, for example, sends the user's token when it asks for their data [[aurora-account/call/GET_/api/account]], and the service answers `401` if the token is not the expected one [[aurora-api/endpoint/GET_/api/account]].

{{contracts kind:api}}

When the product list fails, the screen shows "Could not load the products" and "Try again". [Simulate](recipe:error%3AGET%20%2Fapi%2Fproducts) Placing an order is different: the cart does not handle the failure [[aurora-cart/call/POST_/api/orders]].

With a 500 error while sending, the screen stops at "Sending order…", with no message. The user cannot tell whether the order was placed and may repeat it. [Simulate](recipe:error%3APOST%20%2Fapi%2Forders)

Before you change the address or the format, agree on it with whoever calls. The service receives the order items in `items` and rejects an empty list [[aurora-api/endpoint/POST_/api/orders]]. The cart builds that list with `id` and `quantity` [[aurora-cart/call/POST_/api/orders]].

## Event

One module announces that something happened and another reacts, and the sender does not know whether anyone heard. The catalog fires `cart:add` with `id`, `name` and `price` [[aurora-catalog/publish/cart:add]], and the cart listens and keeps the item [[aurora-cart/subscribe/cart:add]].

{{contracts kind:event}}

If the event does not arrive, the screen shows 0 instead of 1, with no warning. [Simulate](recipe:missing%3Acart%3Aadd) If it arrives twice, a number goes from 1 to 2. [Simulate](recipe:duplicate%3Acart%3Aadd)

Before you change the event name or its fields, agree on it with the team on the other side, because the cart uses what comes in the event to add the item [[aurora-cart/subscribe/cart:add]].

## Browser storage

One module writes to the browser and another reads it. The shell application writes the session to `aurora.session` [[aurora-shell/storage/write_aurora.session]], and the account reads the `token` from there [[aurora-account/storage/read_aurora.session]].

{{contracts kind:storage}}

With this data corrupted, the lab saw the account screen open as if the value did not exist. [Simulate](recipe:invalid%3Aaurora.session) With the data deleted, the screen opened without the stored value and without any error. [Simulate](recipe:missing%3Aaurora.session)

Before you change the key name or the `token` field, tell the account team, which depends on both [[aurora-account/storage/read_aurora.session]].

## Package

`@aurora/ui` is code shared as a dependency, requested at version `^1.4.0` by the shell application [[aurora-shell/dependency/@aurora/ui]], the catalog [[aurora-catalog/dependency/@aurora/ui]], the cart [[aurora-cart/dependency/@aurora/ui]] and the account [[aurora-account/dependency/@aurora/ui]].

{{contracts kind:package}}

### Who uses each part

The list below shows which repositories import each shared component, such as `Price`, used by the catalog and the cart. [[aurora-catalog/use/@aurora/ui/Price]] [[aurora-cart/use/@aurora/ui/Price]]

{{uses}}

Before you change a component, tell whoever imports it and agree on when each project will update. [[aurora-catalog/use/@aurora/ui/Price]] [[aurora-shell/dependency/@aurora/ui]]

## Add a new microfrontend

The shell registers the name and address of each microfrontend in `rspack.config.mjs`, as it does for the catalog [[aurora-shell/remote/catalog]], the cart [[aurora-shell/remote/cart]] and the account [[aurora-shell/remote/account]]. The table shows each step, with the file and line to use as a model.

{{newmodule}}

Check the port when you copy the model: the shell looks for the account on port 3003 [[aurora-shell/remote/account]], but `aurora-account` starts on 3002. With both on the same machine, the account screen does not open.

## Libraries that share the same page

`react` and `react-dom` are loaded only once on the page. The shell application asks for `^18.3.1` [[aurora-shell/shared/react]], but the account asks for `^17.0.2` for both [[aurora-account/shared/react]] [[aurora-account/shared/react-dom]].

{{shared}}

The product runs `^18.3.1`, which the account does not claim to support [[aurora-account/shared/react]]. Sometimes it works, sometimes all you get is a console warning. Match the version in the shell application and test the account screens [[aurora-shell/shared/react-dom]].
