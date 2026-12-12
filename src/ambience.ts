import i18n from './i18n'

export const AMBIENCE = [
  'birds',
  'stream',
  'wind',
  'rain',
  'waves',
  'summerNight',
  'storm',
  'fireplace',
  'boat',
  'train',
  'city',
  'coffeeShop',
  'whiteNoise',
  'pinkNoise',
] as const
export type AmbienceId = (typeof AMBIENCE)[number]

// The sounds that are on, each with its volume from 1 to 100.
export type Mix = Partial<Record<AmbienceId, number>>

export const DEFAULT_LEVEL = 50

const FILES: Record<AmbienceId, string> = {
  birds: '/nature/birds.ogg',
  stream: '/nature/stream.ogg',
  wind: '/nature/wind.ogg',
  rain: '/nature/rain.ogg',
  waves: '/nature/waves.ogg',
  summerNight: '/nature/summer-night.ogg',
  storm: '/nature/storm.ogg',
  fireplace: '/nature/fireplace.ogg',
  boat: '/nature/boat.ogg',
  train: '/nature/train.ogg',
  city: '/nature/city.ogg',
  coffeeShop: '/nature/coffee-shop.ogg',
  whiteNoise: '/nature/white-noise.ogg',
  pinkNoise: '/nature/pink-noise.ogg',
}

export const ambienceName = (id: AmbienceId) => i18n.t(`ambience.${id}`)

export const mixIds = (mix: Mix) => AMBIENCE.filter((id) => mix[id])

// The sounds that are on, by name.
export const mixText = (mix: Mix) => mixIds(mix).map(ambienceName).join(', ')

export const sameMix = (a: Mix, b: Mix) =>
  AMBIENCE.every((id) => (a[id] ?? 0) === (b[id] ?? 0))

let context: AudioContext | undefined
const audio = () => (context ??= new AudioContext())

const buffers = new Map<AmbienceId, Promise<AudioBuffer>>()
const load = (id: AmbienceId) => {
  let buffer = buffers.get(id)
  if (!buffer) {
    buffer = fetch(FILES[id])
      .then((r) => r.arrayBuffer())
      .then((data) => audio().decodeAudioData(data))
    buffers.set(id, buffer)
  }
  return buffer
}

const ramp = (param: AudioParam, to: number, seconds: number) => {
  const now = audio().currentTime
  param.cancelScheduledValues(now)
  param.setValueAtTime(param.value, now)
  param.linearRampToValueAtTime(to, now + seconds)
}

interface Track {
  source: AudioBufferSourceNode
  gain: GainNode
}

// Plays a mix of looped sounds. Web Audio loops a decoded clip with no gap,
// and gain nodes set the volume where an audio element's volume is fixed
// (iPhones). One master gain fades the whole mix in and out.
export class AmbiencePlayer {
  private tracks = new Map<AmbienceId, Track>()
  private master: GainNode
  private stopped = false
  // The latest mix, as a newer set() can change a level while a file loads.
  private mix: Mix = {}

  constructor() {
    const ctx = audio()
    this.master = ctx.createGain()
    this.master.gain.value = 0
    this.master.connect(ctx.destination)
  }

  async set(mix: Mix) {
    this.mix = mix
    const ctx = audio()
    void ctx.resume()
    for (const [id, track] of this.tracks) {
      if (!mix[id]) {
        ramp(track.gain.gain, 0, 0.8)
        track.source.stop(ctx.currentTime + 0.8)
        this.tracks.delete(id)
      }
    }
    for (const id of mixIds(mix)) {
      const level = (mix[id] ?? 0) / 100
      const track = this.tracks.get(id)
      if (track) {
        track.gain.gain.setTargetAtTime(level, ctx.currentTime, 0.1)
        continue
      }
      const gain = ctx.createGain()
      gain.gain.value = 0
      gain.connect(this.master)
      const source = ctx.createBufferSource()
      source.loop = true
      this.tracks.set(id, { source, gain })
      source.buffer = await load(id)
      // Stopped, or turned off, while the file loaded.
      if (this.stopped || this.tracks.get(id)?.source !== source) continue
      source.connect(gain)
      source.start()
      ramp(gain.gain, (this.mix[id] ?? 0) / 100, 0.8)
    }
  }

  fade(to: number, seconds: number) {
    ramp(this.master.gain, to, seconds)
  }

  stop(seconds: number) {
    this.stopped = true
    this.fade(0, seconds)
    const at = audio().currentTime + seconds
    for (const { source } of this.tracks.values()) {
      if (source.buffer) source.stop(at)
    }
    this.tracks.clear()
  }
}
