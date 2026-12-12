import { afterEach, expect, it, vi } from 'vitest'
import { AmbiencePlayer } from './ambience'

afterEach(() => vi.unstubAllGlobals())

it('fades a sound to the newest level once its file loads', async () => {
  const ramps: number[] = []
  const param = () => ({
    value: 0,
    cancelScheduledValues: () => {},
    setValueAtTime: () => {},
    setTargetAtTime: () => {},
    linearRampToValueAtTime: (to: number) => ramps.push(to),
  })
  vi.stubGlobal(
    'AudioContext',
    class {
      currentTime = 0
      destination = {}
      resume = () => Promise.resolve()
      createGain = () => ({ gain: param(), connect: () => {} })
      createBufferSource = () => ({
        connect: () => {},
        start: () => {},
        stop: () => {},
      })
      decodeAudioData = () => Promise.resolve({})
    },
  )
  vi.stubGlobal('fetch', () =>
    Promise.resolve({ arrayBuffer: () => Promise.resolve(new ArrayBuffer(0)) }),
  )
  const player = new AmbiencePlayer()
  // The second level arrives while the file still loads.
  const first = player.set({ rain: 60 })
  await player.set({ rain: 20 })
  await first
  expect(ramps).toEqual([0.2])
})
