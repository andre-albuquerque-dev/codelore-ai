---
id: run-locally
section: start
title: Run it locally
summary: What to install, what to configure and in which order to start the store's projects.
audience:
  - dev
  - qa
author: agent
written: 3a30a9032da8
review:
  runtime: assistant
  rounds: 1
  claims:
    supported: 38
    partial: 0
read:
  bd4a6df4d7a4: 2026-05-04-access-guide-for-newcomers.md
basis:
  aurora-shell/command/start: 51428a872890
  aurora-catalog/command/start: 51428a872890
  material/source/2026-05-04-access-guide-for-newcomers.md#L13-L13: bd5b8e3e5f37
  material/source/2026-05-04-access-guide-for-newcomers.md#L32-L32: d33030632190
  material/source/2026-05-04-access-guide-for-newcomers.md#L26-L28: df368989dc62
  aurora-api/runtime/node: 28ac18520cca
  aurora-shell/runtime/node: 304fcd122a5f
  aurora-catalog/env/API_URL: d32b5d61b21e
  aurora-cart/env/API_URL: 80fa8b8d12e6
  aurora-api/env/PORT: 2bb665285009
  aurora-catalog/source/README.md#L14-L18: 13a4134013b0
  aurora-ui/doc/README.md: 9b9cc83aabb4
  aurora-shell/port/3000: 98da25575b94
  aurora-catalog/port/3001: 36cdbfa1c120
  aurora-shell/doc/README.md: d8e17f205de5
  aurora-shell/remote/account: 3c6295768174
  aurora-cart/port/3002: ece22c6d3b9d
  aurora-account/port/3002: ece22c6d3b9d
  aurora-cart/runtime/node: 26b5b6271a3a
  material/source/2026-05-04-access-guide-for-newcomers.md#L36-L38: 5821e111abe4
  analysis/9992cb9fcc85: You do not need to start everything. Pick the screen you will work on and run only what it uses.
  analysis/d42a1bf6b841: "- **aurora-api has a .env.example, but nothing in it loads the .env file.** Set the variable in the terminal before the command, or have the command load the file, for example with node --env-file=.env. [[aurora-api/env/PORT]]"
  analysis/9055b6f5e18f: "- **aurora-catalog has a .env.example, but nothing in it loads the .env file.** Set the variable in the terminal before the command, or have the command load the file, for example with node --env-file=.env. [[aurora-catalog/env/API_URL]]"
  analysis/8c5f9371e93f: "Finding: aurora-catalog has a .env.example, but nothing in it loads the .env file. Copying the example and changing a value has no effect: the code only sees variables set in the terminal. Suggested fix: Set the variable in the terminal before the command, or have the command load the file, for example with node --env-file=.env."
  analysis/7104c2f18ab4: In each folder, install the dependencies once and then run the command in the table. Services go first, so the screens find their data. aurora-ui is a library, so you do not start it.
  analysis/82ab2384cc16: "Finding: aurora-cart and aurora-account use the same port 3002. They cannot run together on one machine, and the error message does not say which other one holds the port. Suggested fix: Give each repository its own port and write the table down in the docs."
  analysis/99568868419f: "Finding: aurora-shell looks for account on port 3003, but aurora-account starts on 3002. With both running on one machine, the module is not found and its screen does not open. Suggested fix: Use port 3003 in aurora-account, or change the address in aurora-shell."
---

By the end, the screen you will work on will be running on your computer. You do not need to start everything: run only what your screen uses. The shell application [[aurora-shell/command/start]] and the catalog [[aurora-catalog/command/start]], for example, each have their own start command.

First, pick your screen and note which projects it uses.

{{screens}}

## What to request first

According to the access guide of May 4, 2026, request access to the store's GitHub organization in the #access channel. According to that guide, it is granted the same day, by 5 p.m. [[material/source/2026-05-04-access-guide-for-newcomers.md#L13-L13]] The same guide says to clone the repositories side by side, in the same folder. [[material/source/2026-05-04-access-guide-for-newcomers.md#L32-L32]] For a test account, it points to the one of the customer Lia. [[material/source/2026-05-04-access-guide-for-newcomers.md#L26-L28]]

## What to install first

Check the Node version before you install anything. `aurora-api` asks for `18.x` [[aurora-api/runtime/node]], and projects such as the shell application ask for `>=20` [[aurora-shell/runtime/node]].

{{runtime}}

## Environment variables

Check the variables of the projects you will run. In the catalog, `API_URL` is in `.env.example` and points to `http://localhost:4000` [[aurora-catalog/env/API_URL]]. The cart also uses `API_URL`, but it is not documented there [[aurora-cart/env/API_URL]].

`aurora-api` and `aurora-catalog` have a `.env.example`, but nothing in them loads the `.env` file. [[aurora-api/env/PORT]] [[aurora-catalog/env/API_URL]] The catalog's `README.md` still says to copy the example, and the copy changes nothing. [[aurora-catalog/source/README.md#L14-L18]] [[aurora-catalog/env/API_URL]] To change a value, set the variable in the terminal before the command, or have the command load the file, for example with `node --env-file=.env`. [[aurora-catalog/env/API_URL]]

{{env}}

## Start the projects

In each folder, install the dependencies once and then run the command in the table. Start the services first. Without `API_URL`, the catalog, for example, fetches its data from port `4000` [[aurora-catalog/env/API_URL]]. The `.env.example` of `aurora-api` points to the same port [[aurora-api/env/PORT]].

`aurora-ui` is a component library, so you do not start it [[aurora-ui/doc/README.md]].

{{setup}}

To check the store, open `http://localhost:3000`, the port of the shell application [[aurora-shell/port/3000]]. The catalog uses port `3001` [[aurora-catalog/port/3001]].

## Where people get stuck

- **The command `npm run start:all` does not work.** The shell application's `README.md` still teaches it, but it no longer exists [[aurora-shell/doc/README.md]]. The access guide of May 4, 2026 also says to run this command. [[material/source/2026-05-04-access-guide-for-newcomers.md#L32-L32]] Start each project with the command in the table above.
- **You cannot find the file `src/bootstrap/registerRemotes.ts`.** The same `README.md` says to register new parts there, but the file no longer exists [[aurora-shell/doc/README.md]]. Do not waste time looking for it: the account address, for example, is in the shell application's `rspack.config.mjs`. [[aurora-shell/remote/account]]
- **Cart and account fight over port `3002`.** The cart [[aurora-cart/port/3002]] and the account [[aurora-account/port/3002]] use the same port, so they cannot run together on one machine. The error message does not say which one holds the port. Stop one before you start the other.
- **The account screen does not open in the store.** The shell application looks for the account on port `3003` [[aurora-shell/remote/account]], but `aurora-account` starts on `3002` [[aurora-account/port/3002]]. Use port `3003` in `aurora-account`, or change the address in the shell application.
- **Your API is at another address.** Without `API_URL`, the cart uses `http://localhost:4000` [[aurora-cart/env/API_URL]]. Set this variable, even though it is not documented.
- **The Node version changes from one project to another.** `aurora-api` asks for `18.x` [[aurora-api/runtime/node]] and the cart asks for `>=20` [[aurora-cart/runtime/node]]. Switch versions when you enter and leave the `aurora-api` folder.

## Who to talk to

According to the access guide of May 4, 2026, cart and order questions go to the #store-cart channel. According to the same guide, header, routes and releases belong in #store-platform. [[material/source/2026-05-04-access-guide-for-newcomers.md#L36-L38]]
