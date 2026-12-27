// Holds the plant's single canvas and moves it into whichever page is showing it.
import { lazy, Suspense, useCallback, useLayoutEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { CanvasBoundary, useReducedMotion } from '../ui/webgl'
import { setStage, useStage, type LineProps } from './stage.ts'

export const loadPlant = () => import('../mill/MillCanvas')
const MillCanvas = lazy(loadPlant)

const noop = () => {}
const noPad = { current: new Set<string>() }
const noKeepOut = { current: [] }
const noLabels = { current: new Map() }
const noCallout = { current: null }

export default function PlantHost() {
  const wanted = useStage((s) => s.wanted)
  const owner = useStage((s) => s.owner)
  const slot = useStage((s) => s.slot)
  const line = useStage((s) => s.line)
  const quality = useStage((s) => s.quality)
  const visible = useStage((s) => s.visible)
  const ready = useStage((s) => s.ready)
  const reducedMotion = useReducedMotion()
  const [host] = useState(() => {
    const element = document.createElement('div')
    element.className = 'plant-host'
    return element
  })
  const [size, setSize] = useState(() => ({ width: window.innerWidth, height: window.innerHeight }))
  useLayoutEffect(() => {
    const resize = () => setSize({ width: window.innerWidth, height: window.innerHeight })
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])
  // first child, so labels and controls of the page lie over it
  useLayoutEffect(() => {
    if (slot && host.parentElement !== slot) slot.prepend(host)
  }, [slot, host, wanted])
  const markReady = useCallback(() => setStage({ ready: true }), [])
  const lose = useCallback(() => setStage({ failed: true }), [])
  if (!wanted) return null

  // In the journey the plant fills the window and nothing but the scroll moves the camera.
  const journey = owner !== 'line' || !line
  const props: LineProps = journey
    ? {
        shot: 0, view: 'overview', pad: noPad, frame: { left: 0, top: 0, ...size }, keepOut: noKeepOut, layers: { labels: false, warnings: true, outline: false },
        inspecting: false, selected: null, onSelect: noop, resetCount: line?.resetCount ?? 0, reducedMotion, labels: noLabels, bearing: false, callout: noCallout,
      }
    : line
  return createPortal(
    <CanvasBoundary onError={lose}>
      <Suspense fallback={null}>
        <MillCanvas {...props} journey={journey} idle={journey && !visible && ready} quality={quality} onReady={markReady} onContextLost={lose} />
      </Suspense>
    </CanvasBoundary>,
    host,
  )
}
