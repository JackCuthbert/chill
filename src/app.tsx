import { useEffect, useLayoutEffect, useState } from 'react'
import { IconContext } from 'react-icons'
import { History, Library, Settings } from './pages'
import { Sit } from './sit'
import type { StageMode } from './stage'
import { useData } from './store'

const VIEWS = ['sit', 'library', 'history', 'settings'] as const
type View = (typeof VIEWS)[number]

const LABELS: Record<View, string> = {
  sit: 'Sit',
  library: 'Library',
  history: 'History',
  settings: 'Settings',
}

// Icons sit beside text labels, so screen readers skip them.
const ICONS = { attr: { 'aria-hidden': true }, className: 'icon' }

const fromHash = (): View =>
  VIEWS.find((v) => `#/${v}` === location.hash) ?? 'sit'

export function App() {
  const [view, setView] = useState(fromHash)
  const [state, setState] = useState<StageMode>('setup')
  const { theme } = useData()

  useLayoutEffect(() => {
    document.documentElement.dataset['theme'] = theme
  }, [theme])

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
          <nav aria-label="Main">
            <span className="mark">Chill</span>
            {VIEWS.map((v) => (
              <button
                key={v}
                type="button"
                aria-current={v === view ? 'page' : undefined}
                onClick={() => go(v)}
              >
                {LABELS[v]}
              </button>
            ))}
          </nav>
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
