---
name: write-architecture
description: How to explain the connections between repositories to someone who has to change something without breaking another team. Use when a CodeLore writing order points to this skill.
---

# How the parts connect

The reader is about to change something another team uses, or wants to know why a small change broke something far away. The page teaches how to think about the connections, with examples from this product. Write in plain US English, with sentences of at most 35 words.

## Section order

1. **Opening**: how many connections there are, which kind is the most fragile here and why. Use the lab results and the untested contracts.
2. **The map**, with one sentence about what is surprising in it: who holds most dependencies, who has almost none.
3. **One section per kind of connection**, with the `{{contracts kind:...}}` block of each. In each section, in this order:
   - how the connection works, in everyday words, with a real example cited on both sides;
   - what happens when it fails, with what the lab saw;
   - what to agree with the other team before changing it.
4. **`## Libraries that share the same page`**: what is shared, where versions differ and what that causes.

## Care

- Explain the mechanism once and show the concrete case right after. A definition without an example does not stick.
- A connection is an agreement between teams. Say who depends on whom, without assigning blame.
- When the two sides do not match (an event with no listener, a module nobody uses), say what is known and leave the decision to people.

Example sentence: "The cart tells the shell how many items it holds through an event, and nobody answers back."
