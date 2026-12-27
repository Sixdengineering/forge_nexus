import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, type Ref } from 'react'
import { clearHandover, peekHandover } from './handover.ts'
import { isStand, type EquipmentId } from './mill/assets.ts'
import { VIEWS, type View } from './plant/views.ts'
import type { Quality } from './plant/quality.ts'
import { useF4Model } from './mill/f4.ts'
import InfoPanel from './ui/InfoPanel'
import { BackToLine, BearingPanel, Callout, WarningCard } from './ui/F4'
import Pins from './ui/Pins'
import ProcessNav from './ui/ProcessNav'
import SimDock from './ui/SimDock'
import WalkPad from './ui/WalkPad'
import Toolbar, { PRESETS, type Layers } from './ui/Toolbar'
import TopBar, { type Mode } from './ui/TopBar'
import { useFrameInsets } from './ui/useFrameInsets'
import { useSimClock } from './sim/useSim.ts'
import { CanvasBoundary, hasWebGL, useReducedMotion } from './ui/webgl'
import './line.css'

const MillCanvas = lazy(() => import('./mill/MillCanvas'))

type Props = {
  headingRef: Ref<HTMLHeadingElement>
  selected: EquipmentId | null
  onSelect: (id: EquipmentId | null) => void
  onBack: () => void
  mode: Mode
  onMode: (mode: Mode) => void
}

const ignore = () => {}

/** Where the journey's last picture sat, so it can stay up until this canvas has drawn. */
type Arrival = { width: number; height: number; left: number; top: number }

export default function MillView({ headingRef, selected, onSelect, onBack, mode, onMode }: Props) {
  const reducedMotion = useReducedMotion()
  const f4 = useF4Model()
  const [failed, setFailed] = useState(() => !hasWebGL())
  const [ready, setReady] = useState(false)
  const [resetCount, setResetCount] = useState(0)
  const [shot, setShot] = useState(0)
  const [view, setView] = useState<View>('overview')
  const [quality, setQuality] = useState<Quality>('balanced')
  const pad = useRef(new Set<string>())
  const [layers, setLayers] = useState<Layers>({ labels: true, warnings: true, outline: true })
  const [hidden, setHidden] = useState(false)
  // a closed panel stays closed until the selection or the mode changes
  const panelKey = `${selected}:${mode}`
  const [closedFor, setClosedFor] = useState('')
  const bearing = mode === 'inspect' && selected === 'HSM-FM-F4'
  const inspecting = mode === 'inspect' && !!selected
  const presenting = !!shot && !failed && !selected
  const walking = view === 'floor' && !presenting && !selected && !failed
  // Escape leaves a camera view for the overview before it steps back through the site.
  useEffect(() => {
    if (view === 'overview' || selected || presenting) return
    const exit = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      setView('overview')
    }
    window.addEventListener('keydown', exit, true)
    return () => window.removeEventListener('keydown', exit, true)
  }, [view, selected, presenting])
  // the journey's picture fades away once the plant is drawn
  const [faded, setFaded] = useState(false)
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
  const root = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const [arrive, setArrive] = useState<Arrival>()
  useEffect(clearHandover, [])
  useLayoutEffect(() => {
    if (!handover) return
    const { left, top } = stage.current!.getBoundingClientRect()
    setArrive({ width: handover.width, height: handover.height, left, top })
  }, [handover])
  const section = isStand(selected) ? 'HSM-FM-01' : selected
  const { frame, keepOut } = useFrameInsets(root, stage)

  useSimClock()

  const fail = useCallback(() => setFailed(true), [])
  const markReady = useCallback(() => setReady(true), [])
  const reset = () => {
    onSelect(null)
    setResetCount((n) => n + 1)
  }
  const overview = () => {
    onMode('explore')
    setView('overview')
    reset()
  }
  const look = (next: View) => {
    onSelect(null)
    setShot(0)
    setView(next)
    setResetCount((n) => n + 1)
  }
  const preset = (n: number) => {
    onSelect(null)
    setShot(n)
  }

  const panelShown = !hidden && mode !== 'explore' && closedFor !== panelKey && (mode === 'monitor' || inspecting)
  const classes = ['mill', `mill--${mode}`, hidden && 'mill--clean', presenting && 'mill--show', handover && 'mill--arriving', bearing && 'mill--bearing']

  return (
    <main ref={root} className={classes.filter(Boolean).join(' ')}>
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
                {(!handover || arrive) && frame && (
                  <MillCanvas
                    view={view}
                    quality={quality}
                    pad={pad}
                    frame={frame}
                    keepOut={keepOut}
                    layers={layers}
                    inspecting={inspecting}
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
            {!presenting && layers.labels && !hidden && <Pins selected={selected} onSelect={onSelect} labels={labels} bearing={bearing} />}
            <div className={layers.warnings && !hidden ? 'callouts' : 'callouts callouts--off'}>
              <Callout anchor={callout} onInspect={() => onMode('inspect')} />
            </div>
            {handover && arrive && !faded && (
              <img className={ready ? 'handover handover--out' : 'handover'} alt="" src={handover.image} onTransitionEnd={() => setFaded(true)} style={{ left: -arrive.left, top: -arrive.top, width: arrive.width, height: arrive.height }} />
            )}
            {!ready && !handover && <p className="stage__loading">Loading 3D view…</p>}
            {ready && !hidden && !presenting && (walking ? <p className="stage__hint">W A S D walk · drag to look · Esc leaves</p> : mode === 'explore' && <p className="stage__hint">Drag to orbit · scroll or pinch to zoom</p>)}
            {ready && walking && <WalkPad keys={pad} />}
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
                {PRESETS.map((name, i) => (
                  <button type="button" key={name} aria-pressed={shot === i + 1} onClick={() => setShot(i + 1)}>{name}</button>
                ))}
              </nav>
            </footer>
          </div>
        ) : bearing ? (
          <BackToLine onBack={() => onSelect(null)} />
        ) : (
          selected !== 'HSM-FM-F4' && !hidden && <WarningCard onInspect={() => onSelect('HSM-FM-F4')} />
        )}
        {/* phones: the call to inspect floats over the view, leaving the panel its height */}
        {!bearing && selected === 'HSM-FM-F4' && (
          <button type="button" className="inspect inspect--stage" onClick={() => onMode('inspect')}>
            Inspect bearing <span aria-hidden="true">→</span>
          </button>
        )}
      </div>

      <TopBar headingRef={headingRef} mode={mode} canInspect={!!selected} onMode={onMode} onBack={onBack} />
      <Toolbar layers={layers} onLayers={setLayers} hidden={hidden} onHidden={setHidden} onOverview={overview} view={view} views={VIEWS} onView={look} quality={quality} onQuality={setQuality} onPreset={preset} onReset={reset} disabled={failed} />
      <SimDock />
      <div className="inspector" hidden={!panelShown}>
        {bearing ? (
          <BearingPanel onClose={() => setClosedFor(panelKey)} />
        ) : (
          <InfoPanel
            selected={selected}
            onSelect={onSelect}
            onInspect={() => onMode('inspect')}
            inspecting={inspecting}
            onReturn={() => onMode('monitor')}
            onClose={() => setClosedFor(panelKey)}
          />
        )}
      </div>
      <ProcessNav section={section} onSelect={onSelect} />
    </main>
  )
}
