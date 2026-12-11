import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { VideoControl } from './player'
import { useSession, type RunVideo } from './session'
import { defaults, getData, update, type Setup } from './store'
import { PLAYER_STATE } from './youtube'

// jsdom cannot play audio.
vi.mock('./sounds', () => ({ playBell: vi.fn(), stopBells: vi.fn() }))

const setup: Setup = {
  ...defaults().setup,
  minutes: 1,
  offsets: [0, 60],
  warmup: 0,
}

const ID = 'dQw4w9WgXcQ'

describe('useSession', () => {
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: ['setInterval', 'clearInterval', 'Date', 'performance'],
    })
    update(() => defaults())
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('saves a finished bells sit', () => {
    const { result } = renderHook(() =>
      useSession(setup, 100, null, new VideoControl()),
    )
    act(() => {
      vi.advanceTimersByTime(61_000)
    })
    expect(result.current.phase).toBe('done')
    expect(getData().sessions).toMatchObject([
      {
        source: 'bells',
        satSeconds: 60,
        completed: true,
        bellOffsets: [0, 60],
      },
    ])
  })

  it('does not save a sit under a minute', () => {
    const { result } = renderHook(() =>
      useSession(setup, 100, null, new VideoControl()),
    )
    act(() => {
      vi.advanceTimersByTime(30_000)
    })
    act(() => result.current.end())
    expect(result.current.sat).toBe(30)
    expect(getData().sessions).toEqual([])
  })

  it('caps a video sit at the video length and counts the use', () => {
    update((data) => ({
      ...data,
      videos: [
        {
          youtubeId: ID,
          unavailable: false,
          useCount: 0,
          createdAt: new Date().toISOString(),
        },
      ],
    }))
    const video: RunVideo = { id: ID, title: 'T', channel: 'C', seconds: 120 }
    const control = new VideoControl()
    renderHook(() => useSession(setup, 100, video, control))
    act(() => control.emit(PLAYER_STATE.PLAYING))
    // Rewinding can play more than the length.
    act(() => {
      vi.advanceTimersByTime(150_000)
    })
    act(() => control.emit(PLAYER_STATE.ENDED))
    expect(getData().sessions).toMatchObject([
      { source: 'video', videoId: ID, satSeconds: 120, completed: true },
    ])
    expect(getData().videos[0]).toMatchObject({ useCount: 1 })
  })
})
