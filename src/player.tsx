import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { formatClock } from './model'
import {
  loadYouTube,
  PLAYER_STATE,
  UNAVAILABLE_ERRORS,
  type YTPlayer,
} from './youtube'

export interface VideoMeta {
  durationSeconds: number
  title?: string | undefined
  channel?: string | undefined
}

export class VideoControl {
  player: YTPlayer | undefined
  private listeners = new Set<(state: number) => void>()
  private volume = 100
  private fading: ReturnType<typeof setInterval> | undefined

  attach = (player: YTPlayer | undefined) => {
    clearInterval(this.fading)
    this.player = player
  }
  play = () => this.player?.playVideo()
  pause = () => this.player?.pauseVideo()
  restart = () => {
    this.player?.seekTo(0, true)
    this.player?.playVideo()
  }
  // YouTube remembers the volume, so a reset puts it back to full for the
  // next video.
  reset = () => {
    this.player?.seekTo(0, true)
    this.player?.pauseVideo()
    this.setVolume(100)
  }
  setVolume = (volume: number) => {
    clearInterval(this.fading)
    this.volume = volume
    this.player?.setVolume(volume)
  }
  // The player has no ramp, so the fade steps the volume ten times a second.
  fade = (to: number, seconds: number, then?: () => void) => {
    clearInterval(this.fading)
    const from = this.volume
    const start = performance.now()
    this.fading = setInterval(() => {
      const k = Math.min(1, (performance.now() - start) / (seconds * 1000))
      this.volume = Math.round(from + (to - from) * k)
      this.player?.setVolume(this.volume)
      if (k < 1) return
      clearInterval(this.fading)
      then?.()
    }, 100)
  }
  time = () => this.player?.getCurrentTime() ?? 0
  emit = (state: number) =>
    this.listeners.forEach((listener) => listener(state))
  onState = (listener: (state: number) => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }
}

export function Player({
  control,
  videoId,
  video,
  live,
  onMeta,
  onError,
}: {
  control: VideoControl
  videoId: string | null
  video?: { channel: string; seconds: number }
  live: boolean
  onMeta: (id: string, meta: VideoMeta) => void
  onError: (id: string) => void
}) {
  const host = useRef<HTMLDivElement>(null)
  const [time, setTime] = useState(0)

  const ready = useEffectEvent((player: YTPlayer) => {
    control.attach(player)
    if (videoId) player.cueVideoById(videoId)
  })
  const changed = useEffectEvent((state: number) => {
    const player = control.player
    if (
      player &&
      (state === PLAYER_STATE.CUED || state === PLAYER_STATE.PLAYING)
    ) {
      const data = player.getVideoData()
      const id = data.video_id ?? videoId
      if (id)
        onMeta(id, {
          durationSeconds: Math.round(player.getDuration()),
          title: data.title,
          channel: data.author,
        })
    }
    control.emit(state)
  })
  const failed = useEffectEvent((code: number) => {
    if (videoId && UNAVAILABLE_ERRORS.includes(code)) onError(videoId)
  })

  useEffect(() => {
    let off = false
    let player: YTPlayer | undefined
    void loadYouTube().then((YT) => {
      if (off || !host.current) return
      const target = document.createElement('div')
      host.current.append(target)
      player = new YT.Player(target, {
        playerVars: { playsinline: 1, rel: 0, origin: location.origin },
        events: {
          onReady: () => {
            if (player) ready(player)
          },
          onStateChange: (e) => changed(e.data),
          onError: (e) => failed(e.data),
        },
      })
    })
    return () => {
      off = true
      control.attach(undefined)
      player?.destroy()
    }
  }, [control])

  useEffect(() => {
    if (videoId) control.player?.cueVideoById(videoId)
  }, [control, videoId])

  useEffect(() => {
    if (!live) return undefined
    const id = setInterval(() => setTime(control.time()), 250)
    return () => clearInterval(id)
  }, [control, live])

  return (
    <div className="chill-yt" inert={!live} data-live={live || undefined}>
      <div className="chill-yt-screen" ref={host} />
      <div className="chill-yt-bar">
        <span>{video?.channel}</span>
        <span>
          {formatClock(time)} / {formatClock(video?.seconds ?? 0)}
        </span>
      </div>
    </div>
  )
}
