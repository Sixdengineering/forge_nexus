// What the parts of the world tell each other inside the render loop.
import type { DirectionalLight, PointLight, Texture, Vector3 } from 'three'
import { HALL } from '../plant/layout.ts'
import { ENTRANCE } from './site.ts'
import { createSight } from './sight.ts'

export const world = {
  /** 1 when the eye has adapted to the hall, 0 out of doors */
  inside: 0,
  /** the entrance doors: 0 shut, 1 open */
  doors: 0,
  /** roof, front wall and cranes are taken off */
  cut: false,
  sun: null as DirectionalLight | null,
  skyLight: null as Texture | null,
  far: null as DirectionalLight | null,
  bearing: null as PointLight | null,
  /** the shadow maps to redraw before the next frame */
  stale: { near: true, far: true },
  /** something that casts a shadow is moving near the view */
  moving: false,
  exposure: 1,
  /** how much water is on the cooling table, for the vapour above it */
  vapour: 0,
  /** close-up softening: centre in the world, strength, clear radius and whether F4 stays bright */
  focus: { point: null as Vector3 | null, level: 0, strength: 0, radius: 0.3 },
  sight: createSight(),
  /** people on the mill's floors, for a visitor on foot */
  people: null as (() => { x: number; z: number; y: number }[]) | null,
  /** seconds of the works' own machinery out of doors, held while the simulation is paused */
  time: 0,
  /** seconds of weather, birds and traffic: runs on whatever the page or the simulation does */
  air: 0,
}

/** Is a point under the hall's roof? */
export const underRoof = (p: { x: number; y: number; z: number }, margin = 0) =>
  p.x > HALL.from - margin && p.x < HALL.to + margin && p.z > HALL.back - margin && p.z < HALL.front + margin && p.y < HALL.ridge + margin

/** How far eyes here have adapted to the hall: whole inside, blending across the doorway. */
export function adaptation(p: { x: number; y: number; z: number }) {
  const smooth = (a: number, b: number, v: number) => {
    const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
    return t * t * (3 - 2 * t)
  }
  const near = 1 - smooth(7, 18, Math.abs(p.x - ENTRANCE.x))
  const out = p.z - ENTRANCE.z
  if (underRoof(p)) return 1 - near * 0.5 * smooth(-12, 0, out)
  return p.y < ENTRANCE.height + 4 ? near * 0.5 * (1 - smooth(0, 14, out)) : 0
}
