import {
  LuBell,
  LuCheck,
  LuLandmark,
  LuLeaf,
  LuListFilter,
  LuMonitorPlay,
  LuPencil,
  LuPlay,
  LuSquare,
  LuTrash2,
  LuWaves,
  LuX,
} from 'react-icons/lu'
import { startTransition, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Drawer } from '@base-ui/react/drawer'
import { Popover } from '@base-ui/react/popover'
import i18n from './i18n'
import {
  bellName,
  DURATIONS,
  SOUNDS,
  VIDEO_LENGTHS,
  WARMUPS,
  formatClock,
  intervalOf,
  intervalOptions,
  patternLabel,
  nearLength,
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
} from './store'
import { Timeline } from './timeline'
import {
  Button,
  Confirm,
  Field,
  Input,
  Note,
  Panel,
  RadioList,
  Section,
  SkeletonEmpty,
  Slider,
  Stepper,
  Switch,
  buttonClass,
  type RadioOption,
} from './ui'
import { thumbnail } from './youtube'

const shortBell = (sound: BellSound) => i18n.t(`bells.${sound}.short`)

export function summary(setup: Setup, videoTitle?: string) {
  const { t } = i18n
  if (setup.source === 'video')
    return t('common.videoLine', { title: videoTitle ?? t('setup.noVideo') })
  const duration = setup.minutes * 60
  const bells =
    setup.sound === setup.endSound
      ? shortBell(setup.sound)
      : t('setup.bellsThen', {
          first: shortBell(setup.sound),
          last: shortBell(setup.endSound),
        })
  return `${t('common.minutes', { n: setup.minutes })} · ${patternLabel(setup.offsets, duration)} · ${bells}`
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

const BELL_ICONS = { temple: LuLandmark, bowl: LuWaves, zen: LuLeaf }

const bellOptions = (): RadioOption<BellSound>[] =>
  SOUNDS.map((s) => {
    const Icon = BELL_ICONS[s]
    return {
      value: s,
      icon: <Icon />,
      label: shortBell(s),
      meta: i18n.t(`bells.${s}.tone`),
    }
  })

function PresetSection({
  current,
  onPick,
}: {
  current: Preset | undefined
  onPick: (preset: Preset) => void
}) {
  const { t } = useTranslation()
  const { presets, videos } = useData()
  const [editing, setEditing] = useState(false)
  const [removing, setRemoving] = useState<Preset | null>(null)
  const meta = (p: Preset) =>
    summary(p.setup, videos.find((v) => v.youtubeId === p.setup.videoId)?.title)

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

function VideoSection({ videoId }: { videoId: string | null }) {
  const { t } = useTranslation()
  const { videos } = useData()
  const [query, setQuery] = useState('')
  const [length, setLength] = useState<number | null>(null)
  const [filtering, setFiltering] = useState(false)
  const usable = videos.filter((v) => !v.unavailable)
  const q = query.trim().toLowerCase()
  const filtered = q !== '' || length !== null
  const clearFilter = () => {
    setQuery('')
    setLength(null)
  }
  const shown = usable.filter(
    (v) =>
      `${v.title ?? ''} ${v.channel ?? ''}`.toLowerCase().includes(q) &&
      (length === null ||
        (v.durationSeconds !== undefined &&
          nearLength(v.durationSeconds, length))),
  )

  return (
    <Section
      title={t('setup.video')}
      aside={
        usable.length > 0 ? (
          <Popover.Root open={filtering} onOpenChange={setFiltering}>
            <Popover.Trigger
              className={buttonClass(filtering ? 'secondary' : 'ghost', 'sm')}
            >
              <LuListFilter />
              {t('setup.filter')}
              {filtered ? (
                <span
                  className="filter-dot"
                  role="img"
                  aria-label={t('setup.filtersOn')}
                />
              ) : null}
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner
                className="popover-positioner"
                side="bottom"
                align="end"
                sideOffset={8}
              >
                <Popover.Popup className="panel popover video-filter">
                  <Field label={t('setup.search')}>
                    <Input
                      type="search"
                      aria-label={t('setup.filterVideos')}
                      placeholder={t('setup.titleOrChannel')}
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  </Field>
                  <Field
                    label={t('setup.length')}
                    value={
                      length === null
                        ? t('setup.any')
                        : t(
                            length === VIDEO_LENGTHS.at(-1)
                              ? 'setup.aboutOrMore'
                              : 'setup.about',
                            { n: length },
                          )
                    }
                  >
                    <div
                      className="slider-picks"
                      role="group"
                      aria-label={t('setup.videoLength')}
                    >
                      {[null, ...VIDEO_LENGTHS].map((minutes) => (
                        <button
                          key={minutes ?? 'any'}
                          type="button"
                          className="slider-pick"
                          aria-pressed={minutes === length}
                          onClick={() => setLength(minutes)}
                        >
                          {minutes === null
                            ? t('setup.any')
                            : t('setup.lengthPick', { n: minutes })}
                        </button>
                      ))}
                    </div>
                  </Field>
                  <div className="panel-foot">
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={!filtered}
                      onClick={clearFilter}
                    >
                      {t('common.clear')}
                    </Button>
                  </div>
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        ) : null
      }
    >
      {usable.length === 0 ? (
        <SkeletonEmpty title={t('setup.noVideos')}>
          {t('setup.addOnLibrary')}
        </SkeletonEmpty>
      ) : (
        <>
          {shown.length === 0 ? (
            <SkeletonEmpty
              title={t('setup.noMatch')}
              action={
                <Button size="sm" onClick={clearFilter}>
                  {t('setup.clearFilter')}
                </Button>
              }
            >
              {t('setup.tryAnother')}
            </SkeletonEmpty>
          ) : (
            <RadioList
              layout="cards"
              wide
              label={t('setup.video')}
              value={videoId}
              options={shown.map((v) => ({
                value: v.youtubeId,
                image: thumbnail(v.youtubeId),
                label: v.title ?? v.youtubeId,
                meta: v.durationSeconds
                  ? formatClock(v.durationSeconds)
                  : t('setup.lengthUnknown'),
              }))}
              onChange={(id) => change({ videoId: id })}
            />
          )}
        </>
      )}
    </Section>
  )
}

export function SetupSheet({
  open,
  onOpenChange,
  onBegin,
  blocked,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onBegin: () => void
  blocked: string | undefined
}) {
  const { t } = useTranslation()
  const { setup, presets, volume } = useData()
  const [naming, setNaming] = useState<string | null>(null)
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
    const keep = interval ?? 0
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
    update((data) => ({
      ...data,
      presets: [...data.presets, { id: newId(), name, setup: data.setup }],
    }))
    setNaming(null)
  }

  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange} swipeDirection="right">
      <Drawer.Portal>
        <Drawer.Backdrop className="backdrop" />
        <Drawer.Viewport className="sheet-viewport">
          <Drawer.Popup className="sheet">
            <div className="sheet-head">
              <Drawer.Title className="sheet-title">
                {t('setup.title')}
              </Drawer.Title>
              <Drawer.Close
                className={`${buttonClass('ghost')} btn-icon`}
                aria-label={t('common.close')}
              >
                <LuX />
              </Drawer.Close>
            </div>
            <Drawer.Content className="sheet-body">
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
                  onChange={(source) => change({ source })}
                />
              </Section>
              {setup.source === 'bells' && presets.length > 0 ? (
                <PresetSection
                  current={current}
                  onPick={(preset) => {
                    setSelected(null)
                    setCustomPicked(false)
                    change(preset.setup)
                  }}
                />
              ) : null}

              {/* keyed so the section animates in again when the type changes */}
              <Section title={t('setup.title')} key={setup.source}>
                <Panel>
                  {setup.source === 'bells' ? (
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
                        onPick={(m) => setMinutes(m, 0)}
                      />
                    </Field>
                  ) : null}
                  <Field
                    label={t('setup.settleIn')}
                    hint={t('setup.settleHint')}
                    inline
                  >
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
                </Panel>
              </Section>
              {setup.source === 'video' ? (
                <VideoSection videoId={setup.videoId} />
              ) : null}

              {setup.source === 'bells' ? (
                <>
                  <Section title={t('setup.pattern')}>
                    <RadioList
                      layout="cards"
                      label={t('setup.bellPattern')}
                      value={custom ? CUSTOM : intervalKey(interval ?? 0)}
                      options={[
                        ...patterns.map((o) => ({
                          value: intervalKey(o.value),
                          label: o.label,
                          extra: preview(
                            placeBells(duration, o.value),
                            duration,
                          ),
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
                          <span className="pattern-custom-title">
                            {t('timeline.title')}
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
                          <span className="radio-meta">
                            {t('setup.customHelp', {
                              count: setup.offsets.length,
                            })}
                          </span>
                        </Panel>
                      </div>
                    </div>
                  </Section>
                  <Section
                    title={t('setup.bell')}
                    aside={<BellPreview sound={setup.sound} volume={volume} />}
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
                    <Panel>
                      <Field label={t('setup.volume')} value={`${volume}%`}>
                        <Slider
                          label={t('setup.bellVolume')}
                          min={0}
                          max={100}
                          value={volume}
                          onChange={(next) =>
                            update((data) => ({ ...data, volume: next }))
                          }
                        />
                      </Field>
                    </Panel>
                  </Section>
                  <Section
                    title={t('setup.closingBell')}
                    aside={
                      split ? (
                        <BellPreview sound={setup.endSound} volume={volume} />
                      ) : null
                    }
                  >
                    <Panel>
                      <Field label={t('setup.sameBell')} inline>
                        <Switch
                          label={t('setup.sameBell')}
                          checked={!split}
                          onChange={(same) => {
                            setSplitPicked(!same)
                            if (same) change({ endSound: setup.sound })
                          }}
                        />
                      </Field>
                    </Panel>
                    {split ? (
                      <RadioList
                        layout="cards"
                        label={t('setup.closingBellLabel')}
                        value={setup.endSound}
                        options={bellOptions()}
                        onChange={(endSound) => change({ endSound })}
                      />
                    ) : null}
                  </Section>
                </>
              ) : null}
            </Drawer.Content>
            <div className="sheet-foot">
              {setup.source === 'video' ? (
                // Presets hold bell sessions only; keeps Begin on the right.
                <span />
              ) : naming === null && current ? (
                <Note>{t('setup.savedAs', { name: current.name })}</Note>
              ) : naming === null ? (
                <Button onClick={() => setNaming('')}>
                  {t('setup.saveAsPreset')}
                </Button>
              ) : (
                <form
                  className="name-form"
                  onSubmit={(e) => {
                    e.preventDefault()
                    savePreset()
                  }}
                >
                  <Input
                    aria-label={t('setup.presetName')}
                    placeholder={t('setup.presetName')}
                    autoFocus
                    value={naming}
                    onChange={(e) => setNaming(e.currentTarget.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        e.stopPropagation()
                        setNaming(null)
                      }
                    }}
                  />
                  <Button type="submit" disabled={!naming.trim()}>
                    {t('common.save')}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setNaming(null)}
                  >
                    {t('common.cancel')}
                  </Button>
                </form>
              )}
              {naming === null ? (
                <Button
                  variant="primary"
                  disabled={blocked !== undefined}
                  title={blocked}
                  onClick={onBegin}
                >
                  {t('common.begin')}
                </Button>
              ) : null}
            </div>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
