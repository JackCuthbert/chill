import {
  LuBell,
  LuCheck,
  LuDownload,
  LuExternalLink,
  LuLink,
  LuGithub,
  LuHeart,
  LuListVideo,
  LuMonitor,
  LuMoon,
  LuPlus,
  LuSmartphone,
  LuSquarePlay,
  LuSun,
  LuTrash2,
  LuTv,
  LuUpload,
  LuUserRound,
} from 'react-icons/lu'
import { useRef, useState, type FormEvent } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { AMBIENCE, ambienceName, type AmbienceId } from './ambience'
import { NoMatch, useVideoFilter, VideoFilter } from './filter'
import i18n, { LANGUAGES, languageName, resolveLanguage } from './i18n'
import { helpUrl } from './language'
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
  cx,
  Empty,
  Field,
  Input,
  MenuButton,
  MenuLink,
  MenuSwitch,
  Note,
  OptionsMenu,
  Panel,
  RadioList,
  type RadioOption,
  Row,
  Section,
  SkeletonEmpty,
  Switch,
  Tooltip,
} from './ui'
import { parseVideoId, thumbnail, watchUrl } from './youtube'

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

function BackupSection() {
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
    <Section title={t('backup.title')}>
      <Panel>
        <Row
          name={t('backup.exportTitle')}
          meta={t('backup.exportMeta')}
          aside={
            <Button size="sm" onClick={download}>
              <LuDownload />
              {t('backup.export')}
            </Button>
          }
        />
        <Row
          name={t('backup.importTitle')}
          meta={t('backup.importMeta')}
          aside={
            <Button size="sm" onClick={() => file.current?.click()}>
              <LuUpload />
              {t('backup.import')}
            </Button>
          }
        />
      </Panel>
      {message ? (
        <Note tone={message.error ? 'error' : 'muted'} role="status">
          {message.text}
        </Note>
      ) : null}
      <input
        ref={file}
        type="file"
        accept="application/json,.json"
        aria-label={t('backup.importTitle')}
        hidden
        onChange={(e) => {
          const picked = e.currentTarget.files?.[0]
          e.currentTarget.value = ''
          if (picked) void load(picked)
        }}
      />
    </Section>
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
  const url = watchUrl(id)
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

// A video's options: the bells mark, its link, and Remove.
function VideoOptions({
  video,
  onRemove,
}: {
  video: Video
  onRemove: () => void
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  return (
    <OptionsMenu
      label={t('library.options', { title: video.title ?? video.youtubeId })}
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) setCopied(false)
      }}
    >
      <MenuSwitch
        icon={<LuBell />}
        label={t('library.bells')}
        checked={video.bells === true}
        onChange={(bells) =>
          updateVideo(video.youtubeId, (v) => ({ ...v, bells }))
        }
      />
      <MenuLink
        icon={<LuExternalLink />}
        href={watchUrl(video.youtubeId)}
        onClick={() => setOpen(false)}
      >
        {t('library.openUrl')}
      </MenuLink>
      {/* Browsers offer the clipboard on secure pages only, not over plain
          HTTP on a home network. */}
      {'clipboard' in navigator ? (
        <MenuButton
          icon={copied ? <LuCheck /> : <LuLink />}
          onClick={() => {
            navigator.clipboard.writeText(watchUrl(video.youtubeId)).then(
              () => setCopied(true),
              () => {},
            )
          }}
        >
          {copied ? t('library.copied') : t('library.copyUrl')}
        </MenuButton>
      ) : null}
      <MenuButton
        icon={<LuTrash2 />}
        danger
        onClick={() => {
          setOpen(false)
          onRemove()
        }}
      >
        {t('common.remove')}
      </MenuButton>
    </OptionsMenu>
  )
}

export function Library() {
  const { t } = useTranslation()
  const { videos } = useData()
  const filter = useVideoFilter()
  const shown = videos.filter(filter.matches)
  const [text, setText] = useState('')
  const [bells, setBells] = useState(false)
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
          ...(bells ? { bells } : {}),
          unavailable: false,
          useCount: 0,
          createdAt: new Date().toISOString(),
        },
        ...data.videos,
      ],
    }))
    setText('')
    setBells(false)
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
                autoFocus
                value={text}
                onChange={(e) => setText(e.currentTarget.value)}
              />
              <Button type="submit">
                <LuPlus />
                {t('library.addButton')}
              </Button>
            </form>
          </Field>
          <Field
            label={t('library.bells')}
            hint={t('library.bellsHint')}
            inline
          >
            <Switch
              label={t('library.bells')}
              checked={bells}
              onChange={setBells}
            />
          </Field>
        </Panel>
        {error ? (
          <Note tone="error" role="alert">
            {error}
          </Note>
        ) : null}
      </Section>
      <Section
        title={t('library.videos')}
        aside={videos.length > 0 ? <VideoFilter filter={filter} bells /> : null}
      >
        {videos.length === 0 ? (
          <SkeletonEmpty title={t('library.empty')}>
            {t('library.emptyText')}
          </SkeletonEmpty>
        ) : shown.length === 0 ? (
          <NoMatch onClear={filter.clear} />
        ) : (
          <div className="video-cards">
            {shown.map((video) => (
              <div
                key={video.youtubeId}
                className={cx('video-card', video.unavailable && 'off')}
                style={{
                  backgroundImage: `url(${thumbnail(video.youtubeId)})`,
                }}
              >
                {video.bells || video.unavailable ? (
                  <span className="video-card-badges">
                    {video.bells ? (
                      <Badge>
                        <LuBell aria-hidden="true" />
                        {t('library.withBells')}
                      </Badge>
                    ) : null}
                    {video.unavailable ? (
                      <Badge>{t('library.unavailable')}</Badge>
                    ) : null}
                  </span>
                ) : null}
                <span className="video-card-title">
                  {video.title ?? video.youtubeId}
                </span>
                <span className="video-card-meta">
                  {[
                    video.channel,
                    video.durationSeconds
                      ? formatClock(video.durationSeconds)
                      : undefined,
                    usage(video),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
                <span className="video-card-options">
                  <VideoOptions
                    video={video}
                    onRemove={() => setRemoving(video)}
                  />
                </span>
              </div>
            ))}
          </div>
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
const CC_BY_3 = {
  name: 'CC BY 3.0',
  url: 'https://creativecommons.org/licenses/by/3.0/',
}
const CC_BY_4 = {
  name: 'CC BY 4.0',
  url: 'https://creativecommons.org/licenses/by/4.0/',
}
const CC_BY_SA_3 = {
  name: 'CC BY-SA 3.0',
  url: 'https://creativecommons.org/licenses/by-sa/3.0/',
}
const CC0 = {
  name: 'CC0 1.0',
  url: 'https://creativecommons.org/publicdomain/zero/1.0/',
}
const PUBLIC_DOMAIN = {
  get name() {
    return i18n.t('about.publicDomain')
  },
  url: 'https://creativecommons.org/publicdomain/mark/1.0/',
}

interface Credit {
  title: string
  by: string
  source: string
  url: string
  license: { name: string; url: string }
}

// Keep in step with public/sounds/CREDITS.md.
const CREDITS = [
  {
    bell: 'temple' as const,
    title: 'Bell 1',
    by: 'itsallhappening',
    source: 'Freesound',
    url: 'https://freesound.org/people/itsallhappening/sounds/48795/',
    license: SAMPLING_PLUS,
  },
  {
    bell: 'bowl' as const,
    title: 'Bell 2',
    by: 'suburban grilla',
    source: 'Freesound',
    url: 'https://freesound.org/people/suburban%20grilla/sounds/2166/',
    license: SAMPLING_PLUS,
  },
  {
    bell: 'zen' as const,
    title: 'Bell 3',
    by: 'kerri',
    source: 'Freesound',
    url: 'https://freesound.org/people/kerri/sounds/27421/',
    license: CC_BY_3,
  },
]

// Keep in step with public/nature/CREDITS.md.
const AMBIENCE_CREDITS: Record<AmbienceId, Credit[]> = {
  birds: [
    {
      title: 'WoodThrushinMorningShawneeForestMay272012.wav',
      by: 'kvgarlic',
      source: 'Freesound',
      url: 'https://freesound.org/people/kvgarlic/sounds/156826/',
      license: CC0,
    },
  ],
  stream: [
    {
      title: 'stream2.wav',
      by: 'gluckose',
      source: 'Freesound',
      url: 'https://freesound.org/people/gluckose/sounds/333987/',
      license: CC0,
    },
  ],
  wind: [
    {
      title: 'Wind blowing in a field in Texas, USA',
      by: 'felix.blume',
      source: 'Freesound',
      url: 'https://freesound.org/people/felix.blume/sounds/217506/',
      license: CC0,
    },
  ],
  rain: [
    {
      title: 'rain ambience',
      by: 'alex36917',
      source: 'Freesound',
      url: 'https://freesound.org/people/alex36917/sounds/524605/',
      license: CC_BY_4,
    },
  ],
  waves: [
    {
      title: 'oceanwavescrushing.wav',
      by: 'Luftrum',
      source: 'Freesound',
      url: 'https://freesound.org/people/Luftrum/sounds/48412/',
      license: CC_BY_4,
    },
  ],
  summerNight: [
    {
      title: 'Crickets Chirping At Night',
      by: 'Lisa Redfern',
      source: 'SoundBible',
      url: 'https://soundbible.com/2083-Crickets-Chirping-At-Night.html',
      license: PUBLIC_DOMAIN,
    },
  ],
  storm: [
    {
      title: 'Infinite Storm.wav',
      by: 'digifishmusic',
      source: 'Freesound',
      url: 'https://freesound.org/people/digifishmusic/sounds/41739/',
      license: CC_BY_4,
    },
    {
      title: '16707donder 02.mp3',
      by: 'Charel Sytze',
      source: 'Freesound',
      url: 'https://freesound.org/people/Charel%20Sytze/sounds/37608/',
      license: CC_BY_3,
    },
  ],
  fireplace: [
    {
      title: 'Fireplace',
      by: 'ezwa',
      source: 'SoundBible',
      url: 'https://soundbible.com/1543-Fireplace.html',
      license: PUBLIC_DOMAIN,
    },
  ],
  boat: [
    {
      title: 'Ambience_Sea_Boat_Night_Ropes_4.wav',
      by: 'Falcet',
      source: 'Freesound',
      url: 'https://freesound.org/people/Falcet/sounds/439365/',
      license: CC0,
    },
  ],
  train: [
    {
      title: 'Trains of the Yamanote Line',
      by: 'SDLx',
      source: 'Freesound',
      url: 'https://freesound.org/people/SDLx/sounds/259988/',
      license: CC_BY_3,
    },
  ],
  city: [
    {
      title: 'NYC_street leve02l.wav',
      by: 'gezortenplotz',
      source: 'Freesound',
      url: 'https://freesound.org/people/gezortenplotz/sounds/44796/',
      license: CC_BY_3,
    },
  ],
  coffeeShop: [
    {
      title: 'Restaurant Ambiance',
      by: 'stephan',
      source: 'SoundBible',
      url: 'https://soundbible.com/1664-Restaurant-Ambiance.html',
      license: PUBLIC_DOMAIN,
    },
  ],
  whiteNoise: [
    {
      title: 'White-noise-sound-20sec-mono-44100Hz.ogg',
      by: 'Jorge Stolfi',
      source: 'Wikimedia Commons',
      url: 'https://commons.wikimedia.org/wiki/File:White-noise-sound-20sec-mono-44100Hz.ogg',
      license: PUBLIC_DOMAIN,
    },
  ],
  pinkNoise: [
    {
      title: 'Pink_noise.ogg',
      by: 'Omegatron',
      source: 'Wikimedia Commons',
      url: 'https://commons.wikimedia.org/wiki/File:Pink_noise.ogg',
      license: CC_BY_SA_3,
    },
  ],
}

function CreditLine({ credit: c }: { credit: Credit }) {
  return (
    <Trans
      i18nKey="about.credit"
      values={{
        title: c.title,
        by: c.by,
        source: c.source,
        license: c.license.name,
      }}
      components={{
        // oxlint-disable-next-line jsx-a11y/anchor-has-content -- Trans fills it
        title: <a href={c.url} target="_blank" rel="noreferrer" />,
        license: (
          // oxlint-disable-next-line jsx-a11y/anchor-has-content -- Trans fills it
          <a href={c.license.url} target="_blank" rel="noreferrer" />
        ),
      }}
    />
  )
}

const THEME_ICONS = { system: LuMonitor, light: LuSun, dark: LuMoon }

export function Settings() {
  const { t } = useTranslation()
  const { theme, language } = useData()
  const current = resolveLanguage(language)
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
      <Section title={t('settings.language')}>
        <RadioList
          layout="cards"
          label={t('settings.language')}
          value={current}
          options={LANGUAGES.map((code) => ({
            value: code,
            label: languageName(code),
          }))}
          onChange={(next) => update((data) => ({ ...data, language: next }))}
        />
        <Note>
          <Trans
            i18nKey="settings.aiNote"
            components={{
              help: (
                // oxlint-disable-next-line jsx-a11y/anchor-has-content -- Trans fills it
                <a href={helpUrl(current)} target="_blank" rel="noreferrer" />
              ),
            }}
          />
        </Note>
      </Section>
      <BackupSection />
    </Page>
  )
}

const KINDS = {
  video: LuSquarePlay,
  playlist: LuListVideo,
  person: LuUserRound,
  app: LuSmartphone,
  channel: LuTv,
}

const RECOMMENDED: {
  kind: keyof typeof KINDS
  title: string
  url: string
  meta?: string
  loved?: boolean
  text?: string
}[] = [
  {
    kind: 'video',
    title: 'Only Sitting',
    url: watchUrl('3l6wOV7PT6s'),
    meta: 'Thich Nhat Hanh · Plum Village App',
    loved: true,
    text: 'The inspiration for the name of this app.',
  },
  {
    kind: 'video',
    title: 'There is Only Sitting',
    url: watchUrl('sx3l2DYqJj4'),
    meta: 'Thich Nhat Hanh · Plum Village App',
    loved: true,
    text: "A staple of the group's daily sit.",
  },
  {
    kind: 'video',
    title: 'Nothing Here But You',
    url: watchUrl('MuVCFEqv1AY'),
    meta: 'Mooji',
    text: 'Nature sounds and a beautiful voice, from another school.',
  },
  {
    kind: 'playlist',
    title: 'Guided Meditations',
    url: 'https://www.youtube.com/playlist?list=PLwt81mQ8kjRMShiGm6z89b3_Kh1hZaKuk',
    meta: 'London Buddhist Centre',
    text: 'Meditations from the London Buddhist Centre.',
  },
  {
    kind: 'person',
    title: 'Tara Brach',
    url: 'https://www.youtube.com/@TaraBrach',
    meta: 'YouTube channel',
    text: 'Guided meditations and talks on mindfulness.',
  },
  {
    kind: 'channel',
    title: 'Declutter The Mind',
    url: 'https://www.youtube.com/@DeclutterTheMind',
    meta: 'YouTube channel',
    text: 'Guided meditations for beginners and beyond.',
  },
  {
    kind: 'app',
    title: 'Insight Timer',
    url: 'https://insighttimer.com/',
    text: 'A huge library of guided meditations.',
  },
  {
    kind: 'app',
    title: 'Plum Village App',
    url: 'https://plumvillage.app/',
    text: "Meditations, talks and bells from Thich Nhat Hanh's community.",
  },
]

function KindIcon({ kind }: { kind: keyof typeof KINDS }) {
  const { t } = useTranslation()
  const Icon = KINDS[kind]
  const label = t(`about.${kind}`)
  return (
    <Tooltip label={label}>
      <span className="kind" role="img" aria-label={label}>
        <Icon />
      </span>
    </Tooltip>
  )
}

export function About() {
  const { t } = useTranslation()
  return (
    <Page title={t('about.title')}>
      <Section
        title={t('about.chill')}
        aside={
          <a
            className="btn btn-ghost btn-sm"
            href="https://github.com/JackCuthbert/only-sitting"
            target="_blank"
            rel="noreferrer"
          >
            <LuGithub />
            GitHub
          </a>
        }
      >
        <Panel className="prose">
          <p>{t('about.story')}</p>
          <p>{t('about.why')}</p>
          <p>{t('about.use')}</p>
          <p>{t('about.closing')}</p>
          <p>
            <em>
              <Trans
                i18nKey="about.designed"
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
            </em>
          </p>
        </Panel>
      </Section>
      <Section title={t('about.inspirationTitle')}>
        <Panel className="prose">
          <p>{t('about.inspiration')}</p>
        </Panel>
      </Section>
      <Section title={t('about.recommendationsTitle')}>
        <div className="recommendations">
          {RECOMMENDED.map((v) => (
            <Panel key={v.url} className="recommendation">
              <KindIcon kind={v.kind} />
              <a className="name" href={v.url} target="_blank" rel="noreferrer">
                {v.title}
              </a>
              {v.loved ? (
                <LuHeart className="loved" aria-hidden="true" />
              ) : null}
              {v.meta ? <div className="meta">{v.meta}</div> : null}
              {v.text ? <p>{v.text}</p> : null}
            </Panel>
          ))}
        </div>
      </Section>
      <Section title={t('about.privacy')}>
        <Panel className="prose">
          <p>{t('about.privacyLocal')}</p>
          <p>{t('about.privacyYouTube')}</p>
          <p>{t('about.privacyClear')}</p>
        </Panel>
      </Section>
      <Section title={t('about.licenceTitle')}>
        <Panel className="prose">
          <p>
            <Trans
              i18nKey="about.licence"
              components={{
                licence: (
                  // oxlint-disable-next-line jsx-a11y/anchor-has-content -- Trans fills it
                  <a
                    href="https://github.com/JackCuthbert/only-sitting/blob/main/LICENSE"
                    target="_blank"
                    rel="noreferrer"
                  />
                ),
              }}
            />
          </p>
        </Panel>
      </Section>
      <Section title={t('about.sounds')}>
        <Panel>
          {CREDITS.map((c) => (
            <Row
              key={c.bell}
              name={bellName(c.bell)}
              meta={<CreditLine credit={c} />}
            />
          ))}
          {AMBIENCE.flatMap((id) =>
            AMBIENCE_CREDITS[id].map((c) => (
              <Row
                key={c.url}
                name={ambienceName(id)}
                meta={<CreditLine credit={c} />}
              />
            )),
          )}
        </Panel>
        <p className="muted">
          <Trans
            i18nKey="about.ambienceNote"
            components={{
              blanket: (
                // oxlint-disable-next-line jsx-a11y/anchor-has-content -- Trans fills it
                <a
                  href="https://github.com/rafaelmardojai/blanket"
                  target="_blank"
                  rel="noreferrer"
                />
              ),
            }}
          />
        </p>
      </Section>
    </Page>
  )
}
