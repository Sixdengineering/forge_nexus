// The time the plant's people move by. It follows the simulation clock: it holds while paused,
// starts again on reset or replay, and is kept across pages so the hand-over does not jump.
export const plantClock = {
  time: 0,
  tick: 0,
  advance(delta: number, tick: number, paused: boolean, move: boolean) {
    if (tick < this.tick) this.time = 0
    this.tick = tick
    if (move && !paused) this.time += Math.min(delta, 0.05)
    return this.time
  },
}
