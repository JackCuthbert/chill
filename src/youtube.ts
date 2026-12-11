export const PLAYER_STATE = {
  ENDED: 0,
  PLAYING: 1,
  PAUSED: 2,
  BUFFERING: 3,
  CUED: 5,
} as const

export const UNAVAILABLE_ERRORS = [100, 101, 150]

export interface YTPlayer {
  playVideo(): void
  pauseVideo(): void
  seekTo(seconds: number, allowSeekAhead: boolean): void
  setVolume(volume: number): void
  cueVideoById(videoId: string): void
  getCurrentTime(): number
  getDuration(): number
  getVideoData(): { video_id?: string; title?: string; author?: string }
  destroy(): void
}

interface YTEvents {
  onReady: () => void
  onStateChange: (event: { data: number }) => void
  onError: (event: { data: number }) => void
}

export interface YTNamespace {
  Player: new (
    element: HTMLElement,
    options: {
      playerVars: Record<string, string | number>
      events: YTEvents
    },
  ) => YTPlayer
}

declare global {
  interface Window {
    YT?: YTNamespace
    onYouTubeIframeAPIReady?: () => void
  }
}

let loading: Promise<YTNamespace> | undefined

export function loadYouTube(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT)
  loading ??= new Promise((resolve) => {
    window.onYouTubeIframeAPIReady = () => {
      if (window.YT) resolve(window.YT)
    }
    document.head.append(
      Object.assign(document.createElement('script'), {
        src: 'https://www.youtube.com/iframe_api',
      }),
    )
  })
  return loading
}

export const VIDEO_ID = /^[\w-]{11}$/
export const watchUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`
export const thumbnail = (id: string) =>
  `https://i.ytimg.com/vi/${id}/mqdefault.jpg`

const YOUTUBE_HOST = /^(www\.|m\.)?youtube\.com$/

export function parseVideoId(text: string): string | null {
  const value = text.trim()
  if (VIDEO_ID.test(value)) return value
  let url: URL
  try {
    url = new URL(
      /^[a-z][a-z\d+.-]*:\/\//i.test(value) ? value : `https://${value}`,
    )
  } catch {
    return null
  }
  const [, first, second] = url.pathname.split('/')
  const id =
    url.hostname === 'youtu.be'
      ? first
      : YOUTUBE_HOST.test(url.hostname)
        ? first === 'watch'
          ? url.searchParams.get('v')
          : first === 'embed' || first === 'shorts'
            ? second
            : null
        : null
  return id && VIDEO_ID.test(id) ? id : null
}
