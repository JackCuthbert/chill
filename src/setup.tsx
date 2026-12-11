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
import { useEffect, useState } from 'react'
import { Drawer } from '@base-ui/react/drawer'
import { Popover } from '@base-ui/react/popover'
import {
  BELLS,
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

export const bellName = (sound: BellSound) =>
  BELLS[sound].name.replace(/ Bell$/, '')

export function summary(setup: Setup, videoTitle?: string) {
  if (setup.source === 'video') return `Video · ${videoTitle ?? 'none picked'}`
  const duration = setup.minutes * 60
  const bells =
    setup.sound === setup.endSound
      ? bellName(setup.sound)
      : `${bellName(setup.sound)}, then ${bellName(setup.endSound)}`
  return `${setup.minutes} min · ${patternLabel(setup.offsets, duration)} · ${bells}`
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
      aria-label={`${playing ? 'Stop' : 'Play'} ${BELLS[sound].name}`}
      onClick={() => setPlaying((p) => !p)}
    >
      {playing ? <LuSquare /> : <LuPlay />}
      {playing ? 'Stop' : 'Play'}
    </Button>
  )
}

const BELL_ICONS = { temple: LuLandmark, bowl: LuWaves, zen: LuLeaf }

const bellOptions: RadioOption<BellSound>[] = SOUNDS.map((s) => {
  const Icon = BELL_ICONS[s]
  return {
    value: s,
    icon: <Icon />,
    label: bellName(s),
    meta: `${BELLS[s].pitch[0]?.toUpperCase()}${BELLS[s].pitch.slice(1)} tone`,
  }
})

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
  const { setup, presets, videos, volume } = useData()
  const [naming, setNaming] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [removing, setRemoving] = useState<Preset | null>(null)
  const [selected, setSelected] = useState<number | null>(null)
  // Off with matching bells shows the closing bell cards before one is picked.
  const [splitPicked, setSplitPicked] = useState(false)
  const split = splitPicked || setup.sound !== setup.endSound
  const [customPicked, setCustomPicked] = useState(false)
  const [query, setQuery] = useState('')
  const [length, setLength] = useState<number | null>(null)
  const [filtering, setFiltering] = useState(false)
  const current = presets.find((p) => sameSetup(p.setup, setup))
  const duration = setup.minutes * 60
  const interval = intervalOf(setup.offsets, duration)
  const custom =
    customPicked ||
    interval === null ||
    !intervalOptions(setup.minutes).some((o) => o.value === interval)

  const setMinutes = (minutes: number) => {
    const keep = interval ?? 0
    const fits = keep === 0 || keep === 'half' || keep < minutes
    setSelected(null)
    change({ minutes, offsets: placeBells(minutes * 60, fits ? keep : 0) })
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
    <Drawer.Root open={open} onOpenChange={onOpenChange} swipeDirection="right">
      <Drawer.Portal>
        <Drawer.Backdrop className="backdrop" />
        <Drawer.Viewport className="sheet-viewport">
          <Drawer.Popup className="sheet">
            <div className="sheet-head">
              <Drawer.Title className="sheet-title">Session</Drawer.Title>
              <Drawer.Close
                className={`${buttonClass('ghost')} btn-icon`}
                aria-label="Close"
              >
                <LuX />
              </Drawer.Close>
            </div>
            <Drawer.Content className="sheet-body">
              <Section title="Type">
                <RadioList
                  layout="cards"
                  label="Session type"
                  value={setup.source}
                  options={[
                    {
                      value: 'bells',
                      icon: <LuBell />,
                      label: 'Bells',
                      meta: 'A timed sit with bells',
                    },
                    {
                      value: 'video',
                      icon: <LuMonitorPlay />,
                      label: 'Video',
                      meta: 'As long as the video',
                    },
                  ]}
                  onChange={(source) => change({ source })}
                />
              </Section>
              {setup.source === 'bells' && presets.length > 0 ? (
                <Section
                  title="Preset"
                  aside={
                    <Button
                      size="sm"
                      variant={editing ? 'secondary' : 'ghost'}
                      onClick={() => setEditing(!editing)}
                    >
                      {editing ? <LuCheck /> : <LuPencil />}
                      {editing ? 'Done' : 'Edit'}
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
                              aria-label={`Name of ${p.name}`}
                              contentEditable="plaintext-only"
                              suppressContentEditableWarning
                              onBlur={(e) =>
                                renamePreset(p.id, e.currentTarget)
                              }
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
                            <span className="radio-meta">
                              {summary(
                                p.setup,
                                videos.find(
                                  (v) => v.youtubeId === p.setup.videoId,
                                )?.title,
                              )}
                            </span>
                          </span>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="radio-delete"
                            aria-label={`Delete ${p.name}`}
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
                      label="Preset"
                      value={current?.id ?? null}
                      options={presets.map((p) => ({
                        value: p.id,
                        label: p.name,
                        meta: summary(
                          p.setup,
                          videos.find((v) => v.youtubeId === p.setup.videoId)
                            ?.title,
                        ),
                      }))}
                      onChange={(id) => {
                        const preset = presets.find((p) => p.id === id)
                        if (preset) {
                          setSelected(null)
                          setCustomPicked(false)
                          change(preset.setup)
                        }
                      }}
                    />
                  )}
                </Section>
              ) : null}

              {/* keyed so the section animates in again when the type changes */}
              <Section title="Session" key={setup.source}>
                <Panel>
                  {setup.source === 'bells' ? (
                    <Field label="Length" value={`${setup.minutes} min`}>
                      <Slider
                        label="Length in minutes"
                        min={MIN_MINUTES}
                        max={MAX_MINUTES}
                        value={setup.minutes}
                        onChange={setMinutes}
                        picks={DURATIONS}
                      />
                    </Field>
                  ) : null}
                  <Field label="Settle in" hint="Before the first bell" inline>
                    <Stepper
                      label="Settle in"
                      value={setup.warmup}
                      values={WARMUPS}
                      format={(w) => (w === 0 ? 'Off' : `${w} s`)}
                      onChange={(warmup) => change({ warmup })}
                    />
                  </Field>
                </Panel>
              </Section>
              {setup.source === 'video' ? (
                <Section
                  title="Video"
                  aside={
                    usable.length > 0 ? (
                      <Popover.Root
                        open={filtering}
                        onOpenChange={setFiltering}
                      >
                        <Popover.Trigger
                          className={buttonClass(
                            filtering ? 'secondary' : 'ghost',
                            'sm',
                          )}
                        >
                          <LuListFilter />
                          Filter
                          {filtered ? (
                            <span
                              className="filter-dot"
                              role="img"
                              aria-label="Filters on"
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
                              <Field label="Search">
                                <Input
                                  type="search"
                                  aria-label="Filter videos"
                                  placeholder="Title or channel"
                                  value={query}
                                  onChange={(e) => setQuery(e.target.value)}
                                />
                              </Field>
                              <Field
                                label="Length"
                                value={
                                  length === null
                                    ? 'Any'
                                    : `~${length}${length === VIDEO_LENGTHS.at(-1) ? '+' : ''} min`
                                }
                              >
                                <div
                                  className="slider-picks"
                                  role="group"
                                  aria-label="Video length"
                                >
                                  {[null, ...VIDEO_LENGTHS].map((minutes) => (
                                    <button
                                      key={minutes ?? 'any'}
                                      type="button"
                                      className="slider-pick"
                                      aria-pressed={minutes === length}
                                      onClick={() => setLength(minutes)}
                                    >
                                      {minutes === null ? 'Any' : `${minutes}m`}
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
                                  Clear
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
                    <SkeletonEmpty title="No videos yet">
                      Add one on the Library page.
                    </SkeletonEmpty>
                  ) : (
                    <>
                      {shown.length === 0 ? (
                        <SkeletonEmpty
                          title="No videos match"
                          action={
                            <Button size="sm" onClick={clearFilter}>
                              Clear filter
                            </Button>
                          }
                        >
                          Try another search or length.
                        </SkeletonEmpty>
                      ) : (
                        <RadioList
                          layout="cards"
                          wide
                          label="Video"
                          value={setup.videoId}
                          options={shown.map((v) => ({
                            value: v.youtubeId,
                            image: thumbnail(v.youtubeId),
                            label: v.title ?? v.youtubeId,
                            meta: v.durationSeconds
                              ? formatClock(v.durationSeconds)
                              : 'Length not known yet',
                          }))}
                          onChange={(videoId) => change({ videoId })}
                        />
                      )}
                    </>
                  )}
                </Section>
              ) : null}

              {setup.source === 'bells' ? (
                <>
                  <Section title="Pattern">
                    <RadioList
                      layout="cards"
                      label="Bell pattern"
                      value={custom ? CUSTOM : intervalKey(interval ?? 0)}
                      options={[
                        ...intervalOptions(setup.minutes).map((o) => ({
                          value: intervalKey(o.value),
                          label: o.label,
                          extra: preview(
                            placeBells(duration, o.value),
                            duration,
                          ),
                        })),
                        {
                          value: CUSTOM,
                          label: 'Custom',
                          wide: true,
                          extra: (
                            <span className="pattern-custom">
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
                                {setup.offsets.length} bells. Click to add, drag
                                to move, drag down to remove.
                              </span>
                            </span>
                          ),
                        },
                      ]}
                      onChange={(key) => {
                        setSelected(null)
                        if (key === CUSTOM) return setCustomPicked(true)
                        const picked = intervalOptions(setup.minutes).find(
                          (o) => intervalKey(o.value) === key,
                        )
                        if (!picked) return
                        setCustomPicked(false)
                        change({ offsets: placeBells(duration, picked.value) })
                      }}
                    />
                  </Section>
                  <Section
                    title="Bell"
                    aside={<BellPreview sound={setup.sound} volume={volume} />}
                  >
                    <RadioList
                      layout="cards"
                      label="Bell"
                      value={setup.sound}
                      options={bellOptions}
                      onChange={(sound) =>
                        change(split ? { sound } : { sound, endSound: sound })
                      }
                    />
                    <Panel>
                      <Field label="Volume" value={`${volume}%`}>
                        <Slider
                          label="Bell volume"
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
                    title="Closing Bell"
                    aside={
                      split ? (
                        <BellPreview sound={setup.endSound} volume={volume} />
                      ) : null
                    }
                  >
                    <Panel>
                      <Field label="Same as the first bell" inline>
                        <Switch
                          label="Same as the first bell"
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
                        label="Closing bell"
                        value={setup.endSound}
                        options={bellOptions}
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
                <Note>Saved as {current.name}</Note>
              ) : naming === null ? (
                <Button onClick={() => setNaming('')}>Save as preset</Button>
              ) : (
                <form
                  className="name-form"
                  onSubmit={(e) => {
                    e.preventDefault()
                    savePreset()
                  }}
                >
                  <Input
                    aria-label="Preset name"
                    placeholder="Preset name"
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
                    Save
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setNaming(null)}
                  >
                    Cancel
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
                  Begin
                </Button>
              ) : null}
            </div>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
      <Confirm
        open={removing !== null}
        title="Delete preset?"
        description={`Delete ${removing?.name ?? 'this preset'}? Your current session settings stay as they are.`}
        action="Delete"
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
    </Drawer.Root>
  )
}
