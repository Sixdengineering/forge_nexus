import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import CampusView from './CampusView'
import Landing from './Landing'
import MillView from './MillView'
import PlantHost from './plant/PlantHost'
import { setStage } from './plant/stage.ts'
import type { Mode } from './ui/TopBar'
import { isStand, type EquipmentId } from './mill/assets.ts'

type View = 'home' | 'campus' | 'line'

const readView = (): View => (window.location.hash === '#/line' ? 'line' : window.location.hash === '#/campus' ? 'campus' : 'home')

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

export default function App() {
  const view = useSyncExternalStore(subscribe, readView)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const previousView = useRef(view)
  // True when a view was reached from inside the app, so Back can pop history.
  const cameFromApp = useRef(false)

  const [selected, setSelected] = useState<EquipmentId | null>(null)
  const [mode, setMode] = useState<Mode>('monitor')
  // the mode the next visit to the line opens in
  const nextMode = useRef<Mode>('monitor')
  // Choosing any equipment leaves an inspection.
  const select = useCallback((id: EquipmentId | null) => {
    setMode((current) => (current === 'inspect' ? 'monitor' : current))
    setSelected(id)
  }, [])

  // One level at a time: stand, finishing mill, whole line, then the landing page.
  const goBack = useCallback(() => {
    if (mode === 'inspect') setMode('monitor')
    else if (isStand(selected)) select('HSM-FM-01')
    else if (selected) select(null)
    else if (cameFromApp.current) window.history.back()
    else window.location.hash = '#/'
  }, [selected, mode, select])

  useEffect(() => {
    document.title = view === 'line' ? 'HSM line — FORGE NEXUS' : view === 'campus' ? 'Factory campus — FORGE NEXUS' : 'FORGE NEXUS'
    if (previousView.current === view) return
    cameFromApp.current = view !== 'home'
    previousView.current = view
    select(null)
    setMode(nextMode.current)
    nextMode.current = 'monitor'
    // the campus has no interior: let the plant go
    if (view === 'campus') setStage({ wanted: false, ready: false })
    window.scrollTo(0, 0)
    headingRef.current?.focus({ preventScroll: true })
  }, [view, select])

  useEffect(() => {
    if (view === 'home') return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') goBack()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [view, goBack])

  return (
    <div className={view === 'campus' ? 'shell shell--home shell--campus' : `shell shell--${view}`}>
      {view !== 'line' && (
      <header className="topbar">
        <a className="brand" href="#/">
          <span className="brand__mark" aria-hidden="true" />
          FORGE NEXUS
        </a>
        {view === 'home' ? (
          <a className="explore button--explore" href="#/line" onClick={() => (nextMode.current = 'explore')}>
            Explore freely <span aria-hidden="true">↗</span>
          </a>
        ) : (
          <nav aria-label="Primary">
            <a href="#/">Overview</a>
            <a href="#/line">
              HSM line
            </a>
          </nav>
        )}
        <span className="badge">Simulated Data</span>
      </header>
      )}
      {view === 'campus' ? (
        <CampusView headingRef={headingRef} onBack={goBack} />
      ) : view === 'home' ? (
        <Landing headingRef={headingRef} />
      ) : (
        <MillView headingRef={headingRef} selected={selected} onSelect={select} onBack={goBack} mode={mode} onMode={setMode} />
      )}
      <PlantHost />
    </div>
  )
}
