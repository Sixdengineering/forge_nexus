// One simulation clock and one shared state for the panel, the chart and the 3D view.
import { SIM, type ScenarioId } from './config.ts'
import { snapshot, type Snapshot } from './engine.ts'

export type SimState = {
  scenario: ScenarioId
  tick: number
  paused: boolean
  /** oldest first, never longer than SIM.historySeconds */
  history: Snapshot[]
  current: Snapshot
}

export function createSimStore(seed = SIM.seed) {
  // Ticks before zero are ordinary production, so the history is full from the start.
  const start = (scenario: ScenarioId): SimState => {
    const history = Array.from({ length: SIM.historySeconds }, (_, i) => snapshot(scenario, i - SIM.historySeconds + 1, seed))
    return { scenario, tick: 0, paused: false, history, current: history.at(-1)! }
  }
  let state = start('normal')
  const listeners = new Set<() => void>()
  const set = (next: SimState) => {
    state = next
    for (const listener of listeners) listener()
  }

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    /** Move simulated time on; does nothing while paused. */
    advance(seconds = 1) {
      if (state.paused) return
      let { tick, history, current } = state
      for (let i = 0; i < seconds; i++) {
        current = snapshot(state.scenario, ++tick, seed)
        history = [...history.slice(1 - SIM.historySeconds), current]
      }
      set({ ...state, tick, history, current })
    },
    selectScenario: (scenario: ScenarioId) => set(start(scenario)),
    pause: () => set({ ...state, paused: true }),
    resume: () => set({ ...state, paused: false }),
    /** Run the current scenario again from its start, with identical readings. */
    replay: () => set(start(state.scenario)),
    /** Back to the initial state: normal production at time zero. */
    reset: () => set(start('normal')),
  }
}

export const simStore = createSimStore()
