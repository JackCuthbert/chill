import { describe, expect, it } from 'vitest'
import { parseVideoId } from './youtube'

const ID = 'dQw4w9WgXcQ'

describe('parseVideoId', () => {
  it.each([
    ID,
    ` ${ID} `,
    `https://www.youtube.com/watch?v=${ID}`,
    `https://m.youtube.com/watch?v=${ID}&t=42s`,
    `youtube.com/watch?v=${ID}`,
    `https://youtu.be/${ID}?si=abc`,
    `https://www.youtube.com/embed/${ID}`,
    `https://youtube.com/shorts/${ID}`,
  ])('reads %s', (text) => {
    expect(parseVideoId(text)).toBe(ID)
  })

  it.each([
    '',
    'dQw4w9WgXc',
    `https://vimeo.com/watch?v=${ID}`,
    `https://www.youtube.com/embed/`,
    `https://www.youtube.com/watch?v=short`,
    `https://www.youtube.com/channel/${ID}`,
    'not a link',
  ])('rejects %j', (text) => {
    expect(parseVideoId(text)).toBeNull()
  })
})
