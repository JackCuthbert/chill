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
import { Trans, useTranslation } from 'react-i18next'
import i18n from './i18n'
import { bellName, formatClock, patternLabel } from './model'
import { stats } from './stats'
import {
  exportFile,
  getData,
  importFile,
  update,
  updateVideo,
  useData,
  type Session,
  THEMES,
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
import { parseVideoId, thumbnail } from './youtube'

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
  const { t } = useTranslation()
  const file = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState<{ text: string; error?: boolean }>()

  const load = async (picked: File) => {
    try {
      const { data, result } = importFile(getData(), await picked.text())
      update(() => data)
      setMessage({
        text: t('backup.added', {
          presets: t('backup.presets', { count: result.presets }),
          videos: t('backup.videos', { count: result.videos }),
          sessions: t('backup.sessions', { count: result.sessions }),
        }),
      })
    } catch (reason) {
      setMessage({
        text: reason instanceof Error ? reason.message : t('backup.failed'),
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
      title={t('backup.title')}
      description={t('backup.text')}
    >
      {message ? (
        <Note tone={message.error ? 'error' : 'muted'} role="status">
          {message.text}
        </Note>
      ) : null}
      <div className="dialog-actions">
        <Button onClick={() => file.current?.click()}>
          <LuUpload />
          {t('backup.import')}
        </Button>
        <Button variant="primary" onClick={download}>
          {t('backup.export')}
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
  new Date(iso).toLocaleDateString(i18n.language, {
    day: 'numeric',
    month: 'short',
  })

const usage = (v: Video) =>
  v.useCount === 0 || !v.lastUsedAt
    ? i18n.t('library.notUsed')
    : i18n.t('library.used', {
        count: v.useCount,
        date: shortDate(v.lastUsedAt),
      })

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
  updateVideo(id, (v) => ({
    ...v,
    ...(v.title || !details.title ? {} : { title: details.title }),
    ...(v.channel || !details.channel ? {} : { channel: details.channel }),
  }))
}

export function Library() {
  const { t } = useTranslation()
  const { videos } = useData()
  const [text, setText] = useState('')
  const [error, setError] = useState<string>()
  const [removing, setRemoving] = useState<Video | null>(null)

  const add = (e: FormEvent) => {
    e.preventDefault()
    const id = parseVideoId(text)
    if (!id) return setError(t('library.notLink'))
    if (videos.some((v) => v.youtubeId === id))
      return setError(t('library.already'))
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
    <Page title={t('library.title')}>
      <Section title={t('library.add')}>
        <Panel>
          <Field label={t('library.link')} hint={t('library.linkHint')}>
            <form className="add" onSubmit={add}>
              <Input
                aria-label={t('library.link')}
                placeholder={t('library.paste')}
                value={text}
                onChange={(e) => setText(e.currentTarget.value)}
              />
              <Button type="submit">
                <LuPlus />
                {t('library.addButton')}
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
      <Section title={t('library.videos')}>
        {videos.length === 0 ? (
          <SkeletonEmpty title={t('library.empty')}>
            {t('library.emptyText')}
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
                    src={thumbnail(video.youtubeId)}
                  />
                }
                name={
                  <>
                    {video.title ?? video.youtubeId}
                    {video.unavailable ? (
                      <Badge>{t('library.unavailable')}</Badge>
                    ) : null}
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
                    {t('common.remove')}
                  </Button>
                }
              />
            ))}
          </Panel>
        )}
      </Section>
      <Confirm
        open={removing !== null}
        title={t('library.removeTitle')}
        description={t('library.removeText', {
          title: removing?.title ?? t('library.thisVideo'),
        })}
        action={t('common.remove')}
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
  const { t } = i18n
  if (session.source === 'video')
    return t('common.videoLine', {
      title:
        videos.find((v) => v.youtubeId === session.videoId)?.title ??
        t('history.removed'),
    })
  const bell = session.bellSound
    ? bellName(session.bellSound)
    : t('history.bells')
  return `${bell} · ${patternLabel(session.bellOffsets, session.plannedSeconds)}`
}

export function History() {
  const { t } = useTranslation()
  const { sessions, videos } = useData()
  const [shown, setShown] = useState(PAGE)
  const s = stats(sessions)
  const max = Math.max(1, ...s.weeks.map((w) => w.minutes))
  const tiles: [string, string][] = [
    [t('history.today'), t('history.sessionCount', { count: s.todayCount })],
    [t('history.streak'), t('history.days', { count: s.streakDays })],
    [t('history.thisWeek'), t('common.minutes', { n: s.weekMinutes })],
    [t('history.thisMonth'), t('common.minutes', { n: s.monthMinutes })],
    [t('history.allTime'), t('common.minutes', { n: s.totalMinutes })],
  ]

  return (
    <Page title={t('history.title')}>
      <Section title={t('history.overview')}>
        <Panel className="tiles">
          {tiles.map(([label, value]) => (
            <div key={label}>
              <div className="meta">{label}</div>
              <div className="tile-value">{value}</div>
            </div>
          ))}
        </Panel>
      </Section>
      <Section title={t('history.perWeek')}>
        <Panel>
          <ol className="weeks" aria-label={t('history.perWeekLabel')}>
            {s.weeks.map((week) => (
              <li
                key={week.start.getTime()}
                title={t('history.weekOf', {
                  date: week.start.toLocaleDateString(i18n.language),
                  n: week.minutes,
                })}
              >
                <span style={{ height: `${(week.minutes / max) * 100}%` }} />
              </li>
            ))}
          </ol>
        </Panel>
      </Section>
      <Section title={t('history.sessions')}>
        <Panel>
          {sessions.length === 0 ? <Empty>{t('history.empty')}</Empty> : null}
          {sessions.slice(0, shown).map((session) => {
            const started = new Date(session.startedAt)
            const minutes = Math.floor(session.satSeconds / 60)
            return (
              <Row
                key={session.id}
                name={
                  <>
                    {started.toLocaleDateString(i18n.language, {
                      weekday: 'short',
                      day: 'numeric',
                      month: 'short',
                    })}{' '}
                    <span className="muted">
                      {started.toLocaleTimeString(i18n.language, {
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
                      ? t('common.minutes', { n: minutes })
                      : t('history.satOf', {
                          sat: minutes,
                          planned: Math.round(session.plannedSeconds / 60),
                        })}
                  </div>
                }
              />
            )
          })}
        </Panel>
        {sessions.length > shown ? (
          <Button className="more" onClick={() => setShown(shown + PAGE)}>
            {t('history.more')}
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
    bell: 'temple' as const,
    title: 'Bell 1',
    by: 'itsallhappening',
    url: 'https://freesound.org/people/itsallhappening/sounds/48795/',
    license: SAMPLING_PLUS,
  },
  {
    bell: 'bowl' as const,
    title: 'Bell 2',
    by: 'suburban grilla',
    url: 'https://freesound.org/people/suburban%20grilla/sounds/2166/',
    license: SAMPLING_PLUS,
  },
  {
    bell: 'zen' as const,
    title: 'Bell 3',
    by: 'kerri',
    url: 'https://freesound.org/people/kerri/sounds/27421/',
    license: {
      name: 'CC BY 3.0',
      url: 'https://creativecommons.org/licenses/by/3.0/',
    },
  },
]

const THEME_ICONS = { system: LuMonitor, light: LuSun, dark: LuMoon }

export function Settings() {
  const { t } = useTranslation()
  const { theme } = useData()
  const [backup, setBackup] = useState(false)
  return (
    <Page title={t('settings.title')}>
      <Section title={t('settings.theme')}>
        <RadioList
          layout="cards"
          label={t('settings.theme')}
          value={theme}
          options={THEMES.map((value): RadioOption<Theme> => {
            const Icon = THEME_ICONS[value]
            return {
              value,
              icon: <Icon />,
              label: t(`settings.${value}`),
              meta: t(`settings.${value}Meta`),
            }
          })}
          onChange={(next) => update((data) => ({ ...data, theme: next }))}
        />
      </Section>
      <Section title={t('backup.title')}>
        <Panel>
          <Row
            name={t('backup.title')}
            meta={t('settings.backupMeta')}
            aside={
              <Button size="sm" onClick={() => setBackup(true)}>
                <LuArchive />
                {t('backup.title')}
              </Button>
            }
          />
        </Panel>
        <Backup open={backup} onOpenChange={setBackup} />
      </Section>
      <Section
        title={t('settings.about')}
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
          <p>{t('settings.aboutText')}</p>
          <p>
            <Trans
              i18nKey="settings.designed"
              components={{
                site: (
                  // oxlint-disable-next-line jsx-a11y/anchor-has-content -- Trans fills it
                  <a
                    href="https://jackcuthbert.dev"
                    target="_blank"
                    rel="noreferrer"
                  />
                ),
              }}
            />
          </p>
        </Panel>
      </Section>
      <Section title={t('settings.privacy')}>
        <Panel className="prose">
          <p>{t('settings.privacyLocal')}</p>
          <p>{t('settings.privacyYouTube')}</p>
          <p>{t('settings.privacyClear')}</p>
        </Panel>
      </Section>
      <Section title={t('settings.licenceTitle')}>
        <Panel className="prose">
          <p>
            <Trans
              i18nKey="settings.licence"
              components={{
                licence: (
                  // oxlint-disable-next-line jsx-a11y/anchor-has-content -- Trans fills it
                  <a
                    href="https://github.com/JackCuthbert/chill/blob/main/LICENSE"
                    target="_blank"
                    rel="noreferrer"
                  />
                ),
              }}
            />
          </p>
        </Panel>
      </Section>
      <Section title={t('settings.sounds')}>
        <Panel>
          {CREDITS.map((c) => (
            <Row
              key={c.bell}
              name={bellName(c.bell)}
              meta={
                <Trans
                  i18nKey="settings.credit"
                  values={{ title: c.title, by: c.by, license: c.license.name }}
                  components={{
                    // oxlint-disable-next-line jsx-a11y/anchor-has-content -- Trans fills it
                    title: <a href={c.url} target="_blank" rel="noreferrer" />,
                    license: (
                      // oxlint-disable-next-line jsx-a11y/anchor-has-content -- Trans fills it
                      <a
                        href={c.license.url}
                        target="_blank"
                        rel="noreferrer"
                      />
                    ),
                  }}
                />
              }
            />
          ))}
        </Panel>
      </Section>
    </Page>
  )
}
