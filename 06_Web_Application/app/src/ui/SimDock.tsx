// Compact simulation pill: scenario, clock and pause always at hand; the full controls expand.
import { useEffect, useState } from 'react'
import { SCENARIOS } from '../sim/config.ts'
import { simStore } from '../sim/store.ts'
import { useSim } from '../sim/useSim.ts'
import { Icon } from './icons'
import SimControls, { clock } from './SimControls'

function Summary() {
  const scenario = useSim((s) => s.scenario)
  const tick = useSim((s) => s.tick)
  const paused = useSim((s) => s.paused)
  return (
    <span className="simdock__summary">
      <b>{SCENARIOS[scenario].label}</b>
      <span className="sim__clock">
        {clock(tick)} <span>{paused ? 'paused' : 'simulated'}</span>
      </span>
    </span>
  )
}

export default function SimDock() {
  const [open, setOpen] = useState(false)
  const paused = useSim((s) => s.paused)
  useEffect(() => {
    if (!open) return
    const close = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      setOpen(false)
    }
    window.addEventListener('keydown', close, true)
    return () => window.removeEventListener('keydown', close, true)
  }, [open])
  return (
    <div className="simdock" data-open={open} data-keepout>
      <div className="simdock__bar">
        <button type="button" className="tool sim__pause" onClick={() => (paused ? simStore.resume() : simStore.pause())} aria-label={paused ? 'Resume simulation' : 'Pause simulation'} title={paused ? 'Resume' : 'Pause'}>
          <Icon name={paused ? 'play' : 'pause'} size={16} />
        </button>
        <button type="button" className="simdock__toggle" aria-expanded={open} aria-label="Simulation controls" onClick={() => setOpen(!open)}>
          <Summary />
          <Icon name="chevron" size={16} />
        </button>
      </div>
      <SimControls />
    </div>
  )
}
