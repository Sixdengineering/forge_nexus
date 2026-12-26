// Compact navigation of the line view: brand (way back to the site), the three modes, the
// simulated-data badge and fullscreen.
import { useEffect, useState, type Ref } from 'react'
import { Icon, type IconName } from './icons'

export type Mode = 'explore' | 'monitor' | 'inspect'

const MODES: { id: Mode; label: string; icon: IconName }[] = [
  { id: 'explore', label: 'Explore', icon: 'cube' },
  { id: 'monitor', label: 'Monitor', icon: 'activity' },
  { id: 'inspect', label: 'Inspect', icon: 'target' },
]

type Props = {
  headingRef: Ref<HTMLHeadingElement>
  mode: Mode
  canInspect: boolean
  onMode: (mode: Mode) => void
  onBack: () => void
}

function useFullscreen() {
  const [on, setOn] = useState(() => !!document.fullscreenElement)
  useEffect(() => {
    const sync = () => setOn(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])
  const toggle = () => void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})
  return [on, toggle] as const
}

export default function TopBar({ headingRef, mode, canInspect, onMode, onBack }: Props) {
  const [full, toggleFull] = useFullscreen()
  return (
    <header className="mill__bar" data-inset="top">
      <button type="button" className="tool back" onClick={onBack} aria-label="Back one level" title="Back">
        <Icon name="back" />
      </button>
      <a className="brand" href="#/" title="Back to the site overview">
        <span className="brand__mark" aria-hidden="true" />
        <span className="brand__name">FORGE NEXUS</span>
      </a>
      <h1 ref={headingRef} tabIndex={-1} className="sr-only">
        HSM production line
      </h1>
      <nav className="modes" aria-label="View mode">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            data-mode={m.id}
            aria-pressed={mode === m.id}
            disabled={m.id === 'inspect' && !canInspect}
            title={m.id === 'inspect' && !canInspect ? 'Select equipment to inspect it' : `${m.label} mode`}
            onClick={() => onMode(m.id)}
          >
            <Icon name={m.icon} />
            <span>{m.label}</span>
          </button>
        ))}
      </nav>
      <span className="badge">Simulated Data</span>
      <button type="button" className="tool fullscreen" onClick={toggleFull} aria-pressed={full} aria-label={full ? 'Leave fullscreen' : 'Enter fullscreen'} title={full ? 'Leave fullscreen' : 'Fullscreen'}>
        <Icon name={full ? 'shrink' : 'expand'} />
      </button>
    </header>
  )
}
