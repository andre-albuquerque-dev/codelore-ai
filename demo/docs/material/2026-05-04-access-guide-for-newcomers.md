---
title: Access guide for newcomers
kind: document
date: 2026-05-04
from: files/Access guide.docx
mark: 0f6ccec44427
---

Everything you need to request before you open the code. It takes a day, almost all of it waiting.

## First day

1. Request access to the store's GitHub organization in the #access channel. It is granted the same day, by 5 p.m.
2. Join the #store-dev and #store-releases channels.
3. Ask someone on the team to add you to the VPN group. Without it, the staging environment will not open.

## Environments

| Environment | Address | When it updates |
| --- | --- | --- |
| Staging | https://store-staging.aurora.example | Every day at 7 a.m., with what was merged into main |
| Production | https://store.aurora.example | Tuesdays and Thursdays, after the notice in #store-releases |

In staging, orders are fake and are deleted every Monday.

## Test account

Use the account of the customer Lia. Username: ***@aurora.example. Password: REMOVED_SECRET

## Run it locally

Clone the repositories side by side, in the same folder. In aurora-shell, run npm run start:all, which starts everything
at once.

## Who to talk to

- Cart and orders: #store-cart channel.
- Header, routes, and releases: #store-platform channel.
- API: #store-api channel. They reply by the end of the next day.
