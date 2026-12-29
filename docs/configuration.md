# Configuration

Everything lives in one folder, the documentation folder, created with `codelore start`, `codelore connect` or `codelore init`. `npm start` uses `workspace/`, inside CodeLore, which git ignores. It can be a new repository or a folder inside an existing one. It just cannot be the root of a repository it describes, because the files of the two would mix.

CodeLore reads the last commit of the copy on your machine and never writes to the product repositories. Anything not committed yet is left out. A folder without git is read in full.

| File               | Who writes it        | What it is for                                                                                     |
| ------------------ | -------------------- | -------------------------------------------------------------------------------------------------- |
| `codelore.yml`     | You                  | Which repositories are included and what the team calls each thing.                                |
| `repos/`           | `codelore connect`   | The repositories downloaded by address. Stays out of git.                                          |
| `docs/`            | Agents and people    | [Saved pages](#pages-in-docs). The others are assembled from the code on the fly.                  |
| `material/`        | `codelore add`       | Meetings and loose documents, already as plain text. A `.md` or `.txt` added by hand works too.    |
| `destinations.yml` | Agent and people     | Which pages each document in `material/` belongs to.                                               |
| `answers.yml`      | People               | Answers to what the code does not say.                                                             |
| `questions.yml`    | People               | Real questions from the team, so `codelore exam` can measure the documentation.                    |
| `lab.json`         | `codelore lab`       | What happened when each defect was caused. Valid until the code of that connection changes.        |
| `exam.json`        | `codelore exam`      | How many questions the documentation answered, before and after. Valid until the questions change. |
| `.codelore/`       | CodeLore             | Working files. Stays out of git.                                                                   |
| `portal/`, `out/`  | `build` and `export` | What was generated for publishing. Stays out of git.                                               |

## `codelore.yml`

Only `name` and `repos` are required.

```yaml
name: My product
summary: Online store split into microfrontends.

repos:
  - path: repos/shell # folder, relative to this file
    url: https://github.com/my-team/shell # where codelore connect downloads it from
    title: Store shell # what the team calls it
    domain: Navigation # product area. Groups the map and the dashboard
    team: Platform # who owns it
  - path: ../cart
    title: Cart
    domain: Purchase
```

### `repos`

| Field      | What it is                                                                                                                                                                                                                                            |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `path`     | Repository folder. In a monorepo, use one item per package.                                                                                                                                                                                           |
| `url`      | Address to download it from. Filled in by `start` and `connect`. Without it, the folder is yours and CodeLore only reads it.                                                                                                                          |
| `id`       | Name used in addresses and citations. Default: the folder name.                                                                                                                                                                                       |
| `title`    | Name people use.                                                                                                                                                                                                                                      |
| `summary`  | What it is for, in one sentence. Counts for more than what the tool infers.                                                                                                                                                                           |
| `role`     | `shell` (shell application), `microfrontend`, `library`, `service` or `other`. Fill it in only if the inference is wrong.                                                                                                                             |
| `domain`   | Product area.                                                                                                                                                                                                                                         |
| `team`     | Team responsible.                                                                                                                                                                                                                                     |
| `provides` | Names other repositories use for this one, when the code does not say. Examples: `orders`, a remote that exists only in the environment, and `/api/v1`, the prefix the gateway adds to the API routes. Also confirms a link marked "to be confirmed". |

### `features`

CodeLore finds features by the names that repeat in the code. Use this when the team calls one something else, or when a name it found needs a sentence.

```yaml
features:
  - name: Checkout
    aliases: [payment, pagamento] # other names, in the code or in the meetings, in any language
    summary: Where the customer pays.
```

A named feature comes before the ones found by CodeLore, and takes every place with one of its names. One mention is enough to link a meeting to it.

### `glossary`

The team's words. They go into the glossary page and search: whoever searches for the nickname finds the name in the code.

```yaml
glossary:
  - term: Storefront
    meaning: Product list on the home page.
    aliases: [showcase, home]
```

### `lab`

Used by `codelore lab`, which opens the product in a browser and causes the defects. Needs Chrome or Edge installed.

```yaml
lab:
  url: http://localhost:3000 # test environment, never production. May have a folder (/store) or # (/store/#)
  examples:
    id: p1 # opens /product/:id as /product/p1
  remotes:
    cart: https://cart.staging.example.com # where each remote is, if the code does not say
  paths: # how to reach the point that fails, by contract name
    POST /api/orders: [open /product/p1, click add-p1, click nav-cart, click checkout]
    GET /api/account: [open /, type email test@example.com, click sign-in, open /account]
    store.cart: [open /product/p1, click add-p1] # for browser storage, a path that writes it
```

The steps are `open <address>`, `click <target>` and `type <data-testid> <text>`. The `click` target is a `data-testid` or the text of a button or link. Do not put passwords here: the file goes into git.

**Product with sign-in.** Run `codelore lab --login`. A window opens, you sign in and press Enter in the terminal. The session stays in memory only and ends with the lab.

**What gets caused.** The defect happens in the browser the lab opens. No server is changed, but the steps are real: placing an order in the test environment creates an order there.

**What gets compared.** Each screen is visited twice without the defect and once with it. What already changes on its own between the first two, such as a clock, does not count. The possible results:

| Result      | What it means                                                                                          |
| ----------- | ------------------------------------------------------------------------------------------------------ |
| Survived    | The screen kept working as it should.                                                                  |
| Warned      | It lost a part and explained what happened.                                                            |
| Broke       | It went blank, lost something or showed a wrong value, with no warning.                                |
| Not reached | The defect was not caused, and the reason is shown. An earlier result for the same defect still holds. |

**What gets stored.** Screen lines with a warning or an error, and browser errors. Text that disappears from the screen is not stored, only how many lines disappeared. Emails, long numbers, credentials and address parameters are replaced with placeholders. A name inside a warning can still show up: use test data.

### `ai`

Without this section, CodeLore prepares the work orders and the assistant you already use does the writing. With it, `codelore write` and `codelore exam` run on their own.

```yaml
ai:
  runtime: none
```

| `runtime` | Who writes                                                                          | What to fill in                                                                            |
| --------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `none`    | The assistant open in the documentation folder, with the `document` skill.          | Nothing.                                                                                   |
| `claude`  | Claude Code installed on the machine, on your subscription.                         | `model`, if you want another one.                                                          |
| `openai`  | A server compatible with the OpenAI API: your company's or a local model.           | `baseUrl` (https, except on your machine) and `model`. The key goes in `CODELORE_API_KEY`. |
| `command` | Any program that reads the order on standard input and writes the answer on output. | `command`, with the program and its arguments.                                             |

Orders carry excerpts of code, documents and meetings to the chosen model. Use only one your company has already approved.

With `claude`, CodeLore ignores API keys in the environment and stops if the usage would be billed separately.

## Pages in `docs/`

The file name is the page id. `codelore edit <page>` copies a page assembled from the code here so you can edit it. A file with a new name becomes a new page:

```markdown
---
title: Team decisions
summary: What was decided and why.
section: architecture # or start, capabilities, features, repos, tests, operation
---

The cart is kept in the browser. [[cart/source/src/store/cartStore.ts#L5-L9]]
```

- **Whoever edits becomes the author.** After an edit, the AI no longer writes over the page. It only warns when the code changes.
- **Approving is confirming.** `codelore approve <page> --by "Name"` records who read it and notes how each cited proof looks today. A later edit asks for another approval.
- **Only what is cited is tracked.** In text a person wrote, CodeLore cannot tell when a sentence without `[[...]]` stopped being true.

## `destinations.yml`

Says which pages receive each document. `codelore write` asks an agent for a suggestion and saves it here. Correct it freely: what is already in the file is not replaced. An empty list leaves the document in search only.

```yaml
access-guide.md: [run-locally, how-it-ships]
```

Meetings do not go here. The meeting summary links each decision to its page.

## `answers.yml`

The portal lists what nobody answered and builds the snippet to copy.

```yaml
cart:purpose:
  answer: Keeps the selected items and sends the order.
  by: Ana Prado
  at: 2026-12-25
```

## `questions.yml`

Write the questions before looking at the documentation, ideally with someone who just joined.

```yaml
- question: Which port does the API answer on and how do I change it?
  must: ['4000', 'PORT'] # what a right answer has to mention
- question: Does the start:all script still work?
  must: ['no|not|remov*'] # `|` separates accepted forms and `*` accepts any ending
```

`codelore exam` asks the same questions twice: with only the documents that already existed and with the whole documentation. The code grades it, looking for the `must` words in each answer. It does not understand negation: pick words only a right answer would have.

## Environment variables

| Variable            | Used by                       | What it is                                             |
| ------------------- | ----------------------------- | ------------------------------------------------------ |
| `CODELORE_API_KEY`  | `ai.runtime: openai`          | Server key.                                            |
| `CONFLUENCE_URL`    | `export confluence`           | Confluence address.                                    |
| `CONFLUENCE_SPACE`  | `export confluence`           | Space key.                                             |
| `CONFLUENCE_TOKEN`  | `export confluence --publish` | Token of whoever publishes.                            |
| `CONFLUENCE_USER`   | `export confluence --publish` | Email, only on Confluence Cloud. Unset on Data Center. |
| `CONFLUENCE_PARENT` | `export confluence`           | Page that receives the others. Optional.               |

Credentials come only from the environment. CodeLore does not accept passwords in files and hides the ones it finds in the code it reads. From `CODEOWNERS` emails, it keeps only the domain.
