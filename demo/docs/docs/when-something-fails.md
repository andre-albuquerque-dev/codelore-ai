---
id: when-something-fails
section: operation
title: When something fails
summary: For each symptom on screen, the possible causes, how to confirm each one and where to fix it.
audience:
  - dev
  - qa
author: agent
written: b71a4b32d9d4
review:
  runtime: assistant
  rounds: 0
  claims:
    supported: 48
    partial: 0
read:
  11f04716fb42: 2026-11-09-support-issues.md
basis:
  aurora-shell/import/cart/Badge: dee08d2ad62c
  aurora-shell/remote/cart: e6ac7420182b
  recipe:down:module:cart: dc560d78ab09
  recipe:missing:module:cart: 9b1d7786ea06
  aurora-cart/storage/read_aurora.cart: dc5b13b2021f
  recipe:invalid:aurora.cart: e7fb448857ea
  material/source/2026-11-09-support-issues.md#L17-L18: 584f7028ffd9
  material/source/2026-11-09-support-issues.md#L19-L19: 4021a57d66cd
  aurora-cart/call/POST_/api/orders: 20ad2d253af6
  recipe:error:POST /api/orders: 7dc39065bfde
  recipe:expired:POST /api/orders: f2d0478c2c77
  recipe:invalid:POST /api/orders: 5a44ecff6bed
  aurora-api/endpoint/POST_/api/orders: 25587b09fc00
  material/source/2026-11-09-support-issues.md#L12-L13: e9bca1217c0a
  material/source/2026-11-09-support-issues.md#L14-L14: d114bc2e48db
  material/source/2026-11-09-support-issues.md#L15-L15: eba122de9e09
  aurora-cart/subscribe/cart:add: c73c7491e528
  recipe:missing:cart:add: 257891f286b5
  aurora-catalog/publish/cart:add: 4859db768044
  recipe:duplicate:cart:add: bd9e8e9a7eaa
  recipe:error:GET /api/account: 5ea452f49adb
  recipe:expired:GET /api/account: 4906b006c1df
  recipe:invalid:GET /api/account: d5b4f8d0f9da
  material/source/2026-11-09-support-issues.md#L21-L22: f8814291c14a
  material/source/2026-11-09-support-issues.md#L23-L23: 02783f64aa2a
  analysis/62ec9547699d: "Severity 1: the whole page goes blank. cart is down; cart is redeployed while the screen is open; aurora.cart is stored with corrupted content."
  analysis/7b688f9fdbaa: "- **cart is down.** cart/Badge is used without an error boundary at src/components/Header.tsx:6. [Simulate to confirm](recipe:down%3Amodule%3Acart)"
  analysis/28b90674c666: "- **cart is redeployed while the screen is open.** cart/Badge is used without an error boundary at src/components/Header.tsx:6. [Simulate to confirm](recipe:missing%3Amodule%3Acart)"
  analysis/57d8158f9071: "Finding: If cart/Badge fails to load, the whole aurora-shell screen can go down. No error boundary covers every place that uses this module. Suspense only covers the wait, not the failure. Suggested fix: Wrap the module in an error boundary with a fallback message, as the other protected screens do."
  analysis/264ee913016f: "Finding: A corrupted value in aurora.cart takes down aurora-cart. The text stored in the browser goes straight into JSON.parse with no guard. One interrupted write, or data from an old version, is enough. Suggested fix: Put the read in a try/catch and start over with an empty value when it fails."
  analysis/427c2f0228ef: 'Defect `recipe:error%3APOST%20%2Fapi%2Forders`: POST /api/orders returns a 500 error. Seen in the lab at /cart: The screen stops at "Sending order…", with no error message. Expected: It is clear that the action did not go through. What the user typed or picked is not lost. The button works again.'
  analysis/9ac93cf88674: 'Defect `recipe:expired%3APOST%20%2Fapi%2Forders`: Session expires during POST /api/orders. Seen in the lab at /cart: The screen stops at "Sending order…", with no error message. Expected: The screen asks the user to sign in again. After signing in, the user is back at the same point. Calls do not repeat forever.'
  analysis/7c48fa382565: 'Defect `recipe:slow%3APOST%20%2Fapi%2Forders`: POST /api/orders takes 5 seconds. Seen in the lab at /cart: It finishes. While waiting, the screen shows "Sending order…". Expected: The button is disabled while it sends. A second click does not create another record.'
  analysis/bb8e783fbbde: 'Defect `recipe:invalid%3APOST%20%2Fapi%2Forders`: POST /api/orders responds in a different format. Seen in the lab at /cart: The screen stops at "Sending order…", with no error message. Expected: The screen treats the response as a failure. No "undefined", "NaN" or empty value shows up as if it were real.'
  analysis/0e51f4ad2bc1: "Finding: Nothing in aurora-cart handles a failure of POST /api/orders. If the API fails, the person cannot tell whether the action went through and may repeat it. Suggested fix: Handle the error at the call or in its caller, with a message and a way to retry."
  analysis/e475a3fcda8c: 'Defect `recipe:error%3AGET%20%2Fapi%2Faccount`: GET /api/account returns a 500 error. Seen in the lab at /account: Part of the screen is lost, and it says so: "Could not load your account". Expected: A message appears that does not blame the user. There is a way to try again. The rest of the screen stays usable.'
  analysis/61bfe55e564d: 'Defect `recipe:expired%3AGET%20%2Fapi%2Faccount`: Session expires during GET /api/account. Seen in the lab at /account: Part of the screen is lost, and it says so: "Could not load your account". Expected: The screen asks the user to sign in again. After signing in, the user is back at the same point. Calls do not repeat forever.'
  analysis/5dd23c621089: 'Defect `recipe:invalid%3AGET%20%2Fapi%2Faccount`: GET /api/account responds in a different format. Seen in the lab at /account: Part of the screen is lost, and it says so: "Could not load your account". Expected: The screen treats the response as a failure. No "undefined", "NaN" or empty value shows up as if it were real.'
---

Look below for what you see on screen. In each case, confirm the cause before you change the code.

## The whole page went blank

**The cart did not load.** The header counter comes from the `cart/Badge` module, loaded with no protection against failure. [[aurora-shell/import/cart/Badge]] On the network tab, check whether `http://localhost:3002/remoteEntry.js` failed. [[aurora-shell/remote/cart]] [Simulate to confirm](recipe:down%3Amodule%3Acart)

**The cart was redeployed while the screen was open.** The symptom is the same. What sets this case apart is a release of `cart` while the tab was already open. [[aurora-shell/import/cart/Badge]] [Simulate to confirm](recipe:missing%3Amodule%3Acart)

The fix for both cases is in `aurora-shell`: wrap the counter in an error boundary, which shows a fallback message in its place. [[aurora-shell/import/cart/Badge]]

**The stored cart content is corrupted.** Look at the `aurora.cart` key in the browser's local storage and check whether the text is valid JSON. The cart reads this value with no protection. [[aurora-cart/storage/read_aurora.cart]] [Simulate to confirm](recipe:invalid%3Aaurora.cart)

The fix is in `aurora-cart`: handle the failed read and start over with an empty cart. [[aurora-cart/storage/read_aurora.cart]]

According to the support issues list of November 9, 2026, this almost always happens right after a cart release, and the advice is to ask the customer to reload the page. [[material/source/2026-11-09-support-issues.md#L17-L18]] If it stays blank, the list says to ask them to clear the site data in the browser, warning first that the cart items will be gone. [[material/source/2026-11-09-support-issues.md#L19-L19]]

## The screen is stuck on "Sending order…"

The screen stays on "Sending order…", with no error message. Open the network tab and look at the response of `POST /api/orders`. The cart does not handle a failure of this call. [[aurora-cart/call/POST_/api/orders]]

- **The API returned a 500 error.** The network tab shows the status. [[aurora-cart/call/POST_/api/orders]] [Simulate to confirm](recipe:error%3APOST%20%2Fapi%2Forders)
- **The session expired during sending.** Check whether the user's session was still valid at the time of the order. [[aurora-cart/call/POST_/api/orders]] [Simulate to confirm](recipe:expired%3APOST%20%2Fapi%2Forders)
- **The response came in a different format.** Compare the response body with what the cart expects. [[aurora-cart/call/POST_/api/orders]] [Simulate to confirm](recipe:invalid%3APOST%20%2Fapi%2Forders)

The API code also refuses an order with no items, with status 400. The lab did not test this case. [[aurora-api/endpoint/POST_/api/orders]]

The screen fix is in `aurora-cart`: show a message and a way to try again. Without it, the user cannot tell whether the order was placed and may repeat it. [[aurora-cart/call/POST_/api/orders]]

If the customer is talking to support, the advice of November 9, 2026 is to ask them not to click again or reload the page. [[material/source/2026-11-09-support-issues.md#L12-L13]] Ask in the #store-api channel whether the order went through; they look it up by time and amount. [[material/source/2026-11-09-support-issues.md#L14-L14]] Only ask the customer to buy again if the order did not go through: in October there were 3 duplicate orders because of this. [[material/source/2026-11-09-support-issues.md#L15-L15]]

## I added a product and the cart number stays at 0

The cause the lab reproduced is that the cart does not receive the `cart:add` event. No error message shows up. [[aurora-cart/subscribe/cart:add]] [Simulate to confirm](recipe:missing%3Acart%3Aadd)

To confirm it, register a listener for `cart:add` in the console and add the product again. The catalog sends this event on `window`. [[aurora-catalog/publish/cart:add]]

If the event does not show up, start with `aurora-catalog`, which sends it. If it does, start with `aurora-cart`, which receives it. [[aurora-catalog/publish/cart:add]] [[aurora-cart/subscribe/cart:add]]

## I added a product and the counter went up twice

In the lab, a number went from 1 to 2 when `cart:add` arrived twice. [[aurora-cart/subscribe/cart:add]] [Simulate to confirm](recipe:duplicate%3Acart%3Aadd)

With a listener in the console, count how many events go out on each click. Two events point to `aurora-catalog`, which sends them. [[aurora-catalog/publish/cart:add]]

`aurora-cart` adds up each event it receives. [[aurora-cart/subscribe/cart:add]]

## It says "Could not load your account"

In the lab, the `/account` screen showed this message in the cases below. Open the network tab and look at the response of `GET /api/account` to tell them apart. [Simulate](recipe:error%3AGET%20%2Fapi%2Faccount)

- **The API returned a 500 error.** The network tab shows the status. [Simulate to confirm](recipe:error%3AGET%20%2Fapi%2Faccount)
- **The session expired during the call.** The expected behavior is for the screen to ask the user to sign in again, but it shows only the message. [Simulate to confirm](recipe:expired%3AGET%20%2Fapi%2Faccount)
- **The response came in a different format.** Compare the response body with what the screen expects. [Simulate to confirm](recipe:invalid%3AGET%20%2Fapi%2Faccount)

According to the support list of November 9, 2026, the advice is to ask the customer to clear the site data and sign in again. The list also notes that there is no sign out button. [[material/source/2026-11-09-support-issues.md#L21-L22]] Warn them first that the cart items are gone when the site data is cleared. [[material/source/2026-11-09-support-issues.md#L19-L19]] If it happens again the same day, tell the #store-platform channel. [[material/source/2026-11-09-support-issues.md#L23-L23]]

## Who to call

{{repos}}
