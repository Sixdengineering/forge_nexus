// Where the freight train and the road vehicles go, out of doors only. Pure data and arithmetic,
// unit tested: the train runs from tunnel to tunnel, the road vehicles round closed circuits on
// the works' own roads, so nothing ever turns round or appears in view.
import { TRACKS } from './site.ts'

export const RAIL = { z: 281, tunnel: 2150, speed: 7.5, wagons: 17, pitch: 14.6, lead: 19, /** where its front is at the start */ start: -170 }
export const TRAIN_LENGTH = RAIL.lead + RAIL.wagons * RAIL.pitch
const RUN = RAIL.tunnel * 2 + TRAIN_LENGTH + 260
/** Place of the front of the train; past the tunnel mouth it is out of sight. */
export const trainAt = (time: number) => (((RAIL.start + RAIL.tunnel + time * RAIL.speed) % RUN) + RUN) % RUN - RAIL.tunnel
export const railUsed = TRACKS.some((t) => t.z === RAIL.z)

/** A rectangle of roads driven round with rounded corners. `way` 1 goes east along the front road. */
export type Circuit = { x0: number; x1: number; z0: number; z1: number; r: number; way: 1 | -1 }
// each keeps to the right: the outer lane eastwards along the front, the inner one westwards
export const CIRCUITS: Circuit[] = [
  { x0: -744.2, x1: 602, z0: -134.2, z1: 84.4, r: 9, way: 1 },
  { x0: -739.8, x1: 598, z0: -129.8, z1: 79.6, r: 7, way: -1 },
]
export const DRIVERS = [
  { circuit: 0, at: 0.262, speed: 8 }, { circuit: 0, at: 0.62, speed: 8 }, { circuit: 0, at: 0.9, speed: 8 },
  { circuit: 1, at: 0.2, speed: 7.4 }, { circuit: 1, at: 0.71, speed: 7.4 },
]

export const circuitLength = (c: Circuit) => 2 * (c.x1 - c.x0 + (c.z1 - c.z0) - 4 * c.r) + 2 * Math.PI * c.r
/** Position and heading (radians, 0 looking along +x) after `d` metres. */
export function onCircuit(c: Circuit, d: number) {
  const all = circuitLength(c)
  let s = ((d % all) + all) % all
  if (c.way < 0) s = all - s
  const [w, h, q] = [c.x1 - c.x0 - 2 * c.r, c.z1 - c.z0 - 2 * c.r, (Math.PI / 2) * c.r]
  const turned = c.way < 0 ? Math.PI : 0
  // along the front eastwards, north on the east side, back westwards, south on the west side
  const legs: [number, number, number, number, number][] = [
    [c.x0 + c.r, c.z1, 1, 0, w], [c.x1, c.z1 - c.r, 0, -1, h], [c.x1 - c.r, c.z0, -1, 0, w], [c.x0, c.z0 + c.r, 0, 1, h],
  ]
  for (const [x, z, dx, dz, length] of legs) {
    const heading = Math.atan2(-dz, dx)
    if (s <= length) return { x: x + dx * s, z: z + dz * s, heading: heading + turned }
    s -= length
    if (s <= q) {
      const a = s / c.r
      // a left-hand bend
      const [ex, ez] = [x + dx * length, z + dz * length]
      return { x: ex + dx * Math.sin(a) * c.r + dz * (1 - Math.cos(a)) * c.r, z: ez + dz * Math.sin(a) * c.r - dx * (1 - Math.cos(a)) * c.r, heading: heading + a + turned }
    }
    s -= q
  }
  return { x: c.x0 + c.r, z: c.z1, heading: turned }
}
