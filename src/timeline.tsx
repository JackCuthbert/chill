import { useState, type KeyboardEvent, type PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import {
  addBell,
  bellName,
  formatClock,
  moveBell,
  removeBell,
  snapStep,
  tickStep,
  type BellSound,
} from './model'
import { cx } from './ui'

const REMOVE_DISTANCE = 12

interface Drag {
  index: number
  startY: number
  removing: 'up' | 'down' | null
}

const changedAt = (before: number[], after: number[]) =>
  after.findIndex((t) => !before.includes(t))

const bellUnder = (e: PointerEvent<HTMLDivElement>) =>
  e.target instanceof Element
    ? e.target.closest<HTMLElement>('[data-bell]')
    : null

export function Timeline({
  duration,
  offsets,
  sound,
  endSound,
  selected,
  onSelect,
  onChange,
}: {
  duration: number
  offsets: number[]
  sound: BellSound
  endSound: BellSound
  selected: number | null
  onSelect: (index: number | null) => void
  onChange: (offsets: number[]) => void
}) {
  const { t } = useTranslation()
  const [drag, setDrag] = useState<Drag | null>(null)
  const [ghost, setGhost] = useState<number | null>(null)
  const [hovered, setHovered] = useState<number | null>(null)
  // Counts bells dragged off. It is part of each bell's key, so after a
  // removal the bells mount fresh: otherwise the bell after the removed one
  // takes over its element and animates out of the dragged-off position.
  const [removals, setRemovals] = useState(0)
  const minutes = duration / 60
  const last = offsets.length - 1
  const percent = (at: number) => `${(at / duration) * 100}%`

  const timeAt = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    return ((e.clientX - box.left) / box.width) * duration
  }

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    const bell = bellUnder(e)
    let index: number
    if (bell) {
      index = Number(bell.dataset['bell'])
      if (index <= 0 || index >= last) return
    } else {
      const next = addBell(offsets, duration, timeAt(e))
      index = changedAt(offsets, next)
      if (index < 0) return
      onChange(next)
    }
    onSelect(index)
    setGhost(null)
    setDrag({ index, startY: e.clientY, removing: null })
    e.currentTarget.setPointerCapture(e.pointerId)
    e.currentTarget.focus({ preventScroll: true })
    e.preventDefault()
  }

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const at = timeAt(e)
    if (!drag) {
      const next = addBell(offsets, duration, at)
      const index = changedAt(offsets, next)
      const overBell = bellUnder(e)
      setGhost(index < 0 || overBell ? null : (next[index] ?? null))
      setHovered(overBell ? Number(overBell.dataset['bell']) : null)
      return
    }
    const next = moveBell(offsets, duration, drag.index, at)
    const moved = changedAt(offsets, next)
    const index = moved < 0 ? drag.index : moved
    if (moved >= 0) {
      onChange(next)
      onSelect(index)
    }
    const dy = e.clientY - drag.startY
    setDrag({
      index,
      startY: drag.startY,
      removing: Math.abs(dy) <= REMOVE_DISTANCE ? null : dy < 0 ? 'up' : 'down',
    })
  }

  const onPointerUp = () => {
    if (drag?.removing) {
      onChange(removeBell(offsets, drag.index))
      onSelect(null)
      // The hovered index now names the bell after the removed one.
      setHovered(null)
      setRemovals((n) => n + 1)
    }
    setDrag(null)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (selected === null) return
    const step = snapStep(duration)
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const to =
        (offsets[selected] ?? 0) + (e.key === 'ArrowLeft' ? -step : step)
      const next = moveBell(offsets, duration, selected, to)
      const index = changedAt(offsets, next)
      if (index >= 0) {
        onChange(next)
        onSelect(index)
      }
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      onChange(removeBell(offsets, selected))
      onSelect(null)
    } else return
    e.preventDefault()
    e.currentTarget.focus({ preventScroll: true })
  }

  const ticks: number[] = []
  for (let m = 0; m <= minutes; m += tickStep(minutes)) ticks.push(m)
  const labelEvery = minutes <= 10 ? 2 : 1

  // The tip follows the pointer: a dragged bell, then the spot a click
  // would add a bell, then a hovered bell, then the selected bell.
  const shown = drag?.index ?? hovered ?? selected
  const tipAt = drag ? offsets[drag.index] : (ghost ?? offsets[shown ?? -1])
  return (
    <div
      className="chill-track"
      role="group"
      aria-label={t('timeline.label')}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => setDrag(null)}
      onPointerLeave={() => {
        setGhost(null)
        setHovered(null)
      }}
      onKeyDown={onKeyDown}
    >
      <div className="chill-track-line" />
      {ticks.map((m, i) => (
        <span key={m}>
          <span
            className="chill-track-tick"
            style={{ left: percent(m * 60) }}
          />
          {i % labelEvery === 0 || m === minutes ? (
            <span
              className="chill-track-label"
              style={{ left: percent(m * 60) }}
            >
              {m}
            </span>
          ) : null}
        </span>
      ))}
      {ghost === null ? null : (
        <span className="chill-track-ghost" style={{ left: percent(ghost) }} />
      )}
      {tipAt === undefined ? null : (
        <span
          className={cx(
            'chill-track-tip',
            drag?.removing === 'up' && 'chill-track-tip-below',
          )}
          style={{ left: percent(tipAt) }}
        >
          {drag?.removing ? t('common.remove') : formatClock(tipAt)}
        </span>
      )}
      {offsets.map((at, index) => {
        const kind = index === last ? endSound : sound
        const fixed = index === 0 || index === last
        return (
          <button
            // A bell keeps its index while it is dragged; its time changes.
            // oxlint-disable-next-line react/no-array-index-key
            key={`${removals}-${index}`}
            type="button"
            data-bell={index}
            className={cx(
              'chill-track-bell',
              `chill-bell-${kind}`,
              fixed && 'chill-track-bell-fixed',
              index === selected && 'chill-track-bell-selected',
              index === drag?.index && 'chill-track-bell-drag',
              index === drag?.index &&
                drag.removing !== null &&
                `chill-track-bell-removing chill-track-bell-removing-${drag.removing}`,
            )}
            style={{ left: percent(at) }}
            aria-label={t('timeline.bellAt', {
              bell: bellName(kind),
              time: formatClock(at),
            })}
            tabIndex={fixed ? -1 : 0}
            onFocus={() => (fixed ? undefined : onSelect(index))}
          ></button>
        )
      })}
    </div>
  )
}
