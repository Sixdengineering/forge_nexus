// Free view of the campus: limited orbit and zoom, reset, minimap and the way into the mill.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type Ref } from 'react'
import { loadInterior } from './plant/PlantHost'
import { getStage, setStage, useStage } from './plant/stage.ts'
import { useSimClock } from './sim/useSim.ts'
import { hasWebGL } from './ui/webgl'
import Minimap from './world/Minimap'

export default function CampusView({ headingRef, onBack }: { headingRef: Ref<HTMLHeadingElement>; onBack: () => void }) {
  const [unsupported] = useState(() => !hasWebGL())
  const lost = useStage((s) => s.failed)
  const failed = unsupported || lost
  const ready = useStage((s) => s.siteReady)
  const plantReady = useStage((s) => s.ready)
  const [entering, setEntering] = useState(false)
  const [resetCount, setResetCount] = useState(0)
  const view = useRef<HTMLDivElement>(null)
  const label = useRef<HTMLButtonElement>(null)
  const heading = useRef<SVGGElement>(null)
  useSimClock()

  const onEntered = useCallback(() => {
    // the visitor may have left in the meantime
    if (getStage().owner === 'campus') window.location.hash = '#/line'
  }, [])
  // The camera flies in through the entrance and the line view takes over where it lands.
  const enter = () => {
    if (failed) return onEntered(), void (window.location.hash = '#/line')
    setEntering(true)
  }

  useLayoutEffect(() => {
    if (unsupported) return
    setStage({ owner: 'campus', slot: view.current, wanted: true, campus: { resetCount, entering, label, heading, onEntered } })
  }, [unsupported, resetCount, entering, onEntered])
  useLayoutEffect(() => () => setStage({ owner: null, slot: null, campus: null }), [])
  useEffect(() => {
    if (!ready || failed) return
    void loadInterior()
    const timer = window.setTimeout(() => setStage({ inner: true }), entering ? 0 : 1200)
    return () => window.clearTimeout(timer)
  }, [ready, failed, entering])

  return (
    <main className={entering ? 'campus campus--entering' : 'campus'} data-ready={ready && !failed}>
      {failed ? (
        <div className="campus__fallback" role="alert">
          <p>The 3D campus is unavailable on this device. The production line is still reachable.</p>
        </div>
      ) : (
        <div className="campus__world" ref={view}>
          {!ready && <p className="campus__loading">Loading the campus…</p>}
        </div>
      )}

      {!failed && (
        <button type="button" ref={label} className="map-label" onClick={enter}>
          <span className="map-label__box">Hot Strip Mill</span>
        </button>
      )}

      <div className="campus__title">
        <h1 ref={headingRef} tabIndex={-1}>
          Factory campus
        </h1>
        <p>Drag to look around. Scroll or pinch to zoom.</p>
      </div>

      <div className="campus__actions">
        <button type="button" className="control campus__back" onClick={onBack}>
          <span aria-hidden="true">← </span>Back
        </button>
        <button type="button" className="control campus__reset" onClick={() => setResetCount((n) => n + 1)} disabled={failed}>
          Reset view
        </button>
        <button type="button" className="button campus__enter" onClick={enter}>
          {entering && !plantReady ? 'Opening the mill…' : 'Enter Mill'}
        </button>
      </div>

      <Minimap heading={heading} />
    </main>
  )
}
