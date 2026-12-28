---
name: document
description: Writes and updates documentation pages with a team of agents (writer and verifier), using CodeLore's writing orders. Use when asked to "document the product", a screen or a repository, or to "update the documentation" after the code moved on.
---

# Document with the team

CodeLore reads the repositories, builds the orders and decides what goes into the documentation. You coordinate who writes and who checks. You do not write the pages or fix the drafts. Pages are written in plain US English.

If the person hands you a file, such as a meeting transcript, a Word document or a spreadsheet, first run `codelore add "path to the file"`. Show them the text that went into `material/` and what the command warned about, and continue only when they confirm it can go to the AI.

## Step by step

1. Run `codelore write` in the documentation folder, the one with `codelore.yml`. For one part only, pass a piece of its name: `codelore write cart`.
2. The output says, for each page, which agent to call, what it must read and where it must save. Call a new agent for each page. Different pages can run at the same time, up to three at once.
   - **write** and **fix**: agent `writer`. Pass the paths and the name of the skill, which is in `.claude/skills/<skill>/SKILL.md`.
   - **sort**: agent `archivist`. Pass only the paths.
   - **review**: agent `verifier`, always in a fresh context. Pass only the paths: do not say what the page means to say or what the writer answered.
3. Run `codelore write` again with the same arguments. It checks the files and says the next step. Meetings come first: only after they are summarized do they reach the other pages.
4. Repeat until every page is saved or stopped. A stopped page needs a person: show the reason CodeLore gave and move on to the others.
5. At the end, say which pages were saved, which stopped and why. If there were new documents, say where they went, according to `destinations.yml`. Remind the person that someone on the team still has to read and approve each page with `codelore approve <page> --by "Name"`.

If your environment has no subagents, play one role at a time. During review, read only the review order and judge as someone who never saw the text.

## Limits

- Do not edit files in `docs/`. CodeLore saves them, after the checks.
- Do not delete or change `order.md`, `review.md` or `state.json`.
- The repositories are read-only.
