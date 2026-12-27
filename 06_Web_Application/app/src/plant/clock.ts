// The time the plant moves by. It follows the simulation clock: it holds while paused, starts
// again on reset or replay, and is kept across pages so the hand-over does not jump. The line
// has its own time, which runs only while the line does.
import { lineAt, type Line } from './tracking.ts'

export const plantClock = {
  time: 0,
  tick: 0,
  line: 0,
  /** how fast the line is running, 0 to 1: it is braked and started, not switched */
  rate: 1,
  state: lineAt(0) as Line,
  advance(delta: number, tick: number, paused: boolean, move: boolean, running = true) {
    if (tick < this.tick) this.time = this.line = 0
    this.tick = tick
    const step = move && !paused ? Math.min(delta, 0.05) : 0
    this.time += step
    if (move && !paused) this.rate = Math.min(1, Math.max(0, this.rate + (running ? step : -step) / 0.7))
    if (!move) this.rate = running ? 1 : 0
    const before = this.line
    this.line += step * this.rate
    if (this.line !== before || tick === 0) this.state = lineAt(this.line)
    return this.time
  },
}
