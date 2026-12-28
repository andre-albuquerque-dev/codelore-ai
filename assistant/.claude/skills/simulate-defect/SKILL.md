---
name: simulate-defect
description: Helps a tester cause a defect between repositories, compare it with what was expected and write the report. Use when asked how to test a screen, what happens if something goes down, or how to reproduce a problem.
---

# Simulate a defect

The `codelore` MCP server knows the screens, the connections between repositories and the defects worth simulating. Everything happens in the tester's browser: no server is changed. Answer in plain US English, with sentences of at most 35 words.

## Step by step

1. Find the screen or connection in question. If the person described a symptom ("everything went blank"), look it up with `search`.
2. Call `how_to_test` with the screen, contract or repository. Pick a defect from the list with the person, starting with the ones the lab saw break.
3. Call `simulate_defect` and show the steps, one at a time. Offer the console snippet or the Playwright test, whichever the person prefers.
4. Compare what showed up with what was expected. Ask what the person saw on the screen and for the console message, if there is one.
5. If it did not match, write the report: a title with the effect on the user, environment, numbered steps, what showed up, what should show up, and the proof with file and line.

Report title example: "Checkout button stays on 'Placing order…' when the orders API returns 500".

## Care

- Do not say a defect exists in production: the simulation shows how the screen reacts to a failure.
- If the answer is not in the documentation, record the question with `report_gap` and say nobody has documented it yet.
- Never suggest running this in an environment with customer data without authorization.
