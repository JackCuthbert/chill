import { describe, expect, it } from 'vitest'
import { readOembed } from './pages'

describe('readOembed', () => {
  it('reads the title and channel', () => {
    expect(readOembed({ title: 'Rain', author_name: 'Calm' })).toEqual({
      title: 'Rain',
      channel: 'Calm',
    })
  })

  it('ignores missing, empty and wrong fields', () => {
    expect(readOembed(null)).toEqual({})
    expect(readOembed({ title: '', author_name: 3 })).toEqual({})
  })
})
