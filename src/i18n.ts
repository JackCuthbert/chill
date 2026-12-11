import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

// Every file in src/locales is a language, named by its file name.
const files = import.meta.glob<{ default: Record<string, unknown> }>(
  './locales/*.json',
  { eager: true },
)
const resources = Object.fromEntries(
  Object.entries(files).map(([path, file]) => [
    path.replace(/^.*\/(.+)\.json$/, '$1'),
    { translation: file.default },
  ]),
)

export const LANGUAGES = Object.keys(resources)

// The first language the browser asks for that has a file, matched on the
// whole tag and then on its base language: ja-JP matches ja.
export function detect(preferred: readonly string[]): string {
  for (const tag of preferred) {
    const lower = tag.toLowerCase()
    const match =
      LANGUAGES.find((l) => l.toLowerCase() === lower) ??
      LANGUAGES.find((l) => l.toLowerCase() === lower.split('-')[0])
    if (match) return match
  }
  return 'en'
}

export const resolveLanguage = (language: string) =>
  language === 'system' ? detect(navigator.languages) : language

void i18n.use(initReactI18next).init({
  resources,
  lng: detect(navigator.languages),
  fallbackLng: 'en',
  initAsync: false,
  interpolation: { escapeValue: false },
})

// A language's name in that language, such as 日本語.
export const languageName = (code: string) => i18n.t('language', { lng: code })

export default i18n
