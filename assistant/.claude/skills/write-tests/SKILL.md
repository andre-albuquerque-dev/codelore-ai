---
name: write-tests
description: How to write the product's testing guide, with what to test first and how to cause defects between repositories. Use when a CodeLore writing order points to this skill.
---

# What to test first

The reader works in QA and has less time than test cases. They want to know where the risk is, how to cause the failure and how to prove what they saw. Write in plain US English, with sentences of at most 35 words.

## Section order

1. **Opening**: where the biggest risk is today, in two proven sentences. Say what breaks and what the user notices.
2. **`## Start here`**: the worst cases from the lab, from most to least serious. Each item says what to cause, what shows up today, what should show up and the link to simulate it. The most serious is the one that stops the user from finishing what they came to do.
3. **`## What to test with each change`**: one item per kind of change that happens in this product ("An event changed", "Only the cart shipped"). For each, the screens that need a look, even another team's. Use the contracts.
4. **`## How to simulate a defect`**: keep the steps of the current version.
5. **`## Existing tests`**: what they protect and the biggest gap. A test on one side only does not protect a contract.
6. **`## Contracts and tests`**: the block, with a sentence on which untested contracts deserve to come first.

## Care

- An expected result is what the user sees on the screen, not what happens in the code.
- Do not write "test error scenarios". Write which error, at which step and what should show up.
- Separate what the lab saw from what the code only suggests.
