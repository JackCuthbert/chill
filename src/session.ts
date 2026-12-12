import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { AmbiencePlayer, mixIds, type Mix } from './ambience'
import { bellsCrossed, type BellSound } from './model'
import type { VideoControl } from './player'
import { playBell, stopBells } from './sounds'
import { newId, update, type Session, type Setup } from './store'
import { PLAYER_STATE } from './youtube'

export type Phase = 'warmup' | 'running' | 'paused' | 'done'

export interface RunVideo {
  id: string
  title: string
  channel: string
  seconds: number
  // Set when bells play over the video, which then plays at this volume.
  background?: { volume: number; fade: boolean }
}

export const MIN_SAVE_SECONDS = 60
const TICK_MS = 250

// A worker timer is not throttled in a hidden tab; setInterval is the fallback.
function startTicker(tick: () => void) {
  try {
    const url = URL.createObjectURL(
      new Blob([`setInterval(() => postMessage(0), ${TICK_MS})`]),
    )
    const worker = new Worker(url)
    worker.addEventListener('message', tick)
    return () => {
      worker.terminate()
      URL.revokeObjectURL(url)
    }
  } catch {
    const id = setInterval(tick, TICK_MS)
    return () => clearInterval(id)
  }
}

export const bellKind = (setup: Setup, offset: number): BellSound =>
  offset === setup.offsets.at(-1) ? setup.endSound : setup.sound

function save(session: Session) {
  update((data) => ({
    ...data,
    sessions: [session, ...data.sessions],
    videos: data.videos.map((v) =>
      v.youtubeId === session.videoId
        ? { ...v, useCount: v.useCount + 1, lastUsedAt: session.startedAt }
        : v,
    ),
  }))
}

export function useSession(
  setup: Setup,
  volume: number,
  video: RunVideo | null,
  control: VideoControl,
) {
  // A guided video sets the length and plays without bells. A background
  // video plays under a bells session, looping for the length set.
  const guided = video && !video.background ? video : null
  const duration = guided ? guided.seconds : setup.minutes * 60

  const [phase, setPhase] = useState<Phase>('warmup')
  const [started, setStarted] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [warmupLeft, setWarmupLeft] = useState(setup.warmup)
  const [sat, setSat] = useState(0)
  const [loading, setLoading] = useState(false)
  const [pulse, setPulse] = useState<{ key: number; sound: BellSound }>()

  const phaseRef = useRef<Phase>('warmup')
  const clock = useRef({
    warmupStart: 0,
    start: 0,
    pausedAt: null as number | null,
    pausedTotal: 0,
    last: 0,
    startedAt: '',
    played: 0,
    playing: false,
    tickAt: 0,
  })

  const go = (next: Phase) => {
    phaseRef.current = next
    setPhase(next)
  }

  const ring = (offset: number) => {
    const sound = bellKind(setup, offset)
    const last = offset === setup.offsets.at(-1)
    playBell(sound, last, volume)
    setPulse((p) => ({ key: (p?.key ?? 0) + 1, sound }))
  }

  const elapsedAt = (now: number) => {
    const c = clock.current
    return Math.min(
      duration,
      Math.max(0, ((c.pausedAt ?? now) - c.start - c.pausedTotal) / 1000),
    )
  }

  const position = (now: number) =>
    guided ? Math.min(duration, Math.max(0, control.time())) : elapsedAt(now)

  const finish = (completed: boolean, now: number) => {
    if (phaseRef.current === 'done') return
    const c = clock.current
    const e = phaseRef.current === 'warmup' ? 0 : position(now)
    // Rewinding can play more than the length; a session never records more than planned.
    const satSeconds = Math.floor(guided ? Math.min(c.played, duration) : e)
    go('done')
    setElapsed(e)
    setSat(satSeconds)
    if (satSeconds < MIN_SAVE_SECONDS) return
    const common = {
      id: newId(),
      startedAt: c.startedAt,
      plannedSeconds: duration,
      satSeconds,
      completed,
      warmupSeconds: setup.warmup,
    }
    const bells = {
      bellSound: setup.sound,
      lastBellSound: setup.endSound,
      bellOffsets: setup.offsets,
    }
    save(
      guided
        ? { ...common, source: 'video', videoId: guided.id, bellOffsets: [] }
        : {
            ...common,
            source: 'bells',
            ...bells,
            ...(video ? { videoId: video.id } : {}),
          },
    )
  }

  const begin = (at: number) => {
    const c = clock.current
    c.start = at
    c.startedAt = new Date().toISOString()
    setStarted(true)
    go('running')
    if (guided) {
      c.tickAt = performance.now()
      control.setVolume(setup.videoVolume)
      control.play()
    } else ring(0)
  }

  const tick = () => {
    const now = performance.now()
    const c = clock.current
    if (phaseRef.current === 'warmup') {
      const left = setup.warmup - (now - c.warmupStart) / 1000
      if (left > 0) setWarmupLeft(left)
      else begin(c.warmupStart + setup.warmup * 1000)
      return
    }
    if (guided) {
      if (phaseRef.current === 'done') return
      if (c.playing) c.played += (now - c.tickAt) / 1000
      c.tickAt = now
      setElapsed(position(now))
      return
    }
    if (phaseRef.current !== 'running') return
    const e = elapsedAt(now)
    bellsCrossed(setup.offsets, c.last, e).forEach(ring)
    c.last = e
    setElapsed(e)
    if (e >= duration) finish(true, now)
  }

  const onTick = useEffectEvent(tick)
  const onMount = useEffectEvent(() => {
    clock.current.warmupStart = performance.now()
    if (setup.warmup === 0) begin(clock.current.warmupStart)
  })

  useEffect(() => {
    onMount()
    return startTicker(onTick)
  }, [])

  const halt = () => {
    if (phaseRef.current !== 'running') return false
    clock.current.pausedAt = performance.now()
    go('paused')
    return true
  }
  const unhalt = () => {
    const c = clock.current
    if (phaseRef.current !== 'paused' || c.pausedAt === null) return false
    c.pausedTotal += performance.now() - c.pausedAt
    c.pausedAt = null
    go('running')
    return true
  }
  const pause = () => {
    if (halt() && video) control.pause()
  }
  const resume = () => {
    if (unhalt() && video) control.play()
  }
  const end = () => {
    stopBells()
    finish(false, performance.now())
    if (guided) control.pause()
  }

  const onPlayerState = useEffectEvent((state: number) => {
    clock.current.playing = state === PLAYER_STATE.PLAYING
    // The bells keep time under a background video, so only a guided video
    // waits while it loads.
    setLoading(guided !== null && state === PLAYER_STATE.BUFFERING)
    if (state === PLAYER_STATE.PLAYING) unhalt()
    else if (state === PLAYER_STATE.PAUSED) halt()
    // A background video loops until the bells end the session.
    else if (state === PLAYER_STATE.ENDED && !guided) {
      if (phaseRef.current !== 'done') control.restart()
    } else if (state === PLAYER_STATE.ENDED && phaseRef.current !== 'warmup')
      finish(true, performance.now())
  })

  useEffect(() => {
    if (!video) return undefined
    return control.onState(onPlayerState)
  }, [video, control])

  // The ambience fades in from Begin, dips while paused and fades out at the end.
  const ambience = useRef<AmbiencePlayer | null>(null)
  const startAmbience = useEffectEvent(() => {
    // The sounds and a background video do not play together.
    if (video || mixIds(setup.ambience).length === 0) return undefined
    const player = new AmbiencePlayer()
    ambience.current = player
    void player.set(setup.ambience)
    player.fade(1, 4)
    return () => player.stop(0.5)
  })
  useEffect(() => startAmbience(), [])

  // A background video fades in from Begin and out at the end, like the
  // ambience, unless its fade is off; pausing pauses it.
  const startBackground = useEffectEvent(() => {
    if (!video?.background) return
    const { volume: level, fade } = video.background
    control.setVolume(fade ? 0 : level)
    control.play()
    if (fade) control.fade(level, 4)
  })
  useEffect(() => startBackground(), [])
  const endBackground = useEffectEvent(() => {
    if (!video?.background) return
    if (video.background.fade) control.fade(0, 5, control.pause)
    else control.pause()
  })

  useEffect(() => {
    if (phase === 'done') endBackground()
    const player = ambience.current
    if (!player) return
    if (phase === 'paused') player.fade(0, 1.5)
    else if (phase === 'running') player.fade(1, 2)
    else if (phase === 'done') {
      player.stop(5)
      ambience.current = null
    }
  }, [phase])

  const active = phase !== 'done'

  useEffect(() => {
    if (phase !== 'running' || !('wakeLock' in navigator)) return undefined
    let off = false
    let pending = false
    let lock: WakeLockSentinel | undefined
    const acquire = () => {
      if (
        pending ||
        (lock && !lock.released) ||
        document.visibilityState !== 'visible'
      )
        return
      pending = true
      navigator.wakeLock
        .request('screen')
        .then((l) => {
          if (off) void l.release().catch(() => {})
          else lock = l
        })
        .catch(() => {})
        .finally(() => {
          pending = false
        })
    }
    acquire()
    document.addEventListener('visibilitychange', acquire)
    return () => {
      off = true
      document.removeEventListener('visibilitychange', acquire)
      void lock?.release().catch(() => {})
    }
  }, [phase])

  useEffect(() => {
    if (!active) return undefined
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [active])

  return {
    duration,
    phase,
    active,
    started,
    elapsed,
    warmupLeft,
    sat,
    pulse,
    loading: loading && phase === 'running',
    pause,
    resume,
    end,
    setMix: (mix: Mix) => void ambience.current?.set(mix),
  }
}
