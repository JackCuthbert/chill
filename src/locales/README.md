# Translations

Each file in this folder is one language, named by its language code: `en.json` is English, `it.json` is Italian and `ja.json` is Japanese. The app finds every file here on its own.

## Fix a translation

Open the file on GitHub and click the pencil icon. Change the text on the right of each `:`, and leave the keys on the left as they are. Click **Commit changes**, and GitHub opens a pull request for you.

Keep anything inside `{{ }}` as it is: the app puts a number or a name there. Keep tags such as `<site>` and `</site>` around the same words.

## Add a language

1. Copy `en.json` to a new file named by the language code, such as `fr.json` or `pt-BR.json`.
2. Set `language` to the language's name in that language, such as `Français`.
3. Translate every key. The checks on the pull request fail if one is missing.
4. Open a pull request.

Keys that end in `_one` and `_other` are plural forms. Write the forms your language uses, as listed in [the i18next plural guide](https://www.i18next.com/translation-function/plurals).
