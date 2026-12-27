// What the overhead cranes do, as a pure function of time: closed rounds of travel, traverse,
// lower, take up, hoist and set down, each move with its own acceleration and braking. A load
// is always either on the hook or standing where it was put. Pure data, unit tested.
import { HALL } from './layout.ts'

/** Metres a second and metres a second squared for each motion. */
export const RATES = { travel: { v: 1.5, a: 0.28 }, traverse: { v: 0.8, a: 0.25 }, hoist: { v: 0.42, a: 0.22 } }
/** Height of the hook block's centre when carried high, and the bridge's own level. */
export const HIGH = 15.2
export const BRIDGE_Y = HALL.railY + 1.55
/** How far the trolley can go towards either rail. */
export const TROLLEY = { from: HALL.back + 4.4, to: HALL.front - 4.4 }

export type Spot = { x: number; z: number; /** hook height with the load standing there */ y: number }
export type Job = {
  id: string
  label: string
  /** where the bridge may be, so that neighbours never meet */
  range: [number, number]
  load: 'slab' | 'roll' | 'coil' | null
  /** the two places the load stands in turn; an idle crane has one */
  spots: Spot[]
  /** seconds of rest at each end of a round, and where in its round the crane starts */
  rest: number
  start: number
}

export const JOBS: Job[] = [
  { id: 'CR-01', label: '01 · 40 t', range: [-292, -238], load: 'slab', spots: [{ x: -281.5, z: -22, y: 4.1 }, { x: -260.5, z: -10, y: 3.2 }], rest: 26, start: 9 },
  { id: 'CR-02', label: '02 · 60 t', range: [-92, -92], load: null, spots: [{ x: -92, z: -12, y: HIGH - 1 }], rest: 60, start: 0 },
  { id: 'CR-03', label: '03 · 80 t', range: [14, 31], load: 'roll', spots: [{ x: 14, z: 27.6, y: 3.3 }, { x: 31, z: 27.6, y: 3.3 }], rest: 16, start: 22 },
  // seen through the open entrance; moves to and fro with an empty hook
  { id: 'CR-04', label: '04 · 60 t', range: [97, 107], load: null, spots: [{ x: 97, z: 16, y: 9.5 }, { x: 107, z: 3, y: 9.5 }], rest: 14, start: 0 },
  { id: 'CR-05', label: '05 · 40 t', range: [232, 286], load: 'coil', spots: [{ x: 239, z: 37.4, y: 3.9 }, { x: 279, z: 37.4, y: 3.9 }], rest: 22, start: 40 },
]

/** Seconds a move of `d` metres takes with these limits. */
export function duration(d: number, { v, a }: { v: number; a: number }) {
  const l = Math.abs(d)
  return l <= (v * v) / a ? 2 * Math.sqrt(l / a) : l / v + v / a
}
/** Share of the move done after `t` seconds: speeds up evenly, runs, brakes evenly. */
export function progress(d: number, { v, a }: { v: number; a: number }, t: number) {
  const l = Math.abs(d)
  if (l < 1e-6) return 1
  const total = duration(l, { v, a })
  if (t <= 0) return 0
  if (t >= total) return 1
  const up = Math.min(v / a, total / 2)
  const s = t < up ? (a * t * t) / 2 : t > total - up ? l - (a * (total - t) ** 2) / 2 : (a * up * up) / 2 + a * up * (t - up)
  return s / l
}

type Leg = { from: number; to: number; what: 'lower' | 'take' | 'raise' | 'move' | 'rest'; a: Spot; b: Spot; carries: boolean; low?: number }
export type Round = { legs: Leg[]; length: number }

/** One closed round: the load goes from the first place to the second and later back again. */
export function round(job: Job): Round {
  const legs: Leg[] = []
  let t = 0
  const add = (what: Leg['what'], seconds: number, a: Spot, b: Spot, carries: boolean) => {
    legs.push({ from: t, to: t + seconds, what, a, b, carries })
    t += seconds
  }
  if (job.spots.length < 2) {
    add('rest', job.rest, job.spots[0], job.spots[0], false)
    return { legs, length: t }
  }
  for (const [a, b] of [[job.spots[0], job.spots[1]], [job.spots[1], job.spots[0]]]) {
    if (!job.load) {
      add('move', Math.max(duration(b.x - a.x, RATES.travel), duration(b.z - a.z, RATES.traverse)) + 1.5, a, b, false)
      add('rest', job.rest, b, b, false)
      continue
    }
    add('lower', duration(HIGH - a.y, RATES.hoist), a, a, false)
    add('take', 5, a, a, false)
    add('raise', duration(HIGH - a.y, RATES.hoist), a, a, true)
    add('move', Math.max(duration(b.x - a.x, RATES.travel), duration(b.z - a.z, RATES.traverse)) + 1.5, a, b, true)
    add('lower', duration(HIGH - b.y, RATES.hoist), b, b, true)
    add('take', 4, b, b, false)
    add('raise', duration(HIGH - b.y, RATES.hoist), b, b, false)
    add('rest', job.rest, b, b, false)
  }
  return { legs, length: t }
}

export type Pose = { x: number; z: number; y: number; carrying: boolean; /** where the load stands when it is not on the hook */ at: Spot; moving: boolean }

export function craneAt(job: Job, plan: Round, time: number): Pose {
  const t = (((time + job.start) % plan.length) + plan.length) % plan.length
  const i = Math.max(0, plan.legs.findIndex((l) => t < l.to))
  const leg = plan.legs[i]
  const s = t - leg.from
  const pose: Pose = { x: leg.a.x, z: leg.a.z, y: job.load ? HIGH : leg.a.y, carrying: leg.carries, at: leg.a, moving: leg.what !== 'rest' && leg.what !== 'take' }
  if (job.spots.length < 2) return { ...pose, y: leg.a.y, moving: false }
  const drop = HIGH - leg.a.y
  if (leg.what === 'lower') pose.y = HIGH - drop * progress(drop, RATES.hoist, s)
  else if (leg.what === 'take') pose.y = leg.a.y
  else if (leg.what === 'raise') pose.y = leg.a.y + drop * progress(drop, RATES.hoist, s)
  else if (leg.what === 'move') {
    pose.x = leg.a.x + (leg.b.x - leg.a.x) * progress(leg.b.x - leg.a.x, RATES.travel, s)
    pose.z = leg.a.z + (leg.b.z - leg.a.z) * progress(leg.b.z - leg.a.z, RATES.traverse, s)
  }
  return pose
}
