---
id: meeting-2026-12-14-sprint-12-planning
section: meetings
title: Sprint 12 planning
summary: The team agreed how to handle a failed order, removing an item from the cart and the store going blank.
audience:
  - dev
  - qa
  - manager
author: agent
written: 27295c02426b
review:
  runtime: assistant
  rounds: 0
  claims:
    supported: 33
    partial: 0
read:
  1cff1249e421: 2026-12-14-sprint-12-planning.md
basis:
  material/source/2026-12-14-sprint-12-planning.md#L21-L23: 37624dd0a0a3
  material/source/2026-12-14-sprint-12-planning.md#L33-L38: 75645c267727
  material/source/2026-12-14-sprint-12-planning.md#L40-L46: a594ede69790
  material/source/2026-12-14-sprint-12-planning.md#L46-L54: f3ec528c9de5
  material/source/2026-12-14-sprint-12-planning.md#L62-L71: a321af257650
  material/source/2026-12-14-sprint-12-planning.md#L73-L83: 6c04d0f59fca
  material/source/2026-12-14-sprint-12-planning.md#L87-L89: d53a2dbfd0e2
  material/source/2026-12-14-sprint-12-planning.md#L93-L107: 9d26916a14e3
  material/source/2026-12-14-sprint-12-planning.md#L107-L109: 893ffb5b4c37
  material/source/2026-12-14-sprint-12-planning.md#L117-L125: 025686a251d8
  material/source/2026-12-14-sprint-12-planning.md#L56-L62: 2fd7de1b9a65
  material/source/2026-12-14-sprint-12-planning.md#L137-L143: b1b923119f8d
  material/source/2026-12-14-sprint-12-planning.md#L61-L62: 09129b440a7c
  material/source/2026-12-14-sprint-12-planning.md#L99-L111: 92cb5b7218de
  material/source/2026-12-14-sprint-12-planning.md#L133: ead2d3b14d6b
  material/source/2026-12-14-sprint-12-planning.md#L142-L143: ce728cd974a7
  material/source/2026-12-14-sprint-12-planning.md#L127-L128: c3de1df925a4
  material/source/2026-12-14-sprint-12-planning.md#L128-L129: 0a27f986d65d
  material/source/2026-12-14-sprint-12-planning.md#L131: 77dd29c1c919
---

The Dec 14, 2026 meeting planned sprint 12, which runs until Wednesday, Dec 23. The topics were the order that hangs, removing an item from the cart and the store going blank. [[material/source/2026-12-14-sprint-12-planning.md#L21-L23]]

## What was decided

- At the Dec 14, 2026 planning, the team decided to show a message and a try again button when sending the order fails, with no automatic retry. Retrying could create two orders if only the response from the API (the store's service) got lost. [[material/source/2026-12-14-sprint-12-planning.md#L33-L38]] Applies to [Cart](page:screen-aurora-shell-cart).
- The agreed message was "We couldn't send your order. Your items are still in your cart.", with a "Try again" button under it. The team wanted it to mention the items because that is the first thing people ask support. [[material/source/2026-12-14-sprint-12-planning.md#L40-L46]] Applies to [Cart](page:screen-aurora-shell-cart).
- The team agreed to wait ten seconds before showing the message, since the API normally responds in under a second. [[material/source/2026-12-14-sprint-12-planning.md#L46-L54]] Applies to [Cart](page:screen-aurora-shell-cart).
- Each cart line was to get a "Remove" button. Changing the quantity was left for the next sprint, because it would not fit in this one along with the order. [[material/source/2026-12-14-sprint-12-planning.md#L62-L71]] Applies to [Cart](page:screen-aurora-shell-cart).
- Removal was to have no confirmation and no "Undo" for now. "Undo" was more work, and the team chose to see whether anybody complains. [[material/source/2026-12-14-sprint-12-planning.md#L73-L83]] Applies to [Cart](page:screen-aurora-shell-cart).
- Removing the last item was to show the same empty cart notice that existed on the day of the meeting. [[material/source/2026-12-14-sprint-12-planning.md#L87-L89]] Applies to [Cart](page:screen-aurora-shell-cart).
- To keep the store from disappearing when the cart goes down, the team decided to put the header counter inside the same protection the storefront had. Without the cart, the header was to show just the link, with no number and no notice there. [[material/source/2026-12-14-sprint-12-planning.md#L93-L107]] Applies to [On every screen](page:screen-aurora-shell-all).
- The blank store was considered the worst of the three problems, because it takes down the whole store. [[material/source/2026-12-14-sprint-12-planning.md#L107-L109]] Applies to [What to test first](page:what-to-test).
- The team agreed to run the browser checkout test in the pull request pipeline, which was expected to make the pull request about three minutes slower. The test did not run there on its own, which is why nobody saw the blank store before shipping. [[material/source/2026-12-14-sprint-12-planning.md#L117-L125]] Applies to [How a change ships](page:how-it-ships).

## What is still open

- At the meeting, the team noted that trying again could still duplicate the order if the first one had gone through. One idea was to send a code so the API recognizes the same order, but that depended on the API team, who were absent. The point stayed open for refinement. [[material/source/2026-12-14-sprint-12-planning.md#L56-L62]] Applies to [Store API](page:repo-aurora-api).
- On Dec 14, 2026, the team noted that if a price changes after the item is in the cart, the screen shows the old price and the API charges the new one. Whether to warn the customer or hold the old price was left undecided. [[material/source/2026-12-14-sprint-12-planning.md#L137-L143]] Applies to [Cart](page:screen-aurora-shell-cart).

## Next steps

- Take the duplicate order question to the API team by Wednesday, Dec 16. [[material/source/2026-12-14-sprint-12-planning.md#L61-L62]] Applies to [Store API](page:repo-aurora-api).
- Deliver the header fix by Wednesday, Dec 16. [[material/source/2026-12-14-sprint-12-planning.md#L99-L111]] Applies to [On every screen](page:screen-aurora-shell-all).
- Add the browser checkout test to the pipeline along with the header fix. [[material/source/2026-12-14-sprint-12-planning.md#L117-L125]] Applies to [How a change ships](page:how-it-ships).
- Deliver the order fix and item removal by Monday, Dec 21, so there is time to test. [[material/source/2026-12-14-sprint-12-planning.md#L133]] Applies to [Cart](page:screen-aurora-shell-cart).
- Ask Legal about the price change and decide at refinement. [[material/source/2026-12-14-sprint-12-planning.md#L142-L143]] Applies to [Cart](page:screen-aurora-shell-cart).

## How we will know it is done

- With the API down, the message shows up within ten seconds, the items stay in the cart and you can click try again. [[material/source/2026-12-14-sprint-12-planning.md#L127-L128]] Applies to [Cart](page:screen-aurora-shell-cart).
- With the cart down, the store opens, the header shows up without the number and the storefront works. [[material/source/2026-12-14-sprint-12-planning.md#L128-L129]] Applies to [On every screen](page:screen-aurora-shell-all).
- Removing an item updates the total and the counter right away. [[material/source/2026-12-14-sprint-12-planning.md#L131]] Applies to [Cart](page:screen-aurora-shell-cart).
