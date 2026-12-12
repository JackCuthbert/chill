import { describe, expect, it } from 'vitest'
import { stats } from './stats'
import {
  defaults,
  exportFile,
  importFile,
  readData,
  readSetup,
  type Data,
  type Session,
} from './store'

const session = (id: string, startedAt: string, satSeconds = 600): Session => ({
  id,
  startedAt,
  plannedSeconds: 1200,
  satSeconds,
  completed: satSeconds === 1200,
  source: 'bells',
  warmupSeconds: 10,
  bellSound: 'temple',
  lastBellSound: 'bowl',
  bellOffsets: [0, 600, 1200],
})

const withData = (change: Partial<Data>): Data => ({ ...defaults(), ...change })

describe('readSetup', () => {
  it('accepts a valid setup', () => {
    const setup = defaults().setup
    expect(readSetup(JSON.parse(JSON.stringify(setup)))).toEqual(setup)
  })

  it('rejects bells that do not start at 0 and end at the length', () => {
    const setup = { ...defaults().setup, offsets: [0, 300] }
    expect(readSetup(setup)).toBeNull()
  })

  it('rejects an unknown bell and a bad video id', () => {
    expect(readSetup({ ...defaults().setup, sound: 'gong' })).toBeNull()
    expect(
      readSetup({ ...defaults().setup, source: 'video', videoId: 'x' }),
    ).toBeNull()
  })
})

describe('readSetup ambience', () => {
  const base = defaults().setup

  it('keeps a mix of known sounds with volumes from 1 to 100', () => {
    const ambience = { rain: 40, birds: 100 }
    expect(readSetup({ ...base, ambience })?.ambience).toEqual(ambience)
  })

  it('drops unknown sounds and bad volumes', () => {
    const ambience = { rain: 0, birds: 101, wind: 2.5, gong: 50, waves: 30 }
    expect(readSetup({ ...base, ambience })?.ambience).toEqual({ waves: 30 })
  })

  it('keeps a video under the bells and drops a bad one', () => {
    const ambienceVideo = { id: 'dQw4w9WgXcQ', volume: 40 }
    // Saved before the fade option: it fades, as it did then.
    expect(readSetup({ ...base, ambienceVideo })?.ambienceVideo).toEqual({
      ...ambienceVideo,
      fade: true,
    })
    expect(
      readSetup({ ...base, ambienceVideo: { ...ambienceVideo, fade: false } })
        ?.ambienceVideo?.fade,
    ).toBe(false)
    expect(
      readSetup({ ...base, ambience: { birds: 50 }, ambienceVideo })?.ambience,
    ).toEqual({})
    const bad = { id: 'nope', volume: 40 }
    expect(readSetup({ ...base, ambienceVideo: bad })?.ambienceVideo).toBe(null)
  })

  it('keeps a video volume from 1 to 100 and reads others as 100', () => {
    expect(readSetup({ ...base, videoVolume: 30 })?.videoVolume).toBe(30)
    expect(readSetup({ ...base, videoVolume: 0 })?.videoVolume).toBe(100)
    const { videoVolume: _, ...old } = { ...base, videoVolume: 30 }
    expect(readSetup(old)?.videoVolume).toBe(100)
  })

  it('reads a setup saved before ambience as silent', () => {
    const { ambience: _, ...old } = base
    expect(readSetup(old)?.ambience).toEqual({})
  })
})

describe('readData', () => {
  it('keeps a known language and resets an unknown one to system', () => {
    expect(readData({ language: 'en' })?.language).toBe('en')
    expect(readData({ language: 'xx' })?.language).toBe('system')
    expect(readData({})?.language).toBe('system')
  })
})

describe('backup file', () => {
  it('round-trips presets, videos and sessions', () => {
    const source = withData({
      videos: [
        {
          youtubeId: 'dQw4w9WgXcQ',
          title: 'Rain',
          bells: true,
          unavailable: false,
          useCount: 2,
          createdAt: '2026-12-01T10:00:00.000Z',
        },
      ],
      sessions: [session('a', '2026-12-01T10:00:00.000Z')],
    })
    const empty = withData({ presets: [], videos: [], sessions: [] })
    const { data, result } = importFile(empty, exportFile(source))
    expect(result).toEqual({ presets: 3, videos: 1, sessions: 1 })
    expect(data.presets).toEqual(source.presets)
    expect(data.videos).toEqual(source.videos)
    expect(data.sessions).toEqual(source.sessions)
  })

  it('keeps existing items and adds only new ones', () => {
    const here = withData({ sessions: [session('a', '2026-12-01T10:00:00Z')] })
    const file = exportFile(
      withData({
        presets: here.presets,
        sessions: [
          session('a', '2026-12-01T10:00:00Z', 60),
          session('b', '2026-12-02T10:00:00Z'),
        ],
      }),
    )
    const { data, result } = importFile(here, file)
    expect(result).toEqual({ presets: 0, videos: 0, sessions: 1 })
    expect(data.sessions.map((s) => s.id)).toEqual(['b', 'a'])
    expect(data.sessions[1]?.satSeconds).toBe(600)
  })

  it('drops invalid items and keeps valid ones', () => {
    const file = JSON.stringify({
      kind: 'chill-backup',
      version: 1,
      presets: [{ id: 'p', name: '', setup: {} }],
      videos: [{ youtubeId: 'bad' }],
      sessions: [session('ok', '2026-12-01T10:00:00Z'), { id: 'bad' }],
    })
    const empty = withData({ presets: [], sessions: [] })
    expect(importFile(empty, file).result).toEqual({
      presets: 0,
      videos: 0,
      sessions: 1,
    })
  })

  it('rejects files that are not a backup', () => {
    expect(() => importFile(defaults(), 'nope')).toThrow('not valid JSON')
    expect(() => importFile(defaults(), '{"presets":[]}')).toThrow(
      'not a Only Sitting backup',
    )
    expect(() =>
      importFile(defaults(), '{"kind":"chill-backup","version":2}'),
    ).toThrow('newer version')
  })
})

const at = (day: number, hour = 9) =>
  new Date(2026, 11, day, hour).toISOString()

describe('stats', () => {
  const now = new Date(2026, 11, 10, 18, 0)

  it('counts today, the streak and the totals in local time', () => {
    const s = stats(
      [
        session('1', at(10), 1200),
        session('2', at(10, 7), 600),
        session('3', at(9)),
        session('4', at(8)),
        session('5', at(6)),
      ],
      now,
    )
    expect(s.todayCount).toBe(2)
    expect(s.streakDays).toBe(3)
    expect(s.sessionCount).toBe(5)
    expect(s.totalMinutes).toBe(60)
    expect(s.monthMinutes).toBe(60)
    // 2026-12-10 is a Thursday: the week runs from Monday the 7th.
    expect(s.weekMinutes).toBe(50)
    expect(s.weeks).toHaveLength(12)
  })

  it('keeps a streak that ended yesterday', () => {
    const s = stats([session('1', at(9)), session('2', at(8))], now)
    expect(s.streakDays).toBe(2)
    expect(s.todayCount).toBe(0)
  })
})
