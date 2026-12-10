import {
  LuArchive,
  LuGithub,
  LuMonitor,
  LuMoon,
  LuPlus,
  LuSun,
  LuTrash2,
  LuUpload,
} from 'react-icons/lu'
import { useRef, useState, type FormEvent } from 'react'
import { BELLS, formatClock, patternLabel } from './model'
import { stats } from './stats'
import {
  exportFile,
  getData,
  importFile,
  update,
  useData,
  type Session,
  type Theme,
  type Video,
} from './store'
import {
  Badge,
  Button,
  Confirm,
  Dialog,
  Empty,
  Field,
  Input,
  Note,
  Panel,
  RadioList,
  type RadioOption,
  Row,
  Section,
  SkeletonEmpty,
} from './ui'
import { parseVideoId } from './youtube'

function Page({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <div className="page">
      <div className="col">
        <div className="page-head">
          <h1>{title}</h1>
        </div>
        {children}
      </div>
    </div>
  )
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

function download() {
  const url = URL.createObjectURL(
    new Blob([exportFile(getData())], { type: 'application/json' }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = `chill-backup-${new Date().toISOString().slice(0, 10)}.json`
  link.click()
  URL.revokeObjectURL(url)
}

export function Backup({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const file = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState<{ text: string; error?: boolean }>()

  const load = async (picked: File) => {
    try {
      const { data, result } = importFile(getData(), await picked.text())
      update(() => data)
      setMessage({
        text: `Added ${plural(result.presets, 'preset')}, ${plural(result.videos, 'video')} and ${plural(result.sessions, 'session')}.`,
      })
    } catch (reason) {
      setMessage({
        text: reason instanceof Error ? reason.message : 'Import failed.',
        error: true,
      })
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setMessage(undefined)
        onOpenChange(next)
      }}
      title="Backup"
      description="Presets, videos and history live in this browser. Export them to one file to keep a copy or move them to another device. Import adds what is new and keeps what is here."
    >
      {message ? (
        <Note tone={message.error ? 'error' : 'muted'} role="status">
          {message.text}
        </Note>
      ) : null}
      <div className="dialog-actions">
        <Button onClick={() => file.current?.click()}>
          <LuUpload />
          Import
        </Button>
        <Button variant="primary" onClick={download}>
          Export
        </Button>
      </div>
      <input
        ref={file}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => {
          const picked = e.currentTarget.files?.[0]
          e.currentTarget.value = ''
          if (picked) void load(picked)
        }}
      />
    </Dialog>
  )
}

const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
  })

const usage = (v: Video) =>
  v.useCount === 0 || !v.lastUsedAt
    ? 'not used yet'
    : `used ${plural(v.useCount, 'time')} · last ${shortDate(v.lastUsedAt)}`

// The title and channel from a YouTube oEmbed reply, if it has them.
export function readOembed(body: unknown): {
  title?: string
  channel?: string
} {
  if (typeof body !== 'object' || body === null) return {}
  return {
    ...('title' in body && typeof body.title === 'string' && body.title
      ? { title: body.title }
      : {}),
    ...('author_name' in body &&
    typeof body.author_name === 'string' &&
    body.author_name
      ? { channel: body.author_name }
      : {}),
  }
}

// Fill in the title and channel as soon as a video is added. The length
// still comes from the player.
async function fetchDetails(id: string) {
  const url = `https://www.youtube.com/watch?v=${id}`
  let details: { title?: string; channel?: string }
  try {
    const res = await fetch(
      `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`,
    )
    if (!res.ok) return
    details = readOembed(await res.json())
  } catch {
    // Offline or blocked: the player fills these in later.
    return
  }
  update((data) => ({
    ...data,
    videos: data.videos.map((v) =>
      v.youtubeId === id
        ? {
            ...v,
            ...(v.title || !details.title ? {} : { title: details.title }),
            ...(v.channel || !details.channel
              ? {}
              : { channel: details.channel }),
          }
        : v,
    ),
  }))
}

export function Library() {
  const { videos } = useData()
  const [text, setText] = useState('')
  const [error, setError] = useState<string>()
  const [removing, setRemoving] = useState<Video | null>(null)

  const add = (e: FormEvent) => {
    e.preventDefault()
    const id = parseVideoId(text)
    if (!id) return setError('That is not a YouTube link.')
    if (videos.some((v) => v.youtubeId === id))
      return setError('That video is already in your library.')
    update((data) => ({
      ...data,
      videos: [
        {
          youtubeId: id,
          unavailable: false,
          useCount: 0,
          createdAt: new Date().toISOString(),
        },
        ...data.videos,
      ],
    }))
    setText('')
    setError(undefined)
    void fetchDetails(id)
  }

  return (
    <Page title="Library">
      <Section title="Add a Video">
        <Panel>
          <Field
            label="YouTube link"
            hint="The length fills in the first time you pick the video."
          >
            <form className="add" onSubmit={add}>
              <Input
                aria-label="YouTube link"
                placeholder="Paste a link"
                value={text}
                onChange={(e) => setText(e.currentTarget.value)}
              />
              <Button type="submit">
                <LuPlus />
                Add
              </Button>
            </form>
          </Field>
        </Panel>
        {error ? (
          <Note tone="error" role="alert">
            {error}
          </Note>
        ) : null}
      </Section>
      <Section title="Videos">
        {videos.length === 0 ? (
          <SkeletonEmpty title="No videos yet">
            Paste a YouTube link above to add one.
          </SkeletonEmpty>
        ) : (
          <Panel>
            {videos.map((video) => (
              <Row
                key={video.youtubeId}
                off={video.unavailable}
                media={
                  <img
                    className="thumb"
                    alt=""
                    loading="lazy"
                    src={`https://i.ytimg.com/vi/${video.youtubeId}/mqdefault.jpg`}
                  />
                }
                name={
                  <>
                    {video.title ?? video.youtubeId}
                    {video.unavailable ? <Badge>Unavailable</Badge> : null}
                  </>
                }
                meta={[
                  video.channel,
                  video.durationSeconds
                    ? formatClock(video.durationSeconds)
                    : undefined,
                  usage(video),
                ]
                  .filter(Boolean)
                  .join(' · ')}
                aside={
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => setRemoving(video)}
                  >
                    <LuTrash2 />
                    Remove
                  </Button>
                }
              />
            ))}
          </Panel>
        )}
      </Section>
      <Confirm
        open={removing !== null}
        title="Remove video?"
        description={`Remove ${removing?.title ?? 'this video'} from your library? Past sessions keep their time.`}
        action="Remove"
        onConfirm={() => {
          const id = removing?.youtubeId
          update((data) => ({
            ...data,
            videos: data.videos.filter((v) => v.youtubeId !== id),
          }))
          setRemoving(null)
        }}
        onClose={() => setRemoving(null)}
      />
    </Page>
  )
}

const PAGE = 20

function guide(session: Session, videos: Video[]) {
  if (session.source === 'video')
    return `Video · ${videos.find((v) => v.youtubeId === session.videoId)?.title ?? 'removed from library'}`
  const bell = session.bellSound ? BELLS[session.bellSound].name : 'Bells'
  return `${bell} · ${patternLabel(session.bellOffsets, session.plannedSeconds)}`
}

export function History() {
  const { sessions, videos } = useData()
  const [shown, setShown] = useState(PAGE)
  const s = stats(sessions)
  const max = Math.max(1, ...s.weeks.map((w) => w.minutes))
  const tiles: [string, string][] = [
    ['Today', plural(s.todayCount, 'session')],
    ['Streak', plural(s.streakDays, 'day')],
    ['This week', `${s.weekMinutes} min`],
    ['This month', `${s.monthMinutes} min`],
    ['All time', `${s.totalMinutes} min`],
  ]

  return (
    <Page title="History">
      <Section title="Overview">
        <Panel className="tiles">
          {tiles.map(([label, value]) => (
            <div key={label}>
              <div className="meta">{label}</div>
              <div className="tile-value">{value}</div>
            </div>
          ))}
        </Panel>
      </Section>
      <Section title="Minutes per Week">
        <Panel>
          <ol className="weeks" aria-label="Minutes per week">
            {s.weeks.map((week) => (
              <li
                key={week.start.getTime()}
                title={`Week of ${week.start.toLocaleDateString()}: ${week.minutes} min`}
              >
                <span style={{ height: `${(week.minutes / max) * 100}%` }} />
              </li>
            ))}
          </ol>
        </Panel>
      </Section>
      <Section title="Sessions">
        <Panel>
          {sessions.length === 0 ? <Empty>No sessions yet.</Empty> : null}
          {sessions.slice(0, shown).map((session) => {
            const started = new Date(session.startedAt)
            const minutes = Math.floor(session.satSeconds / 60)
            return (
              <Row
                key={session.id}
                name={
                  <>
                    {started.toLocaleDateString(undefined, {
                      weekday: 'short',
                      day: 'numeric',
                      month: 'short',
                    })}{' '}
                    <span className="muted">
                      {started.toLocaleTimeString(undefined, {
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </span>
                  </>
                }
                meta={guide(session, videos)}
                aside={
                  <div className="meta">
                    {session.completed
                      ? `${minutes} min`
                      : `${minutes} of ${Math.round(session.plannedSeconds / 60)} min`}
                  </div>
                }
              />
            )
          })}
        </Panel>
        {sessions.length > shown ? (
          <Button className="more" onClick={() => setShown(shown + PAGE)}>
            Show more
          </Button>
        ) : null}
      </Section>
    </Page>
  )
}

const SAMPLING_PLUS = {
  name: 'CC Sampling Plus 1.0',
  url: 'https://creativecommons.org/licenses/sampling+/1.0/',
}

// Keep in step with public/sounds/CREDITS.md.
const CREDITS = [
  {
    bell: BELLS.temple.name,
    title: 'Bell 1',
    by: 'itsallhappening',
    url: 'https://freesound.org/people/itsallhappening/sounds/48795/',
    license: SAMPLING_PLUS,
  },
  {
    bell: BELLS.bowl.name,
    title: 'Bell 2',
    by: 'suburban grilla',
    url: 'https://freesound.org/people/suburban%20grilla/sounds/2166/',
    license: SAMPLING_PLUS,
  },
  {
    bell: BELLS.zen.name,
    title: 'Bell 3',
    by: 'kerri',
    url: 'https://freesound.org/people/kerri/sounds/27421/',
    license: {
      name: 'CC BY 3.0',
      url: 'https://creativecommons.org/licenses/by/3.0/',
    },
  },
]

const THEME_OPTIONS = [
  {
    value: 'system',
    icon: <LuMonitor />,
    label: 'System',
    meta: 'Follow the device',
  },
  { value: 'light', icon: <LuSun />, label: 'Light', meta: 'Always light' },
  { value: 'dark', icon: <LuMoon />, label: 'Dark', meta: 'Always dark' },
] satisfies RadioOption<Theme>[]

export function Settings() {
  const { theme } = useData()
  const [backup, setBackup] = useState(false)
  return (
    <Page title="Settings">
      <Section title="Theme">
        <RadioList
          layout="cards"
          label="Theme"
          value={theme}
          options={THEME_OPTIONS}
          onChange={(next) => update((data) => ({ ...data, theme: next }))}
        />
      </Section>
      <Section title="Backup">
        <Panel>
          <Row
            name="Backup"
            meta="Export or import presets, library and history"
            aside={
              <Button size="sm" onClick={() => setBackup(true)}>
                <LuArchive />
                Backup
              </Button>
            }
          />
        </Panel>
        <Backup open={backup} onOpenChange={setBackup} />
      </Section>
      <Section
        title="About Chill"
        aside={
          <a
            className="btn btn-ghost btn-sm"
            href="https://github.com/JackCuthbert/chill"
            target="_blank"
            rel="noreferrer"
          >
            <LuGithub />
            GitHub
          </a>
        }
      >
        <Panel className="prose">
          <p>
            Chill is a quiet meditation timer. Choose how long to sit, set a few
            bells to mark the time, and press Begin. Or meditate along with a
            YouTube video from your library.
          </p>
          <p>
            Designed by{' '}
            <a href="https://jackcuthbert.dev" target="_blank" rel="noreferrer">
              Jack Cuthbert
            </a>{' '}
            in Naarm, Australia.
          </p>
        </Panel>
      </Section>
      <Section title="Privacy">
        <Panel className="prose">
          <p>
            Everything stays on your device. Your presets, library and history
            are saved in this browser and nowhere else. There are no accounts,
            no analytics and no tracking.
          </p>
          <p>
            YouTube is the one exception. When you add or play a video, your
            browser loads its title, thumbnail and player straight from YouTube,
            and YouTube&apos;s own privacy policy applies. Bell sessions never
            leave your device.
          </p>
          <p>
            Clearing this site&apos;s data in your browser wipes everything, so
            use Backup if you want a copy or want to move to another browser.
          </p>
        </Panel>
      </Section>
      <Section title="Sounds">
        <Panel>
          {CREDITS.map((c) => (
            <Row
              key={c.bell}
              name={c.bell}
              meta={
                <>
                  <a href={c.url} target="_blank" rel="noreferrer">
                    {c.title}
                  </a>{' '}
                  by {c.by} on Freesound ·{' '}
                  <a href={c.license.url} target="_blank" rel="noreferrer">
                    {c.license.name}
                  </a>
                </>
              }
            />
          ))}
        </Panel>
      </Section>
    </Page>
  )
}
