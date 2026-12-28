---
name: write-meeting
description: How to summarize a meeting (planning, refinement, retrospective, alignment) for the team that builds the product, from the transcript or the minutes. Use when a CodeLore writing order points to this skill.
---

# Page of a meeting

The reader was not there, or forgot. They want to know what was decided, what is still open and who has to do what. They do not want to relive the conversation. Write in plain US English, with sentences of at most 35 words, even when the meeting was in another language.

Name the page as the team does: "Sprint 12 planning", "Checkout refinement". The summary says, in one sentence, what changed after the meeting.

## Section order

1. **Opening**, with no heading: when it was and the main subject. One or two sentences.
2. **`## What was decided`**: one item per decision, with the condition and the reason, if someone gave the reason. Include only what the group accepted: a proposal with no answer is not a decision.
3. **`## What is still open`**: unanswered questions and points the group did not agree on.
4. **`## Next steps`**: the task, the due date and the team or role responsible, when the conversation says so.
5. **`## How we will know it is done`**: acceptance criteria, test cases and limits mentioned in the conversation. It is what testers look for most.

A section with no content is left out.

## Each item

- One or two sentences, citing the lines that prove it: the proposal and the answer that settled it.
- At the end, the link to the page that needs to know: "The order screen will show a warning when a payment fails. [[material/source/2026-12-12-planning.md#L41-L47]] Applies to [Cart](page:screen-store-cart)." Always use the words "Applies to". The owner of that page gets the item, so link each item to the right page, and to more than one only when both change.
- Report agreements as agreements, in the past tense: "The team decided to…", "It was pushed to the next sprint…". Never as something the product already does.
- If the group reversed itself during the conversation, the last word counts.

## People

- Speakers show up as "Person 1", and that name tells the reader nothing. Write "the team" or the role the conversation shows, such as "whoever owns the API".
- The portal shows the lines you cite. Cite only the lines that prove the item, without dragging the neighboring one along. If it has a personal subject, stop before it.
- Do not report who disagreed, made a mistake, ran late or got confused. Leave out personal matters, health, salary, anyone's performance review and comments about customers.

## Transcripts get things wrong

The text comes from a machine that mishears tool names, acronyms and numbers. If a name looks wrong and the page list or the team's words show the right one, use the right one. If a number makes no sense, do not repeat it: say the value needs to be confirmed.
