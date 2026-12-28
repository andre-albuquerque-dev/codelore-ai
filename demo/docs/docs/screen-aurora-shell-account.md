---
id: screen-aurora-shell-account
section: features
title: My account
summary: What the user sees about their own account, how the session decides what shows and how to test it.
audience:
  - dev
  - qa
author: agent
written: bf1d0aef1e99
review:
  runtime: assistant
  rounds: 1
  claims:
    supported: 52
    partial: 1
basis:
  aurora-account/source/src/components/Profile.tsx#L30-L37: 40e3f55c923d
  aurora-shell/source/src/components/Header.tsx#L20-L22: d0a14446a6dc
  aurora-account/source/src/components/Profile.tsx#L26-L38: 912b62a1b01e
  aurora-shell/import/account/Profile: 68250ce4e3c1
  aurora-account/call/GET_/api/account: a7ddf34d3da3
  aurora-account/source/src/components/Profile.tsx#L19-L26: 8ff6e47d13f4
  aurora-shell/source/src/session.ts#L17-L21: 2be81ac4c824
  aurora-shell/source/src/components/Header.tsx#L29-L35: ad4c5f643af4
  aurora-shell/route//account: c5f13a8196ce
  aurora-shell/source/src/pages/AccountPage.tsx#L9-L11: f5cb14200ebe
  aurora-account/source/src/components/Profile.tsx#L28: cf5029458015
  aurora-account/source/src/api/account.ts#L13-L16: 38eeebc08803
  aurora-account/source/src/components/Profile.tsx#L27: 3119e48561e9
  aurora-shell/source/src/pages/AccountPage.tsx#L8-L12: 26999d76dcb6
  material/source/2026-11-09-support-issues.md#L21-L22: f8814291c14a
  material/source/2026-11-09-support-issues.md#L23: 02783f64aa2a
  aurora-account/source/src/components/Profile.tsx#L19-L24: 1120eb0c9560
  aurora-api/source/src/routes/account.ts#L6-L9: 19d6f80297d3
  aurora-account/source/src/components/Profile.tsx#L6-L12: 8498d9184a8a
  aurora-shell/source/src/session.ts#L9-L15: 7b124b6071a1
  aurora-account/source/src/format/initials.ts#L1-L8: e9f0db69b02b
  aurora-shell/source/src/components/Header.tsx#L29-L30: 0c824281e112
  aurora-account/source/src/api/account.ts#L1: 0dad7c004038
  aurora-shell/source/src/session.ts#L2: d752f8c1557c
  aurora-shell/source/src/App.tsx#L13-L20: 33db857d6ca6
  aurora-account/source/src/api/account.ts#L9-L17: 402ae7263f77
  aurora-account/source/src/components/Profile.tsx#L21-L27: b96a272eebab
  aurora-shell/source/src/session.ts#L17-L20: d1e14513a040
  aurora-account/storage/read_aurora.session: e94d3fc00a35
  aurora-account/source/src/components/Profile.tsx#L26: b8edd8788ab9
  aurora-account/source/rspack.config.mjs#L29-L32: 1a7725970c9e
  aurora-account/testid/account-anonymous: cc1acfada70b
  aurora-shell/source/src/App.tsx#L24: de466cdf31b2
  aurora-api/source/src/routes/account.ts#L6-L11: 4c2b6ea3fb12
  aurora-account/source/src/components/Profile.tsx#L31-L39: 4610d0c212e3
  aurora-account/source/src/format/initials.ts#L2-L7: f4d39425a53e
  aurora-api/source/src/routes/account.ts#L10: 60582b149633
  aurora-account/source/src/components/Profile.tsx#L15-L24: 9244e05349f1
  aurora-api/source/src/routes/account.ts#L7-L8: 1706ead534c2
  aurora-account/source/src/api/account.ts#L13: 0dc1f52d334d
  recipe:error:GET /api/account: 5ea452f49adb
  recipe:expired:GET /api/account: 4906b006c1df
  recipe:slow:GET /api/account: 12e414ec86e1
  recipe:slow:module:account: 971399babe61
  aurora-account/testid/account-error: b9d9a0d2ebe8
  aurora-account/testid/account: 9dc8f40664c9
  aurora-shell/source/src/components/RemoteBoundary.tsx#L16-L18: 352cdb05d26d
  recipe:down:module:account: e9e5163f97e4
  recipe:missing:module:account: 297a20a10722
  recipe:invalid:GET /api/account: d5b4f8d0f9da
  recipe:invalid:aurora.session: be7e304a51a1
  recipe:missing:aurora.session: f861386802c1
  analysis/d0be7b2c4719: "API GET /api/account: from aurora-account to aurora-api. Does not appear in any test."
  analysis/256c531d2194: Anything not in the list has no id of its own. Find it by its text or role, as with `getByRole`.
---

Here the user sees their name, their email and how many orders they have placed. [[aurora-account/source/src/components/Profile.tsx#L30-L37]] They get here through the "My account" link in the header. [[aurora-shell/source/src/components/Header.tsx#L20-L22]] The screen is read-only: it has no button or field to change this data. [[aurora-account/source/src/components/Profile.tsx#L26-L38]]

aurora-shell builds the route and loads the profile from aurora-account. [[aurora-shell/import/account/Profile]] The data comes from aurora-api. [[aurora-account/call/GET_/api/account]]

## What happens

What the user sees depends on the session stored in the browser. Without a session, "Sign in to see your account." shows. [[aurora-account/source/src/components/Profile.tsx#L19-L26]] The "Sign in" button in the header asks for no password: it stores a fixed session with the name Lia. [[aurora-shell/source/src/session.ts#L17-L21]] [[aurora-shell/source/src/components/Header.tsx#L29-L35]] If the user signs in while on this screen, the profile is mounted again and then requests the account. [[aurora-shell/route//account]]

With a session, the user may see "Loading…" and then "Loading account…". [[aurora-shell/source/src/pages/AccountPage.tsx#L9-L11]] [[aurora-account/source/src/components/Profile.tsx#L28]] When a response arrives with a success status and a text name, the initials, name, email and "Orders placed" show up. [[aurora-account/source/src/api/account.ts#L13-L16]] [[aurora-account/source/src/components/Profile.tsx#L30-L37]]

If the request fails, the screen shows just "Could not load your account.", with no button to try again. [[aurora-account/source/src/components/Profile.tsx#L27]] If the profile itself does not load, the notice is "The account area is unavailable right now.". [[aurora-shell/source/src/pages/AccountPage.tsx#L8-L12]]

According to the support issues document of Nov 9, 2026, for "Could not load your account" support asks the customer to clear the site data and sign in again. [[material/source/2026-11-09-support-issues.md#L21-L22]] The document also asks to tell the `#store-platform` channel if it happens again the same day. [[material/source/2026-11-09-support-issues.md#L23]] The header shows the greeting or the "Sign in" button, with no sign out button. [[aurora-shell/source/src/components/Header.tsx#L29-L35]]

## Rules

- The request is only made when there is a token in the session. [[aurora-account/source/src/components/Profile.tsx#L19-L24]]
- To return the account, the API accepts only the token `demo-token`. With any other, this request gets status 401. [[aurora-api/source/src/routes/account.ts#L6-L9]]
- The session is kept in the browser key `aurora.session`. Content that cannot be read counts as no session. [[aurora-account/source/src/components/Profile.tsx#L6-L12]] [[aurora-shell/source/src/session.ts#L9-L15]]
- A response is only accepted with a success status and a text name. Email and number of orders are not checked. [[aurora-account/source/src/api/account.ts#L13-L16]]
- The initials are the first letter of the first two words of the name, in uppercase. [[aurora-account/source/src/format/initials.ts#L1-L8]]
- The name in the header greeting comes from the stored session, not from the account fetched from the API. [[aurora-shell/source/src/components/Header.tsx#L29-L30]]
- The API address is fixed at `http://localhost:4000` in aurora-account. [[aurora-account/source/src/api/account.ts#L1]]

A 401 response does not end the session from here. [[aurora-api/source/src/routes/account.ts#L6-L9]] The shell ends the session when it receives the `session:expired` event. [[aurora-shell/source/src/session.ts#L2]] [[aurora-shell/source/src/App.tsx#L13-L20]] The account request only throws an error, without sending that event. [[aurora-account/source/src/api/account.ts#L9-L17]] By the code, the user keeps the greeting in the header and sees the error on the screen. [[aurora-shell/source/src/components/Header.tsx#L29-L30]] [[aurora-account/source/src/components/Profile.tsx#L21-L27]]

## The path inside

The block below goes from the route to reading the session and requesting the account. For the token, the shell writes it and aurora-account reads it straight from the browser. [[aurora-shell/source/src/session.ts#L17-L20]] [[aurora-account/storage/read_aurora.session]]

{{journey aurora-shell:/account}}

## Contracts along the way

Before changing the format of `aurora.session`, change both sides together. The profile looks for the `token` field and, without it, asks the user to sign in. [[aurora-account/source/src/components/Profile.tsx#L6-L12]] [[aurora-account/source/src/components/Profile.tsx#L26]]

aurora-account declares React `^17.0.2` as a single shared instance. [[aurora-account/source/rspack.config.mjs#L29-L32]] Check the version the shell uses before upgrading either side.

{{contracts journey:aurora-shell:/account}}

## What to test

| Do this | What happens today |
| --- | --- |
| Open the screen without a session | "Sign in to see your account." [[aurora-account/testid/account-anonymous]] |
| Click "Sign in" while on the screen | Lia Moore, the email and 3 orders [[aurora-shell/source/src/App.tsx#L24]] [[aurora-shell/source/src/session.ts#L17-L21]] [[aurora-api/source/src/routes/account.ts#L6-L11]] [[aurora-account/source/src/components/Profile.tsx#L31-L39]] |
| Check the initials of that account | LM [[aurora-account/source/src/format/initials.ts#L2-L7]] [[aurora-api/source/src/routes/account.ts#L10]] |
| Reload with the session stored | The account is requested again [[aurora-account/source/src/components/Profile.tsx#L15-L24]] |
| Replace the stored token with another one | The loading error [[aurora-api/source/src/routes/account.ts#L7-L8]] [[aurora-account/source/src/api/account.ts#L13]] [[aurora-account/source/src/components/Profile.tsx#L27]] |
| Write invalid text in `aurora.session` and reload | "Sign in to see your account." [[aurora-account/source/src/components/Profile.tsx#L6-L12]] [[aurora-account/source/src/components/Profile.tsx#L26]] |
| Make the API respond with error 500 | "Could not load your account" [Simulate](recipe:error%3AGET%20%2Fapi%2Faccount) |
| Expire the session during the request | The same error notice [Simulate](recipe:expired%3AGET%20%2Fapi%2Faccount) |
| Delay the API by 5 seconds | "Loading account…" during the wait [Simulate](recipe:slow%3AGET%20%2Fapi%2Faccount) |
| Delay aurora-account by 5 seconds | "Loading…" during the wait [Simulate](recipe:slow%3Amodule%3Aaccount) |

## How to find the elements in a test

Inside the profile, three test ids separate the states without a session, with an error and with the account loaded. [[aurora-account/testid/account-anonymous]] [[aurora-account/testid/account-error]] [[aurora-account/testid/account]]

{{testids journey:aurora-shell:/account}}

Anything not in the list has no test id. That is the case of the notice that the account area is unavailable, so find it by its text. [[aurora-shell/source/src/pages/AccountPage.tsx#L8-L12]] [[aurora-shell/source/src/components/RemoteBoundary.tsx#L16-L18]]

## Defects to simulate

With aurora-account down, the user loses that part of the screen and reads that the account area is unavailable. [Simulate](recipe:down%3Amodule%3Aaccount) The same showed up with the profile redeployed while the screen was open. [Simulate](recipe:missing%3Amodule%3Aaccount)

With a response in a different format, the user sees "Could not load your account". [Simulate](recipe:invalid%3AGET%20%2Fapi%2Faccount)

With the session corrupted or deleted, this screen opens without any error. [Simulate](recipe:invalid%3Aaurora.session) [Simulate](recipe:missing%3Aaurora.session)

{{recipes journey:aurora-shell:/account}}
