import type { RefObject } from 'react'
import { equipment, isStand, type EquipmentId } from '../mill/assets.ts'
import type { Health, OperatingState } from '../sim/config.ts'
import type { Alert } from '../sim/engine.ts'
import { alertKey, sectionKey, useSim } from '../sim/useSim.ts'
import { icon, WORD } from './Status'

type Props = {
  selected: EquipmentId | null
  onSelect: (id: EquipmentId) => void
  labels: RefObject<Map<EquipmentId, HTMLElement>>
  bearing: boolean
}

/** HTML labels; the 3D scene positions them on their anchors. */
export default function Pins({ selected, onSelect, labels, bearing }: Props) {
  const raised = new Map(useSim(alertKey).split(',').filter(Boolean).map((e) => e.split(':') as [EquipmentId, Alert['kind']]))
  const [health, operating] = useSim(sectionKey).split(':') as [Health, OperatingState]
  // The section label summarises its stands; it is not an event of its own.
  const summary = operating === 'stopped' ? operating : health !== 'normal' ? health : undefined
  const inFinishing = selected === 'HSM-FM-01' || isStand(selected)
  return (
    <div className="pins" aria-hidden="true">
      {equipment.map((item) => {
        const alert = raised.get(item.id)
        const rolled = item.id === 'HSM-FM-01' ? summary : undefined
        const status = alert ?? rolled
        // Stand labels appear inside the finishing mill, or when a stand raised something.
        // While F4 is inspected its callout speaks for it; only other alerts stay labelled.
        const show =
          !bearing &&
          (selected === 'HSM-FM-F4'
            ? !!alert && item.id !== selected
            : isStand(item.id) ? inFinishing || !!alert : !(item.id === 'HSM-FM-01' && isStand(selected)))
        const classes = ['pin', item.id === selected && 'pin--selected', status && `pin--${status}`]
        return (
          <div
            key={item.id}
            className={classes.filter(Boolean).join(' ')}
            data-show={show}
            data-alert={alert}
            data-summary={rolled}
            ref={(element) => {
              if (element) labels.current.set(item.id, element)
              return () => void labels.current.delete(item.id)
            }}
          >
            <span className="pin__dot" />
            <span className="pin__line" />
            <button type="button" tabIndex={-1} className="pin__box" data-asset={item.id} onClick={() => onSelect(item.id)}>
              {status ? `${icon(status)} ${item.label} · ${WORD[status]}` : item.label}
            </button>
          </div>
        )
      })}
    </div>
  )
}
