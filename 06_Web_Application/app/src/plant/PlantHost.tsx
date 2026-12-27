// Holds the application's single canvas and moves it into whichever page is showing it.
import { lazy, Suspense, useCallback, useLayoutEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { CanvasBoundary, useReducedMotion } from '../ui/webgl'
import type { LineProps, Mode } from '../world/props.ts'
import { mapLabel, setStage, useStage } from './stage.ts'

export const loadWorld = () => import('../world/WorldCanvas')
/** The inside of the mill, fetched ahead of the visitor. */
export const loadInterior = () => loadWorld().then((world) => world.loadInterior())
const WorldCanvas = lazy(loadWorld)

const noop = () => {}
const noPad = { current: new Set<string>() }
const noKeepOut = { current: [] }
const noLabels = { current: new Map() }
const noCallout = { current: null }

export default function PlantHost() {
  const wanted = useStage((s) => s.wanted)
  const inner = useStage((s) => s.inner)
  const owner = useStage((s) => s.owner)
  const slot = useStage((s) => s.slot)
  const line = useStage((s) => s.line)
  const campus = useStage((s) => s.campus)
  const quality = useStage((s) => s.quality)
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
  const markSite = useCallback(() => setStage({ siteReady: true }), [])
  const lose = useCallback(() => setStage({ failed: true }), [])
  // out in the open, the world fills the window and has no panels
  const plain = useMemo<LineProps>(() => ({
    shot: 0, view: 'overview', pad: noPad, frame: { left: 0, top: 0, ...size }, keepOut: noKeepOut, layers: { labels: false, warnings: true, outline: false },
    inspecting: false, selected: null, onSelect: noop, resetCount: 0, reducedMotion, labels: noLabels, bearing: false, callout: noCallout,
  }), [size, reducedMotion])
  // while pages change places the last one's way of driving it stays
  const [last, setLast] = useState<Mode>('journey')
  const mode: Mode = owner === 'line' && !line ? last : (owner ?? last)
  if (mode !== last) setLast(mode)
  if (!wanted) return null

  const props = mode === 'line' && line ? line : plain
  return createPortal(
    <CanvasBoundary onError={lose}>
      <Suspense fallback={null}>
        <WorldCanvas {...props} mode={mode} campus={campus} quality={quality} inner={inner} open={ready} label={mapLabel} onSiteReady={markSite} onReady={markReady} onContextLost={lose} />
      </Suspense>
    </CanvasBoundary>,
    host,
  )
}
