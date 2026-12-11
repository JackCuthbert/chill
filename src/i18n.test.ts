import { describe, expect, it } from 'vitest'
import { detect, LANGUAGES } from './i18n'
import en from './locales/en.json'

describe('detect', () => {
  it('picks the first browser language that has a file', () => {
    expect(detect(['fr-FR', 'ja-JP'])).toBe('ja')
    expect(detect(['ja'])).toBe('ja')
    expect(detect(['it-CH', 'en'])).toBe('it')
    expect(detect(['EN-gb', 'ja'])).toBe('en')
  })

  it('falls back to English', () => {
    expect(detect(['fr'])).toBe('en')
    expect(detect([])).toBe('en')
  })
})

// Every key path, with plural endings dropped: each language has its own forms.
const keys = (tree: object, prefix = ''): string[] =>
  Object.entries(tree).flatMap(([key, value]) =>
    typeof value === 'object' && value !== null
      ? keys(value, `${prefix}${key}.`)
      : [`${prefix}${key.replace(/_(zero|one|two|few|many|other)$/, '')}`],
  )

const files = import.meta.glob<{ default: object }>('./locales/*.json', {
  eager: true,
})

describe('language files', () => {
  const english = new Set(keys(en))

  it.each(Object.entries(files))(
    '%s has only keys that en.json has',
    (_, file) => {
      expect(keys(file.default).filter((k) => !english.has(k))).toEqual([])
    },
  )

  it.each(Object.entries(files))('%s has every key', (_, file) => {
    const own = new Set(keys(file.default))
    expect([...english].filter((k) => !own.has(k))).toEqual([])
  })

  it('finds every file', () => {
    expect(LANGUAGES).toEqual(['en', 'it', 'ja'])
  })
})
