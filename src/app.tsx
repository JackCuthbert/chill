import { useEffect, useLayoutEffect, useState } from 'react'
import { IconContext } from 'react-icons'
import { useTranslation } from 'react-i18next'
import i18n, { resolveLanguage } from './i18n'
import { LanguageMenu } from './language'
import { History, Library, Settings } from './pages'
import { Sit } from './sit'
import type { StageMode } from './stage'
import { useData } from './store'

const VIEWS = ['sit', 'library', 'history', 'settings'] as const
type View = (typeof VIEWS)[number]

// Icons sit beside text labels, so screen readers skip them.
const ICONS = { attr: { 'aria-hidden': true }, className: 'icon' }

const fromHash = (): View =>
  VIEWS.find((v) => `#/${v}` === location.hash) ?? 'sit'

export function App() {
  const [view, setView] = useState(fromHash)
  const [state, setState] = useState<StageMode>('setup')
  const { theme, language } = useData()
  const { t } = useTranslation()

  useLayoutEffect(() => {
    document.documentElement.dataset['theme'] = theme
  }, [theme])

  useLayoutEffect(() => {
    const code = resolveLanguage(language)
    void i18n.changeLanguage(code)
    document.documentElement.lang = code
  }, [language])

  useEffect(() => {
    const sync = () => setView(fromHash())
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])

  const go = (next: View) => {
    history.pushState(
      null,
      '',
      next === 'sit' ? location.pathname : `#/${next}`,
    )
    setView(next)
  }

  return (
    <IconContext.Provider value={ICONS}>
      <div className="app" data-view={view} data-state={state}>
        <header inert={state === 'running' || state === 'paused'}>
          <nav aria-label={t('nav.label')}>
            <span className="mark">Chill</span>
            {VIEWS.map((v) => (
              <button
                key={v}
                type="button"
                aria-current={v === view ? 'page' : undefined}
                onClick={() => go(v)}
              >
                {t(`nav.${v}`)}
              </button>
            ))}
          </nav>
          <LanguageMenu />
        </header>
        <main className="stage-layer" inert={view !== 'sit'}>
          <Sit onState={setState} away={view !== 'sit'} />
        </main>
        {view === 'library' ? <Library /> : null}
        {view === 'history' ? <History /> : null}
        {view === 'settings' ? <Settings /> : null}
      </div>
    </IconContext.Provider>
  )
}
