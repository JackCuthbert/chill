import { useSyncExternalStore } from 'react'
import { AMBIENCE, sameMix, type Mix } from './ambience'
import { SEEDS, SOUNDS, WARMUPS, placeBells, type BellSound } from './model'
import i18n, { LANGUAGES } from './i18n'
import { VIDEO_ID } from './youtube'

export const MIN_MINUTES = 1
export const MAX_MINUTES = 120

export interface Setup {
  source: 'bells' | 'video'
  videoId: string | null
  minutes: number
  offsets: number[]
  sound: BellSound
  endSound: BellSound
  warmup: number
  // Bells sessions only: the sounds, and a video marked for bells that plays
  // under them at its volume (1 to 100), fading in and out unless fade is off.
  ambience: Mix
  ambienceVideo: { id: string; volume: number; fade: boolean } | null
  // Video sessions only: the video's volume (1 to 100).
  videoVolume: number
}

export interface Preset {
  id: string
  name: string
  setup: Setup
}

export interface Video {
  youtubeId: string
  title?: string
  channel?: string
  durationSeconds?: number
  // Marked for bells: it plays under a bells session, as its background video.
  bells?: boolean
  unavailable: boolean
  useCount: number
  lastUsedAt?: string
  createdAt: string
}

export interface Session {
  id: string
  startedAt: string
  plannedSeconds: number
  satSeconds: number
  completed: boolean
  source: 'bells' | 'video'
  warmupSeconds: number
  bellSound?: BellSound
  lastBellSound?: BellSound
  bellOffsets: number[]
  videoId?: string
}

export const THEMES = ['system', 'light', 'dark'] as const
export type Theme = (typeof THEMES)[number]

export interface Data {
  setup: Setup
  volume: number
  theme: Theme
  // 'system' or a language code from src/locales.
  language: string
  presets: Preset[]
  videos: Video[]
  sessions: Session[]
}

const KEY = 'chill'
const FILE_KIND = 'chill-backup'
const FILE_VERSION = 1

// randomUUID exists only on secure pages; plain-HTTP LAN access needs this.
export const newId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('')

const seedPresets = (): Preset[] =>
  SEEDS.map((seed) => ({
    id: newId(),
    name: i18n.t(`seeds.${seed.name}`),
    setup: {
      source: 'bells',
      videoId: null,
      minutes: seed.minutes,
      offsets: placeBells(seed.minutes * 60, seed.interval),
      sound: seed.sound,
      endSound: seed.endSound,
      warmup: 10,
      ambience: {},
      ambienceVideo: null,
      videoVolume: 100,
    },
  }))

// The recommended videos on the About page and a rain video for bells, so a
// new library is not empty.
const SEED_VIDEOS: Pick<
  Video,
  'youtubeId' | 'title' | 'channel' | 'durationSeconds' | 'bells'
>[] = [
  {
    youtubeId: '3l6wOV7PT6s',
    title: 'Only Sitting | Immersive Meditation Guided by Thich Nhat Hanh',
    channel: 'Plum Village App',
    durationSeconds: 1223,
  },
  {
    youtubeId: 'MuVCFEqv1AY',
    title: 'Mooji ♥ Nothing Here But You ◦ Guided Meditation',
    channel: 'Mooji ♥ Answers',
    durationSeconds: 1200,
  },
  {
    youtubeId: 'bhWJF9FlBqM',
    title:
      'Relaxing Sound of Rain and Wind in Forest 1 Hour / Rain Drops Falling From Trees with Wind',
    channel: 'Relaxing Sounds Of Nature',
    durationSeconds: 3600,
    bells: true,
  },
]

const seedVideos = (): Video[] =>
  SEED_VIDEOS.map((v) =>
    Object.assign(
      { unavailable: false, useCount: 0, createdAt: new Date().toISOString() },
      v,
    ),
  )

export function defaults(): Data {
  const presets = seedPresets()
  return {
    setup: presets[0]!.setup,
    volume: 100,
    theme: 'system',
    language: 'system',
    presets,
    videos: seedVideos(),
    sessions: [],
  }
}

// Checks at the storage and import boundary. Anything else is dropped.
type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj =>
  typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown): v is string => typeof v === 'string'
const int = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max
const isBell = (v: unknown): v is BellSound =>
  SOUNDS.some((sound) => sound === v)
const isDate = (v: unknown): v is string =>
  str(v) && !Number.isNaN(Date.parse(v))
const isSource = (v: unknown): v is Setup['source'] =>
  v === 'bells' || v === 'video'

const ascending = (offsets: number[]) =>
  offsets.every((t, i) => i === 0 || t > (offsets[i - 1] ?? -1))

const offsetsFor = (v: unknown, duration: number): v is number[] =>
  Array.isArray(v) &&
  v.length >= 2 &&
  v.every((t) => int(t, 0, duration)) &&
  v[0] === 0 &&
  v.at(-1) === duration &&
  ascending(v)

// Older data has no mix; a bad one becomes silence rather than dropping the setup.
const readMix = (v: unknown): Mix =>
  isObj(v)
    ? Object.fromEntries(
        AMBIENCE.flatMap((id) => (int(v[id], 1, 100) ? [[id, v[id]]] : [])),
      )
    : {}

const readAmbienceVideo = (v: unknown): Setup['ambienceVideo'] =>
  isObj(v) && str(v['id']) && VIDEO_ID.test(v['id']) && int(v['volume'], 1, 100)
    ? { id: v['id'], volume: v['volume'], fade: v['fade'] !== false }
    : null

export function readSetup(v: unknown): Setup | null {
  if (!isObj(v)) return null
  const { source, videoId, minutes, offsets, sound, endSound, warmup } = v
  if (
    !isSource(source) ||
    !(videoId === null || (str(videoId) && VIDEO_ID.test(videoId))) ||
    !int(minutes, MIN_MINUTES, MAX_MINUTES) ||
    !offsetsFor(offsets, minutes * 60) ||
    !isBell(sound) ||
    !isBell(endSound) ||
    !int(warmup, 0, 3600) ||
    !WARMUPS.includes(warmup)
  )
    return null
  const ambienceVideo = readAmbienceVideo(v['ambienceVideo'])
  return {
    source,
    videoId,
    minutes,
    offsets,
    sound,
    endSound,
    warmup,
    // The sounds and a background video do not play together; the video wins.
    ambience: ambienceVideo ? {} : readMix(v['ambience']),
    ambienceVideo,
    videoVolume: int(v['videoVolume'], 1, 100) ? v['videoVolume'] : 100,
  }
}

function readPreset(v: unknown): Preset | null {
  if (!isObj(v) || !str(v['id']) || !str(v['name']) || !v['name'].trim())
    return null
  const setup = readSetup(v['setup'])
  return setup ? { id: v['id'], name: v['name'].trim(), setup } : null
}

function readVideo(v: unknown): Video | null {
  if (!isObj(v)) return null
  const { youtubeId, title, channel, durationSeconds, lastUsedAt } = v
  if (
    !str(youtubeId) ||
    !VIDEO_ID.test(youtubeId) ||
    typeof v['unavailable'] !== 'boolean' ||
    !int(v['useCount'], 0, Number.MAX_SAFE_INTEGER) ||
    !isDate(v['createdAt'])
  )
    return null
  return {
    youtubeId,
    unavailable: v['unavailable'],
    useCount: v['useCount'],
    createdAt: v['createdAt'],
    ...(str(title) ? { title } : {}),
    ...(str(channel) ? { channel } : {}),
    ...(int(durationSeconds, 1, 86_400) ? { durationSeconds } : {}),
    ...(isDate(lastUsedAt) ? { lastUsedAt } : {}),
    ...(v['bells'] === true ? { bells: true } : {}),
  }
}

function readSession(v: unknown): Session | null {
  if (!isObj(v)) return null
  const { id, startedAt, plannedSeconds, satSeconds, completed, source } = v
  const { warmupSeconds, bellSound, lastBellSound, bellOffsets, videoId } = v
  if (
    !str(id) ||
    !isDate(startedAt) ||
    !int(plannedSeconds, 1, 86_400) ||
    !int(satSeconds, 0, plannedSeconds) ||
    typeof completed !== 'boolean' ||
    !isSource(source) ||
    !int(warmupSeconds, 0, 3600) ||
    !Array.isArray(bellOffsets) ||
    !bellOffsets.every((t) => int(t, 0, plannedSeconds))
  )
    return null
  return {
    id,
    startedAt,
    plannedSeconds,
    satSeconds,
    completed,
    source,
    warmupSeconds,
    bellOffsets,
    ...(isBell(bellSound) ? { bellSound } : {}),
    ...(isBell(lastBellSound) ? { lastBellSound } : {}),
    ...(str(videoId) && VIDEO_ID.test(videoId) ? { videoId } : {}),
  }
}

const list = <T>(v: unknown, read: (item: unknown) => T | null): T[] =>
  Array.isArray(v) ? v.map(read).filter((item): item is T => item !== null) : []

export function readData(v: unknown): Data | null {
  if (!isObj(v)) return null
  const base = defaults()
  return {
    setup: readSetup(v['setup']) ?? base.setup,
    volume: int(v['volume'], 0, 100) ? v['volume'] : base.volume,
    theme: THEMES.find((t) => t === v['theme']) ?? base.theme,
    language:
      ['system', ...LANGUAGES].find((l) => l === v['language']) ??
      base.language,
    presets: list(v['presets'], readPreset),
    videos: list(v['videos'], readVideo),
    sessions: list(v['sessions'], readSession),
  }
}

function load(): Data {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw !== null) return readData(JSON.parse(raw)) ?? defaults()
  } catch {
    // unreadable storage falls back to the defaults
  }
  return defaults()
}

let data: Data = load()
const listeners = new Set<() => void>()

export const getData = () => data

export function update(change: (current: Data) => Data) {
  data = change(data)
  localStorage.setItem(KEY, JSON.stringify(data))
  for (const listener of listeners) listener()
}

export const updateVideo = (id: string, change: (video: Video) => Video) =>
  update((current) => ({
    ...current,
    videos: current.videos.map((v) => (v.youtubeId === id ? change(v) : v)),
  }))

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const useData = () => useSyncExternalStore(subscribe, getData)

export function exportFile(current: Data): string {
  const { presets, videos, sessions } = current
  return JSON.stringify(
    {
      kind: FILE_KIND,
      version: FILE_VERSION,
      exportedAt: new Date().toISOString(),
      presets,
      videos,
      sessions,
    },
    null,
    2,
  )
}

export interface ImportResult {
  presets: number
  videos: number
  sessions: number
}

const mergeBy = <T>(current: T[], incoming: T[], key: (item: T) => string) => {
  const known = new Set(current.map(key))
  const added = incoming.filter((item) => !known.has(key(item)))
  return { merged: [...current, ...added], added: added.length }
}

// Import merges: items already here are kept, new ones are added.
export function importFile(
  current: Data,
  text: string,
): { data: Data; result: ImportResult } {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error(i18n.t('backup.notJson'))
  }
  if (!isObj(parsed) || parsed['kind'] !== FILE_KIND)
    throw new Error(i18n.t('backup.notBackup'))
  if (parsed['version'] !== FILE_VERSION)
    throw new Error(i18n.t('backup.newer'))
  const presets = mergeBy(
    current.presets,
    list(parsed['presets'], readPreset),
    (p) => p.id,
  )
  const videos = mergeBy(
    current.videos,
    list(parsed['videos'], readVideo),
    (v) => v.youtubeId,
  )
  const sessions = mergeBy(
    current.sessions,
    list(parsed['sessions'], readSession),
    (s) => s.id,
  )
  return {
    data: {
      ...current,
      presets: presets.merged,
      videos: videos.merged,
      sessions: sessions.merged.toSorted((a, b) =>
        b.startedAt.localeCompare(a.startedAt),
      ),
    },
    result: {
      presets: presets.added,
      videos: videos.added,
      sessions: sessions.added,
    },
  }
}

export const sameSetup = (a: Setup, b: Setup) =>
  a.source === b.source &&
  a.videoId === b.videoId &&
  a.minutes === b.minutes &&
  a.sound === b.sound &&
  a.endSound === b.endSound &&
  a.warmup === b.warmup &&
  sameMix(a.ambience, b.ambience) &&
  a.ambienceVideo?.id === b.ambienceVideo?.id &&
  a.ambienceVideo?.volume === b.ambienceVideo?.volume &&
  a.ambienceVideo?.fade === b.ambienceVideo?.fade &&
  // Only a video session plays at this volume.
  (a.source !== 'video' || a.videoVolume === b.videoVolume) &&
  a.offsets.length === b.offsets.length &&
  a.offsets.every((t, i) => t === b.offsets[i])
