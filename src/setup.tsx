import {
  LuBell,
  LuChevronLeft,
  LuChevronRight,
  LuBird,
  LuCloudRain,
  LuDroplets,
  LuMoon,
  LuShell,
  LuWind,
  LuCloudLightning,
  LuFlame,
  LuSailboat,
  LuTrainFront,
  LuBuilding2,
  LuCoffee,
  LuAudioLines,
  LuAudioWaveform,
  LuCheck,
  LuBellRing,
  LuLeaf,
  LuMonitorPlay,
  LuPencil,
  LuPlay,
  LuPlus,
  LuSquare,
  LuTrash2,
  LuVolumeX,
  LuWaves,
  LuX,
} from 'react-icons/lu'
import {
  Fragment,
  startTransition,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { useTranslation } from 'react-i18next'
import { Drawer } from '@base-ui/react/drawer'
import {
  AMBIENCE,
  AmbiencePlayer,
  ambienceName,
  DEFAULT_LEVEL,
  mixIds,
  mixText,
  type AmbienceId,
  type Mix,
} from './ambience'
import i18n from './i18n'
import {
  bellName,
  DURATIONS,
  SOUNDS,
  WARMUPS,
  formatClock,
  intervalOf,
  intervalOptions,
  patternLabel,
  placeBells,
  type BellSound,
  type Interval,
} from './model'
import { playBell, stopBells } from './sounds'
import {
  MAX_MINUTES,
  MIN_MINUTES,
  newId,
  sameSetup,
  update,
  useData,
  type Preset,
  type Setup,
  type Video,
} from './store'
import { NoMatch, useVideoFilter, VideoFilter } from './filter'
import { Timeline } from './timeline'
import {
  Button,
  Confirm,
  Dialog,
  Field,
  Infotip,
  Input,
  MenuSwitch,
  OptionsMenu,
  Panel,
  RadioList,
  Section,
  SkeletonEmpty,
  Slider,
  Stepper,
  Switch,
  buttonClass,
  type RadioOption,
  Tooltip,
} from './ui'
import { thumbnail } from './youtube'

const shortBell = (sound: BellSound) => i18n.t(`bells.${sound}.short`)

// The video a bells session plays under the bells, while it is still marked
// for bells and can play.
export const underVideo = (setup: Setup, videos: Video[]) =>
  videos.find(
    (v) => v.youtubeId === setup.ambienceVideo?.id && v.bells && !v.unavailable,
  )

// The video a video session plays. A video marked for bells plays only under
// a bells session.
export const guidedVideo = (setup: Setup, videos: Video[]) =>
  videos.find((v) => v.youtubeId === setup.videoId && !v.bells)

// What plays under the bells: the background video, else the sounds.
const ambienceText = (setup: Setup, videos: Video[]) => {
  const video = underVideo(setup, videos)
  return video ? (video.title ?? video.youtubeId) : mixText(setup.ambience)
}

// What Session settings holds: the length, the bell pattern and the bells.
function timing(setup: Setup) {
  const { t } = i18n
  const bells =
    setup.sound === setup.endSound
      ? shortBell(setup.sound)
      : t('setup.bellsThen', {
          first: shortBell(setup.sound),
          last: shortBell(setup.endSound),
        })
  return [
    t('common.minutes', { n: setup.minutes }),
    patternLabel(setup.offsets, setup.minutes * 60),
    bells,
  ].join(' · ')
}

export function summary(setup: Setup, videos: Video[]) {
  const { t } = i18n
  if (setup.source === 'video')
    return t('common.videoLine', {
      title: guidedVideo(setup, videos)?.title ?? t('setup.noVideo'),
    })
  const ambience = ambienceText(setup, videos)
  return [timing(setup), ...(ambience ? [ambience] : [])].join(' · ')
}

const change = (next: Partial<Setup>) =>
  update((data) => ({ ...data, setup: { ...data.setup, ...next } }))

const intervalKey = (i: Interval) => String(i)
const CUSTOM = 'custom'

const preview = (offsets: number[], duration: number) => (
  <span className="pattern-preview" aria-hidden="true">
    {offsets.map((at) => (
      <i key={at} style={{ left: `${(at / duration) * 100}%` }} />
    ))}
  </span>
)

function BellPreview({ sound, volume }: { sound: BellSound; volume: number }) {
  const { t } = useTranslation()
  const [playing, setPlaying] = useState(false)
  useEffect(() => {
    if (!playing) return undefined
    const element = playBell(sound, false, volume)
    const end = () => setPlaying(false)
    element.addEventListener('ended', end)
    return () => {
      element.removeEventListener('ended', end)
      stopBells()
    }
  }, [playing, sound, volume])
  return (
    <Button
      size="sm"
      variant="ghost"
      aria-label={t(playing ? 'setup.stopBell' : 'setup.playBell', {
        bell: bellName(sound),
      })}
      onClick={() => setPlaying((p) => !p)}
    >
      {playing ? <LuSquare /> : <LuPlay />}
      {playing ? t('setup.stop') : t('setup.play')}
    </Button>
  )
}

export const AMBIENCE_ICONS = {
  birds: LuBird,
  stream: LuDroplets,
  wind: LuWind,
  rain: LuCloudRain,
  waves: LuShell,
  summerNight: LuMoon,
  storm: LuCloudLightning,
  fireplace: LuFlame,
  boat: LuSailboat,
  train: LuTrainFront,
  city: LuBuilding2,
  coffeeShop: LuCoffee,
  whiteNoise: LuAudioWaveform,
  pinkNoise: LuAudioLines,
}

// Plays the mix while the sheet is open, and follows changes to it.
function MixPreview({ mix }: { mix: Mix }) {
  const { t } = useTranslation()
  const player = useRef<AmbiencePlayer | null>(null)
  const [playing, setPlaying] = useState(false)
  const empty = mixIds(mix).length === 0

  useEffect(() => {
    if (playing) void player.current?.set(mix)
  }, [playing, mix])

  useEffect(() => () => player.current?.stop(0.5), [])

  const toggle = () => {
    if (playing) {
      player.current?.stop(1)
      player.current = null
    } else {
      player.current = new AmbiencePlayer()
      player.current.fade(1, 1)
    }
    setPlaying(!playing)
  }

  return (
    <Button
      size="sm"
      variant="ghost"
      disabled={empty && !playing}
      onClick={toggle}
    >
      {playing ? <LuSquare /> : <LuPlay />}
      {playing ? t('ambience.stop') : t('ambience.play')}
    </Button>
  )
}

// A menu row that opens one view of the session sheet; without onOpen, a
// plain row that only shows the summary.
function DrillRow({
  title,
  meta,
  onOpen,
}: {
  title: string
  meta: string
  onOpen?: () => void
}) {
  const text = (
    <span className="drill-text">
      <span className="drill-title">{title}</span>
      <span className="drill-summary">{meta}</span>
    </span>
  )
  if (!onOpen) return <div className="drill-row">{text}</div>
  return (
    <button type="button" className="drill-row" onClick={onOpen}>
      {text}
      <LuChevronRight className="drill-chevron" aria-hidden="true" />
    </button>
  )
}

// One choice in the Sound mixer grid: a sound, or Off.
function AmbienceTile({
  icon,
  label,
  checked,
  onChange,
}: {
  icon: ReactNode
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label className="radio">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.currentTarget.checked)}
      />
      <span className="radio-dot" aria-hidden="true" />
      {icon}
      <span className="radio-text">
        <span className="radio-label">{label}</span>
      </span>
    </label>
  )
}

// The sounds and a background video cannot play together, so turning on a
// sound while a video is picked asks first.
function AmbienceSection({
  mix,
  video,
}: {
  mix: Mix
  video: Video | undefined
}) {
  const { t } = useTranslation()
  const on = mixIds(mix)
  const [pending, setPending] = useState<AmbienceId | null>(null)
  const toggle = (id: AmbienceId, checked: boolean) => {
    if (checked && video) return setPending(id)
    const next = { ...mix }
    if (checked) next[id] = DEFAULT_LEVEL
    else delete next[id]
    change({ ambience: next })
  }
  return (
    <>
      <Section title={t('ambience.sounds')}>
        <div
          className="radios radios-cards ambience-tiles"
          role="group"
          aria-label={t('ambience.title')}
        >
          <AmbienceTile
            icon={<LuVolumeX />}
            label={t('ambience.off')}
            checked={on.length === 0}
            onChange={() => change({ ambience: {} })}
          />
          {AMBIENCE.map((id) => {
            const Icon = AMBIENCE_ICONS[id]
            return (
              <AmbienceTile
                key={id}
                icon={<Icon />}
                label={ambienceName(id)}
                checked={on.includes(id)}
                onChange={(checked) => toggle(id, checked)}
              />
            )
          })}
        </div>
      </Section>
      {on.length > 0 ? (
        <Section title={t('setup.volume')} aside={<MixPreview mix={mix} />}>
          <Panel>
            {on.map((id) => {
              const Icon = AMBIENCE_ICONS[id]
              return (
                <Field
                  key={id}
                  label={
                    <span className="mixer-label">
                      <Icon aria-hidden="true" />
                      {ambienceName(id)}
                    </span>
                  }
                  value={`${mix[id] ?? 0}%`}
                >
                  <Slider
                    label={t('ambience.volume', { name: ambienceName(id) })}
                    min={1}
                    max={100}
                    value={mix[id] ?? DEFAULT_LEVEL}
                    onChange={(level) =>
                      change({ ambience: { ...mix, [id]: level } })
                    }
                  />
                </Field>
              )
            })}
          </Panel>
        </Section>
      ) : null}
      <Confirm
        open={pending !== null}
        title={t('ambience.videoOnTitle')}
        description={t('ambience.videoOnText', {
          sound: pending ? ambienceName(pending) : '',
        })}
        action={t('ambience.videoOnAction', {
          sound: pending ? ambienceName(pending) : '',
        })}
        onConfirm={() => {
          if (pending)
            change({
              ambience: { [pending]: DEFAULT_LEVEL },
              ambienceVideo: null,
            })
          setPending(null)
        }}
        onClose={() => setPending(null)}
      />
    </>
  )
}

const BELL_ICONS = { temple: LuBellRing, bowl: LuWaves, zen: LuLeaf }

const bellOptions = (): RadioOption<BellSound>[] =>
  SOUNDS.map((s) => {
    const Icon = BELL_ICONS[s]
    return {
      value: s,
      icon: <Icon className={`bell-icon chill-bell-${s}`} />,
      label: shortBell(s),
      meta: i18n.t(`bells.${s}.tone`),
    }
  })

function PresetSection({
  current,
  fresh,
  onPick,
}: {
  current: Preset | undefined
  // A preset just saved, which glows once.
  fresh: string | null
  onPick: (preset: Preset) => void
}) {
  const { t } = useTranslation()
  const { presets, videos } = useData()
  const [editing, setEditing] = useState(false)
  const [removing, setRemoving] = useState<Preset | null>(null)
  const meta = (p: Preset) => summary(p.setup, videos)

  // An empty name keeps the old one.
  const renamePreset = (id: string, field: HTMLElement) => {
    const name = field.textContent.trim()
    if (!name) {
      field.textContent = presets.find((p) => p.id === id)?.name ?? ''
      return
    }
    update((data) => ({
      ...data,
      presets: data.presets.map((p) => (p.id === id ? { ...p, name } : p)),
    }))
  }

  return (
    <>
      <Section
        title={t('setup.preset')}
        aside={
          <Button
            size="sm"
            variant={editing ? 'secondary' : 'ghost'}
            onClick={() => setEditing(!editing)}
          >
            {editing ? <LuCheck /> : <LuPencil />}
            {editing ? t('common.done') : t('setup.edit')}
          </Button>
        }
      >
        {editing ? (
          // Same cards as the radio list, so nothing moves: the
          // name becomes editable and the dot becomes Delete.
          <div className="radios radios-cards radios-wide radios-editing">
            {presets.map((p) => (
              <div className="radio" key={p.id}>
                <span className="radio-text">
                  <span
                    className="radio-label"
                    role="textbox"
                    aria-label={t('setup.nameOf', { name: p.name })}
                    contentEditable="plaintext-only"
                    suppressContentEditableWarning
                    onBlur={(e) => renamePreset(p.id, e.currentTarget)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        e.currentTarget.blur()
                      }
                      if (e.key === 'Escape') {
                        e.stopPropagation()
                        e.currentTarget.textContent = p.name
                        e.currentTarget.blur()
                      }
                    }}
                  >
                    {p.name}
                  </span>
                  <span className="radio-meta">{meta(p)}</span>
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  className="radio-delete"
                  aria-label={t('setup.deleteName', { name: p.name })}
                  onClick={() => setRemoving(p)}
                >
                  <LuTrash2 />
                </Button>
              </div>
            ))}
          </div>
        ) : (
          <RadioList
            layout="cards"
            wide
            label={t('setup.preset')}
            value={current?.id ?? null}
            options={presets.map((p) => ({
              value: p.id,
              label: p.name,
              meta: meta(p),
              ...(p.id === fresh ? { className: 'radio-fresh' } : {}),
            }))}
            onChange={(id) => {
              const preset = presets.find((p) => p.id === id)
              if (preset) onPick(preset)
            }}
          />
        )}
      </Section>
      <Confirm
        open={removing !== null}
        title={t('setup.deleteTitle')}
        description={t('setup.deleteText', {
          name: removing?.name ?? t('setup.thisPreset'),
        })}
        action={t('common.delete')}
        onConfirm={() => {
          const id = removing?.id
          update((data) => ({
            ...data,
            presets: data.presets.filter((p) => p.id !== id),
          }))
          setRemoving(null)
        }}
        onClose={() => setRemoving(null)}
      />
    </>
  )
}

// A choice of no video, first in the list.
const NO_VIDEO = 'none'

// The picked video's options, under the video list: its volume, then any
// options for this kind of video.
function VideoOptions({
  volume,
  onVolume,
  children,
}: {
  volume: number
  onVolume: (volume: number) => void
  children?: ReactNode
}) {
  const { t } = useTranslation()
  return (
    <Section title={t('setup.options')}>
      <Panel>
        <Field label={t('setup.videoVolume')} value={`${volume}%`}>
          <Slider
            label={t('setup.videoVolume')}
            min={1}
            max={100}
            value={volume}
            onChange={onVolume}
          />
        </Field>
        {children}
      </Panel>
    </Section>
  )
}

// A video list: the videos for a video session, or with bells, the videos
// marked for bells. onLibrary closes the sheet as a link leaves for the
// Library page.
function VideoSection({
  value,
  bells,
  onChange,
  onNone,
  onLibrary,
}: {
  value: string | null
  bells: boolean
  onChange: (id: string) => void
  // Offers None first in the list, which calls this.
  onNone?: () => void
  onLibrary: () => void
}) {
  const { t } = useTranslation()
  const { videos } = useData()
  const filter = useVideoFilter()
  const usable = videos.filter(
    (v) => !v.unavailable && (v.bells === true) === bells,
  )
  const shown = usable.filter(filter.matches)
  // A picked video shows alone, so it is easy to see in a long list; Change
  // opens the list again.
  const picked = usable.find((v) => v.youtubeId === value)
  const [changing, setChanging] = useState(false)
  const listing = changing || !picked
  const option = (v: Video) => ({
    value: v.youtubeId,
    image: thumbnail(v.youtubeId),
    label: v.title ?? v.youtubeId,
    meta: v.durationSeconds
      ? formatClock(v.durationSeconds)
      : t('setup.lengthUnknown'),
  })

  return (
    <Section
      title={t('setup.video')}
      aside={
        usable.length === 0 ? null : !listing ? (
          <Button variant="ghost" size="sm" onClick={() => setChanging(true)}>
            {t('setup.change')}
          </Button>
        ) : (
          <span className="field-actions">
            {picked ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setChanging(false)}
              >
                {t('common.cancel')}
              </Button>
            ) : null}
            <VideoFilter filter={filter} />
            <Tooltip label={t('setup.addVideo')}>
              <a
                href="#/library"
                className={`${buttonClass('ghost', 'sm')} btn-icon`}
                aria-label={t('setup.addVideo')}
                onClick={onLibrary}
              >
                <LuPlus />
              </a>
            </Tooltip>
          </span>
        )
      }
    >
      {usable.length === 0 ? (
        <SkeletonEmpty
          title={t(bells ? 'setup.noBellVideos' : 'setup.noVideos')}
          action={
            <a
              href="#/library"
              className={buttonClass('secondary', 'sm')}
              onClick={onLibrary}
            >
              <LuPlus />
              {t('setup.addVideo')}
            </a>
          }
        >
          {t(bells ? 'setup.markInLibrary' : 'setup.addOnLibrary')}
        </SkeletonEmpty>
      ) : (
        <>
          {!listing ? (
            <RadioList
              layout="cards"
              wide
              label={t('setup.video')}
              value={picked.youtubeId}
              options={[option(picked)]}
              onChange={() => setChanging(true)}
            />
          ) : shown.length === 0 ? (
            <NoMatch onClear={filter.clear} />
          ) : (
            <RadioList
              layout="cards"
              wide
              label={t('setup.video')}
              value={value ?? (onNone ? NO_VIDEO : null)}
              options={[
                ...(onNone
                  ? [
                      {
                        value: NO_VIDEO,
                        icon: <LuVolumeX />,
                        label: t('setup.noBackground'),
                      },
                    ]
                  : []),
                ...shown.map(option),
              ]}
              onChange={(id) => {
                setChanging(false)
                if (id === NO_VIDEO) onNone?.()
                else onChange(id)
              }}
            />
          )}
        </>
      )}
    </Section>
  )
}

// The Background video view. The sounds and a background video cannot play
// together, so picking a video while sounds are on asks first; see
// AmbienceSection.
function BackgroundSection({ onLibrary }: { onLibrary: () => void }) {
  const { t } = useTranslation()
  const { setup, videos } = useData()
  const [pending, setPending] = useState<string | null>(null)
  const under = underVideo(setup, videos)
  // The picked video's settings, while it is still marked.
  const background = under ? setup.ambienceVideo : null
  const play = (id: string) =>
    change({
      ambienceVideo: {
        id,
        volume: setup.ambienceVideo?.volume ?? DEFAULT_LEVEL,
        fade: setup.ambienceVideo?.fade ?? true,
      },
      ambience: {},
    })
  return (
    <>
      <VideoSection
        value={under?.youtubeId ?? null}
        bells
        onNone={() => change({ ambienceVideo: null })}
        onChange={(id) => {
          if (mixIds(setup.ambience).length === 0) play(id)
          else setPending(id)
        }}
        onLibrary={onLibrary}
      />
      {background ? (
        <VideoOptions
          volume={background.volume}
          onVolume={(level) =>
            change({ ambienceVideo: { ...background, volume: level } })
          }
        >
          <Field label={t('setup.fade')} hint={t('setup.fadeHint')} inline>
            <Switch
              label={t('setup.fade')}
              checked={background.fade}
              onChange={(fade) =>
                change({ ambienceVideo: { ...background, fade } })
              }
            />
          </Field>
        </VideoOptions>
      ) : null}
      <Confirm
        open={pending !== null}
        title={t('setup.mixerOnTitle')}
        description={t('setup.mixerOnText', {
          sounds: mixText(setup.ambience),
        })}
        action={t('setup.mixerOnAction')}
        onConfirm={() => {
          if (pending) play(pending)
          setPending(null)
        }}
        onClose={() => setPending(null)}
      />
    </>
  )
}

export function SetupSheet({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { t } = useTranslation()
  const { setup, presets, videos, volume } = useData()
  const [naming, setNaming] = useState<string | null>(null)
  const [fresh, setFresh] = useState<string | null>(null)
  // Show the new preset: scroll to it while it glows, then let it go.
  useEffect(() => {
    if (!fresh) return undefined
    document
      .querySelector('.radio-fresh')
      ?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' })
    const timer = setTimeout(() => setFresh(null), 2400)
    return () => clearTimeout(timer)
  }, [fresh])
  // The open view (none is the menu), and the way it last moved, for the slide.
  // swap is the way the last session type change moved; any view change
  // clears it.
  const [drill, setDrill] = useState<{
    view: 'settings' | 'ambience' | 'video' | null
    dir: 'in' | 'out' | null
    swap?: 'in' | 'out'
  }>({ view: null, dir: null })
  const [selected, setSelected] = useState<number | null>(null)
  // Off with matching bells shows the closing bell cards before one is picked.
  const [splitPicked, setSplitPicked] = useState(false)
  const split = splitPicked || setup.sound !== setup.endSound
  const [customPicked, setCustomPicked] = useState(false)
  // The length the pattern cards follow while the slider moves, so cards do
  // not flash in and out at each step. Null when the slider is at rest.
  const [held, setHeld] = useState<number | null>(null)
  const settle = useRef<ReturnType<typeof setTimeout>>(undefined)
  const patterns = intervalOptions(held ?? setup.minutes)
  const current = presets.find((p) => sameSetup(p.setup, setup))
  const duration = setup.minutes * 60
  const interval = intervalOf(setup.offsets, duration)
  const custom =
    customPicked ||
    interval === null ||
    !patterns.some((o) => o.value === interval)

  // The slider waits before the cards change; the pick buttons do not.
  const setMinutes = (minutes: number, wait = 300) => {
    // Custom bells go back to start and end, and Custom stays picked.
    const keep = custom ? 0 : (interval ?? 0)
    if (custom) setCustomPicked(true)
    const fits = keep === 0 || keep === 'half' || keep < minutes
    setSelected(null)
    setHeld((h) => h ?? setup.minutes)
    change({ minutes, offsets: placeBells(minutes * 60, fits ? keep : 0) })
    clearTimeout(settle.current)
    settle.current = setTimeout(() => {
      // Bells that do not divide the new length evenly go back to start and end.
      if (!intervalOptions(minutes).some((o) => o.value === keep))
        change({ offsets: placeBells(minutes * 60, 0) })
      // A transition, so the cards animate in and out.
      startTransition(() => setHeld(null))
    }, wait)
  }
  const savePreset = () => {
    const name = naming?.trim()
    if (!name) return
    const id = newId()
    update((data) => ({
      ...data,
      presets: [...data.presets, { id, name, setup: data.setup }],
    }))
    setNaming(null)
    setFresh(id)
    // Back to the menu, where the new preset shows as picked.
    if (drill.view) setDrill({ view: null, dir: 'out' })
  }

  const settleField = (
    <Field label={t('setup.settleIn')} hint={t('setup.settleHint')} inline>
      <Stepper
        label={t('setup.settleIn')}
        value={setup.warmup}
        values={WARMUPS}
        format={(w) =>
          w === 0 ? t('setup.off') : t('setup.seconds', { n: w })
        }
        onChange={(warmup) => change({ warmup })}
      />
    </Field>
  )
  // Every setting the menu row opens, in one view: timing, then sound.
  const settings = (
    <>
      <Section title={t('setup.timing')}>
        <Panel>
          <Field
            label={t('setup.length')}
            value={t('common.minutes', { n: setup.minutes })}
          >
            <Slider
              label={t('setup.lengthMinutes')}
              min={MIN_MINUTES}
              max={MAX_MINUTES}
              value={setup.minutes}
              onChange={setMinutes}
              picks={DURATIONS}
              format={(n) => t('setup.lengthPick', { n })}
              onPick={(m) => setMinutes(m, 0)}
            />
          </Field>
          {settleField}
          <Field
            label={t('setup.pattern')}
            aside={
              <Infotip label={t('setup.patternAbout')}>
                {t('setup.patternHelp')}
              </Infotip>
            }
          >
            <RadioList
              layout="cards"
              label={t('setup.bellPattern')}
              value={custom ? CUSTOM : intervalKey(interval ?? 0)}
              options={[
                ...patterns.map((o) => ({
                  value: intervalKey(o.value),
                  label: o.label,
                  extra: preview(placeBells(duration, o.value), duration),
                })),
                {
                  value: CUSTOM,
                  label: t('setup.custom'),
                  // A small editor at work: bells are added, moved
                  // and removed between the fixed start and end.
                  extra: (
                    <span
                      className="pattern-preview pattern-mini"
                      aria-hidden="true"
                    >
                      <i style={{ left: '0%' }} />
                      <i style={{ left: '100%' }} />
                      <i className="pattern-mini-add" />
                      <i className="pattern-mini-move" />
                    </span>
                  ),
                },
              ]}
              onChange={(key) => {
                setSelected(null)
                if (key === CUSTOM) return setCustomPicked(true)
                const picked = patterns.find(
                  (o) => intervalKey(o.value) === key,
                )
                if (!picked) return
                setCustomPicked(false)
                change({ offsets: placeBells(duration, picked.value) })
              }}
            />
            {/* Opens when Custom is picked; inert while closed. */}
            <div className="pattern-editor" inert={!custom}>
              <div>
                <Panel className="pattern-custom">
                  <span className="pattern-custom-head">
                    <span className="pattern-custom-title">
                      {t('timeline.title')}
                    </span>
                    <Infotip label={t('timeline.about')}>
                      {t('timeline.help')}
                    </Infotip>
                  </span>
                  <Timeline
                    duration={duration}
                    offsets={setup.offsets}
                    sound={setup.sound}
                    endSound={setup.endSound}
                    selected={selected}
                    onSelect={setSelected}
                    onChange={(offsets) => change({ offsets })}
                  />
                </Panel>
              </div>
            </div>
          </Field>
        </Panel>
      </Section>
      <Section title={t('setup.sound')}>
        <Panel>
          <Field
            label={t('setup.bell')}
            aside={
              <span className="field-actions">
                <OptionsMenu label={t('setup.bellOptions')} tooltip small>
                  <MenuSwitch
                    icon={<LuBell />}
                    label={t('setup.sameClosing')}
                    checked={!split}
                    onChange={(same) => {
                      setSplitPicked(!same)
                      if (same) change({ endSound: setup.sound })
                    }}
                  />
                </OptionsMenu>
                <BellPreview sound={setup.sound} volume={volume} />
              </span>
            }
          >
            <RadioList
              layout="cards"
              label={t('setup.bell')}
              value={setup.sound}
              options={bellOptions()}
              onChange={(sound) =>
                change(split ? { sound } : { sound, endSound: sound })
              }
            />
            {/* A different closing bell is picked under the first. */}
            {split ? (
              <div className="closing-bell">
                <div className="field-row field-sub">
                  <span>{t('setup.closingBell')}</span>
                  <BellPreview sound={setup.endSound} volume={volume} />
                </div>
                <RadioList
                  layout="cards"
                  label={t('setup.closingBellLabel')}
                  value={setup.endSound}
                  options={bellOptions()}
                  onChange={(endSound) => change({ endSound })}
                />
              </div>
            ) : null}
          </Field>
          <Field label={t('setup.volume')} value={`${volume}%`}>
            <Slider
              label={t('setup.bellVolume')}
              min={0}
              max={100}
              value={volume}
              onChange={(next) => update((data) => ({ ...data, volume: next }))}
            />
          </Field>
        </Panel>
      </Section>
    </>
  )
  const typeSection = (
    <Section title={t('setup.type')}>
      <RadioList
        layout="cards"
        label={t('setup.sessionType')}
        value={setup.source}
        options={[
          {
            value: 'bells',
            icon: <LuBell />,
            label: t('setup.bells'),
            meta: t('setup.bellsMeta'),
          },
          {
            value: 'video',
            icon: <LuMonitorPlay />,
            label: t('setup.video'),
            meta: t('setup.videoMeta'),
          },
        ]}
        onChange={(source) => {
          change({ source })
          // Video is the right card, so its parts slide in from the right.
          setDrill((d) => ({ ...d, swap: source === 'video' ? 'in' : 'out' }))
        }}
      />
    </Section>
  )
  const ambienceMeta = mixText(setup.ambience) || t('ambience.off')
  const under = underVideo(setup, videos)
  const underMeta = under
    ? (under.title ?? under.youtubeId)
    : t('setup.noBackground')
  const guided = guidedVideo(setup, videos)

  return (
    <Drawer.Root
      open={open}
      onOpenChange={onOpenChange}
      // Opens on the menu again, once the sheet has slid away.
      onOpenChangeComplete={(o) => {
        if (!o) setDrill({ view: null, dir: null })
      }}
      swipeDirection="right"
    >
      <Drawer.Portal>
        <Drawer.Backdrop className="backdrop" />
        <Drawer.Viewport className="sheet-viewport">
          <Drawer.Popup className="sheet">
            <div className="sheet-head">
              {drill.view ? (
                <Button
                  variant="ghost"
                  className="btn-icon drill-back"
                  aria-label={t('common.back')}
                  onClick={() => setDrill({ view: null, dir: 'out' })}
                >
                  <LuChevronLeft />
                </Button>
              ) : null}
              <Drawer.Title className="sheet-title">
                {drill.view === 'settings'
                  ? t('setup.settings')
                  : drill.view === 'ambience'
                    ? t('ambience.title')
                    : drill.view === 'video'
                      ? t('setup.backgroundVideo')
                      : t('setup.configure')}
              </Drawer.Title>
              <Drawer.Close
                className={`${buttonClass('ghost')} btn-icon`}
                aria-label={t('common.close')}
              >
                <LuX />
              </Drawer.Close>
            </div>
            <Drawer.Content
              className="sheet-body"
              key={drill.view ?? 'menu'}
              data-drill={drill.dir ?? undefined}
              data-swap={drill.swap}
            >
              {drill.view === 'settings' ? (
                settings
              ) : drill.view === 'ambience' ? (
                <AmbienceSection mix={setup.ambience} video={under} />
              ) : drill.view === 'video' ? (
                <BackgroundSection onLibrary={() => onOpenChange(false)} />
              ) : (
                <>
                  {typeSection}
                  {/* Keyed by type, so a type change remounts and slides in
                      everything below Type. See docs/design.md. */}
                  {setup.source === 'bells' ? (
                    <Fragment key="bells">
                      {presets.length > 0 ? (
                        <PresetSection
                          current={current}
                          fresh={fresh}
                          onPick={(preset) => {
                            setSelected(null)
                            setCustomPicked(false)
                            change(preset.setup)
                          }}
                        />
                      ) : null}
                      <Section title={t('setup.configureSection')}>
                        <Panel>
                          <DrillRow
                            title={t('setup.settings')}
                            meta={timing(setup)}
                            onOpen={() =>
                              setDrill({ view: 'settings', dir: 'in' })
                            }
                          />
                          <DrillRow
                            title={t('ambience.title')}
                            meta={ambienceMeta}
                            onOpen={() =>
                              setDrill({ view: 'ambience', dir: 'in' })
                            }
                          />
                          <DrillRow
                            title={t('setup.backgroundVideo')}
                            meta={underMeta}
                            onOpen={() =>
                              setDrill({ view: 'video', dir: 'in' })
                            }
                          />
                        </Panel>
                      </Section>
                    </Fragment>
                  ) : (
                    <Fragment key="video">
                      <VideoSection
                        value={setup.videoId}
                        bells={false}
                        onChange={(videoId) => change({ videoId })}
                        onLibrary={() => onOpenChange(false)}
                      />
                      {guided && !guided.unavailable ? (
                        <VideoOptions
                          volume={setup.videoVolume}
                          onVolume={(videoVolume) => change({ videoVolume })}
                        />
                      ) : null}
                    </Fragment>
                  )}
                </>
              )}
            </Drawer.Content>
            <div className="sheet-foot">
              {setup.source === 'video' || current ? (
                // Presets hold bell sessions only, and this one is already a
                // preset; keeps Save on the right.
                <span />
              ) : (
                <Button onClick={() => setNaming('')}>
                  {t('setup.saveAsPreset')}
                </Button>
              )}
              {/* Changes apply as they are made; Save only closes the sheet. */}
              <Button variant="primary" onClick={() => onOpenChange(false)}>
                {t('common.save')}
              </Button>
            </div>
            <Dialog
              open={naming !== null}
              onOpenChange={(next) => {
                if (!next) setNaming(null)
              }}
              title={t('setup.saveAsPreset')}
            >
              <form
                className="preset-form"
                onSubmit={(e) => {
                  e.preventDefault()
                  savePreset()
                }}
              >
                <Panel>
                  <Field label={t('setup.presetName')}>
                    <Input
                      aria-label={t('setup.presetName')}
                      autoFocus
                      value={naming ?? ''}
                      onChange={(e) => setNaming(e.currentTarget.value)}
                    />
                  </Field>
                  <DrillRow title={t('setup.settings')} meta={timing(setup)} />
                  <DrillRow title={t('ambience.title')} meta={ambienceMeta} />
                  <DrillRow
                    title={t('setup.backgroundVideo')}
                    meta={underMeta}
                  />
                </Panel>
                <div className="dialog-actions">
                  <Button type="button" onClick={() => setNaming(null)}>
                    {t('common.cancel')}
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={!naming?.trim()}
                  >
                    {t('common.save')}
                  </Button>
                </div>
              </form>
            </Dialog>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
