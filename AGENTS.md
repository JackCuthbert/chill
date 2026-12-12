# Agent instructions

Only Sitting is a meditation timer that runs in the browser. It has no server: all data lives in browser storage.

## Docs

`docs/` describes the app as it is now. It is a living document: when a change alters what the app does or how it works, update the matching doc in the same change. Read the doc for the area you are working on before you change it.

| Doc                                            | What it covers                                                                                                                                       |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`docs/features.md`](docs/features.md)         | What each page and feature does, and where data is kept                                                                                              |
| [`docs/translations.md`](docs/translations.md) | How text is translated, the language files, detection and the language menu                                                                          |
| [`docs/design.md`](docs/design.md)             | Typeface, design tokens, shared components, colour roles, and how the session sheet animates: read it before you add or change anything in the sheet |
| [`docs/icons.md`](docs/icons.md)               | Icons, link previews, meta tags and README screenshots                                                                                               |

## Tasks

Run each task with `mise run <task>`. Run `npm install` first.

| Task           | What it does                                      |
| -------------- | ------------------------------------------------- |
| `dev`          | Run the development server                        |
| `build`        | Type-check and build the app into `dist`          |
| `preview`      | Serve the built app from `dist`                   |
| `icons`        | Render the PNG icons from `public/favicon.svg`    |
| `typecheck`    | Type-check the app and tooling                    |
| `lint`         | Lint the source with oxlint                       |
| `format`       | Format the source with oxfmt                      |
| `format-check` | Check the source formatting                       |
| `test`         | Run the tests with Vitest                         |
| `check`        | Run typecheck, lint, format-check, test and build |

## Checks

Run `mise run check` before you deliver. Format with `mise run format`. Do not use prettier or eslint.

## Deploy

Every pull request runs `.github/workflows/check.yml`, which runs `mise run check`.

Every Monday, `.github/dependabot.yml` opens update pull requests: one for all minor and patch npm updates, one for each major update of React or Vite and their types and plugins, and one for GitHub Actions. Any other major npm update gets its own pull request.

Every push to `main` runs `.github/workflows/pages.yml`: it runs `mise run check`, then publishes `dist` to GitHub Pages. `public/CNAME` sets the domain, `chill.jackcuthbert.dev`. The DNS for that name needs a `CNAME` record pointing at `jackcuthbert.github.io`.

## Repository

- `origin` is GitHub, `git@github.com:JackCuthbert/chill.git`. The repository uses SHA-256 object IDs.
- `forgejo` is the old Forgejo copy. It holds the SHA-1 history and is no longer pushed to.
- `LICENSE` is the MIT License with the Commons Clause: anyone may use, change and share the code, but not sell it. The sounds in `public/sounds` and `public/nature` keep their own licences. The Licence section on the About page states it; keep the two in step.

## Documentation

- Describe the app in `docs/`, and add a row to the table above for each new doc. Docs describe how the app works now, not its history or the reasons for past choices.
- Design specs and implementation plans, such as those under `docs/superpowers`, exist only while a change is planned and built. Delete them before the pull request merges, and record how the app works in `docs/`.
- Keep this file to agent rules: tasks, checks, deploy, repository and docs.
- Keep `README.md` to a screenshot, a short description and a collapsed Screenshots section.
