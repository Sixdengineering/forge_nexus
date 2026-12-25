import type { Health, OperatingState } from '../sim/config.ts'

// Health and operating state are always shown as icon and word, never colour alone.
type Kind = Health | OperatingState

const ICON: Record<Kind, string> = {
  normal: '✓', warning: '▲', critical: '✖', unavailable: '–',
  running: '▶', standby: '◔', stopped: '■', offline: '○',
}
export const WORD: Record<Kind, string> = {
  normal: 'Normal', warning: 'Warning', critical: 'Critical', unavailable: 'Unavailable',
  running: 'Running', standby: 'Standby', stopped: 'Stopped', offline: 'Offline',
}

export function Chip({ kind, label }: { kind: Kind; label: 'Health' | 'State' }) {
  return (
    <span className={`chip chip--${kind}`} data-chip={label.toLowerCase()}>
      <span className="chip__label">{label} </span>
      <span aria-hidden="true">{ICON[kind]}</span> {WORD[kind]}
    </span>
  )
}

export const icon = (kind: Kind) => ICON[kind]
