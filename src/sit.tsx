import { Popover } from '@base-ui/react/popover'
import {
  LuSquare,
  LuPause,
  LuPlay,
  LuSlidersHorizontal,
  LuVolume2,
} from 'react-icons/lu'
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react'
import { useTranslation } from 'react-i18next'
import { ambienceName, mixIds, type AmbienceId, type Mix } from './ambience'
import i18n from './i18n'
import { bellName, formatClock } from './model'
import { Player, VideoControl, type VideoMeta } from './player'
import {
  bellKind,
  MIN_SAVE_SECONDS,
  useSession,
  type RunVideo,
} from './session'
import {
  AMBIENCE_ICONS,
  guidedVideo,
  SetupSheet,
  summary,
  underVideo,
} from './setup'
import { preloadBells } from './sounds'
import { Stage, stageClock, type StageClock, type StageMode } from './stage'
import {
  sameSetup,
  update,
  updateVideo,
  useData,
  type Setup,
  type Video,
} from './store'
import { Button, buttonClass, Confirm, cx, Field, Note, Slider } from './ui'

function blockedReason(setup: Setup, video: Video | undefined) {
  if (setup.source === 'bells') return undefined
  if (!video) return i18n.t('sit.pickVideo')
  if (video.unavailable) return i18n.t('sit.unavailable')
  if (!video.durationSeconds) return i18n.t('sit.waiting')
  return undefined
}

function learn(id: string, meta: VideoMeta) {
  updateVideo(id, (v) => ({
    ...v,
    ...(meta.durationSeconds > 0
      ? { durationSeconds: meta.durationSeconds }
      : {}),
    ...(meta.title ? { title: meta.title } : {}),
    ...(meta.channel ? { channel: meta.channel } : {}),
  }))
}

const runVideo = (video: Video): RunVideo => ({
  id: video.youtubeId,
  title: video.title ?? video.youtubeId,
  channel: video.channel ?? 'YouTube',
  seconds: video.durationSeconds ?? 0,
})

const markUnavailable = (id: string) =>
  updateVideo(id, (v) => ({ ...v, unavailable: true }))

// Stacks every label in one cell and shows one, so the button is always as
// wide as its longest label and swapping labels moves nothing.
function Swap({ shown, labels }: { shown: number; labels: ReactNode[] }) {
  return (
    <span className="swap">
      {labels.map((label, i) => (
        // oxlint-disable-next-line react/no-array-index-key -- fixed list
        <span key={i} className="swap-item" hidden={i !== shown}>
          {label}
        </span>
      ))}
    </span>
  )
}

// How loud a video or sound is only shows once it plays, so the bell, video
// and sound volumes can change while sitting. All save, so the next session
// starts there.
function VolumeControl({
  bells,
  volume,
  video,
  videoVolume,
  mix: startMix,
  onMix,
  control,
}: {
  bells: boolean
  volume: number
  video: RunVideo | null
  // The video's volume and the sounds as the session began.
  videoVolume: number
  mix: Mix
  onMix: (mix: Mix) => void
  control: VideoControl
}) {
  const { t } = useTranslation()
  const [level, setLevel] = useState(videoVolume)
  const [mix, setMix] = useState(startMix)
  const sounds = video ? [] : mixIds(mix)
  const changeSound = (id: AmbienceId, next: number) => {
    const changed = { ...mix, [id]: next }
    setMix(changed)
    onMix(changed)
    update((data) =>
      data.setup.ambience[id]
        ? {
            ...data,
            setup: {
              ...data.setup,
              ambience: { ...data.setup.ambience, [id]: next },
            },
          }
        : data,
    )
  }
  const changeVideo = (next: number) => {
    setLevel(next)
    control.setVolume(next)
    if (!video) return
    const { id } = video
    update((data) => {
      if (video.background)
        return data.setup.ambienceVideo?.id === id
          ? {
              ...data,
              setup: {
                ...data.setup,
                ambienceVideo: { ...data.setup.ambienceVideo, volume: next },
              },
            }
          : data
      return data.setup.videoId === id
        ? { ...data, setup: { ...data.setup, videoVolume: next } }
        : data
    })
  }
  return (
    <Popover.Root>
      <Popover.Trigger
        className={`${buttonClass('ghost')} btn-icon`}
        aria-label={t('setup.volume')}
      >
        <LuVolume2 />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner
          className="popover-positioner"
          side="top"
          align="end"
          sideOffset={8}
          // Many sounds scroll in place rather than flip the popover aside.
          collisionAvoidance={{ side: 'none' }}
        >
          <Popover.Popup className="panel popover run-volume">
            {bells ? (
              <Field label={t('setup.bellVolume')} value={`${volume}%`}>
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
            ) : null}
            {video ? (
              <Field label={t('setup.videoVolume')} value={`${level}%`}>
                <Slider
                  label={t('setup.videoVolume')}
                  min={1}
                  max={100}
                  value={level}
                  onChange={changeVideo}
                />
              </Field>
            ) : null}
            {sounds.length > 0 ? (
              <div
                className="run-mix"
                role="group"
                aria-labelledby="run-mix-title"
              >
                <h3 id="run-mix-title">{t('ambience.title')}</h3>
                <div className="run-mix-list">
                  {sounds.map((id) => {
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
                          label={t('ambience.volume', {
                            name: ambienceName(id),
                          })}
                          min={1}
                          max={100}
                          value={mix[id] ?? 0}
                          onChange={(next) => changeSound(id, next)}
                        />
                      </Field>
                    )
                  })}
                </div>
              </div>
            ) : null}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}

// The bar under a running session, as in Bench: the session line with its
// bells, what comes next, and Pause and End.
function RunBar({
  setup,
  video,
  volume,
  duration,
  elapsed,
  started,
  paused,
  onPause,
  onResume,
  onEnd,
}: {
  setup: Setup
  video: RunVideo | null
  // The volume button, before Pause.
  volume: ReactNode
  duration: number
  elapsed: number
  started: boolean
  paused: boolean
  onPause: () => void
  onResume: () => void
  onEnd: () => void
}) {
  const { t } = useTranslation()
  const next = setup.offsets.findIndex((o) => !started || o > elapsed)
  const rung = next === -1 ? setup.offsets.length : next
  const nextOffset = setup.offsets[next]
  const percent = Math.min(100, (elapsed / duration) * 100)
  return (
    <div className="run-bar">
      <div
        className="run-line"
        role="progressbar"
        aria-label={t('sit.progress')}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(percent)}
      >
        <i className="run-line-fill" style={{ width: `${percent}%` }} />
        {(video ? [] : setup.offsets).map((offset, i) => (
          <i
            key={offset}
            className={`run-line-dot chill-bell-${bellKind(setup, offset)}${i < rung ? ' rung' : i === next ? ' next' : ''}`}
            style={{ left: `${(offset / duration) * 100}%` }}
          />
        ))}
      </div>
      <div className="run-row">
        <span className="run-info">
          {video ? (
            <>
              <b className="run-info-line">{video.title}</b>
              <span className="run-info-line">{video.channel}</span>
            </>
          ) : started ? (
            <>
              {t('sit.next')}{' '}
              <b>
                {nextOffset === undefined
                  ? '—'
                  : `${bellName(bellKind(setup, nextOffset))} · ${formatClock(nextOffset)}`}
              </b>{' '}
              · {t('sit.rung', { rung, total: setup.offsets.length })}
            </>
          ) : null}
        </span>
        {volume}
        {started ? (
          <Button
            variant="ghost"
            className={cx(paused && 'run-resume')}
            onClick={paused ? onResume : onPause}
          >
            <Swap
              shown={paused ? 1 : 0}
              labels={[
                <>
                  <LuPause />
                  {t('sit.pause')}
                </>,
                <>
                  <LuPlay />
                  {t('sit.resume')}
                </>,
              ]}
            />
          </Button>
        ) : null}
        <Button variant="ghost" onClick={onEnd}>
          <LuSquare />
          {t('sit.end')}
        </Button>
      </div>
    </div>
  )
}

function Running({
  setup,
  volume,
  video,
  control,
  clock,
  onState,
  onDone,
}: {
  setup: Setup
  volume: number
  video: RunVideo | null
  control: VideoControl
  clock: RefObject<StageClock>
  onState: (state: StageMode) => void
  onDone: () => void
}) {
  const { t } = useTranslation()
  const run = useSession(setup, volume, video, control)
  const { duration } = run
  const state: StageMode =
    run.phase === 'warmup' || run.phase === 'running' ? 'running' : run.phase
  const report = useEffectEvent(onState)
  useEffect(() => report(state), [state])

  // End asks in a dialog first, so nothing in the bar moves.
  const [ending, setEnding] = useState(false)

  // Space pauses and resumes; Escape asks to end.
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (!run.active || ending) return
    // Keys in the volume popover move its sliders or close it.
    if (e.target instanceof Element && e.target.closest('.run-volume')) return
    if (e.key === ' ' && run.started) {
      e.preventDefault()
      if (run.phase === 'paused') run.resume()
      else run.pause()
    } else if (e.key === 'Escape') setEnding(true)
  })
  useEffect(() => {
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const complete = run.phase === 'done' && run.sat >= duration
  const time =
    run.phase === 'warmup'
      ? formatClock(Math.ceil(run.warmupLeft))
      : run.phase === 'done'
        ? complete
          ? formatClock(run.sat)
          : t('sit.satOf', {
              sat: formatClock(run.sat),
              total: formatClock(duration),
            })
        : formatClock(Math.ceil(duration - run.elapsed))
  const sub =
    run.phase === 'warmup'
      ? t('sit.settleIn')
      : run.phase === 'paused'
        ? t('sit.paused')
        : run.loading
          ? t('sit.loading')
          : undefined

  return (
    <>
      <Stage
        mode={state}
        time={time}
        {...(sub ? { sub } : {})}
        progress={
          run.phase === 'done'
            ? Math.min(1, run.sat / duration)
            : run.elapsed / duration
        }
        {...(run.pulse ? { pulse: run.pulse } : {})}
        {...(run.phase === 'done'
          ? { title: complete ? t('sit.complete') : t('sit.ended') }
          : {})}
        complete={complete}
        clockRef={clock}
      />
      <div className="run-dock" inert={!run.active}>
        <RunBar
          setup={setup}
          video={video?.background ? null : video}
          volume={
            <VolumeControl
              bells={!video || video.background !== undefined}
              volume={volume}
              video={video}
              videoVolume={video?.background?.volume ?? setup.videoVolume}
              mix={setup.ambience}
              onMix={run.setMix}
              control={control}
            />
          }
          duration={duration}
          elapsed={run.elapsed}
          started={run.started}
          paused={run.phase === 'paused'}
          onPause={run.pause}
          onResume={run.resume}
          onEnd={() => setEnding(true)}
        />
      </div>
      <Confirm
        open={ending && run.active}
        title={t('sit.endTitle')}
        description={t('sit.endText')}
        action={t('sit.endAction')}
        cancel={t('sit.keepSitting')}
        onConfirm={() => {
          setEnding(false)
          run.end()
        }}
        onClose={() => setEnding(false)}
      />
      <div className="after" inert={run.active}>
        <Button size="lg" onClick={onDone}>
          {t('common.done')}
        </Button>
        {run.phase === 'done' && run.sat < MIN_SAVE_SECONDS ? (
          <Note tone="hint">{t('sit.notSaved')}</Note>
        ) : null}
      </div>
    </>
  )
}

export function Sit({
  onState,
  away,
}: {
  onState: (state: StageMode) => void
  away: boolean
}) {
  const { t } = useTranslation()
  const { setup, presets, videos, volume } = useData()
  const [run, setRun] = useState<{
    setup: Setup
    video: RunVideo | null
    key: number
  } | null>(null)
  const [sheet, setSheet] = useState(false)
  const [ended, setEnded] = useState(false)
  const [control] = useState(() => new VideoControl())
  const clock = useRef(stageClock())
  const usingVideo = setup.source === 'video'
  const video = usingVideo ? guidedVideo(setup, videos) : undefined
  const under = usingVideo ? undefined : underVideo(setup, videos)
  const cued = video ?? under
  const blocked = blockedReason(setup, video)
  const current = presets.find((p) => sameSetup(p.setup, setup))
  const duration = video?.durationSeconds ?? setup.minutes * 60
  const sessionText = `${current?.name ?? t('sit.custom')} · ${summary(setup, videos)}`

  useEffect(preloadBells, [])
  const report = useEffectEvent(onState)
  useEffect(() => {
    if (!run) report('setup')
  }, [run])

  const begin = () => {
    if (blocked) return
    setSheet(false)
    setEnded(false)
    control.reset()
    setRun((r) => ({
      // Videos have their own intro, so they start without a settle-in.
      setup: usingVideo ? { ...setup, warmup: 0 } : setup,
      video: video?.durationSeconds
        ? runVideo(video)
        : under && setup.ambienceVideo
          ? {
              ...runVideo(under),
              background: {
                volume: setup.ambienceVideo.volume,
                fade: setup.ambienceVideo.fade,
              },
            }
          : null,
      key: (r?.key ?? 0) + 1,
    }))
  }

  return (
    <div className="sit">
      {run ? (
        <Running
          key={run.key}
          setup={run.setup}
          volume={volume}
          video={run.video}
          control={control}
          clock={clock}
          onState={(state) => {
            setEnded(state === 'done')
            onState(state)
          }}
          onDone={() => {
            control.reset()
            setRun(null)
          }}
        />
      ) : (
        <>
          <Stage
            mode="setup"
            time={formatClock(duration)}
            progress={0}
            still={away}
            clockRef={clock}
          />
          <div className="below">
            <Button
              variant="primary"
              size="lg"
              disabled={blocked !== undefined}
              onClick={begin}
            >
              {t('common.begin')}
            </Button>
            <button
              type="button"
              className="session-summary"
              aria-label={t('sit.adjust', { session: sessionText })}
              title={sessionText}
              onClick={() => setSheet(true)}
            >
              <span>{sessionText}</span>
              <LuSlidersHorizontal />
            </button>
            {blocked ? <Note>{blocked}</Note> : null}
          </div>
        </>
      )}
      {/* Mounted before Begin, so the video is ready to play at once. */}
      {usingVideo || cued || run?.video ? (
        <Player
          control={control}
          videoId={run?.video?.id ?? cued?.youtubeId ?? null}
          {...(cued
            ? {
                video: {
                  channel: cued.channel ?? '',
                  seconds: cued.durationSeconds ?? 0,
                },
              }
            : {})}
          live={run !== null && run.video !== null && !ended}
          onMeta={learn}
          onError={markUnavailable}
        />
      ) : null}
      <SetupSheet open={sheet && !run} onOpenChange={setSheet} />
    </div>
  )
}
