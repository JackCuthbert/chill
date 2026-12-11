# Agent instructions

Chill is a meditation timer that runs in the browser. It has no server: all data lives in browser storage.

## Features

- **Sit:** a timed session with bells at set times, or a session that plays a YouTube video from the library. The Filter button above the videos finds them by title, channel or rough length.
- **Presets:** saved session settings, in the session sheet. Pick one to use it; rename or delete the one in use.
- **Library:** YouTube videos to play during a session. The title and channel fill in when a video is added; the length fills in the first time it loads.
- **History:** sessions of a minute or more, with daily, weekly and monthly totals.
- **Settings:** the theme, Backup, what the app is with a link to the GitHub repository, who designed it, how it uses data and where the bell sounds come from with their licences. The credits list in `src/pages.tsx` must match `public/sounds/CREDITS.md`.
- **Backup:** the Backup button on the Settings page opens Import and Export. Export writes presets, library and history to one JSON file. Import merges a file: it adds new items and keeps what is already in the browser.

All data lives in `localStorage` under the key `chill`. The bell sounds and their credits are in `public/sounds`.

## Icons and meta tags

- `public/favicon.svg` is the Lucide bell on the light accent green. `public/apple-touch-icon.png` is the same icon as a 180px square.
- `public/og.png` is the 1200 x 630 link preview banner. Its source is `docs/og-banner.html`: open it in a browser and screenshot the `#banner` element.
- `public/og-square.png` is the 600 x 600 square preview for apps that read the Twitter tags, such as Slack and X. Its source is `docs/og-square.html`.
- `index.html` holds the title, description, canonical URL, theme colours and Open Graph tags, all for `https://chill.jackcuthbert.dev/`.

## Design

- The typeface is Cabin, from `@fontsource-variable/cabin`, imported in `src/main.tsx` and set in `src/styles/base.css`. Its lightest weight is 400.
- `src/styles/tokens.css` holds every colour, border, shadow, radius and type size, for light and dark mode. Change the look there. Surfaces are flat: white panels with thin borders on warm grey.
- `src/ui.tsx` holds the shared components: buttons, panels, rows, radio lists and cards, sliders, steppers, switches, inputs, notes and dialogs. `src/styles/components.css` styles them.
- `src/styles/app.css` holds the layout of the pages, the stage and the bell timeline.
- The four Rams colours each have one job: green for actions, selection and finished sessions, blue for paused and informational states, and orange and yellow for the bells. The bells use blue, orange and yellow. These colours mark shapes only; text stays charcoal or off-white.

## Tasks

Run each task with `mise run <task>`. Run `npm install` first.

| Task | What it does |
|---|---|
| `dev` | Run the development server |
| `build` | Type-check and build the app into `dist` |
| `preview` | Serve the built app from `dist` |
| `typecheck` | Type-check the app and tooling |
| `lint` | Lint the source with oxlint |
| `format` | Format the source with oxfmt |
| `format-check` | Check the source formatting |
| `test` | Run the tests with Vitest |
| `check` | Run typecheck, lint, format-check, test and build |

## Checks

Run `mise run check` before you deliver. Format with `mise run format`. Do not use prettier or eslint.

## Deploy

Every pull request runs `.github/workflows/check.yml`, which runs `mise run check`.

Every Monday, `.github/dependabot.yml` opens update pull requests: one for all minor and patch npm updates, one for each major update of React or Vite and their types and plugins, and one for GitHub Actions. Any other major npm update gets its own pull request.

Every push to `main` runs `.github/workflows/pages.yml`: it runs `mise run check`, then publishes `dist` to GitHub Pages. `public/CNAME` sets the domain, `chill.jackcuthbert.dev`. The DNS for that name needs a `CNAME` record pointing at `jackcuthbert.github.io`.

## Repository

- `origin` is GitHub, `git@github.com:JackCuthbert/chill.git`. The repository uses SHA-256 object IDs.
- `forgejo` is the old Forgejo copy. It holds the SHA-1 history and is no longer pushed to.

## Documentation

Keep `README.md` to a screenshot, a short description and a collapsed Screenshots section. The section's images are in `docs/screenshots`, taken at 1440 x 900 at 2x with sample data. Put everything an agent needs in this file. Docs describe what the app does now.
