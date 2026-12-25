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
const standMarks = (x: number, surface: number, scale = 1, lift = 0, depth = 1): Mark[] =>
  rolls.map(([y, radius], i) => ({
    kind: train[i].kind,
    x,
    y: y * scale + lift,
    z: 1.63 * depth,
    radius: radius * scale,
    length: radius * 0.95 * scale,
    thickness: 0.055,
    speed: (train[i].turn * surface) / (radius * scale),
  }))

export function layout(): Mark[] {
  // Table rollers carry the strip on their tops, so they turn clockwise.
  const table = Array.from({ length: 60 }, (_, i): Mark => ({
    kind: 'table', x: -15 + i * 0.55, y: PASS_LINE - 0.21, z: 0.86, radius: 0.14, length: 0.24, thickness: 0.045, speed: -4,
  }))
  const rougher = assets.find((a) => a.id === 'HSM-RGH-01')!
  const coiler = assets.find((a) => a.id === 'HSM-COIL-01')!
  return [
    ...table,
    ...standMarks(rougher.x + 0.35, 0.28, 1.15, -0.15, 1.08),
    ...stands.flatMap((s, i) => standMarks(s.x, 0.32 + i * 0.14)),
    // The strip arrives above the coil's centre and wraps over the top: clockwise.
    { kind: 'coil', x: coiler.x, y: 1, z: 0.875, radius: 0.88, length: 1.5, thickness: 0.07, speed: -2.4 },
  ]
}
