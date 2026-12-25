import { useState } from 'react'
import { assets, findEquipment, isStand, stands, type EquipmentId } from '../mill/assets.ts'
import type { Reading } from '../sim/engine.ts'
import { useSim } from '../sim/useSim.ts'
import { Chip, icon, WORD } from './Status'
import TemperatureChart from './TemperatureChart'

type Props = { selected: EquipmentId | null; onSelect: (id: EquipmentId | null) => void; onInspect: () => void }

const format = (reading: Reading) => (reading.value === null ? (reading.note ?? 'No data') : reading.value.toFixed(reading.digits))
const shortName = (id: EquipmentId) => findEquipment(id).label

/** Always-visible identity, status and active warning, then the detail. */
export default function InfoPanel({ selected, onSelect, onInspect }: Props) {
  const current = useSim((s) => s.current)
  const [open, setOpen] = useState(false)
  const item = selected ? findEquipment(selected) : null
  const state = selected ? current.equipment[selected] : null
  // With nothing selected the panel summarises the whole line.
  const { health, operating } = state ?? current.line
  const alert = current.alerts.find((a) => a.equipmentId === selected) ?? current.alerts[0]
  const readings = state?.readings ?? current.equipment['HSM-FM-01'].readings.slice(0, 2)
  const inFinishing = selected === 'HSM-FM-01' || isStand(selected)

  const step = (by: number) => {
    const list = isStand(selected) ? stands : assets
    const index = list.findIndex((a) => a.id === selected)
    onSelect(list[(index + by + list.length) % list.length].id)
  }

  return (
    <aside className="panel" data-open={open} aria-label="Equipment information">
      <div className="panel__head">
        <p className="panel__id">
          {selected ?? 'WHOLE LINE'} <span className="panel__sim">Simulated data</span>
        </p>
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
        {selected === 'HSM-FM-F4' && (
          <button type="button" className="inspect" onClick={onInspect}>
            Inspect bearing <span aria-hidden="true">→</span>
          </button>
        )}
      </div>

      <div className="panel__body">
        {selected === 'HSM-FM-F4' && isStand(selected) && <TemperatureChart id={selected} />}
        {item && <p className="panel__role">{item.role}</p>}
        <dl className="readings">
          {readings.map((r) => (
            <div key={r.key} data-metric={r.key}>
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
    </aside>
  )
}
