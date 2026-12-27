import { useCallback, useEffect, useLayoutEffect, useRef, useState, type Ref } from 'react'
import { drive, getStage, setStage, useStage } from './plant/stage.ts'
import { isStand, type EquipmentId } from './mill/assets.ts'
import { VIEWS, type View } from './plant/views.ts'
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
import { hasWebGL, useReducedMotion } from './ui/webgl'
import './line.css'

type Props = {
  headingRef: Ref<HTMLHeadingElement>
  selected: EquipmentId | null
  onSelect: (id: EquipmentId | null) => void
  onBack: () => void
  mode: Mode
  onMode: (mode: Mode) => void
}

const ignore = () => {}

export default function MillView({ headingRef, selected, onSelect, onBack, mode, onMode }: Props) {
  const reducedMotion = useReducedMotion()
  const f4 = useF4Model()
  const [unsupported] = useState(() => !hasWebGL())
  const lost = useStage((s) => s.failed)
  const failed = unsupported || lost
  const ready = useStage((s) => s.ready)
  const [resetCount, setResetCount] = useState(0)
  const [shot, setShot] = useState(0)
  const [view, setView] = useState<View>('overview')
  const quality = useStage((s) => s.quality)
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
  // arriving from Chapter 04, where this same view is already on screen
  const [arriving] = useState(() => getStage().owner === 'journey' && getStage().visible)
  const root = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const section = isStand(selected) ? 'HSM-FM-01' : selected
  const { frame, keepOut } = useFrameInsets(root, stage)

  useSimClock()

  const setQuality = useCallback((next: typeof quality) => setStage({ quality: next }), [])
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
  const classes = ['mill', `mill--${mode}`, hidden && 'mill--clean', presenting && 'mill--show', arriving && 'mill--arriving', bearing && 'mill--bearing']

  // offer the shared canvas this page's place and say how to drive it
  useLayoutEffect(() => {
    if (unsupported) return
    setStage({
      owner: 'line', slot: stage.current, wanted: true,
      line: frame && {
        frame, keepOut, layers, inspecting, view, pad, selected, shot: presenting ? shot : 0,
        onSelect: bearing || presenting ? ignore : onSelect, bearing, callout, resetCount, reducedMotion, labels,
      },
    })
  })
  useLayoutEffect(() => () => {
    drive.fromDoor = false
    setStage({ owner: null, slot: null, line: null })
  }, [])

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
            {!presenting && layers.labels && !hidden && <Pins selected={selected} onSelect={onSelect} labels={labels} bearing={bearing} />}
            <div className={layers.warnings && !hidden ? 'callouts' : 'callouts callouts--off'}>
              <Callout anchor={callout} onInspect={() => onMode('inspect')} />
            </div>
            {!ready && <p className="stage__loading">Loading 3D view…</p>}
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
