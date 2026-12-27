// What each worker is doing at a given moment, and how their legs get there. Pure functions of
// time: pause, replay and the journey hand-over all reproduce exactly. No three.js here.

export type Action = 'stand' | 'look' | 'panel' | 'tablet' | 'point'
export type Step = { to: [number, number] } | { wait: number; act: Action; face?: number }

export const STRIDE = 1.2
export const LEG = { thigh: 0.46, shin: 0.44, ankle: 0.09, standing: 0.975, walking: 0.9, stance: 0.6 }

export type Segment =
  | { kind: 'turn'; t0: number; t1: number; x: number; z: number; from: number; to: number; walked: number }
  | { kind: 'walk'; t0: number; t1: number; x: number; z: number; heading: number; length: number; speed: number; walked: number }
  | { kind: 'wait'; t0: number; t1: number; x: number; z: number; heading: number; act: Action; walked: number }

const RAMP = 0.45
/** Distance covered after `t` seconds of a walk that eases in and out. */
export function covered(t: number, length: number, speed: number) {
  const total = length / speed + RAMP
  const at = Math.min(total, Math.max(0, t))
  if (at < RAMP) return (speed * at * at) / (2 * RAMP)
  if (at > total - RAMP) return length - (speed * (total - at) ** 2) / (2 * RAMP)
  return speed * (at - RAMP / 2)
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

/** A closed round: walk to each point (turning first), and do what the pauses say. The last
 * walk must return to the start, so the loop has no jump. */
export function schedule(start: [number, number], steps: Step[], speed: number) {
  // a first pass finds which way the round ends facing, so that the next one starts that way
  return plan(start, steps, speed, plan(start, steps, speed, 0).heading)
}

function plan(start: [number, number], steps: Step[], speed: number, facing: number) {
  const segments: Segment[] = []
  let [x, z] = start
  let time = 0
  let walked = 0
  let heading = facing
  const turn = (to: number) => {
    const by = wrap(to - heading)
    if (Math.abs(by) < 0.05) return
    const span = 0.35 + Math.abs(by) * 0.32
    segments.push({ kind: 'turn', t0: time, t1: time + span, x, z, from: heading, to: heading + by, walked })
    time += span
    heading = to
  }
  for (const step of steps) {
    if ('to' in step) {
      const [tx, tz] = step.to
      const length = Math.hypot(tx - x, tz - z)
      turn(Math.atan2(tx - x, tz - z))
      const span = length / speed + RAMP
      segments.push({ kind: 'walk', t0: time, t1: time + span, x, z, heading, length, speed, walked })
      time += span
      walked += length
      ;[x, z] = [tx, tz]
    } else {
      if (step.face !== undefined) turn(step.face)
      segments.push({ kind: 'wait', t0: time, t1: time + step.wait, x, z, heading, act: step.act, walked })
      time += step.wait
    }
  }
  return { segments, period: time, speed, heading }
}

export type Moment = {
  x: number
  z: number
  heading: number
  /** total distance walked, which sets the stride phase */
  walked: number
  /** 0 standing, 1 in full walk */
  walking: number
  turning: number
  act: Action
  /** 0 to 1, how far into the action's posture */
  acting: number
  /** seconds within the pause */
  since: number
}

const ease = (t: number) => {
  const k = Math.min(1, Math.max(0, t))
  return k * k * (3 - 2 * k)
}

export function moment(plan: ReturnType<typeof schedule>, time: number): Moment {
  const rounds = Math.floor(time / plan.period)
  const t = time - rounds * plan.period
  const s = plan.segments.find((segment) => t < segment.t1) ?? plan.segments[plan.segments.length - 1]
  const lap = plan.segments.reduce((sum, seg) => sum + (seg.kind === 'walk' ? seg.length : 0), 0)
  const base = { x: s.x, z: s.z, walked: s.walked + rounds * lap, walking: 0, turning: 0, act: 'stand' as Action, acting: 0, since: 0 }
  const local = t - s.t0
  if (s.kind === 'walk') {
    const d = covered(local, s.length, s.speed)
    return {
      ...base, heading: s.heading, x: s.x + Math.sin(s.heading) * d, z: s.z + Math.cos(s.heading) * d,
      walked: base.walked + d, walking: ease(Math.min(local, s.t1 - t) / RAMP),
    }
  }
  if (s.kind === 'turn') {
    const k = ease(local / (s.t1 - s.t0))
    return { ...base, heading: s.from + (s.to - s.from) * k, turning: Math.sin(Math.PI * k) }
  }
  return { ...base, heading: s.heading, act: s.act, acting: ease(Math.min(local, s.t1 - t) / 0.7), since: local }
}

/** Ankle position of one foot relative to the body, at stride phase `u` (0 to 1). The planted
 * foot moves back exactly as fast as the body moves forward, so it does not slide. */
export function footfall(u: number): { z: number; y: number; toe: number } {
  const { stance, ankle } = LEG
  if (u < stance) return { z: STRIDE * (stance / 2 - u), y: ankle, toe: 0 }
  const s = (u - stance) / (1 - stance)
  return { z: STRIDE * stance * (ease(s) - 0.5), y: ankle + 0.12 * Math.sin(Math.PI * s), toe: Math.sin(2 * Math.PI * s) * 0.35 }
}

/** Hip and knee angles (about x) that put the ankle at (dz, dy) from the hip. */
export function reach(dz: number, dy: number) {
  const { thigh: a, shin: b } = LEG
  const length = Math.min(a + b - 1e-4, Math.max(Math.abs(a - b) + 1e-4, Math.hypot(dz, dy)))
  const knee = Math.PI - Math.acos(Math.min(1, Math.max(-1, (a * a + b * b - length * length) / (2 * a * b))))
  const hip = Math.atan2(dz, -dy) + Math.acos(Math.min(1, Math.max(-1, (a * a + length * length - b * b) / (2 * a * length))))
  return { hip: -hip, knee }
}
