export type BellSound = 'temple' | 'bowl' | 'zen'

export const SOUNDS: BellSound[] = ['temple', 'bowl', 'zen']

export const BELLS: Record<
  BellSound,
  { name: string; pitch: string; short: string; long: string }
> = {
  temple: {
    name: 'Temple Bell',
    pitch: 'low',
    short: '/sounds/bell-1.mp3',
    long: '/sounds/bell-1-long.mp3',
  },
  bowl: {
    name: 'Singing Bowl',
    pitch: 'medium',
    short: '/sounds/bell-2.mp3',
    long: '/sounds/bell-2-long.mp3',
  },
  zen: {
    name: 'Zen Bell',
    pitch: 'high',
    short: '/sounds/bell-3.mp3',
    long: '/sounds/bell-3-long.mp3',
  },
}

export type Interval = 0 | 1 | 5 | 10 | 15 | 20 | 30 | 'half'

export interface Seed {
  name: string
  minutes: number
  interval: Interval
  sound: BellSound
  endSound: BellSound
}

export const SEEDS: Seed[] = [
  {
    name: 'Afternoon sit',
    minutes: 20,
    interval: 5,
    sound: 'temple',
    endSound: 'temple',
  },
  {
    name: 'Fast sit',
    minutes: 15,
    interval: 'half',
    sound: 'zen',
    endSound: 'bowl',
  },
  {
    name: 'Long sit',
    minutes: 45,
    interval: 15,
    sound: 'temple',
    endSound: 'bowl',
  },
]

export const DURATIONS = [5, 10, 15, 20, 30, 45, 60]
export const WARMUPS = [0, 5, 10, 30]
// Rough video lengths to filter by, in minutes.
export const VIDEO_LENGTHS = [10, 15, 20, 25]

// A video matches the length it rounds to; the first and last also take
// anything shorter or longer.
export function nearLength(seconds: number, minutes: number): boolean {
  const near = Math.round(seconds / 300) * 5
  const first = Math.min(...VIDEO_LENGTHS)
  const last = Math.max(...VIDEO_LENGTHS)
  return Math.min(Math.max(near, first), last) === minutes
}

const EVERY = [5, 10, 15, 20, 30] as const

// Offer "every N" only when it splits the session into 3 to 6 parts: fewer
// is the same as halfway, more is busy.
export function intervalOptions(
  minutes: number,
): { value: Interval; label: string }[] {
  return [
    { value: 0, label: 'Start and end' },
    { value: 'half', label: 'Halfway' },
    ...EVERY.filter((n) => minutes / n >= 3 && minutes / n <= 6).map((n) => ({
      value: n,
      label: `Every ${n} min`,
    })),
  ]
}

export function placeBells(duration: number, interval: Interval): number[] {
  if (interval === 'half') return [0, duration / 2, duration]
  const offsets = [0]
  if (interval !== 0) {
    for (let t = interval * 60; t < duration; t += interval * 60)
      offsets.push(t)
  }
  offsets.push(duration)
  return offsets
}

const INTERVALS: Interval[] = [0, 'half', 1, 5, 10, 15, 20, 30]

export function intervalOf(
  offsets: number[],
  duration: number,
): Interval | null {
  return (
    INTERVALS.find((i) => {
      const placed = placeBells(duration, i)
      return (
        placed.length === offsets.length &&
        placed.every((t, n) => t === offsets[n])
      )
    }) ?? null
  )
}

export const snapStep = (duration: number) => (duration <= 600 ? 15 : 30)

export const tickStep = (minutes: number) =>
  minutes <= 10 ? 1 : minutes <= 45 ? 5 : 10

function place(
  offsets: number[],
  duration: number,
  at: number,
  skip?: number,
): number[] | null {
  const snap = snapStep(duration)
  const t = Math.min(
    duration - snap,
    Math.max(snap, Math.round(at / snap) * snap),
  )
  if (offsets.some((o, i) => i !== skip && o === t)) return null
  return [...offsets.filter((_, i) => i !== skip), t].toSorted((a, b) => a - b)
}

export function addBell(
  offsets: number[],
  duration: number,
  at: number,
): number[] {
  return place(offsets, duration, at) ?? offsets
}

export function moveBell(
  offsets: number[],
  duration: number,
  index: number,
  to: number,
): number[] {
  if (index <= 0 || index >= offsets.length - 1) return offsets
  return place(offsets, duration, to, index) ?? offsets
}

export function removeBell(offsets: number[], index: number): number[] {
  if (index <= 0 || index >= offsets.length - 1) return offsets
  return offsets.filter((_, i) => i !== index)
}

export function parseClock(text: string): number | null {
  const m = /^\s*(\d+)(?::([0-5]?\d))?\s*$/.exec(text)
  if (!m) return null
  return Number(m[1]) * 60 + Number(m[2] ?? 0)
}

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export function patternLabel(offsets: number[], duration: number): string {
  const i = intervalOf(offsets, duration)
  if (i === null) return 'custom'
  if (i === 0) return 'start/end'
  if (i === 'half') return 'halfway'
  return `every ${i} min`
}

export const bellsCrossed = (
  offsets: number[],
  before: number,
  after: number,
) => offsets.filter((o) => o > 0 && o > before && o <= after)

export function breath(seconds: number): number {
  const t = ((seconds % 10) + 10) % 10
  return t < 4
    ? (1 - Math.cos(Math.PI * (t / 4))) / 2
    : (1 + Math.cos(Math.PI * ((t - 4) / 6))) / 2
}
