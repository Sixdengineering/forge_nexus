// The six process sections as an illustrated line: drawing, name and a connector between them.
// Arrow keys move along the line.
import type { KeyboardEvent } from 'react'
import { assets, type AssetId, type EquipmentId } from '../mill/assets.ts'
import { ART } from './processArt'

export default function ProcessNav({ section, onSelect }: { section: EquipmentId | null; onSelect: (id: AssetId) => void }) {
  const move = (event: KeyboardEvent<HTMLElement>) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    const buttons = [...event.currentTarget.querySelectorAll('button')]
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement)
    if (at < 0) return
    event.preventDefault()
    buttons[(at + step + buttons.length) % buttons.length].focus()
  }
  return (
    <nav className="selector" aria-label="Process sections" data-inset="bottom" onKeyDown={move}>
      {assets.map((a) => (
        <button key={a.id} type="button" aria-pressed={a.id === section} data-asset={a.id} title={a.name} onClick={() => onSelect(a.id)}>
          {ART[a.id]}
          <span className="process__name">
            {a.label}
          </span>
        </button>
      ))}
    </nav>
  )
}
