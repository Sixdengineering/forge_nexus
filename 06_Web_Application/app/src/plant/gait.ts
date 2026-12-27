// What each worker is doing at a given moment, and where their feet are. Footsteps are planned
// on the ground first: a planted foot has one place in the world until it is lifted again, and
// the body is carried over it, so nothing slides at any speed, on starting, stopping or turning.
// Pure functions of time: pause, replay and the journey hand-over all reproduce exactly. No
// three.js here.

export type Action = 'stand' | 'look' | 'panel' | 'tablet' | 'point' | 'talk' | 'signal'
export type Step = { to: [number, number] } | { wait: number; act: Action; face?: number }

/** The figure's leg, in metres. `ball` is the ball of the foot from the ankle, `heel` its heel. */
export const LEG = { thigh: 0.46, shin: 0.44, ankle: 0.075, hip: 0.1, height: 0.975, ball: { y: -0.055, z: 0.1 }, heel: { y: -0.075, z: -0.07 } }
/** Half the distance between the feet, standing and walking; toes turn out a little. */
const STANCE = { stand: 0.105, walk: 0.068, out: 0.13 }

export type Segment =
  | { kind: 'turn'; t0: number; t1: number; x: number; z: number; from: number; to: number; walked: number }
  | { kind: 'walk'; t0: number; t1: number; x: number; z: number; heading: number; length: number; speed: number; steps: number; walked: number }
  | { kind: 'wait'; t0: number; t1: number; x: number; z: number; heading: number; act: Action; walked: number }

const RAMP = 0.7
/** Distance covered after `t` seconds of a walk that eases in and out. */
export function covered(t: number, length: number, speed: number) {
  const total = length / speed + RAMP
  const at = Math.min(total, Math.max(0, t))
  if (at < RAMP) return (speed * at * at) / (2 * RAMP)
  if (at > total - RAMP) return length - (speed * (total - at) ** 2) / (2 * RAMP)
  return speed * (at - RAMP / 2)
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
/** Pace length grows with speed, as it does in people. */
export const pace = (speed: number) => 0.42 + 0.24 * speed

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
    if (Math.abs(by) < 0.02) return
    const span = 0.5 + Math.abs(by) * 0.5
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
      segments.push({ kind: 'walk', t0: time, t1: time + span, x, z, heading, length, speed, steps: Math.max(1, Math.round(length / pace(speed))), walked })
      time += span
      walked += length
      ;[x, z] = [tx, tz]
    } else {
      if (step.face !== undefined) turn(step.face)
      segments.push({ kind: 'wait', t0: time, t1: time + step.wait, x, z, heading, act: step.act, walked })
      time += step.wait
    }
  }
  return { segments, period: time, speed, heading, walked }
}

/** One foot. (x, z) is the ankle's place over the ground when the sole is flat, `y` the ankle's
 * height, `pitch` the sole's angle (heel up is positive), `rolled` how far the ankle has moved
 * because the foot rolls over its toes or heel. */
export type Foot = { x: number; z: number; y: number; yaw: number; pitch: number; planted: boolean }
export type Moment = {
  x: number
  z: number
  heading: number
  /** total distance walked */
  walked: number
  /** 0 standing, 1 at full walking speed */
  walking: number
  /** steps taken in this walk so far, as a fraction: feet pass each other at whole numbers */
  phase: number
  turning: number
  act: Action
  /** 0 to 1, how far into the action's posture */
  acting: number
  /** seconds within the pause */
  since: number
  /** left, right */
  feet: [Foot, Foot]
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const ease = (t: number) => {
  const k = clamp(t)
  return k * k * (3 - 2 * k)
}

/** Where the ankle is when a flat foot at the origin is pitched over its toes or back on its heel. */
function rolled(pitch: number) {
  const pivot = pitch > 0 ? LEG.ball : LEG.heel
  const [c, s] = [Math.cos(pitch), Math.sin(pitch)]
  // the pivot stays; the ankle turns about it
  const [y, z] = [-pivot.y, -pivot.z]
  return { y: LEG.ankle + pivot.y + y * c - z * s, z: pivot.z + y * s + z * c }
}

const HEEL_OFF = 0.62
const STRIKE = -0.3

/** A foot while walking, `b` steps into a walk of `n` steps: distance along the way from the
 * walk's start, height, pitch, and how far apart the feet are set. `first` is the foot that
 * takes odd steps. */
export function footing(b: number, n: number, step: number, first: boolean) {
  // foot of odd or even steps: swings i = 1, 3, 5... or 2, 4, 6...; the last step closes up
  const place = (i: number) => clamp(i, 0, n)
  const parity = first ? 1 : 0
  let i = Math.floor((b + 1.5 - parity) / 2) * 2 + parity
  if (i < 1) i += 2
  if (i > n + 1) i -= 2
  // step i is taken while the body goes from i - 1.5 to i - 0.5; both feet are down in between
  const from = Math.max(0, i - 1.5)
  const to = Math.min(n, i - 0.5)
  const u = (b - from) / (to - from)
  const swing = clamp((u - 0.1) / 0.8)
  const [a, c] = [place(i - 2), place(i)]
  const short = (c - a) / 2
  const width = (k: number) => (k <= 0 || k >= n ? STANCE.stand : STANCE.walk)
  // the heel comes up as the body passes over a planted foot; the very first step starts at once
  const heel = (at: number, reach: number) => HEEL_OFF * reach * ease((b - at - 0.14) / 0.46)
  if (swing <= 0) return { along: a * step, pitch: i === 1 ? HEEL_OFF * short * ease(b / 0.05) : heel(a, short), lift: 0, width: width(a), planted: true }
  if (swing < 1) {
    const k = ease(swing) * 0.6 + swing * 0.4
    const off = HEEL_OFF * short
    const pitch = swing < 0.5 ? off + (0.2 * short) * Math.sin(Math.PI * swing * 2) - off * ease(swing * 2) : STRIKE * short * ease(swing * 2 - 1)
    const lift = 0.105 * short * Math.sin(Math.PI * Math.pow(swing, 0.85)) * (1 - 0.3 * swing)
    // the toes and heel it rolls over change on the way: blended, since the foot is in the air
    return { along: (a + (c - a) * k) * step, pitch, lift, width: width(a) + (width(c) - width(a)) * swing, planted: false }
  }
  // down in front: rolls from the heel on to the flat of the foot
  const down = ease((b - (from + 0.9 * (to - from))) / 0.22)
  return { along: c * step, pitch: STRIKE * short * (1 - down) + heel(c, (place(i + 2) - c) / 2), lift: 0, width: width(c), planted: true }
}

const setDown = (x: number, z: number, heading: number, side: number): Foot => ({
  x: x + Math.cos(heading) * STANCE.stand * side, z: z - Math.sin(heading) * STANCE.stand * side, y: LEG.ankle, yaw: heading + STANCE.out * side, pitch: 0, planted: true,
})

export function moment(plan: ReturnType<typeof schedule>, time: number): Moment {
  const rounds = Math.floor(time / plan.period)
  const t = time - rounds * plan.period
  const s = plan.segments.find((segment) => t < segment.t1) ?? plan.segments[plan.segments.length - 1]
  const base = { x: s.x, z: s.z, walked: s.walked + rounds * plan.walked, walking: 0, phase: 0, turning: 0, act: 'stand' as Action, acting: 0, since: 0 }
  const local = t - s.t0
  if (s.kind === 'walk') {
    const d = covered(local, s.length, s.speed)
    const step = s.length / s.steps
    const [sin, cos] = [Math.sin(s.heading), Math.cos(s.heading)]
    // the two feet lead by turns from one walk to the next
    const leads = Math.round(s.walked * 10) % 2 === 0
    const feet = [1, -1].map((side): Foot => {
      const f = footing(d / step, s.steps, step, side > 0 === leads)
      const r = rolled(f.pitch)
      const along = f.along + r.z
      return { x: s.x + sin * along + cos * f.width * side, z: s.z + cos * along - sin * f.width * side, y: r.y + f.lift, yaw: s.heading + STANCE.out * side, pitch: f.pitch, planted: f.planted }
    }) as [Foot, Foot]
    return { ...base, heading: s.heading, x: s.x + sin * d, z: s.z + cos * d, walked: base.walked + d, walking: ease(Math.min(local, s.t1 - t) / RAMP), phase: d / step, feet }
  }
  if (s.kind === 'turn') {
    const k = clamp(local / (s.t1 - s.t0))
    const by = s.to - s.from
    // small steps on the spot, one foot after the other, each to its share of the turn
    const m = Math.max(1, Math.ceil(Math.abs(by) / 0.95))
    const beat = k * m * 2
    const lead = by > 0 ? 0 : 1
    const feet = [0, 1].map((f): Foot => {
      const mine = f === lead ? 0 : 1
      const j = Math.floor((beat - mine) / 2)
      const u = clamp(((beat - mine) / 2 - j) * 2)
      const done = clamp(j, 0, m) / m
      const next = j < 0 ? 0 : clamp(j + 1, 0, m) / m
      const swing = j < 0 ? 0 : clamp((u - 0.06) / 0.88)
      const at = s.from + by * (done + (next - done) * ease(swing))
      const foot = setDown(s.x, s.z, at, f ? -1 : 1)
      return { ...foot, y: LEG.ankle + 0.055 * Math.sin(Math.PI * swing), pitch: 0.16 * Math.sin(Math.PI * swing), planted: swing <= 0 || swing >= 1 }
    }) as [Foot, Foot]
    return { ...base, heading: s.from + by * ease(k), turning: Math.sin(Math.PI * k), feet }
  }
  return {
    ...base, heading: s.heading, act: s.act, acting: ease(Math.min(local, s.t1 - t) / 0.8), since: local,
    feet: [setDown(s.x, s.z, s.heading, 1), setDown(s.x, s.z, s.heading, -1)],
  }
}

/** How high the hips ride: lowest with both feet down, highest passing over one. */
export const hipHeight = (walking: number, phase: number, turning = 0) =>
  LEG.height - 0.012 - walking * (0.043 - 0.022 * Math.cos(2 * Math.PI * phase)) - turning * 0.012

/** Hip and knee angles (about x) that put the ankle at (dz, dy) from the hip. */
export function reach(dz: number, dy: number) {
  const { thigh: a, shin: b } = LEG
  const length = Math.min(a + b - 1e-4, Math.max(Math.abs(a - b) + 1e-4, Math.hypot(dz, dy)))
  const knee = Math.PI - Math.acos(clamp((a * a + b * b - length * length) / (2 * a * b), -1, 1))
  const hip = Math.atan2(dz, -dy) + Math.acos(clamp((a * a + length * length - b * b) / (2 * a * length), -1, 1))
  return { hip: -hip, knee }
}
