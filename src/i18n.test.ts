import { describe, expect, it } from 'vitest'
import { detect } from './i18n'

describe('detect', () => {
  it('picks the first browser language that has a file', () => {
    expect(detect(['fr-FR', 'en-GB'])).toBe('en')
    expect(detect(['EN'])).toBe('en')
  })

  it('falls back to English', () => {
    expect(detect(['fr'])).toBe('en')
    expect(detect([])).toBe('en')
  })
})
