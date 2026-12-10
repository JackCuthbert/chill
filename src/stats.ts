import type { Session } from './store'

export interface Week {
  start: Date
  minutes: number
}

export interface Stats {
  todayCount: number
  streakDays: number
  weekMinutes: number
  monthMinutes: number
  totalMinutes: number
  sessionCount: number
  weeks: Week[]
}

const WEEKS = 12

const dayKey = (d: Date) =>
  `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`

const startOfDay = (d: Date) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate())

const mondayOf = (d: Date) => {
  const day = startOfDay(d)
  day.setDate(day.getDate() - ((day.getDay() + 6) % 7))
  return day
}

// Days and weeks use the browser's local time zone.
export function stats(sessions: Session[], now = new Date()): Stats {
  const thisMonday = mondayOf(now)
  const weeks: Week[] = Array.from({ length: WEEKS }, (_, i) => {
    const start = new Date(thisMonday)
    start.setDate(start.getDate() - 7 * (WEEKS - 1 - i))
    return { start, minutes: 0 }
  })
  const weekSeconds = weeks.map(() => 0)
  const days = new Set<string>()
  const today = dayKey(now)
  let todayCount = 0
  let total = 0
  let month = 0

  for (const session of sessions) {
    const started = new Date(session.startedAt)
    days.add(dayKey(started))
    total += session.satSeconds
    if (dayKey(started) === today) todayCount++
    if (
      started.getFullYear() === now.getFullYear() &&
      started.getMonth() === now.getMonth()
    )
      month += session.satSeconds
    const monday = mondayOf(started).getTime()
    const index = weeks.findIndex((w) => w.start.getTime() === monday)
    if (index >= 0)
      weekSeconds[index] = (weekSeconds[index] ?? 0) + session.satSeconds
  }
  weeks.forEach((week, i) => {
    week.minutes = Math.floor((weekSeconds[i] ?? 0) / 60)
  })

  let streakDays = 0
  const day = startOfDay(now)
  if (!days.has(today)) day.setDate(day.getDate() - 1)
  while (days.has(dayKey(day))) {
    streakDays++
    day.setDate(day.getDate() - 1)
  }

  return {
    todayCount,
    streakDays,
    weekMinutes: weeks.at(-1)?.minutes ?? 0,
    monthMinutes: Math.floor(month / 60),
    totalMinutes: Math.floor(total / 60),
    sessionCount: sessions.length,
    weeks,
  }
}
