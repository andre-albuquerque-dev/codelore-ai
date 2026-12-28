# Templates for the documentation repository

Copy the ones you will use. Nothing here publishes on its own until you copy it, adjust it and push it.

| File               | Copy to              | What it does                                                                                  |
| ------------------ | -------------------- | --------------------------------------------------------------------------------------------- |
| `github-pages.yml` | `.github/workflows/` | Reads the repositories, builds the portal and publishes it to GitHub Pages.                   |
| `check.yml`        | `.github/workflows/` | Every Monday (or on demand) checks the documentation and opens an issue if it is out of date. |

In both workflows, change the items marked `ADJUST`. Actions are pinned to the commit SHA, with the version in the comment: when you update, change both together.

## Before you publish: who will be able to read it

The portal shows code excerpts, lines from meetings, service names and weak spots of the product. Check who can see the site before the first push.

- **GitHub Enterprise Cloud:** the site of a private or internal repository can be private. Only people with read access to the repository see it. Choose it in Settings > Pages > Visibility, because the default may be public.
- **GitHub Enterprise Server:** there is no per-repository control. Who can reach the site depends on how the instance is set up (private mode and public pages). Ask your administrator.
- **Other plans:** the Pages site is public, even if the repository is private. Do not publish documentation of a closed product there.

On Enterprise Server the action versions are different: the ones in these templates are not accepted. GitHub's documentation uses `upload-pages-artifact@v2` and `deploy-pages@v3` (confirm the version of your instance and pin by SHA).

## Private repositories

`github-pages.yml` uses no secrets, so it can only read public repositories. For private repositories there are two options:

1. Run `codelore build` on your machine, push the `portal/` folder with the documentation (remove `portal/` from `.gitignore`) and delete from the workflow the steps that download CodeLore and the repositories and build the portal.
2. Use a read-only token, as explained at the top of `check.yml`.

## AI assistant (MCP)

`codelore init` already creates `.mcp.json` (Claude Code and GitHub Copilot CLI) and `.vscode/mcp.json` (VS Code), so whoever opens the documentation folder can ask the assistant. The server runs on your machine and reads what the last `codelore scan` produced. It only writes to `.codelore/gaps.jsonl`, with the questions the documentation did not answer.

The saved path assumes everyone clones CodeLore in the same place relative to the documentation. If not, adjust it. Your company may require MCP servers to be approved before use.

## Markdown

`codelore export markdown` writes the pages to `out/markdown`, ready for a repository or a wiki. If someone edits a file there, the next export stops and says which one, so the edit is not lost. A page that no longer exists leaves the folder.

## Confluence

No workflow is needed. `codelore export confluence` writes the pages to a folder and, if the credentials are set, checks Confluence and says what it would create or update. It only sends with `--publish`. Credentials come only from environment variables: `CONFLUENCE_URL`, `CONFLUENCE_SPACE`, `CONFLUENCE_TOKEN`, `CONFLUENCE_PARENT` (optional) and `CONFLUENCE_USER` (email, only on Confluence Cloud; leave it unset on Data Center).

- CodeLore never deletes pages. A page that no longer exists in the documentation stays in Confluence until someone removes it.
- If someone edits a page in Confluence, CodeLore does not overwrite it and tells you. To give the page back to it, move the change into the documentation and save the page with the version comment `codelore can update`.
- Diagrams show up as tables.
