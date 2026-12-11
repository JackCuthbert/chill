import { describe, expect, it } from 'vitest'
import {
  BELLS,
  DURATIONS,
  SEEDS,
  WARMUPS,
  addBell,
  bellsCrossed,
  breath,
  formatClock,
  intervalOf,
  intervalOptions,
  moveBell,
  nearLength,
  parseClock,
  patternLabel,
  placeBells,
  removeBell,
  snapStep,
  tickStep,
} from './model'

describe('constants', () => {
  it('maps bells to files', () => {
    expect(BELLS.temple).toMatchObject({
      name: 'Temple Bell',
      pitch: 'low',
      short: '/sounds/bell-1.mp3',
    })
    expect(BELLS.bowl.long).toBe('/sounds/bell-2-long.mp3')
    expect(BELLS.zen).toMatchObject({ name: 'Zen Bell', pitch: 'high' })
  })
  it('lists presets, durations and warm-ups', () => {
    expect(
      SEEDS.map((p) => [p.name, p.minutes, p.interval, p.sound, p.endSound]),
    ).toEqual([
      ['Afternoon sit', 20, 5, 'temple', 'temple'],
      ['Fast sit', 15, 'half', 'zen', 'bowl'],
      ['Long sit', 45, 15, 'temple', 'bowl'],
    ])
    expect(DURATIONS).toEqual([5, 10, 15, 20, 30, 45, 60])
    expect(WARMUPS).toEqual([0, 5, 10, 30])
  })
})

const labels = (minutes: number) => intervalOptions(minutes).map((o) => o.label)

describe('intervalOptions', () => {
  it('offers every N only for 3 to 6 parts', () => {
    expect(labels(5)).toEqual(['Start and end', 'Halfway'])
    expect(labels(10)).toEqual(['Start and end', 'Halfway'])
    expect(labels(20)).toEqual(['Start and end', 'Halfway', 'Every 5 min'])
    expect(labels(30)).toEqual([
      'Start and end',
      'Halfway',
      'Every 5 min',
      'Every 10 min',
    ])
    expect(labels(60)).toEqual([
      'Start and end',
      'Halfway',
      'Every 10 min',
      'Every 15 min',
      'Every 20 min',
    ])
  })
})

describe('placeBells', () => {
  it('places bells', () => {
    expect(placeBells(1200, 5)).toEqual([0, 300, 600, 900, 1200])
    expect(placeBells(1200, 0)).toEqual([0, 1200])
    expect(placeBells(1200, 'half')).toEqual([0, 600, 1200])
  })
  it('handles 1 minute and interval not below duration', () => {
    expect(placeBells(60, 0)).toEqual([0, 60])
    expect(placeBells(60, 'half')).toEqual([0, 30, 60])
    expect(placeBells(60, 1)).toEqual([0, 60])
    expect(placeBells(300, 5)).toEqual([0, 300])
    expect(placeBells(300, 10)).toEqual([0, 300])
  })
})

describe('intervalOf', () => {
  it('round-trips and reports custom', () => {
    expect(intervalOf([0, 300, 600, 900, 1200], 1200)).toBe(5)
    expect(intervalOf([0, 1200], 1200)).toBe(0)
    expect(intervalOf([0, 600, 1200], 1200)).toBe('half')
    expect(intervalOf([0, 60, 1200], 1200)).toBeNull()
    expect(intervalOf([0, 60], 60)).toBe(0)
  })
})

describe('steps', () => {
  it('snapStep', () => {
    expect(snapStep(60)).toBe(15)
    expect(snapStep(600)).toBe(15)
    expect(snapStep(601)).toBe(30)
  })
  it('tickStep', () => {
    expect(tickStep(1)).toBe(1)
    expect(tickStep(10)).toBe(1)
    expect(tickStep(11)).toBe(5)
    expect(tickStep(45)).toBe(5)
    expect(tickStep(46)).toBe(10)
  })
})

describe('bell edits', () => {
  const bells = [0, 300, 600]
  it('adds sorted and snapped', () => {
    expect(addBell(bells, 600, 100)).toEqual([0, 105, 300, 600])
    expect(addBell(bells, 600, 449)).toEqual([0, 300, 450, 600])
  })
  it('clamps at both ends', () => {
    expect(addBell(bells, 600, 0)).toEqual([0, 15, 300, 600])
    expect(addBell(bells, 600, 600)).toEqual([0, 300, 585, 600])
  })
  it('refuses a collision', () => {
    expect(addBell(bells, 600, 300)).toBe(bells)
    expect(addBell([0, 15, 60], 60, 0)).toEqual([0, 15, 60])
  })
  it('uses the larger snap above 10 minutes', () => {
    expect(addBell([0, 1200], 1200, 100)).toEqual([0, 90, 1200])
  })
  it('moves a middle bell', () => {
    expect(moveBell(bells, 600, 1, 500)).toEqual([0, 495, 600])
    expect(moveBell([0, 105, 600], 600, 1, 0)).toEqual([0, 15, 600])
    expect(moveBell(bells, 600, 1, 9999)).toEqual([0, 585, 600])
  })
  it('re-sorts after a move past another bell', () => {
    expect(moveBell([0, 150, 300, 600], 600, 1, 450)).toEqual([
      0, 300, 450, 600,
    ])
  })
  it('refuses to move onto another bell', () => {
    const b = [0, 150, 300, 600]
    expect(moveBell(b, 600, 1, 300)).toBe(b)
  })
  it('never moves first or last bell', () => {
    expect(moveBell(bells, 600, 0, 100)).toBe(bells)
    expect(moveBell(bells, 600, 2, 100)).toBe(bells)
  })
  it('removes middle bells only', () => {
    expect(removeBell(bells, 1)).toEqual([0, 600])
    expect(removeBell(bells, 0)).toBe(bells)
    expect(removeBell(bells, 2)).toBe(bells)
  })
  it('does not mutate input', () => {
    const b = [0, 300, 600]
    addBell(b, 600, 100)
    moveBell(b, 600, 1, 100)
    removeBell(b, 1)
    expect(b).toEqual([0, 300, 600])
  })
})

describe('clock', () => {
  it('parses', () => {
    expect(parseClock('5:30')).toBe(330)
    expect(parseClock('5')).toBe(300)
    expect(parseClock('0:15')).toBe(15)
    expect(parseClock(' 12:05 ')).toBe(725)
  })
  it('rejects bad input', () => {
    expect(parseClock('5:60')).toBeNull()
    expect(parseClock('abc')).toBeNull()
    expect(parseClock('')).toBeNull()
    expect(parseClock('5:')).toBeNull()
    expect(parseClock('-1')).toBeNull()
    expect(parseClock('1:2:3')).toBeNull()
  })
  it('formats with floor', () => {
    expect(formatClock(0)).toBe('0:00')
    expect(formatClock(59.9)).toBe('0:59')
    expect(formatClock(1200)).toBe('20:00')
    expect(formatClock(3725)).toBe('62:05')
    expect(formatClock(-3)).toBe('0:00')
  })
})

describe('patternLabel', () => {
  it('labels patterns', () => {
    expect(patternLabel([0, 1200], 1200)).toBe('start/end')
    expect(patternLabel([0, 300, 600, 900, 1200], 1200)).toBe('every 5 min')
    expect(patternLabel([0, 600, 1200], 1200)).toBe('halfway')
    expect(patternLabel([0, 100, 1200], 1200)).toBe('custom')
  })
})

describe('bellsCrossed', () => {
  const bells = [0, 300, 600]
  it('uses before < o <= after and excludes 0', () => {
    expect(bellsCrossed(bells, 0, 300)).toEqual([300])
    expect(bellsCrossed(bells, 300, 599)).toEqual([])
    expect(bellsCrossed(bells, 299, 700)).toEqual([300, 600])
    expect(bellsCrossed(bells, -1, 0)).toEqual([])
  })
})

describe('breath', () => {
  it('hits the cycle points', () => {
    expect(breath(0)).toBe(0)
    expect(breath(4)).toBe(1)
    expect(breath(10)).toBe(0)
    expect(breath(2)).toBeCloseTo(0.5)
    expect(breath(7)).toBeCloseTo(0.5)
    expect(breath(14)).toBe(1)
  })
})

describe('nearLength', () => {
  it('matches the length a video rounds to', () => {
    expect(nearLength(14 * 60, 15)).toBe(true)
    expect(nearLength(14 * 60, 10)).toBe(false)
    expect(nearLength(17 * 60 + 29, 15)).toBe(true)
    expect(nearLength(17 * 60 + 30, 20)).toBe(true)
  })

  it('puts short videos in the first length and long ones in the last', () => {
    expect(nearLength(5 * 60, 10)).toBe(true)
    expect(nearLength(60 * 60, 25)).toBe(true)
  })
})
