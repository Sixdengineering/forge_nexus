// Free view of the campus: limited orbit and zoom, reset, minimap and the way into the mill.
import { lazy, Suspense, useCallback, useEffect, useRef, useState, type Ref } from 'react'
import Minimap from './campus/Minimap'
import { drive } from './plant/stage.ts'
import { useSimClock } from './sim/useSim.ts'
import { CanvasBoundary, hasWebGL, useReducedMotion } from './ui/webgl'

const CampusCanvas = lazy(() => import('./campus/CampusCanvas'))

export default function CampusView({ headingRef, onBack }: { headingRef: Ref<HTMLHeadingElement>; onBack: () => void }) {
  const reducedMotion = useReducedMotion()
  const [failed, setFailed] = useState(() => !hasWebGL())
  const [ready, setReady] = useState(false)
  const [entering, setEntering] = useState(false)
  const [resetCount, setResetCount] = useState(0)
  const label = useRef<HTMLButtonElement>(null)
  const heading = useRef<SVGGElement>(null)
  const fail = useCallback(() => setFailed(true), [])
  const markReady = useCallback(() => setReady(true), [])
  useSimClock()

  // A short push towards the mill, then the production line.
  useEffect(() => {
    if (!entering) return
    const timer = window.setTimeout(() => {
      drive.fromDoor = true
      window.location.hash = '#/line'
    }, reducedMotion || failed ? 0 : 1100)
    return () => window.clearTimeout(timer)
  }, [entering, reducedMotion, failed])

  return (
    <main className={entering ? 'campus campus--entering' : 'campus'} data-ready={ready && !failed}>
      {failed ? (
        <div className="campus__fallback" role="alert">
          <p>The 3D campus is unavailable on this device. The production line is still reachable.</p>
        </div>
      ) : (
        <CanvasBoundary onError={fail}>
          <Suspense fallback={<p className="campus__loading">Loading the campus…</p>}>
            <CampusCanvas
              reducedMotion={reducedMotion}
              resetCount={resetCount}
              entering={entering}
              label={label}
              heading={heading}
              onReady={markReady}
              onContextLost={fail}
            />
          </Suspense>
        </CanvasBoundary>
      )}

      {!failed && (
        <button type="button" ref={label} className="map-label" onClick={() => setEntering(true)}>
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
        <button type="button" className="button campus__enter" onClick={() => setEntering(true)}>
          Enter Mill
        </button>
      </div>

      <Minimap heading={heading} />
    </main>
  )
}
