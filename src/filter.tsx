import { LuListFilter } from 'react-icons/lu'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Popover } from '@base-ui/react/popover'
import { nearLength, VIDEO_LENGTHS } from './model'
import type { Video } from './store'
import { Button, Field, Input, SkeletonEmpty, buttonClass } from './ui'

// The search and rough length behind the Filter button over a video list.
export function useVideoFilter() {
  const [query, setQuery] = useState('')
  const [length, setLength] = useState<number | null>(null)
  // With bells (true), without (false), or either (null).
  const [bells, setBells] = useState<boolean | null>(null)
  const q = query.trim().toLowerCase()
  return {
    query,
    setQuery,
    length,
    setLength,
    bells,
    setBells,
    on: q !== '' || length !== null || bells !== null,
    clear: () => {
      setQuery('')
      setLength(null)
      setBells(null)
    },
    matches: (v: Video) =>
      `${v.title ?? ''} ${v.channel ?? ''}`.toLowerCase().includes(q) &&
      (length === null ||
        (v.durationSeconds !== undefined &&
          nearLength(v.durationSeconds, length))) &&
      (bells === null || (v.bells === true) === bells),
  }
}

export type VideoFilterState = ReturnType<typeof useVideoFilter>

// bells adds the With bells choice, for lists that hold marked videos.
export function VideoFilter({
  filter,
  bells,
}: {
  filter: VideoFilterState
  bells?: boolean
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        className={buttonClass(open ? 'secondary' : 'ghost', 'sm')}
      >
        <LuListFilter />
        {t('setup.filter')}
        {filter.on ? (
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
                value={filter.query}
                onChange={(e) => filter.setQuery(e.target.value)}
              />
            </Field>
            <Field
              label={t('setup.length')}
              value={
                filter.length === null
                  ? t('setup.any')
                  : t(
                      filter.length === VIDEO_LENGTHS.at(-1)
                        ? 'setup.aboutOrMore'
                        : 'setup.about',
                      { n: filter.length },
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
                    aria-pressed={minutes === filter.length}
                    onClick={() => filter.setLength(minutes)}
                  >
                    {minutes === null
                      ? t('setup.any')
                      : t('setup.lengthPick', { n: minutes })}
                  </button>
                ))}
              </div>
            </Field>
            {bells ? (
              <Field label={t('setup.bells')}>
                <div
                  className="slider-picks"
                  role="group"
                  aria-label={t('library.bellsFilter')}
                >
                  {([null, true, false] as const).map((pick) => (
                    <button
                      key={String(pick)}
                      type="button"
                      className="slider-pick"
                      aria-pressed={pick === filter.bells}
                      onClick={() => filter.setBells(pick)}
                    >
                      {pick === null
                        ? t('setup.any')
                        : pick
                          ? t('library.withBells')
                          : t('library.withoutBells')}
                    </button>
                  ))}
                </div>
              </Field>
            ) : null}
            <div className="panel-foot">
              <Button
                size="sm"
                variant="ghost"
                disabled={!filter.on}
                onClick={filter.clear}
              >
                {t('common.clear')}
              </Button>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}

export function NoMatch({ onClear }: { onClear: () => void }) {
  const { t } = useTranslation()
  return (
    <SkeletonEmpty
      title={t('setup.noMatch')}
      action={
        <Button size="sm" onClick={onClear}>
          {t('setup.clearFilter')}
        </Button>
      }
    >
      {t('setup.tryAnother')}
    </SkeletonEmpty>
  )
}
