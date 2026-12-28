---
id: how-it-ships
section: operation
title: How a change ships
summary: What runs on its own before a change reaches the people who use the store, and what to check before you release.
audience:
  - dev
  - manager
author: agent
written: 062fafb0aa4d
review:
  runtime: assistant
  rounds: 1
  claims:
    supported: 20
    partial: 1
read:
  07a2997d6f53: 2026-12-14-sprint-12-planning.md
  bd4a6df4d7a4: 2026-05-04-access-guide-for-newcomers.md
basis:
  aurora-shell/pipeline/CI: d8640031ffa9
  aurora-catalog/pipeline/CI: 4b32b6026eaf
  aurora-api/pipeline/Tests: cce4a7cab03d
  material/source/2026-05-04-access-guide-for-newcomers.md#L19-L22: 90aa39fc9730
  material/source/2026-05-04-access-guide-for-newcomers.md#L37-L38: 0119a40f5726
  aurora-cart/command/test: 177d987bfea4
  aurora-account/command/test: 177d987bfea4
  aurora-ui/command/test: 177d987bfea4
  material/source/2026-12-14-sprint-12-planning.md#L117-L125: 025686a251d8
  aurora-shell/import/cart/Badge: dee08d2ad62c
  aurora-shell/command/e2e: ee2815e18fd2
  recipe:down:module:cart: dc560d78ab09
  recipe:missing:module:cart: 9b1d7786ea06
  recipe:invalid:aurora.cart: e7fb448857ea
  recipe:error:POST /api/orders: 7dc39065bfde
  analysis/a2c7dfc96964: We found no pipeline in aurora-cart, aurora-account and aurora-ui, for tests or for releases.
  analysis/d73df3f4b2fc: "The parts meet in the browser, with the page open. So a release can break another team's screen: before you release, check who uses what changed."
---

Between approving a change and its reaching the people who use the store, part of the path does not show in the code. We found pipelines that test or build the code, but none of them publishes it. [[aurora-shell/pipeline/CI]] [[aurora-catalog/pipeline/CI]] [[aurora-api/pipeline/Tests]]

According to the access guide of May 4, 2026, staging is updated every day at 7 a.m., with what was merged into `main`. According to the same guide of May 4, 2026, production was updated on Tuesdays and Thursdays, after the notice in the #store-releases channel. [[material/source/2026-05-04-access-guide-for-newcomers.md#L19-L22]] The same guide points to the #store-platform channel to talk about releases. [[material/source/2026-05-04-access-guide-for-newcomers.md#L37-L38]]

{{pipelines}}

In `aurora-shell`, the pipeline runs the `test` and `build` commands on each pull request and on each code push. [[aurora-shell/pipeline/CI]] In `aurora-catalog`, the pipeline runs the same commands at the same moments. [[aurora-catalog/pipeline/CI]] In `aurora-api`, the tests run on the pull request only. [[aurora-api/pipeline/Tests]]

We found no pipeline in `aurora-cart`, `aurora-account` and `aurora-ui`, for tests or for releases. The code does not tell how they are published, and their tests depend on someone running them. [[aurora-cart/command/test]] [[aurora-account/command/test]] [[aurora-ui/command/test]]

## What was agreed

- At the Dec 14, 2026 planning, the team decided to put the browser checkout test in the `aurora-shell` pull request pipeline, along with the header fix. The reason: it did not run there on its own, so nobody saw the blank store before shipping. The pull request was expected to get about three minutes slower. [[material/source/2026-12-14-sprint-12-planning.md#L117-L125]] This does not show in the pipeline yet, which runs the `test` and `build` commands. [[aurora-shell/pipeline/CI]]

## Before you release

- **Check who uses what you changed.** The parts meet in the browser, so look at the [map](view:map): the cart counter, for example, is used in the header of the shell application. [[aurora-shell/import/cart/Badge]]
- **Run the repository's tests.** Do this especially in `aurora-cart`, `aurora-account` and `aurora-ui`, where we found no pipeline. [[aurora-cart/command/test]] [[aurora-account/command/test]] [[aurora-ui/command/test]]
- **In `aurora-shell`, run the end-to-end test yourself.** The `e2e` command is left out of the pipeline: it does not run on its own when you open a pull request. [[aurora-shell/command/e2e]] [[aurora-shell/pipeline/CI]]
- **If you changed the cart, simulate its failure.** With `cart` down, the whole page goes blank, and the header counter has no protection. [[aurora-shell/import/cart/Badge]] [Simulate](recipe:down%3Amodule%3Acart)
- **Release the cart with open screens in mind.** When the cart is redeployed while the screen is open, the lab also saw the whole page go blank. [[aurora-shell/import/cart/Badge]] [Simulate](recipe:missing%3Amodule%3Acart)
- **If you changed the format of `aurora.cart`, test an old or invalid value.** With corrupted content, the whole page goes blank. [Simulate](recipe:invalid%3Aaurora.cart)
- **If you changed order sending, force an error.** Today the screen stops at "Sending order…", with no message. [Simulate](recipe:error%3APOST%20%2Fapi%2Forders)
