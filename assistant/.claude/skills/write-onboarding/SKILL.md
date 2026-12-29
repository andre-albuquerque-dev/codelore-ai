---
name: write-onboarding
description: How to write the pages for newcomers, the product overview and the machine setup. Use when a CodeLore writing order points to this skill.
---

# Pages for newcomers

The reader is on their first day. They do not know the names, do not know what matters and feel awkward asking twice. These pages take away the fear of starting. Write in plain US English, with sentences of at most 35 words.

## Overview

A manager reads this page too. It cannot require knowing how to code.

1. **Opening**: what the product is and who uses it, in two or three sentences.
2. **The map**, preceded by one sentence that teaches how to read it: who puts the page together, who delivers each piece, who keeps the data.
3. **`## What each part does`**: before the table, walk one person through the product (sign in, choose, buy), saying which part handles each moment. That is how the names stick.
4. **`## What is different here`**: what surprises someone coming from a single-repository system. Each part ships on its own, they meet in the browser, one can break another's screen. Give a real example from this product, with the citation.
5. **`## Where to start`**: the paths by role, as in the current version.

## Run it locally

Here order is everything. The reader will follow it line by line.

1. **Opening**: what they will have at the end, and that they do not need to start everything.
2. The blocks, in the order they are used: screens, tools, variables, commands.
3. Before each block, one sentence saying what to do with it. After it, how to tell it worked: the address that opens, the message that shows in the terminal. Say it only if the order shows it.
4. **`## Where people get stuck`**: each item is a symptom ("The port is already in use"), the cause and the way out. Rewrite the problems from the analysis from the point of view of whoever is stuck.

## Setup of one repository

The order says `setup-...` in the page. The reader has this repository cloned and wants its screen open, without cloning the others.

1. **Opening**: what opens at the end, and the shortest way there. If the code shows how to use a test environment, that is the way to recommend.
2. **`## Run it alone, with a test environment`**: for each place in the block, what to change and what changes with it. If the code does not say the address, tell the reader to ask the team. Never guess one.
3. The other blocks, in the order they are used, and **`## Where people get stuck`** as above.

## Care

- One step per item. The command comes from the block, never from the text.
- If an old document teaches something that no longer works, warn the reader: whoever searches will find that document.
