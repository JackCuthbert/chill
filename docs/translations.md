# Translations

Only Sitting ships in English, Italian and Japanese. Anyone can fix a translation or add a language through a GitHub pull request.

## How text gets on screen

- All text shown to the user comes from `src/locales/<code>.json` through i18next and react-i18next. Neither is tied to a framework. Never type text straight into a component.
- Components call `useTranslation()`. Code outside components, such as `model.ts` and `store.ts`, calls `i18n.t` from `src/i18n.ts`.
- Keys are typed from `en.json` in `src/i18next.d.ts`, so an unknown key fails the type check.
- Values go in `{{ }}`, such as `{{n}} min`. Text with links uses `Trans` with named tags, such as `<site>` and `<title>`. Do not name a tag after an HTML element that has no content, such as `link`: react-i18next then drops its text.
- Plural keys end in `_one`, `_many` or `_other`, as each language needs: Italian uses all three, Japanese only `_other`.
- Dates and times use the current language.
- Bell names, starter preset names and backup import errors are translated. Starter presets get their names when the app first runs, so presets a user already has keep their names.
- `index.html` and the README stay in English.

## Language files

- Each file in `src/locales` is a language, named by its code. `import.meta.glob` bundles every file, so a new file is a new language: the app and the menu find it on their own.
- Each file has a `language` key holding the language's own name, such as `日本語`. The menu shows that name.
- Add every new key to every file. `src/i18n.test.ts` fails when a file lacks a key that `en.json` has, or has one that `en.json` lacks.
- A key missing at run time shows in English.
- `src/locales/README.md` tells contributors how to fix a file or add a language.

## Choosing a language

- On a first visit the app uses the first entry in `navigator.languages` that has a file, matched on the whole tag and then on its base language: `ja-JP` gives `ja`. With no match it uses English.
- The language menu sits at the top right of the header on every page and hides with the header during a session. It lists each language by its own name, with the current one checked. On a phone it shows only its icon, beside the pages.
- The Language section on the Settings page lists the same languages as cards. Its note says languages other than English are translated by AI and links to Help translate for the current language.
- Picking a language saves it as `language` in the `chill` data. Until the user picks one, `language` is `'system'` and the app follows the browser.
- `App` applies the language and sets `<html lang>` in a layout effect, the same way it applies the theme.
- Help translate, at the bottom of the menu, opens GitHub's editor on the current language's file. Saving there forks the repository and opens a pull request. In English it opens `src/locales` instead, because editing `en.json` changes the source text.
