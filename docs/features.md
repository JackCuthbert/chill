# Features

- **Sit:** a timed session with bells at set times, or a session that plays a YouTube video from the library. The Filter button above the videos finds them by title, channel or rough length.
- **Presets:** saved session settings, in the session sheet. Pick one to use it; rename or delete the one in use.
- **Library:** YouTube videos to play during a session. The title and channel fill in when a video is added; the length fills in the first time it loads.
- **History:** sessions of a minute or more, with daily, weekly and monthly totals.
- **Settings:** the theme, Backup, what the app is with a link to the GitHub repository, who designed it, how it uses data, its licence and why it may not be sold, and where the bell sounds come from with their licences. The credits list in `src/pages.tsx` must match `public/sounds/CREDITS.md`.
- **Languages:** English, Italian and Japanese. The app starts in the first browser language that has a file, else English. The menu at the top right of the header picks another, and the app keeps that choice. Help translate in that menu links to GitHub. See [translations](translations.md).
- **Backup:** the Backup button on the Settings page opens Import and Export. Export writes presets, library and history to one JSON file. Import merges a file: it adds new items and keeps what is already in the browser.

## Data

All data lives in `localStorage` under the key `chill`. The bell sounds and their credits are in `public/sounds`.
