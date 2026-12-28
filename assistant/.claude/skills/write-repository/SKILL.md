---
name: write-repository
description: How to write the page of a repository for someone about to change its code for the first time. Use when a CodeLore writing order points to this skill.
---

# Page of a repository

The reader will touch this code today, with nobody from the team around. They want to know what it is for, where each thing lives and what breaks elsewhere if they get it wrong. Write in plain US English, with sentences of at most 35 words.

The title is the name of the product part ("Cart"), not of the repository. The summary answers "what is it for" in one sentence a manager would understand. It shows up in every list in the portal.

## Section order

1. **Opening**, with no heading: what this repository delivers to the product and what the user would lose without it. Then, who depends on it and what it depends on, in one sentence.
2. **`## Where things live`**: three to six items. Each states a task ("Change how the total is calculated") and the place where it is done, citing the lines. Pick by the most likely changes, not by the folder tree.
3. **`## Commands`** and **`## What to configure`**: the blocks of the current version. Comment only on what is not obvious: a default value in the code, a variable nobody documented, a command that depends on another repository.
4. **`## Contracts with other repositories`**: what cannot change on its own. Say who breaks and how: "Changing the event format breaks the counter in the header, and nothing warns you".
5. **`## Before you change it`**: the traps the code proves. Shared state, order that matters, errors nobody handles. If there are none, do not create the section.
6. The other sections of the current version, with their blocks: tests, shipping, owners, documents, things to watch, questions for people.

## Care

- "Where things live" is not a file index. If an item does not help make a change, cut it.
- Under tests, say what is protected and what is not, based on the listed cases.
- When only a person can answer, let the questions block speak. Do not try to guess the answer.
