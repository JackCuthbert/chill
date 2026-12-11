import { LuSquare, LuPause, LuPlay, LuSlidersHorizontal } from 'react-icons/lu'
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react'
import { BELLS, formatClock } from './model'
import { Player, VideoControl, type VideoMeta } from './player'
import {
  bellKind,
  MIN_SAVE_SECONDS,
  useSession,
  type RunVideo,
} from './session'
import { SetupSheet, summary } from './setup'
import { preloadBells } from './sounds'
import { Stage, stageClock, type StageClock, type StageMode } from './stage'
import { sameSetup, update, useData, type Setup, type Video } from './store'
import { Button, Confirm, cx, Note } from './ui'

export type SitState = 'setup' | 'running' | 'paused' | 'done'

function blockedReason(setup: Setup, video: Video | undefined) {
  if (setup.source === 'bells') return undefined
  if (!video) return 'Pick a video'
  if (video.unavailable) return 'This video is unavailable'
  if (!video.durationSeconds) return 'Waiting for the video length'
  return undefined
}

function learn(id: string, meta: VideoMeta) {
  update((data) => ({
    ...data,
    videos: data.videos.map((v) =>
      v.youtubeId === id
        ? {
            ...v,
            ...(meta.durationSeconds > 0
              ? { durationSeconds: meta.durationSeconds }
              : {}),
            ...(meta.title ? { title: meta.title } : {}),
            ...(meta.channel ? { channel: meta.channel } : {}),
          }
        : v,
    ),
  }))
}

function markUnavailable(id: string) {
  update((data) => ({
    ...data,
    videos: data.videos.map((v) =>
      v.youtubeId === id ? { ...v, unavailable: true } : v,
    ),
  }))
}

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

// The bar under a running session, as in Bench: the session line with its
// bells, what comes next, and Pause and End.
function RunBar({
  setup,
  video,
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
  duration: number
  elapsed: number
  started: boolean
  paused: boolean
  onPause: () => void
  onResume: () => void
  onEnd: () => void
}) {
  const next = setup.offsets.findIndex((o) => !started || o > elapsed)
  const rung = next === -1 ? setup.offsets.length : next
  const nextOffset = setup.offsets[next]
  const percent = Math.min(100, (elapsed / duration) * 100)
  return (
    <div className="run-bar">
      <div
        className="run-line"
        role="progressbar"
        aria-label="Session progress"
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
              Next{' '}
              <b>
                {nextOffset === undefined
                  ? '—'
                  : `${BELLS[bellKind(setup, nextOffset)].name} · ${formatClock(nextOffset)}`}
              </b>{' '}
              · {rung} of {setup.offsets.length} rung
            </>
          ) : null}
        </span>
        <Button
          variant="ghost"
          className={cx(paused && 'run-resume')}
          // Hidden, not removed, while settling in, so End does not move.
          style={started ? undefined : { visibility: 'hidden' }}
          onClick={paused ? onResume : onPause}
        >
          <Swap
            shown={paused ? 1 : 0}
            labels={[
              <>
                <LuPause />
                Pause
              </>,
              <>
                <LuPlay />
                Resume
              </>,
            ]}
          />
        </Button>
        <Button variant="ghost" onClick={onEnd}>
          <LuSquare />
          End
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
  onAgain,
}: {
  setup: Setup
  volume: number
  video: RunVideo | null
  control: VideoControl
  clock: RefObject<StageClock>
  onState: (state: SitState) => void
  onDone: () => void
  onAgain: () => void
}) {
  const run = useSession(setup, volume, video, control)
  const duration = video ? video.seconds : setup.minutes * 60
  const state: SitState =
    run.phase === 'warmup' || run.phase === 'running' ? 'running' : run.phase
  const report = useEffectEvent(onState)
  useEffect(() => report(state), [state])

  // End asks in a dialog first, so nothing in the bar moves.
  const [ending, setEnding] = useState(false)

  // Space pauses and resumes; Escape asks to end.
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (!run.active || ending) return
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

  const mode: StageMode = state
  const complete = run.phase === 'done' && run.sat >= duration
  const time =
    run.phase === 'warmup'
      ? formatClock(Math.ceil(run.warmupLeft))
      : run.phase === 'done'
        ? complete
          ? formatClock(run.sat)
          : `${formatClock(run.sat)} of ${formatClock(duration)}`
        : formatClock(Math.ceil(duration - run.elapsed))
  const sub =
    run.phase === 'warmup'
      ? 'Settle in'
      : run.phase === 'paused'
        ? 'Paused'
        : run.loading
          ? 'Loading'
          : undefined

  return (
    <>
      <Stage
        mode={mode}
        time={time}
        {...(sub ? { sub } : {})}
        progress={
          run.phase === 'done'
            ? Math.min(1, run.sat / duration)
            : run.elapsed / duration
        }
        {...(run.pulse ? { pulse: run.pulse } : {})}
        {...(run.phase === 'done'
          ? { title: complete ? 'Session complete' : 'Session ended' }
          : {})}
        complete={complete}
        clockRef={clock}
      />
      <div className="run-dock" inert={!run.active}>
        <RunBar
          setup={setup}
          video={video}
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
        title="End this sit?"
        description="The time you have sat so far is saved if it is a minute or more."
        action="End sit"
        cancel="Keep sitting"
        onConfirm={() => {
          setEnding(false)
          run.end()
        }}
        onClose={() => setEnding(false)}
      />
      <div className="after" inert={run.active}>
        {run.phase === 'done' && run.sat < MIN_SAVE_SECONDS ? (
          <Note>Not saved: under a minute.</Note>
        ) : null}
        <div className="after-actions">
          <Button size="lg" onClick={onDone}>
            Done
          </Button>
          <Button variant="primary" size="lg" onClick={onAgain}>
            Sit again
          </Button>
        </div>
      </div>
    </>
  )
}

export function Sit({
  onState,
  away,
}: {
  onState: (state: SitState) => void
  away: boolean
}) {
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
  const video = usingVideo
    ? videos.find((v) => v.youtubeId === setup.videoId)
    : undefined
  const blocked = blockedReason(setup, video)
  const current = presets.find((p) => sameSetup(p.setup, setup))
  const duration = video?.durationSeconds ?? setup.minutes * 60
  const sessionText = `${current?.name ?? 'Custom session'} · ${summary(setup, video?.title)}`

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
      setup,
      video: video?.durationSeconds
        ? {
            id: video.youtubeId,
            title: video.title ?? video.youtubeId,
            channel: video.channel ?? 'YouTube',
            seconds: video.durationSeconds,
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
          onAgain={begin}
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
              Begin
            </Button>
            <button
              type="button"
              className="session-summary"
              aria-label={`Adjust: ${sessionText}`}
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
      {usingVideo || run?.video ? (
        <Player
          control={control}
          videoId={run?.video?.id ?? setup.videoId}
          {...(video
            ? {
                video: {
                  channel: video.channel ?? '',
                  seconds: video.durationSeconds ?? 0,
                },
              }
            : {})}
          live={run !== null && run.video !== null && !ended}
          onMeta={learn}
          onError={markUnavailable}
        />
      ) : null}
      <SetupSheet
        open={sheet && !run}
        onOpenChange={setSheet}
        onBegin={begin}
        blocked={blocked}
      />
    </div>
  )
}
