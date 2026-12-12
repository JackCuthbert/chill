import { useEffect, useLayoutEffect, useState } from 'react'
import { IconContext } from 'react-icons'
import { LuBell, LuMenu } from 'react-icons/lu'
import { Menu } from '@base-ui/react/menu'
import { useTranslation } from 'react-i18next'
import i18n, { resolveLanguage } from './i18n'
import { LanguageMenu } from './language'
import { About, History, Library, Settings } from './pages'
import { Sit } from './sit'
import type { StageMode } from './stage'
import { useData } from './store'

const VIEWS = ['sit', 'library', 'history', 'settings', 'about'] as const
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
          <button type="button" className="mark" onClick={() => go('sit')}>
            <span className="mark-icon">
              <LuBell />
            </span>
            Only Sitting
          </button>
          <nav aria-label={t('nav.label')}>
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
          {/* The pages on a phone, where the nav is hidden. */}
          <Menu.Root>
            <Menu.Trigger
              className="page-menu-trigger"
              aria-label={t('nav.menu')}
            >
              <LuMenu />
            </Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner
                className="popover-positioner"
                side="bottom"
                align="end"
                sideOffset={8}
              >
                <Menu.Popup className="panel popover menu page-menu">
                  {VIEWS.map((v) => (
                    <Menu.Item
                      key={v}
                      className="menu-item"
                      aria-current={v === view ? 'page' : undefined}
                      onClick={() => go(v)}
                    >
                      {t(`nav.${v}`)}
                    </Menu.Item>
                  ))}
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </header>
        <main className="stage-layer" inert={view !== 'sit'}>
          <Sit onState={setState} away={view !== 'sit'} />
        </main>
        {view === 'library' ? <Library /> : null}
        {view === 'history' ? <History /> : null}
        {view === 'settings' ? <Settings /> : null}
        {view === 'about' ? <About /> : null}
      </div>
    </IconContext.Provider>
  )
}
