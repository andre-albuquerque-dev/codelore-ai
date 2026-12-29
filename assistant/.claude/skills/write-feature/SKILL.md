---
name: write-feature
description: How to write the page of a screen or feature of the product, for developers and testers. Use when a CodeLore writing order points to this skill.
---

# Page of a screen

The reader wants three things: what the user can do here, which rules apply and how to test it. Name the page as the team would in conversation ("Cart", "Product page"), never by its address. Write in plain US English, with sentences of at most 35 words.

## Section order

1. **Opening**, with no heading: what the user does on this screen, where they come from and where they go. Two to four sentences.
2. **`## What happens`**: the sequence as the user sees it. What shows on open, what each action does, what changes afterward. Include the states the code handles: loading, empty, error.
3. **`## Rules`**: a list where each item is a rule with a condition and a result ("Above X, shipping is free"). Look for limits, calculations, validations, deadlines, permissions and what gets stored. If there is no rule, do not create the section.
4. **`## The path inside`**: two to four sentences that prepare the reader for the `{{journey ...}}` block. Say which step is the most delicate.
5. **`## Contracts along the way`**: which connection to another repository deserves care before changing something.
6. **`## What to test`**: a table with the columns "Do this" and "What happens today". Take the cases from the rules: the main path, each limit just below, at and above, the empty list, the page reloaded halfway. Include a case only if the code shows its result or the lab saw it on this screen. Cite the proof in the second column. When what shows up is a product bug, start the cell with "Defect:", so nobody takes it for correct behavior.
7. The other sections of the current version, with their blocks: elements for tests, defects to simulate, things to watch. In "How to find the elements in a test", say after the list that anything not in it has no test id. Name the most important notice or button left out and how to find it (by text or by role). In "Defects to simulate", highlight the worst result the lab saw and what the user notices. Each result says at which address it was seen: if it was on another screen, say so.

## When the page is a feature, not a screen

The order says `feature-...` in the page, and the current version starts with the repositories that work on it. The reader wants the whole picture, whatever the repository.

1. **Opening**: what the feature lets the user do, and which repository does which part. A manager reads this.
2. **`## How it works`**: the path of a request, from the screen to the data, naming each repository it crosses.
3. **`## Agreed and not in the code yet`**: what a planning or refinement decided about it, with the date. If the code already does it, leave it out. Without meetings, do not create the section.
4. The blocks of the current version, each with a sentence that says what to notice.

If the name turns out to join two unrelated things, say so in the opening.

## What sets a good page apart from an ordinary one

- The rule nobody finds by looking at the screen: the rounding, the hidden limit, the data that survives sign-out.
- Odd behavior stated clearly: "Today, if the order fails, the button stays on 'Placing order…' and nothing warns the user".
- No sentence that would be true of any system.
