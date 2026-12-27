// On-screen walk controls for the factory floor: hold to move. Drag the view to look around.
import type { RefObject } from 'react'
import { drive } from '../plant/stage.ts'

const PAD = [
  ['KeyW', 'ahead', 'Walk forward', '▲'],
  ['KeyA', 'left', 'Step left', '◀'],
  ['KeyS', 'back', 'Walk back', '▼'],
  ['KeyD', 'right', 'Step right', '▶'],
] as const

export default function WalkPad({ keys }: { keys: RefObject<Set<string>> }) {
  return (
    <div className="walkpad" role="group" aria-label="Walk controls" data-keepout>
      {PAD.map(([code, area, label, glyph]) => {
        const hold = () => {
          keys.current.add(code)
          drive.redraw?.()
        }
        const release = () => void keys.current.delete(code)
        return (
          <button
            key={code}
            type="button"
            style={{ gridArea: area }}
            data-walk={code}
            aria-label={label}
            title={label}
            onPointerDown={hold}
            onPointerUp={release}
            onPointerLeave={release}
            onPointerCancel={release}
            onKeyDown={(event) => (event.key === 'Enter' || event.key === ' ') && hold()}
            onKeyUp={release}
            onBlur={release}
          >
            <span aria-hidden="true">{glyph}</span>
          </button>
        )
      })}
    </div>
  )
}
