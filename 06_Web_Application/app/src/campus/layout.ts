// Fictional campus plan, used by the 3D scene and the minimap alike. x runs east, z south;
// sizes are scene units, not real dimensions. Each entry is one module, so a Blender GLB can
// later replace its procedural geometry without moving anything.

export type Block = { id: string; x: number; z: number; w: number; d: number; h: number }

export const HSM: Block = { id: 'BLD-HSM', x: 0, z: -1, w: 60, d: 18, h: 11.2 }

/** The doorway on the hall's front wall that the journey and the campus view go in by. */
export const DOOR = { x: 7, width: 11, height: 7.6, z: HSM.z + HSM.d / 2 + 0.36 }
export type ScreenRect = { left: number; top: number; width: number; height: number }

export const warehouses: Block[] = [
  { id: 'BLD-WH-01', x: -26, z: -28, w: 24, d: 13, h: 6 },
  { id: 'BLD-WH-02', x: 4, z: -31, w: 22, d: 12, h: 5.5 },
  { id: 'BLD-SLAB', x: -47, z: -2, w: 16, d: 24, h: 6.5 },
  { id: 'BLD-COIL', x: 45, z: 9, w: 15, d: 18, h: 5.5 },
]

export const coolingTowers = [
  { id: 'CT-01', x: 46, z: -30, r: 7, h: 17 },
  { id: 'CT-02', x: 62, z: -18, r: 6.2, h: 15 },
]

export const chimneys = [
  { id: 'STK-01', x: 27, z: -19, r: 1.4, h: 25 },
  { id: 'STK-02', x: 33, z: -16, r: 1.2, h: 22 },
]

export const tanks = [
  { x: -18, z: -16.5, r: 2.6, h: 5 },
  { x: -11.5, z: -16.5, r: 2.6, h: 5 },
  { x: 17, z: -17, r: 2, h: 4 },
]

/** Straight strips: centre, length along x or z, width. */
export const roads = [
  { x: 3, z: 20, length: 140, width: 6, along: 'x' as const },
  { x: -36, z: -12, length: 74, width: 5, along: 'z' as const },
  { x: 14, z: -41, length: 105, width: 5, along: 'x' as const },
  { x: 58, z: -2, length: 46, width: 5, along: 'z' as const },
]

export const RAIL_Z = [27.5, 32]

export const pipeRuns = [
  { x: -2, z: 14.5, length: 66, along: 'x' as const, y: 3.4 },
  { x: 24, z: -9, length: 20, along: 'z' as const, y: 4.2 },
  { x: -30, z: -16, length: 22, along: 'z' as const, y: 3.2 },
]
