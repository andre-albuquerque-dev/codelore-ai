---
id: repo-aurora-account
section: repos
title: Account
summary: The account area, where the customer sees their name, email and how many orders they have placed.
audience:
  - dev
  - qa
author: agent
written: e1b52aa6217c
review:
  runtime: assistant
  rounds: 0
  claims:
    supported: 41
    partial: 0
basis:
  aurora-account/source/src/components/Profile.tsx#L30-L38: 3e0e876672c5
  aurora-shell/remote/account: 3c6295768174
  aurora-shell/storage/write_aurora.session: c40a4320b180
  aurora-account/call/GET_/api/account: a7ddf34d3da3
  aurora-account/source/src/components/Profile.tsx#L2-L2: 6c10eafe4bd5
  aurora-account/source/src/components/Profile.tsx#L26-L38: 912b62a1b01e
  aurora-account/source/src/api/account.ts#L1-L16: 3d9539ece308
  aurora-account/source/src/components/Profile.tsx#L6-L12: 8498d9184a8a
  aurora-account/source/src/format/initials.ts#L1-L8: e9f0db69b02b
  aurora-account/runtime/node: 26b5b6271a3a
  aurora-account/command/start: 51428a872890
  aurora-account/source/rspack.config.mjs#L7-L7: e5ce268415e7
  aurora-account/port/3002: ece22c6d3b9d
  aurora-account/source/src/api/account.ts#L1-L1: 0dad7c004038
  aurora-shell/source/src/session.ts#L17-L21: 2be81ac4c824
  aurora-account/source/src/components/Profile.tsx#L8-L8: 8e1311121b28
  aurora-account/source/src/components/Profile.tsx#L26-L26: b8edd8788ab9
  aurora-api/source/src/routes/account.ts#L5-L9: 00e1078c9507
  aurora-shell/source/src/session.ts#L18-L18: 180d8c0a2e48
  aurora-api/endpoint/GET_/api/account: a100c782c4cc
  aurora-account/source/src/components/Profile.tsx#L33-L36: 723746ae5084
  aurora-shell/import/account/Profile: 68250ce4e3c1
  aurora-account/expose/./Profile: 85659bc16776
  aurora-account/dependency/react: 186fb0ac3f6c
  aurora-account/shared/react: a6dd1e7724d2
  aurora-account/shared/react-dom: 5fbfe06add91
  aurora-account/source/src/api/account.ts#L14-L16: e0aff201bd8a
  aurora-account/source/src/components/Profile.tsx#L35-L36: aef14fb2f028
  recipe:invalid:GET /api/account: d5b4f8d0f9da
  aurora-account/source/src/api/account.ts#L13-L13: 0dc1f52d334d
  aurora-account/source/src/components/Profile.tsx#L19-L27: 105deb5842b9
  recipe:expired:GET /api/account: 4906b006c1df
  recipe:error:GET /api/account: 5ea452f49adb
  material/source/2026-11-09-support-issues.md#L21-L22: f8814291c14a
  aurora-account/source/src/components/Profile.tsx#L6-L15: bb93e2edbd93
  recipe:down:module:account: e9e5163f97e4
  aurora-shell/source/src/pages/AccountPage.tsx#L8-L12: 26999d76dcb6
  aurora-account/test/src/format/initials.test.ts: 7e2a229313a6
  aurora-account/command/test: 177d987bfea4
  analysis/674563ef2a97: "Who depends on it: aurora-shell. What it depends on: aurora-api and aurora-ui."
  analysis/82ab2384cc16: "Finding: aurora-cart and aurora-account use the same port 3002. They cannot run together on one machine, and the error message does not say which other one holds the port. Suggested fix: Give each repository its own port and write the table down in the docs."
  analysis/a7a5d49a94e0: The code reads no environment variables.
  analysis/61bfe55e564d: 'Defect `recipe:expired%3AGET%20%2Fapi%2Faccount`: Session expires during GET /api/account. Seen in the lab at /account: Part of the screen is lost, and it says so: "Could not load your account". Expected: The screen asks the user to sign in again. After signing in, the user is back at the same point. Calls do not repeat forever.'
  analysis/d0be7b2c4719: "API GET /api/account: from aurora-account to aurora-api. Does not appear in any test."
  analysis/f6a954a89930: "Remote module account/Profile: from aurora-shell to aurora-account. Does not appear in any test."
  analysis/397af45ebdb4: "Browser storage aurora.session: from aurora-shell to aurora-account. Does not appear in any test."
  analysis/5a303ef54a9f: No pipeline was found in the repository, for tests or for releases.
  analysis/856afb5324e8: The repository does not name an owner.
---

This repository delivers the account area: name with initials, email and total number of orders. [[aurora-account/source/src/components/Profile.tsx#L30-L38]]

`aurora-shell` loads this screen. It reads the session the shell stores in the browser, fetches the data from `aurora-api` and uses `aurora-ui` for the messages. [[aurora-shell/remote/account]] [[aurora-shell/storage/write_aurora.session]] [[aurora-account/call/GET_/api/account]] [[aurora-account/source/src/components/Profile.tsx#L2-L2]]

## Where things live

- **Change what appears on screen or the messages:** `src/components/Profile.tsx`. [[aurora-account/source/src/components/Profile.tsx#L26-L38]]
- **Change the API call, its address or what counts as a valid response:** `src/api/account.ts`. [[aurora-account/source/src/api/account.ts#L1-L16]]
- **Change how the session token is read:** the `readToken` function, in the same file as the screen. [[aurora-account/source/src/components/Profile.tsx#L6-L12]]
- **Change the initials next to the name:** `src/format/initials.ts`, which uses the first two words of the name. [[aurora-account/source/src/format/initials.ts#L1-L8]]

## Commands

{{commands aurora-account}}

You need Node 20 or newer. [[aurora-account/runtime/node]]

**The start command does not serve the account where the shell looks for it.** It uses port 3002, but `aurora-shell` fetches the module on 3003. [[aurora-account/command/start]] [[aurora-account/source/rspack.config.mjs#L7-L7]] [[aurora-shell/remote/account]] Port 3002 is also the cart's, and the two cannot run together. [[aurora-account/port/3002]]

## What to configure

The code reads no environment variables. The API address is written in the file as `http://localhost:4000`, and changing it means editing the code. [[aurora-account/source/src/api/account.ts#L1-L1]]

## Contracts with other repositories

{{contracts aurora-account}}

- **Session `aurora.session`:** the shell writes it, and the account reads the `token` field. If the key or the field changes there, the account asks the user to sign in. [[aurora-shell/source/src/session.ts#L17-L21]] [[aurora-account/source/src/components/Profile.tsx#L8-L8]] [[aurora-account/source/src/components/Profile.tsx#L26-L26]]
- **Demo token:** the API accepts `demo-token`, the same one the shell stores on sign in. Changing it on one side makes the account show an error. [[aurora-api/source/src/routes/account.ts#L5-L9]] [[aurora-shell/source/src/session.ts#L18-L18]]
- **API response:** the screen uses `name`, `email` and `orders`. Renaming a field in the API affects this screen. [[aurora-api/endpoint/GET_/api/account]] [[aurora-account/source/src/components/Profile.tsx#L33-L36]]
- **Module `./Profile`:** the shell asks for it by this name. [[aurora-shell/import/account/Profile]] [[aurora-account/expose/./Profile]]

## Before you change it

**The React version is out of line.** `package.json` asks for `react` at `^18.3.1`, but the module configuration declares `^17.0.2` for `react` and `react-dom`. Test the screen inside the shell when you touch this. [[aurora-account/dependency/react]] [[aurora-account/shared/react]] [[aurora-account/shared/react-dom]]

**The response check covers `name`.** Without `email` or `orders`, the screen opens with that data blank and no warning. [[aurora-account/source/src/api/account.ts#L14-L16]] [[aurora-account/source/src/components/Profile.tsx#L35-L36]] With [a different format](recipe:invalid%3AGET%20%2Fapi%2Faccount) in the lab, "Could not load your account" appeared.

**The error message offers no retry.** Any failure, including a rejected token, shows the same text and does not end the session. [[aurora-account/source/src/api/account.ts#L13-L13]] [[aurora-account/source/src/components/Profile.tsx#L19-L27]] To see it, simulate an [expired session](recipe:expired%3AGET%20%2Fapi%2Faccount) or a [500 error](recipe:error%3AGET%20%2Fapi%2Faccount).

According to the support list of November 9, 2026, support asks a customer who sees this message to clear the site data and sign in again. [[material/source/2026-11-09-support-issues.md#L21-L22]]

**The token is read when the screen mounts.** If you edit the session in the browser to test, reload the page. An unreadable value is treated as a visitor. [[aurora-account/source/src/components/Profile.tsx#L6-L15]]

**If the module does not load, the shell covers for it.** In the lab, with the [account down](recipe:down%3Amodule%3Aaccount), that area was replaced by a message. [[aurora-shell/source/src/pages/AccountPage.tsx#L8-L12]]

## Existing tests

{{tests aurora-account}}

The one listed case protects the initials: the first letter of the first two names. The screen, the API call and the session read have no listed test. [[aurora-account/test/src/format/initials.test.ts]]

## How a change ships

No pipeline was found in the repository, for tests or for releases. Run the test command before you deliver. [[aurora-account/command/test]]

## Who owns it

The repository does not name an owner. Since the shell loads this screen, tell whoever looks after the shell before you ship a change. [[aurora-shell/remote/account]]

## Things to watch

{{findings aurora-account}}

## What only a person can answer

{{questions aurora-account}}

Answer these questions first.
