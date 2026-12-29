# CodeLore

The documentation of all the repositories of a product in one place, with proof in the code.

CodeLore reads the repositories, the loose documents and the meeting transcripts, finds how the parts connect, writes the pages with a team of AI agents and delivers a portal in a single HTML file. It works with a single repository, a monorepo or a product spread over many, in [several languages](#what-it-does-not-do). It helps most when the product is split into microfrontends or services, where each team knows its part and nobody sees the whole.

| Who                  | Question                                                                          | Where in the portal    |
| -------------------- | --------------------------------------------------------------------------------- | ---------------------- |
| Just joined          | What do I need to install and start to open this screen?                          | Start here             |
| Looks for a feature  | Which repositories, screens, tests and meetings are about it?                     | Features               |
| Back from a break    | What is new in the code, and what was agreed?                                     | What changed           |
| New in a repository  | What does it do, how do I run it alone and how do I test it?                      | Repositories           |
| About to change code | Who breaks if I touch this module, route or event?                                | Map and Contracts      |
| About to test        | What do I test first, and how do I cause the defect without taking anything down? | Lab                    |
| Missed the meeting   | What was decided, by when, and what part of the product does it change?           | Meetings and documents |
| Leads the team       | What is documented, what depends on one person and what is out of date?           | Dashboard              |

## Start

You need Git and Node 22.18 or newer.

```bash
git clone https://github.com/andre-albuquerque-dev/codelore-ai.git codelore
cd codelore
npm ci
npm start
```

CodeLore opens in the browser. Paste the addresses of the repositories, one per line, and click **Read the repositories**. It downloads them, finds how they connect and builds the documentation.

To try it with a real public product, use these six repositories of a microfrontend example:

```text
https://github.com/react-microfrontends/root-config
https://github.com/react-microfrontends/navbar
https://github.com/react-microfrontends/people
https://github.com/react-microfrontends/planets
https://github.com/react-microfrontends/api
https://github.com/react-microfrontends/styleguide
```

- **Any Git server.** GitHub, GitHub Enterprise, GitLab, Bitbucket and Azure DevOps, by `https://` or `git@`. A folder on your machine also works.
- **Private repositories** use the Git sign-in your machine already has. If `git clone` works in your terminal, it works here. Never put a token in the address: CodeLore refuses it.
- **Large repositories work.** Two public ones with 1.5 GB and 1.9 GB of history downloaded in 1.5 minutes. The larger one then took another 1.5 minutes and 3 GB of memory to read.
- **Only your machine reaches the screen.** The downloaded code and the documentation stay in `workspace/`, which git ignores.
- **Your repositories are never changed.** CodeLore reads the last commit of the main branch and runs nothing from it.

## What you get

- **Features by name.** The address of a screen, the API it calls, the module, the event and the folder of the same feature share a word. CodeLore joins them across the repositories, in one page per feature. When the team uses another name, [say it](docs/configuration.md#features).
- **Three guides for each repository.** Onboarding, setup and tests. The setup says how to run that repository alone, taking the rest from a test environment, when the code shows it. When it does not, the question goes to the list of what only a person can answer.
- **What changed.** The commits of the 90 days up to the newest one, by feature, with new, changed and fixed apart, next to what the meetings agreed.

## From the terminal

For a documentation folder you will share with the team, or to run it in a pipeline:

```bash
npm link                           # once, to get the codelore command
mkdir ../documentation && cd ../documentation
codelore connect https://github.com/my-team/shell https://github.com/my-team/cart --name "Product name"
codelore build                     # portal/index.html
```

`codelore connect` with no address brings the new commits of them all. If you already have the repositories cloned, use `codelore init ../repositories-folder` in its place. If your machine does not allow `npm link`, replace `codelore` with `node ../codelore/src/cli.ts`.

The portal already comes out with the map, the contracts, the machine setup and the defects to simulate. The text that explains each part comes later. The next steps fill in what the code does not say:

1. **Name things.** Area, team and title of each repository, in [`codelore.yml`](docs/configuration.md).
2. **Bring in what is scattered.** `codelore add <file or folder>` takes loose documents and [meeting transcripts](#meetings-and-documents).
3. **Write the pages.** Open the folder in your AI assistant and ask it to document the product. It follows the orders that `codelore write` prepares.
4. **Cause the defects.** `codelore lab --url <test environment>` opens the product in Chrome or Edge, causes each failure and notes what the user would see. If it asks for sign-in, add `--login`.
5. **Keep it current.** `codelore check` compares the documentation with the code and points out what is out of date. There are [ready-made workflows](templates/README.md) to run this every week.

## Meetings and documents

After a planning or a refinement, download the transcript from Teams and choose it on the screen of `npm start`, under **Meetings and documents**. The meeting can be in English or in Portuguese. The documentation is always written in English.

From the terminal:

```bash
codelore add "Sprint 12 planning.docx"
codelore write
```

The meeting becomes a page with what was decided, what is still open, the next steps and the acceptance criteria. Each item points to the page it affects, and that page is rewritten with what was agreed. Click the number next to a sentence to read what was said.

| What you have                                    | Formats                                                       |
| ------------------------------------------------ | ------------------------------------------------------------- |
| Transcript from Teams or another tool            | `.vtt`, `.docx`, `.srt`, or the text pasted into a `.txt`     |
| Minutes or meeting summary, by a person or by AI | `.docx`, `.pdf`, `.md`, `.txt`                                |
| Team documents                                   | Word, PDF, PowerPoint, Excel, `.csv`, HTML, Markdown and text |
| Confluence page                                  | The Word export of the page itself                            |

- **A meeting proves what was agreed, not what the product does.** The text says "the team decided", with the date. When the code and a document disagree, the code wins, and the page reports the difference.
- **A loose document goes to the right pages.** An agent suggests the destination of each one in `destinations.yml`, which you can correct.
- **New material does not go unnoticed.** The page says something arrived that it does not reflect yet, until it is rewritten or approved.
- **Names are left out.** Whoever spoke becomes "Person 1". Emails, phone numbers, CPF numbers (Brazilian tax IDs) and passwords with a known format are removed before the file is saved. The original is not copied.

## Where to publish

| Target                       | Command                      | Note                                                         |
| ---------------------------- | ---------------------------- | ------------------------------------------------------------ |
| New documentation repository | `codelore build`             | One HTML file. Opens with a double click or on GitHub Pages. |
| Each project's GitHub        | `codelore export markdown`   | Markdown pages, with the maps in Mermaid.                    |
| Confluence                   | `codelore export confluence` | Shows what it would do. Only sends with `--publish`.         |
| Automated tests              | `codelore export playwright` | One test for each lab defect.                                |
| AI assistant                 | `codelore mcp`               | The assistant looks up the documentation while you code.     |

Before publishing, read [who will be able to read it](templates/README.md#before-you-publish-who-will-be-able-to-read-it): the portal shows code excerpts and weak spots of the product.

## How it works

```mermaid
flowchart LR
  R[Repositories] --> L[Reader] --> C[Cartographer]
  D[Meetings and<br>documents] --> A[Archivist] --> E
  C --> E[Writer]
  C --> B[Lab]
  B --> E
  E --> J[Judge] --> V[Verifier]
  V -- missing proof --> E
  V --> P[Portal, Markdown,<br>Confluence, MCP]
  P --> G[Guardian]
  G -- the code changed --> E
```

What the product **does** comes from the code. The **why** comes from the agents, always with a citation. **People** have the last word.

| Role         | Who does it | What it does                                                                                                               |
| ------------ | ----------- | -------------------------------------------------------------------------------------------------------------------------- |
| Code reader  | Code        | Extracts commands, ports, variables, routes, modules, calls, events and storage, with file and line.                       |
| Cartographer | Code        | Connects the repositories into contracts and builds the path of each screen.                                               |
| Archivist    | AI agent    | Says which pages each loose document belongs to.                                                                           |
| Writer       | AI agent    | Writes one page at a time, with seven skills: repository, screen, architecture, tests, onboarding, operations and meeting. |
| Judge        | Code        | Rejects a sentence without a citation, a citation that does not exist and a number that is not in the proof.               |
| Verifier     | AI agent    | In a fresh context, checks that each sentence is supported by the proof. Does not see who wrote it or why.                 |
| Lab          | Code        | Causes the defects in a browser and records whether the screen survived, warned or broke.                                  |
| Exam reader  | AI agent    | Answers the team's questions using only the documentation. Measures whether it is useful.                                  |
| Guardian     | Code        | Keeps the fingerprint of each proof and flags the page whose code changed.                                                 |

Search uses words and the contract graph, with no vector database: every answer points to the file and line it came from.

## AI and data

- Reading, building, checking and exporting use no AI and no network. The network is used only to download the repositories you list and to send to Confluence, when you ask for it.
- With `write` and `exam`, excerpts of code, documents and meetings go to the model you chose. It can be the assistant your company already approved or a model on your machine. See [the options](docs/configuration.md#ai).
- Passwords, tokens and keys found in the code are hidden before any use. The search goes by format and name, so a password with nothing to identify it can slip through, as in a text that only says `admin / abc123`. `.env` files are not read, only the example ones.
- The clean transcript stays in `material/`, which goes into git, and the portal shows the quoted lines. A name that only comes up mid-conversation, without that person speaking, stays in the text. Tell the participants, follow your company's rule on recordings and read the file before pushing.
- From Git history come numbers, such as how many people know each repository, and the title of recent commits. Names and emails of commit authors do not go in, and the ones written in a title as `@name` or as an email are removed.
- Text from repositories, documents and meetings goes into the orders marked as data. A comment that tries to give the agent instructions is not an instruction.

## What it does not do

- It reads JavaScript and TypeScript in depth: Module Federation, Native Federation, single-spa, import maps, React, Angular, Vue, Express, Fastify, NestJS, Next.js and OpenAPI. In Java, Kotlin, Python, Ruby, C#, Go and PHP it reads routes, calls to other services, variables, ports, dependencies, tests and commands, for Spring, FastAPI, Flask, Django, Rails, ASP.NET, Laravel and the usual Go routers. A route registered in a way it does not know is left out, and routes that a framework creates on its own, such as those of a Django REST router, are not listed.
- It does not guess names built at run time or what an internal library hides. Those connections are left out. When the names on both sides are similar but not equal, the connection shows as "to be confirmed".
- A checked page agrees with the code. If the code does the wrong thing, only a person knows: that is why `codelore approve` exists.
- It does not record or transcribe meetings: it starts from the text Teams or another tool generated. It also does not track whether what was agreed got delivered.
- It does not read images. A scanned PDF is rejected, and `add` warns when a document has figures that were left out.
- Reading was tested with files built for the purpose, not with a real export from Teams, Word or Excel.
- It notices that a page is out of date through the proof it cites. In text a person wrote, a sentence without a citation is not tracked.
- The lab causes the failure in the browser, on one screen per defect. It does not take servers down or measure load. Between modules, it only simulates events sent through `window`, not those of a custom event library.
- It writes only in English.
- Sending to Confluence was tested against a fake server, not a real instance.

## Development

```bash
npm test             # tests
npm run check        # format, types and tests
```

The code is in `src/` (reading, contracts, agents, lab and export), `portal/` (the interface) and `assistant/` (agents and skills copied to the documentation folder). The data model they all share is [`src/model.ts`](src/model.ts).

## License

[MIT](LICENSE).
