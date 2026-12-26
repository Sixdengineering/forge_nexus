// Floating equipment inspector. Identity, status and the active warning stay at the top; below
// them the leading reading as a gauge, its trend, the other readings and the way to inspect.
import { useState } from 'react'
import { assets, findEquipment, isStand, stands, type EquipmentId } from '../mill/assets.ts'
import type { Reading } from '../sim/engine.ts'
import { useSim } from '../sim/useSim.ts'
import Gauge from './Gauge'
import { Icon } from './icons'
import { LINE_PRIMARY, primaryFor } from './metrics.ts'
import { Chip, icon, WORD } from './Status'
import Trend from './Trend'

type Props = {
  selected: EquipmentId | null
  onSelect: (id: EquipmentId | null) => void
  onInspect: () => void
  /** true while the camera is making a closer inspection of this equipment */
  inspecting: boolean
  onReturn: () => void
  onClose: () => void
}

const format = (reading: Reading) => (reading.value === null ? (reading.note ?? 'No data') : reading.value.toFixed(reading.digits))
const shortName = (id: EquipmentId) => findEquipment(id).label

export default function InfoPanel({ selected, onSelect, onInspect, inspecting, onReturn, onClose }: Props) {
  const current = useSim((s) => s.current)
  // phones: the sheet starts collapsed; larger screens: the panel starts expanded
  const [open, setOpen] = useState(false)
  const [folded, setFolded] = useState(false)
  const item = selected ? findEquipment(selected) : null
  const state = selected ? current.equipment[selected] : null
  // With nothing selected the panel summarises the whole line.
  const { health, operating } = state ?? current.line
  const alert = current.alerts.find((a) => a.equipmentId === selected) ?? current.alerts[0]
  const source: EquipmentId = selected ?? 'HSM-FM-01'
  const readings = state?.readings ?? current.equipment['HSM-FM-01'].readings.slice(0, 2)
  const range = selected ? primaryFor(selected) : LINE_PRIMARY
  const primary = readings.find((r) => r.key === range.key)
  const inFinishing = selected === 'HSM-FM-01' || isStand(selected)

  const step = (by: number) => {
    const list = isStand(selected) ? stands : assets
    const index = list.findIndex((a) => a.id === selected)
    onSelect(list[(index + by + list.length) % list.length].id)
  }

  return (
    <aside className="panel" data-open={open} data-folded={folded} data-inset="right" aria-label="Equipment information">
      <div className="panel__head">
        <p className="panel__id">
          {selected ?? 'WHOLE LINE'} <span className="panel__sim">Simulated data</span>
        </p>
        <div className="panel__window">
          <button type="button" className="tool panel__collapse" aria-expanded={!folded} aria-label={folded ? 'Expand panel' : 'Collapse panel'} onClick={() => setFolded(!folded)}>
            <Icon name="chevron" size={18} />
          </button>
          <button type="button" className="tool panel__close" aria-label="Close panel" onClick={onClose}>
            <Icon name="close" size={18} />
          </button>
        </div>
        <h2>{item?.name ?? 'Hot strip mill'}</h2>
        <span className="panel__chips">
          <Chip label="Health" kind={health} />
          <Chip label="State" kind={operating} />
        </span>
        <button type="button" className="control panel__toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'Close' : 'Details'}
        </button>
        <div className="panel__alert" role="status">
          {alert ? (
            <div className={`alert alert--${alert.kind}`}>
              <span>
                <span aria-hidden="true">{icon(alert.kind)} </span>
                <span className="alert__full">{alert.message}</span>
                <span className="alert__short">{alert.short}</span>
              </span>
              {alert.equipmentId !== selected && (
                <button type="button" onClick={() => onSelect(alert.equipmentId)}>
                  View {shortName(alert.equipmentId)}
                </button>
              )}
            </div>
          ) : (
            <p className="panel__clear">No active warnings</p>
          )}
        </div>
      </div>

      {/* a new selection starts at the top, at its gauge */}
      <div className="panel__body" key={selected ?? 'line'}>
        {inspecting && item && (
          <section className="panel__parts">
            <h3>Components</h3>
            <ul>
              {item.parts.map((part) => (
                <li key={part}>{part}</li>
              ))}
            </ul>
            <p>Closer view only: this machine has no internal inspection.</p>
            <button type="button" className="control panel__return" onClick={onReturn}>
              Return to previous view
            </button>
          </section>
        )}
        {primary && (
          <Gauge key={`${source}-${range.key}`} label={primary.label} value={primary.value} text={format(primary)} unit={primary.unit} range={range} />
        )}
        {primary && <Trend id={source} range={range} label={primary.label} unit={primary.unit} />}
        <dl className="readings">
          {readings.map((r) => (
            // the leading reading is already shown by the gauge; it stays here for screen readers
            <div key={r.key} data-metric={r.key} className={r.key === range.key ? 'sr-only' : undefined}>
              <dt>{r.label}</dt>
              <dd>
                {format(r)} {r.value !== null && <span>{r.unit}</span>}
              </dd>
            </div>
          ))}
        </dl>

        {inFinishing && (
          <div className="standlist" role="group" aria-label="Finishing stands">
            {stands.map((s) => {
              const stand = current.equipment[s.id]
              // An offline stand shows as offline; every other stand shows its own health.
              const mark = stand.operating === 'offline' ? stand.operating : stand.health
              return (
                <button key={s.id} type="button" data-asset={s.id} aria-pressed={s.id === selected} onClick={() => onSelect(s.id)}>
                  <span aria-hidden="true" className={`standlist__icon chip--${mark}`}>
                    {icon(mark)}
                  </span>
                  {s.label}
                  <span className="sr-only">
                    {' '}
                    {WORD[stand.health]}, {WORD[stand.operating]}
                  </span>
                </button>
              )
            })}
          </div>
        )}

        {item && <p className="panel__role">{item.role}</p>}
        <p>{item?.description ?? 'Six sections take a slab from the furnace to a finished coil. Select equipment to look closer.'}</p>

        {selected && (
          <div className="panel__steps">
            <button type="button" className="control" onClick={() => step(-1)}>
              Previous
            </button>
            <button type="button" className="control" onClick={() => step(1)}>
              Next
            </button>
          </div>
        )}
        <p className="panel__note">Fictional equipment, values and thresholds. No plant connection, live data or diagnosis.</p>
      </div>

      {selected === 'HSM-FM-F4' ? (
        <button type="button" className="inspect" onClick={onInspect}>
          Inspect bearing <span aria-hidden="true">→</span>
        </button>
      ) : (
        selected &&
        !inspecting && (
          <button type="button" className="inspect-view" onClick={onInspect}>
            Inspect equipment <span aria-hidden="true">→</span>
          </button>
        )
      )}
    </aside>
  )
}
