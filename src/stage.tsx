import { useEffect, useId, useRef, type RefObject } from 'react'
import { breath, type BellSound } from './model'

export type StageMode = 'setup' | 'running' | 'paused' | 'done'

export interface StageProps {
  mode: StageMode
  time: string
  sub?: string
  progress: number
  pulse?: { key: number; sound: BellSound }
  title?: string
  complete?: boolean
  // Paint one frame and stop, while another page covers the stage.
  still?: boolean
  clockRef: RefObject<StageClock>
}

export interface StageClock {
  phase: number
  breathT: number
  swell: number
  swellTo: number
  mix: number
}

export const stageClock = (): StageClock => ({
  phase: 0,
  breathT: 0,
  swell: 0,
  swellTo: 0,
  mix: 0,
})

// [frequency, offset, opacity, width]
const LAYERS = [
  [1, 0, 0.5, 1.25],
  [1.7, 1.3, 0.28, 1],
  [0.6, 2.6, 0.18, 0.75],
  [1.3, 4.1, 0.2, 0.75],
  [2.3, 0.7, 0.12, 0.6],
  [0.8, 5.3, 0.1, 0.5],
] as const

const BLOBS = 4
const ARC_RADIUS = 146
const ARC_LENGTH = 2 * Math.PI * ARC_RADIUS
const STEP = 6

const reducedMotion = () =>
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

const waveY = (
  u: number,
  f: number,
  off: number,
  base: number,
  k: number,
  phase: number,
) =>
  Math.sin(Math.PI * u) ** k *
  base *
  (0.7 * Math.sin(2 * Math.PI * 1.6 * f * u + 3 * f * phase + off) +
    0.3 * Math.sin(5 * Math.PI * f * u - 2 * phase + off))

export function Stage({
  mode,
  time,
  sub,
  progress,
  pulse,
  title,
  complete,
  still,
  clockRef,
}: StageProps) {
  const filterId = useId().replace(/:/g, '')
  const stageRef = useRef<HTMLDivElement>(null)
  const waveRef = useRef<SVGSVGElement>(null)
  const gooRef = useRef<SVGSVGElement>(null)
  const dialRef = useRef<HTMLDivElement>(null)
  const breathRef = useRef<HTMLDivElement>(null)
  const paths = useRef<(SVGPathElement | null)[]>([])
  const blobs = useRef<(SVGCircleElement | null)[]>([])
  const rim = useRef<SVGCircleElement>(null)
  const reduced = reducedMotion()

  useEffect(() => {
    if (pulse) clockRef.current.swellTo = 1
  }, [pulse, clockRef])

  useEffect(() => {
    const running = mode === 'running' || mode === 'paused'
    const target = running ? 1 : 0
    if (reduced) clockRef.current.mix = target
    let raf = 0
    let last: number | null = null

    const paint = () => {
      const base = 16 + 69 * clockRef.current.mix
      const k = 1.5 + 2.5 * clockRef.current.mix
      const amp = 0.03 + 0.03 * clockRef.current.mix
      const b = breath(clockRef.current.breathT)
      const scale = amp * b
      breathRef.current?.style.setProperty('transform', `scale(${1 + scale})`)
      breathRef.current?.style.setProperty(
        '--halo',
        String(
          0.05 +
            0.03 * clockRef.current.mix +
            (0.06 + 0.08 * clockRef.current.mix) * b,
        ),
      )

      const wave = waveRef.current
      const w = wave?.clientWidth ?? 0
      const h = wave?.clientHeight ?? 0
      if (wave && w) {
        wave.setAttribute('viewBox', `0 0 ${w} ${h}`)
        LAYERS.forEach(([f, off], i) => {
          let d = ''
          for (let x = 0; x <= w; x += STEP) {
            const y =
              h / 2 + waveY(x / w, f, off, base, k, clockRef.current.phase)
            d += `${x ? 'L' : 'M'}${x} ${y.toFixed(1)}`
          }
          paths.current[i]?.setAttribute('d', d)
        })
      }

      const stage = stageRef.current
      if (running && stage && gooRef.current && dialRef.current) {
        const W = stage.clientWidth
        const H = stage.clientHeight
        const cx = W / 2
        const cy = H / 2
        const R = (dialRef.current.clientWidth / 2) * (1 + scale)
        gooRef.current.setAttribute('viewBox', `0 0 ${W} ${H}`)
        rim.current?.setAttribute('cx', String(cx))
        rim.current?.setAttribute('cy', String(cy))
        rim.current?.setAttribute('r', String(R + 5))
        for (let i = 0; i < BLOBS; i++) {
          const a =
            (i * Math.PI) / 2 +
            clockRef.current.phase * 0.12 +
            Math.sin(clockRef.current.phase * 0.3 + i) * 0.25
          const d =
            R -
            26 +
            (6 + 8 * clockRef.current.swell) *
              (0.5 + 0.5 * Math.sin(clockRef.current.phase * 0.6 + i * 1.9))
          const r = 38 + 4 * Math.sin(clockRef.current.phase * 0.5 + i * 2.4)
          const blob = blobs.current[i]
          blob?.setAttribute('cx', (cx + Math.cos(a) * d).toFixed(1))
          blob?.setAttribute('cy', (cy + Math.sin(a) * d).toFixed(1))
          blob?.setAttribute('r', r.toFixed(1))
        }
      }
    }

    const step = (dt: number) => {
      if (mode === 'paused') return
      clockRef.current.mix +=
        (target - clockRef.current.mix) * (1 - Math.exp(-2.5 * dt))
      clockRef.current.phase += (0.6 - 0.45 * clockRef.current.mix) * dt
      clockRef.current.breathT += dt
      clockRef.current.swell +=
        (clockRef.current.swellTo - clockRef.current.swell) *
        (1 - Math.exp(-3.6 * dt))
      clockRef.current.swellTo *= Math.exp(-0.9 * dt)
    }

    paint()
    if (reduced || still) {
      if (typeof ResizeObserver === 'undefined' || !stageRef.current) {
        return undefined
      }
      const observer = new ResizeObserver(paint)
      observer.observe(stageRef.current)
      return () => observer.disconnect()
    }

    const tick = (now: number) => {
      step(last === null ? 0 : (now - last) / 1000)
      last = now
      paint()
      raf = requestAnimationFrame(tick)
    }
    const start = () => {
      if (raf || document.visibilityState === 'hidden') return
      last = null
      raf = requestAnimationFrame(tick)
    }
    const stop = () => {
      cancelAnimationFrame(raf)
      raf = 0
    }
    const onVisibility = () =>
      document.visibilityState === 'hidden' ? stop() : start()

    document.addEventListener('visibilitychange', onVisibility)
    start()
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      stop()
    }
  }, [mode, reduced, still, clockRef])

  return (
    <div
      ref={stageRef}
      className={`chill-stage chill-stage-${mode}${complete ? ' chill-stage-complete' : ''}`}
      data-mode={mode}
      data-reduced={reduced || undefined}
    >
      <svg ref={gooRef} className="chill-goo" aria-hidden="true">
        <defs>
          <filter id={filterId} x="-10%" y="-10%" width="120%" height="120%">
            <feGaussianBlur stdDeviation="16" />
            <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -8" />
          </filter>
        </defs>
        <g className="chill-goo-tint">
          <g filter={`url(#${filterId})`}>
            <circle ref={rim} />
            {Array.from({ length: BLOBS }, (_, i) => (
              <circle
                key={i}
                ref={(el) => {
                  blobs.current[i] = el
                }}
              />
            ))}
          </g>
        </g>
      </svg>
      <svg
        ref={waveRef}
        className="chill-wave"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {LAYERS.map(([, , opacity, width], i) => (
          <path
            key={`${opacity}-${width}`}
            ref={(el) => {
              paths.current[i] = el
            }}
            strokeWidth={width}
            opacity={opacity}
          />
        ))}
      </svg>
      <div ref={dialRef} className="chill-dial">
        <div
          ref={breathRef}
          className="chill-breath"
          data-testid="chill-breath"
        >
          <svg viewBox="0 0 300 300" aria-hidden="true">
            <circle className="chill-face" cx="150" cy="150" r="150" />
            <circle
              className="chill-arc"
              data-testid="chill-arc"
              cx="150"
              cy="150"
              r={ARC_RADIUS}
              style={{
                opacity: mode === 'setup' ? 0 : 1,
                strokeDasharray: ARC_LENGTH,
                strokeDashoffset: ARC_LENGTH * (1 - progress),
              }}
            />
          </svg>
        </div>
        {title ? (
          <div className="chill-read">
            <div className="chill-done-title">{title}</div>
            <div className="chill-sub chill-done-time" data-testid="chill-time">
              {time}
            </div>
          </div>
        ) : (
          <div className="chill-read">
            <div className="chill-time" data-testid="chill-time">
              {time}
            </div>
            {sub ? <div className="chill-sub">{sub}</div> : null}
          </div>
        )}
        {complete && !reduced ? (
          <>
            <span className="chill-bloom" data-testid="chill-bloom" />
            <span className="chill-bloom" />
          </>
        ) : null}
        {pulse && !reduced ? (
          <span
            key={pulse.key}
            className={`chill-ring chill-ring-${pulse.sound}`}
            data-testid="chill-ring"
          />
        ) : null}
      </div>
    </div>
  )
}
