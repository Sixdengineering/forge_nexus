import { coilX, coilY, radius } from './coiling.ts'
import { rollerY } from './cooling.ts'
// Where the index marks sit and which way each one turns. Pure data: no three.js or React,
// so the rotation directions can be unit tested.
//
// View from the front (+z): x runs right along the line, y up. The strip travels towards +x.
// A positive speed is anticlockwise. A point at offset (rx, ry) from a roll's centre then moves
// with velocity speed × (−ry, rx).
import { assets, PASS_LINE, stands } from './assets.ts'

export type Mark = {
  kind: 'table' | 'backupLower' | 'workLower' | 'workUpper' | 'backupUpper' | 'coil'
  x: number
  y: number
  z: number
  /** radius of the roll the mark sits on */
  radius: number
  length: number
  thickness: number
  /** signed angular speed, radians per second */
  speed: number
}

/** [centre height, radius], bottom to top, for one four-high stand. */
export const rolls: [number, number][] = [
  [PASS_LINE - 0.82, 0.46],
  [PASS_LINE - 0.19, 0.19],
  [PASS_LINE + 0.29, 0.25],
  [PASS_LINE + 1.02, 0.46],
]

// The upper work roll drives the strip with its underside (anticlockwise), the lower one with its
// top (clockwise). Each backup roll counter-rotates against the work roll it touches.
const train = [
  { kind: 'backupLower', turn: 1 },
  { kind: 'workLower', turn: -1 },
  { kind: 'workUpper', turn: 1 },
  { kind: 'backupUpper', turn: -1 },
] as const

/** `surface` is the rim speed, shared by all four rolls so that contacts do not slip. */
const standMarks = (x: number, surface: number): Mark[] =>
  rolls.map(([y, radius], i) => ({
    kind: train[i].kind,
    x,
    y,
    z: 1.63,
    radius,
    length: radius * 0.95,
    thickness: 0.055,
    speed: (train[i].turn * surface) / radius,
  }))

// The heavy stand has a different roll train from the procedural finishing stands.
export const ROUGH_X = assets.find((a) => a.id === 'HSM-RGH-01')!.x + 0.35
export const outsideRougher = (x: number) => Math.abs(x - ROUGH_X) > 1.04
// Keep the feed table clear of the edger cartridge without changing the roll count.
// Local offsets are relative to the rolling stand, world positions to the line.
export const edgerOffset = -1.84
export const edgerX = ROUGH_X + edgerOffset
export const edgerRadius = 0.25
export const edgerFootWidth = 0.78
export const chockWidth = 0.64
export const tableRadius = 0.14
export const feedSpans = [
  [-15.1, edgerX - 0.42],
  [edgerX + 0.42, ROUGH_X - 1.04],
]
export const tableLegs = Array.from({ length: 13 }, (_, i) => -15 + i * 2.7)
  .filter(x => outsideRougher(x) && Math.abs(x - edgerX) > 0.5)
  .concat(edgerX - 0.55, edgerX + 0.55)
const feedOffsets = [-1.15, -0.85, -0.55, 0.55]
export const tableRollers = Array.from({ length: 60 }, (_, i) => {
  // The four stations between the descaler exit and the stand straddle the edger.
  const x = i >= 8 && i <= 11 ? edgerX + feedOffsets[i - 8] : -15 + i * 0.55
  return { x, y: rollerY(x) }
}).filter(({ x }) => outsideRougher(x))

export const roughSpeed = 0.28
// A short taper joins the slab to the outgoing strip within the roll bite.
// Values are longitudinal offset, bottom and top relative to the pass line.
export const bite = [
  [-0.21, -0.07, 0.17],
  [-0.17, -0.07, 0.11],
  [-0.12, -0.064, 0.064],
  [-0.07, -0.043, 0.043],
  [-0.035, -0.035, 0.035],
  [0, -0.035, 0.035],
] as const
const work = 0.21
const backup = 0.35
const offset = work + 0.035
export const roughRolls: Mark[] = train.map(({ kind, turn }, i) => {
  const outer = i === 0 || i === 3
  const radius = outer ? backup : work
  return {
    kind, radius, x: ROUGH_X,
    y: PASS_LINE + (i < 2 ? -1 : 1) * (offset + (outer ? work + backup : 0)),
    z: 1.854, length: radius * 0.52, thickness: 0.022, speed: turn * roughSpeed / radius,
  }
})

export function layout(): Mark[] {
  // Table rollers carry the strip on their tops, so they turn clockwise.
  const table = tableRollers.map(({ x, y }): Mark => ({
    kind: 'table', x, y, z: 0.86, radius: tableRadius, length: 0.24, thickness: 0.045, speed: -4,
  }))
  return [
    ...table,
    ...roughRolls,
    ...stands.flatMap((s, i) => standMarks(s.x, 0.32 + i * 0.14)),
    // The strip arrives above the coil's centre and wraps over the top: clockwise.
    { kind: 'coil', x: coilX, y: coilY, z: 0.764, radius, length: 1.04, thickness: 0.018, speed: -Math.PI * 215 / 300 },
  ]
}
