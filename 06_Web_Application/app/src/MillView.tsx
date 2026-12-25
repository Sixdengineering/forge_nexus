import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, type Ref } from 'react'
import { clearHandover, peekHandover } from './handover.ts'
import { assets, isStand, type EquipmentId } from './mill/assets.ts'
import type { Arrival } from './mill/Scene'
import { useF4Model } from './mill/f4.ts'
import InfoPanel from './ui/InfoPanel'
import { BackToLine, BearingPanel, Callout, WarningCard } from './ui/F4'
import Pins from './ui/Pins'
import { useSimClock } from './sim/useSim.ts'
import SimControls from './ui/SimControls'
import { CanvasBoundary, hasWebGL, useReducedMotion } from './ui/webgl'

const MillCanvas = lazy(() => import('./mill/MillCanvas'))

type Props = {
  headingRef: Ref<HTMLHeadingElement>
  selected: EquipmentId | null
  onSelect: (id: EquipmentId | null) => void
  onBack: () => void
  bearing: boolean
  onInspect: () => void
}

const ignore = () => {}

export default function MillView({ headingRef, selected, onSelect, onBack, bearing, onInspect }: Props) {
  const reducedMotion = useReducedMotion()
  const f4 = useF4Model()
  const [failed, setFailed] = useState(() => !hasWebGL())
  const [ready, setReady] = useState(false)
  const [resetCount, setResetCount] = useState(0)
  const [shot, setShot] = useState(0)
  const presenting = !!shot && !failed && !selected
  useEffect(() => {
    if (!presenting) return
    const exit = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      setShot(0)
    }
    window.addEventListener('keydown', exit, true)
    return () => window.removeEventListener('keydown', exit, true)
  }, [presenting])
  const labels = useRef(new Map<EquipmentId, HTMLElement>())
  const callout = useRef<HTMLDivElement>(null)
  // Arriving from the journey: its last picture stays up until this canvas has drawn the same view.
  const [handover] = useState(() => (reducedMotion || !hasWebGL() ? null : peekHandover()))
  const stage = useRef<HTMLDivElement>(null)
  const [arrive, setArrive] = useState<Arrival>()
  useEffect(clearHandover, [])
  useLayoutEffect(() => {
    if (!handover) return
    const { left, top } = stage.current!.getBoundingClientRect()
    setArrive({ width: handover.width, height: handover.height, left, top })
  }, [handover])
  const section = isStand(selected) ? 'HSM-FM-01' : selected

  useSimClock()

  const fail = useCallback(() => setFailed(true), [])
  const markReady = useCallback(() => setReady(true), [])
  const reset = () => {
    onSelect(null)
    setResetCount((n) => n + 1)
  }

  return (
    <main className={['mill', presenting && 'mill--show', handover && 'mill--arriving', bearing && 'mill--bearing'].filter(Boolean).join(' ')}>
      <div className="mill__bar">
        <button type="button" className="control back" onClick={onBack}>
          <span aria-hidden="true">← </span>Back
        </button>
        <a className="control" href="#/">
          Home
        </a>
        <h1 ref={headingRef} tabIndex={-1}>
          HSM production line
        </h1>
        {ready && !failed && !selected && (
          <button type="button" className="control present" onClick={() => setShot(1)}>Present</button>
        )}
        <button type="button" className="control reset" onClick={reset} disabled={failed}>
          Reset camera
        </button>
      </div>

      <SimControls />

      <div ref={stage} className="stage" data-ready={ready && !failed} data-f4={f4 ? 'model' : 'procedural'}>
        {failed ? (
          <div className="stage__fallback" role="alert">
            <h2>3D view unavailable</h2>
            <p>This browser or device could not start WebGL. You can still choose a section below to read about it.</p>
          </div>
        ) : (
          <>
            <CanvasBoundary onError={fail}>
              <Suspense fallback={null}>
                {(!handover || arrive) && (
                <MillCanvas
                  arrive={arrive}
                  selected={selected}
                  shot={presenting ? shot : 0}
                  onSelect={bearing || presenting ? ignore : onSelect}
                  bearing={bearing}
                  callout={callout}
                  resetCount={resetCount}
                  reducedMotion={reducedMotion}
                  labels={labels}
                  onReady={markReady}
                  onContextLost={fail}
                />
                )}
              </Suspense>
            </CanvasBoundary>
            {!presenting && <Pins selected={selected} onSelect={onSelect} labels={labels} bearing={bearing} />}
            <Callout anchor={callout} onInspect={onInspect} />
            {handover && arrive && !ready && (
              <img className="handover" alt="" src={handover.image} style={{ left: -arrive.left, top: -arrive.top, width: arrive.width, height: arrive.height }} />
            )}
            {!ready && !handover && <p className="stage__loading">Loading 3D view…</p>}
            {!section || section !== 'HSM-FM-01' ? (
              !bearing && <p className="stage__hint">Drag to orbit · scroll or pinch to zoom</p>
            ) : (
              !bearing && (
                <p className="stage__caption">
                  <b>Finishing mill</b>
                  <span>{isStand(selected) ? `Stand ${selected.replace('HSM-FM-', '')} selected` : 'Five stands, F1 to F5'}</span>
                </p>
              )
            )}
          </>
        )}
        {presenting ? (
          <div className="showcase">
            <header><strong>FORGE NEXUS</strong><small>SIMULATED DATA</small>
              <button type="button" onClick={() => setShot(0)}>Exit view ×</button>
            </header>
            <footer>
              <span>Hot strip mill</span>
              <nav aria-label="Camera views">
                {['Mill floor', 'Full line', 'Coiling'].map((name, i) => (
                  <button type="button" key={name} aria-pressed={shot === i + 1} onClick={() => setShot(i + 1)}>{name}</button>
                ))}
              </nav>
            </footer>
          </div>
        ) : bearing ? (
          <BackToLine onBack={() => onSelect(null)} />
        ) : (
          selected !== 'HSM-FM-F4' && <WarningCard onInspect={() => onSelect('HSM-FM-F4')} />
        )}
        {/* phones: the call to inspect floats over the view, leaving the panel its height */}
        {!bearing && selected === 'HSM-FM-F4' && (
          <button type="button" className="inspect inspect--stage" onClick={onInspect}>
            Inspect bearing <span aria-hidden="true">→</span>
          </button>
        )}
      </div>

      {bearing ? <BearingPanel /> : <InfoPanel selected={selected} onSelect={onSelect} onInspect={onInspect} />}

      <nav className="selector" aria-label="Process sections">
        {assets.map((a, i) => (
          <button key={a.id} type="button" aria-pressed={a.id === section} data-asset={a.id} onClick={() => onSelect(a.id)}>
            <span aria-hidden="true">{i + 1}</span>
            {a.label}
          </button>
        ))}
      </nav>
    </main>
  )
}
