// The F4 inspection interface: floating warning, bearing callout and close-up readout.
// Everything comes from the one simulation store.
import { useEffect, useRef, type Ref } from 'react'
import { BEARING_LIMITS } from '../sim/config.ts'
import { simStore, type SimState } from '../sim/store.ts'
import { useSim } from '../sim/useSim.ts'
import { Icon } from './icons'
import { icon, WORD } from './Status'
import { primaryFor } from './metrics.ts'
import Trend from './Trend'

const F4 = 'HSM-FM-F4'
const temperature = (s: SimState) => {
  const value = s.current.equipment[F4].readings.find((r) => r.key === 'bearingTemp')!.value
  return value === null ? 'No data' : value.toFixed(1)
}
const alertKind = (s: SimState) => s.current.alerts.find((a) => a.equipmentId === F4)?.kind ?? ''

export function WarningCard({ onInspect }: { onInspect: () => void }) {
  const kind = useSim(alertKind)
  const value = useSim(temperature)
  if (kind !== 'warning' && kind !== 'critical') return null
  return (
    <div data-keepout className={`f4card f4card--${kind}`} role="group" aria-label={`F4 bearing ${kind}`}>
      <span className="f4card__icon" aria-hidden="true">
        {icon(kind)}
      </span>
      <span className="f4card__text">F4 bearing {kind}</span>
      <span className="f4card__value">{value} °C</span>
      <button type="button" className="f4card__go" onClick={onInspect}>
        Inspect F4 <span aria-hidden="true">→</span>
      </button>
    </div>
  )
}

/** Anchored to the bearing by the 3D scene. */
export function Callout({ anchor, onInspect }: { anchor: Ref<HTMLDivElement>; onInspect: () => void }) {
  const kind = useSim(alertKind)
  const value = useSim(temperature)
  return (
    <div ref={anchor} className={`callout callout--${kind || 'normal'}`}>
      <span className="callout__line" />
      <span className="callout__dot" />
      <button type="button" className="callout__box" onClick={onInspect} aria-label={`Bearing ${value} °C, inspect F4 bearing`}>
        Bearing <b>{value} °C</b>
      </button>
    </div>
  )
}

export function BearingPanel({ onClose }: { onClose: () => void }) {
  const value = useSim(temperature)
  const health = useSim((s) => s.current.equipment[F4].health)
  const paused = useSim((s) => s.paused)
  const note =
    health === 'normal' ? 'Within the demo limit' : health === 'unavailable' ? 'No reading' : 'Above the demo limit'
  return (
    <aside className="panel panel--bearing" aria-label="F4 bearing readings" data-inset="right">
      <button type="button" className="tool panel__close" aria-label="Close panel" onClick={onClose}>
        <Icon name="close" size={18} />
      </button>
      <p className="panel__id">
        {F4} <span className="panel__sim">Simulated data</span>
      </p>
      <h2>F4 bearing</h2>
      <p className="bearing__value" data-kind={health}>
        <span key={value} className="bearing__number">
          {value}
        </span>{' '}
        °C
      </p>
      <p className="bearing__limit">Demo limit {BEARING_LIMITS.warnAt} °C</p>
      <p className={`bearing__state chip--${health}`} role="status">
        <span aria-hidden="true">{icon(health)} </span>
        {WORD[health]} · {note}
      </p>
      <Trend id={F4} range={primaryFor(F4)} label="Bearing temperature" unit="°C" hero />
      <button type="button" className="control" onClick={() => (paused ? simStore.resume() : simStore.pause())}>
        {paused ? 'Resume' : 'Pause'}
      </button>
      <p className="panel__note">Illustrative bearing view. Fictional values; no diagnosis.</p>
    </aside>
  )
}

export function BackToLine({ onBack }: { onBack: () => void }) {
  const ref = useRef<HTMLButtonElement>(null)
  useEffect(() => ref.current!.focus({ preventScroll: true }), [])
  return (
    <button ref={ref} type="button" className="control backline" onClick={onBack}>
      <span aria-hidden="true">← </span>Back to line
    </button>
  )
}
