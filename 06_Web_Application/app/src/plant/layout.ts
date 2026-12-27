// The one layout of the line view's plant. 1 world unit = 1 metre; x runs down the line,
// y is up and +z is the operator side. Fictional demonstration dimensions, not engineering data.
// Pure data: no three.js or React, so it can be unit tested.
import type { EquipmentId } from '../sim/config.ts'

export const PASS_LINE = 2.6
export const STRIP_WIDTH = 1.9

export const HALL = { from: -300, to: 300, back: -30, front: 42, eave: 26, ridge: 31.5, bay: 15, railY: 19.4 }

/** Production allocation along x. Contiguous, 600 m in all. */
export const SECTIONS = [
  { name: 'Slab receiving and storage', from: -300, to: -240 },
  { name: 'Reheating furnace', from: -240, to: -185 },
  { name: 'Descaling', from: -185, to: -165 },
  { name: 'Roughing and transfer tables', from: -165, to: -65 },
  { name: 'Intermediate transfer', from: -65, to: -5 },
  { name: 'Finishing mill', from: -5, to: 55 },
  { name: 'Laminar cooling', from: 55, to: 175 },
  { name: 'Downcoiling', from: 175, to: 225 },
  { name: 'Coil storage and dispatch', from: 225, to: 300 },
] as const

/** Centre, footprint and height of each selectable item. */
export type Place = { x: number; z: number; length: number; width: number; height: number }
const at = (x: number, length: number, width: number, height: number, z = 0): Place => ({ x, z, length, width, height })

export const STAND_X = [7, 16, 25, 34, 43]
export const STAND_PITCH = 9

export const PLACES: Record<EquipmentId, Place> = {
  'HSM-FUR-01': at(-212.5, 44, 16, 11),
  'HSM-DSC-01': at(-175, 11, 10, 6.6),
  'HSM-RGH-01': at(-115, 14, 14, 16),
  'HSM-FM-01': at(25, 44, 12, 13.4),
  'HSM-COL-01': at(115, 108, 7, 7.6),
  'HSM-COIL-01': at(198, 22, 11, 6.4),
  'HSM-FM-F1': at(STAND_X[0], 6, 9, 13.4),
  'HSM-FM-F2': at(STAND_X[1], 6, 9, 13.4),
  'HSM-FM-F3': at(STAND_X[2], 6, 9, 13.4),
  'HSM-FM-F4': at(STAND_X[3], 6, 9, 13.4),
  'HSM-FM-F5': at(STAND_X[4], 6, 9, 13.4),
}

/** How the F4 model (authored in its own units) stands in the plant. z is scaled less, so roll
 * barrels keep a believable length; circular sections face z and stay circular. */
export const STAND_MODEL = { scale: 2.8, scaleZ: 2.1, lift: -0.9 }

/** Upper backup bearing cap of F4, from the model manifest's bearing face. */
export const bearingAnchor = (face: readonly number[]) => ({
  x: STAND_X[3] + face[0] * STAND_MODEL.scale,
  y: face[1] * STAND_MODEL.scale + STAND_MODEL.lift,
  z: face[2] * STAND_MODEL.scaleZ,
})

/** Roller table runs [from, to], upstream to downstream. Machines bridge the gaps. */
export const TABLE_RUNS: [number, number][] = [
  [-300, -236],
  [-189.5, -126.6],
  [-121.4, -119],
  [-111, 3.6],
  [46.4, 184.5],
]

/** Centre of the first downcoiler's mandrel, and the size of a finished coil (see tracking.ts). */
export const COILER = { x: 194.5, radius: 1.07, y: 1.43 }

/** Footprints a visitor on foot cannot enter: [x0, x1, z0, z1]. */
export type Box = [number, number, number, number]
export const OBSTACLES: Box[] = [
  [-300, -262, -3.4, 3.4], // charging table
  [-262, -186, -10, 9.5], // its last bay and the furnace
  [-182, -168, -9, 7],
  [-129, -105, -18, 8.5], // edger and rougher with drives
  // the finishing stands as one: the gaps between them lead straight to the hot strip
  [STAND_X[0] - 3.3, STAND_X[4] + 3.3, -17, 6.2],
  [184, 212, -10, 8],
  // coil conveyor from the downcoilers out through the east wall
  [192, 300, 7, 10],
  // the line itself, table guard included
  [-189.5, 186, -3.4, 3.4],
]

/** Eye height, and metres a second at a walk and hurrying. */
export const WALK = { eye: 1.7, speed: 4, run: 8.5, pitch: [-1.25, 1.35], bounds: [HALL.from + 3, HALL.to - 3, HALL.back + 2, HALL.front - 2] as Box }

export const walkable = (x: number, z: number) =>
  x >= WALK.bounds[0] && x <= WALK.bounds[1] && z >= WALK.bounds[2] && z <= WALK.bounds[3] &&
  !OBSTACLES.some(([x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1)

/** One step of a walk: blocked axes are dropped, so the visitor slides along a machine. */
export function step(x: number, z: number, dx: number, dz: number): [number, number] {
  if (walkable(x + dx, z + dz)) return [x + dx, z + dz]
  if (walkable(x + dx, z)) return [x + dx, z]
  if (walkable(x, z + dz)) return [x, z + dz]
  return [x, z]
}

/** Camera limits inside the building. */
export const clampInside = (p: { x: number; y: number; z: number }) => {
  p.x = Math.min(HALL.to - 4, Math.max(HALL.from + 4, p.x))
  p.y = Math.min(HALL.eave - 1, Math.max(1.2, p.y))
  p.z = Math.min(HALL.front - 1.5, Math.max(HALL.back + 2, p.z))
  return p
}
