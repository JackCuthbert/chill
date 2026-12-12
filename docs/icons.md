# Icons and meta tags

- `public/favicon.svg` is the Lucide bell on the light accent green. `public/apple-touch-icon.png` (180px) and `public/icon-512.png` (512px) are the same icon as full squares, with no rounded corners. `mise run icons` renders both from `public/favicon.svg` with `icons.ts`; run it after you change the SVG. `src/main.tsx` sets `icon-512.png` as the Media Session artwork, which the iPhone shows on its Now Playing screen while audio plays.
- `public/og.png` is the 1200 x 630 link preview banner. Its source is `docs/og-banner.html`: open it in a browser and screenshot the `#banner` element.
- `docs/og-github.png` is the 1280 x 640 social preview for the GitHub repository, uploaded in its settings. Its source is `docs/og-github.html`.
- `public/og-square.png` is the 600 x 600 square preview for apps that read the Twitter tags, such as Slack and X. Its source is `docs/og-square.html`.
- `index.html` holds the title, description, canonical URL, theme colours and Open Graph tags, all for `https://onlysitting.app/`. Its `#root` element holds a short description of the app for crawlers that do not run JavaScript. An inline script in the head adds a `js` class to `<html>`, which hides that text so it does not flash before React replaces it.
- `public/robots.txt` allows every crawler and points at `public/sitemap.xml`, which lists the one page. The app's views are hash routes, so they are not separate pages.
- `README.md` holds a screenshot, a short description and a collapsed Screenshots section. The section's images are in `docs/screenshots`, taken at 1440 x 900 at 2x with sample data.
