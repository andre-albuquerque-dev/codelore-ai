---
name: write-operations
description: How to write the operations pages, the troubleshooting guide by symptom and the path of a change to production. Use when a CodeLore writing order points to this skill.
---

# Operations pages

The reader has a problem in front of them or is about to ship. They will not read from start to finish: they will look for the line that describes their situation. Write in plain US English, with sentences of at most 35 words.

## When something fails

1. **Opening**: how to use the page. One or two sentences.
2. **One section per symptom**, with a heading written as someone would say it in chat: "The whole page went blank", "The button is stuck on 'Placing order…'". In each section:
   - the most likely cause first, and what sets it apart from the others;
   - how to confirm it in under a minute: what to look at on the screen, in the console or on the network tab, and the link to simulate it;
   - which repository the fix happens in.
3. **`## Who to call`**: the block with the repositories.

Put different causes under the same symptom. Whoever has the problem does not know the cause yet.

## How a change ships

1. **Opening**: what happens between approving a change and it reaching users.
2. **The `{{pipelines}}` block**, with a sentence on what is automatic and what is not. If a repository has no pipeline, say the code does not show how it ships.
3. **`## Before you release`**: a short list of checks, each tied to a real risk of this product.
4. **`## If it goes wrong`**: only if the order shows how to roll back. If it does not, say we did not find that information.

## Care

- Never suggest a command that deletes or changes data.
- Say "probably" only when the lab or the code points to the cause. Otherwise, list it as a possibility.
