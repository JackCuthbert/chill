import { BELLS, type BellSound } from './model'

const elements = new Map<string, HTMLAudioElement>()

function audio(src: string): HTMLAudioElement {
  let element = elements.get(src)
  if (!element) {
    element = new Audio(src)
    element.preload = 'auto'
    elements.set(src, element)
  }
  return element
}

export function preloadBells() {
  for (const bell of Object.values(BELLS)) {
    audio(bell.short)
    audio(bell.long)
  }
}

export function stopBells() {
  for (const element of elements.values()) {
    element.pause()
    element.currentTime = 0
  }
}

export function playBell(sound: BellSound, long: boolean, volume: number) {
  const element = audio(long ? BELLS[sound].long : BELLS[sound].short)
  element.volume = Math.min(1, Math.max(0, volume / 100))
  element.currentTime = 0
  void element.play().catch(() => {})
  return element
}
