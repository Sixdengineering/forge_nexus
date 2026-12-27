// Where every slab, bar, strip and coil is, as a pure function of the line's running time. One
// slab is discharged every CYCLE seconds; it is descaled, rolled in three reversing passes,
// carried to the finishing mill, rolled to strip at constant mass flow, cooled and wound, and
// its coil is carried off and out through the east wall. Volume is conserved throughout.
// Illustrative timings and gauges for a fictional mill. Pure data: no three.js, unit tested.
import { progress } from './lifting.ts'
import { STAND_X } from './layout.ts'

export const CYCLE = 80
/** Running time at which the line is first seen: steady production, a coil being wound. */
export const START = 143

export const SLAB = { length: 10.5, thickness: 0.25 }
/** Side area of a piece in square metres: the same from slab to coil. */
export const AREA = SLAB.length * SLAB.thickness
export const ROUGHER_X = -115
export const PASSES = [
  { out: 0.13, speed: 2.4 },
  { out: 0.07, speed: 3 },
  { out: 0.038, speed: 3.4 },
]
export const BAR = { thickness: PASSES[2].out, length: AREA / PASSES[2].out }
/** Exit speed of each finishing stand, the figures the simulator reports. */
export const STAND_SPEED = [1.6, 2.7, 4.1, 6, 8.4]
export const EXIT = { speed: 8.4, thickness: 0.0046 }
export const STRIP_LENGTH = AREA / EXIT.thickness
/** Same volume a second through every stand. */
export const gaugeAfter = (stand: number) => (EXIT.speed * EXIT.thickness) / STAND_SPEED[stand]
export const ENTRY_SPEED = (EXIT.speed * EXIT.thickness) / BAR.thickness

export const COILERS = [194.5, 204.5]
export const PINCH = 3.9
export const CORE = 0.55
export const FULL = Math.sqrt(CORE ** 2 + AREA / Math.PI)
/** Slab positions waiting for and inside the furnace, one step apart. */
export const QUEUE = { x: -197.25, step: 11, count: 10, from: 6, seconds: 14 }
export const CONVEYOR = { z: 8.5, speed: 0.4, bed: 0.75, end: 308 }

// ---- the timetable of one piece, in seconds after it leaves the furnace ----
const HEAD0 = QUEUE.x + SLAB.length / 2
const APPROACH = { v: 2.2, a: 0.5 }
const REVERSE = 3.6
const approachTime = (ROUGHER_X - HEAD0) / APPROACH.v + APPROACH.v / (2 * APPROACH.a)
const lengths = [SLAB.length, ...PASSES.map((p) => AREA / p.out)]
const passTime = PASSES.map((p, i) => lengths[i + 1] / p.speed)
const transfer = (() => {
  // runs on at the last pass's speed, then slows to the finishing mill's entry speed
  const [v, u, a] = [PASSES[2].speed, ENTRY_SPEED, 0.25]
  const slowing = (v * v - u * u) / (2 * a)
  const distance = STAND_X[0] - (ROUGHER_X + BAR.length)
  const steady = distance - slowing
  return { v, u, a, steady, time: steady / v + (v - u) / a, distance }
})()
const at: Record<'bite1' | 'end1' | 'bite2' | 'end2' | 'bite3' | 'end3' | 'mill', number> = { bite1: approachTime, end1: 0, bite2: 0, end2: 0, bite3: 0, end3: 0, mill: 0 }
at.end1 = at.bite1 + passTime[0]
at.bite2 = at.end1 + REVERSE
at.end2 = at.bite2 + passTime[1]
at.bite3 = at.end2 + REVERSE
at.end3 = at.bite3 + passTime[2]
at.mill = at.end3 + transfer.time
const ROLLING = STRIP_LENGTH / EXIT.speed
const threading = STAND_X.slice(1).reduce((sum, x, i) => sum + (x - STAND_X[i]) / STAND_SPEED[i], 0)
const tailOut = at.mill + ROLLING + threading
export const TIMES = { ...at, rolling: ROLLING, threading, strip: at.mill + threading, tailOut }

/** Position of a point of the strip `t` seconds after it entered the first stand. */
export function through(t: number) {
  if (t <= 0) return STAND_X[0] + t * ENTRY_SPEED
  let x = STAND_X[0]
  let left = t
  for (let i = 0; i < 4; i++) {
    const leg = (STAND_X[i + 1] - STAND_X[i]) / STAND_SPEED[i]
    if (left < leg) return x + left * STAND_SPEED[i]
    left -= leg
    x = STAND_X[i + 1]
  }
  return x + left * EXIT.speed
}

export type Piece = {
  /** number of the slab it was rolled from */
  n: number
  from: number
  to: number
  thickness: number
  /** speed along the line; negative while a pass runs back */
  v: number
  /** how far this stretch of material has travelled, for its surface pattern */
  run: number
}
export type Coil = { n: number; x: number; y: number; z: number; r: number; winding: boolean; /** turns so far, radians */ angle: number; /** seconds since it was wound */ age: number }
export type Line = {
  pieces: Piece[]
  coils: Coil[]
  /** roughing stand: gap, surface speed of the rolls and the pass, 0 between bars */
  rough: { gap: number; speed: number; pass: number }
  /** does each finishing stand have material in it */
  bite: boolean[]
  descaling: boolean
  /** which downcoiler is in use, and whether strip is reaching it */
  coiler: { index: number; active: boolean; radius: number }
}

export const pieceName = (stage: 'slab' | 'bar' | 'coil', n: number) => `${stage === 'slab' ? 'S' : stage === 'bar' ? 'B' : 'C'}-${2400 + n}`

function rolling(s: number, i: number) {
  const out = Math.min(lengths[i + 1], Math.max(0, s) * PASSES[i].speed)
  return { out, left: lengths[i] - (out * lengths[i]) / lengths[i + 1], enter: (PASSES[i].speed * lengths[i]) / lengths[i + 1] }
}

/** Stretches of one piece at `t` seconds after its discharge (it may still be waiting). */
export function pieceAt(n: number, t: number): Piece[] {
  const piece = (from: number, to: number, thickness: number, v: number, run: number): Piece => ({ n, from, to, thickness, v, run })
  if (t < 0) {
    // one step forward in every cycle, once the slab ahead has left
    const cycles = Math.floor(t / CYCLE)
    const s = t - cycles * CYCLE - QUEUE.from
    const move = progress(QUEUE.step, { v: 1.1, a: 0.4 }, s)
    const slot = -cycles - move
    const x = QUEUE.x - slot * QUEUE.step
    const moving = move > 0 && move < 1
    return [piece(x - SLAB.length / 2, x + SLAB.length / 2, SLAB.thickness, moving ? 1.1 : 0, x)]
  }
  const R = ROUGHER_X
  if (t < at.bite1) {
    const ramp = APPROACH.v / APPROACH.a
    const s = t < ramp ? (APPROACH.a * t * t) / 2 : APPROACH.v * (t - ramp / 2)
    return [piece(HEAD0 + s - SLAB.length, HEAD0 + s, SLAB.thickness, Math.min(APPROACH.v, APPROACH.a * t), HEAD0 + s)]
  }
  if (t < at.end1) {
    const p = rolling(t - at.bite1, 0)
    return [piece(R - p.left, R, lengthsTo(0), p.enter, -p.left), piece(R, R + p.out, PASSES[0].out, PASSES[0].speed, p.out)]
  }
  const swing = (s: number) => ({ d: 3 * Math.sin((Math.PI * s) / REVERSE), v: ((3 * Math.PI) / REVERSE) * Math.cos((Math.PI * s) / REVERSE) })
  if (t < at.bite2) {
    const { d, v } = swing(t - at.end1)
    return [piece(R + d, R + d + lengths[1], PASSES[0].out, v, d)]
  }
  if (t < at.end2) {
    const p = rolling(t - at.bite2, 1)
    return [piece(R - p.out, R, PASSES[1].out, -PASSES[1].speed, -p.out), piece(R, R + p.left, PASSES[0].out, -p.enter, p.left)]
  }
  if (t < at.bite3) {
    const { d, v } = swing(t - at.end2)
    return [piece(R - d - lengths[2], R - d, PASSES[1].out, -v, -d)]
  }
  if (t < at.end3) {
    const p = rolling(t - at.bite3, 2)
    return [piece(R - p.left, R, PASSES[1].out, p.enter, -p.left), piece(R, R + p.out, PASSES[2].out, PASSES[2].speed, p.out)]
  }
  if (t < at.mill) {
    const s = t - at.end3
    const steady = transfer.steady / transfer.v
    const d = s < steady ? transfer.v * s : transfer.steady + transfer.v * (s - steady) - (transfer.a * (s - steady) ** 2) / 2
    const v = s < steady ? transfer.v : transfer.v - transfer.a * (s - steady)
    return [piece(R + d, R + d + BAR.length, BAR.thickness, v, BAR.length + d)]
  }
  // ---- finishing mill and run-out ----
  const since = t - at.mill
  const head = through(since)
  const tail = through(since - ROLLING)
  const list: Piece[] = []
  const edges = [-Infinity, ...STAND_X, Infinity]
  for (let i = 0; i < 6; i++) {
    const from = Math.max(edges[i], tail)
    const to = Math.min(edges[i + 1], head)
    if (to - from < 0.02) continue
    const v = i ? STAND_SPEED[i - 1] : ENTRY_SPEED
    list.push(piece(from, to, i ? gaugeAfter(i - 1) : BAR.thickness, v, since * v))
  }
  // the pinch rolls of its downcoiler take the strip off the table
  const limit = COILERS[mod(n, 2)] - PINCH
  return list.map((p) => ({ ...p, to: Math.min(p.to, limit) })).filter((p) => p.to - p.from > 0.02)
}
const lengthsTo = (i: number) => (i ? PASSES[i - 1].out : SLAB.thickness)
const mod = (n: number, m: number) => ((n % m) + m) % m

/** Seconds after discharge at which the strip's head reaches its downcoiler's pinch rolls. */
export const coilStart = (n: number) => TIMES.strip + (COILERS[mod(n, 2)] - PINCH - STAND_X[4]) / EXIT.speed
export const radiusAfter = (metres: number) => Math.sqrt(CORE ** 2 + (Math.max(0, metres) * EXIT.thickness) / Math.PI)

const HOLD = 4
const CARRY = { v: 0.8, a: 0.4 }
const carryTime = CONVEYOR.z / CARRY.v + CARRY.v / CARRY.a
const LEVEL = 1.43

/** The coil wound from piece n, or null when it is not there yet or has left the building. */
export function coilAt(n: number, t: number): Coil | null {
  const s = t - coilStart(n)
  if (s <= 0) return null
  const x = COILERS[mod(n, 2)]
  const wound = Math.min(STRIP_LENGTH, s * EXIT.speed)
  const r = radiusAfter(wound)
  // angle of a tightly wound spiral: grows by one turn for each gauge added
  const angle = ((r - CORE) / EXIT.thickness) * Math.PI * 2
  const age = Math.max(0, s - ROLLING)
  if (!age) return { n, x, y: LEVEL, z: 0, r, winding: true, angle, age }
  const carried = progress(CONVEYOR.z, CARRY, age - HOLD)
  const y = LEVEL + (CONVEYOR.bed + r - LEVEL) * carried
  const along = Math.max(0, age - HOLD - carryTime - 2) * CONVEYOR.speed
  if (x + along > CONVEYOR.end) return null
  return { n, x: x + along, y, z: CONVEYOR.z * carried, r, winding: false, angle, age }
}

export function lineAt(time: number): Line {
  const now = time + START
  const latest = Math.floor(now / CYCLE)
  const line: Line = {
    pieces: [], coils: [], rough: { gap: PASSES[0].out, speed: 1, pass: 0 }, bite: STAND_X.map(() => false), descaling: false,
    coiler: { index: 0, active: false, radius: CORE },
  }
  for (let n = latest + QUEUE.count; n >= latest - 3; n--) {
    const t = now - n * CYCLE
    if (t < tailOut + 30) line.pieces.push(...pieceAt(n, t))
    if (t >= at.bite1 && t < at.end3) {
      const pass = t < at.end1 ? 1 : t < at.bite2 ? 0 : t < at.end2 ? 2 : t < at.bite3 ? 0 : 3
      const next = t < at.end1 ? 0 : t < at.end2 ? 1 : 2
      line.rough = { gap: PASSES[next].out, speed: (next === 1 ? -1 : 1) * (pass ? PASSES[next].speed : 0.8), pass }
    }
    const since = t - at.mill
    if (since > 0) STAND_X.forEach((x, i) => (line.bite[i] ||= through(since) > x && through(since - ROLLING) < x))
  }
  for (let n = latest; n >= latest - 8; n--) {
    const coil = coilAt(n, now - n * CYCLE)
    if (!coil) continue
    line.coils.push(coil)
    if (coil.winding) line.coiler = { index: mod(n, 2), active: true, radius: coil.r }
  }
  line.descaling = line.pieces.some((p) => p.from < -170 && p.to > -180 && p.v > 0 && p.thickness === SLAB.thickness && p.from > -200)
  return line
}

/** What a section is working on, for the panel. */
export function materialAt(line: Line, from: number, to: number): string | null {
  const coil = line.coils.find((c) => c.x >= from - 2 && c.x <= to + 2 && c.z < 1)
  const piece = line.pieces.find((p) => p.from < to && p.to > from)
  if (from > 180 && coil) return `${pieceName('coil', coil.n)}, ${(coil.r * 2).toFixed(2)} m across`
  if (!piece) return null
  if (piece.thickness === SLAB.thickness) return `${pieceName('slab', piece.n)}, ${(piece.thickness * 1000).toFixed(0)} mm slab`
  return `${pieceName('bar', piece.n)}, ${piece.thickness > 0.02 ? (piece.thickness * 1000).toFixed(0) : (piece.thickness * 1000).toFixed(1)} mm`
}
