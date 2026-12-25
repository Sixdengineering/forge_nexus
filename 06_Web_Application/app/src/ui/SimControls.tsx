import { SCENARIOS, type ScenarioId } from '../sim/config.ts'
import { simStore } from '../sim/store.ts'
import { useSim } from '../sim/useSim.ts'

export const clock = (tick: number) => `T+${String(Math.floor(tick / 60)).padStart(2, '0')}:${String(tick % 60).padStart(2, '0')}`

function Clock() {
  const tick = useSim((s) => s.tick)
  const paused = useSim((s) => s.paused)
  return (
    <span className="sim__clock">
      {clock(tick)} <span>{paused ? 'paused' : 'simulated'}</span>
    </span>
  )
}

export default function SimControls() {
  const scenario = useSim((s) => s.scenario)
  const paused = useSim((s) => s.paused)
  return (
    <div className="sim" role="group" aria-label="Simulation controls">
      <label className="sim__scenario">
        <span>Scenario</span>
        <select value={scenario} onChange={(event) => simStore.selectScenario(event.target.value as ScenarioId)}>
          {Object.entries(SCENARIOS).map(([id, { label }]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <button type="button" className="control sim__pause" onClick={() => (paused ? simStore.resume() : simStore.pause())}>
        {paused ? 'Resume' : 'Pause'}
      </button>
      <button type="button" className="control sim__replay" onClick={() => simStore.replay()}>
        Replay
      </button>
      <button type="button" className="control sim__reset" onClick={() => simStore.reset()}>
        Reset sim
      </button>
      <Clock />
    </div>
  )
}
