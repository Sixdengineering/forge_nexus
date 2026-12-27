// What stands in each 15 m bay of the hall's long walls. The inner and the outer face of the
// wall are built from this one list, so a window or a door is in the same place on both.
import { random } from './noise.ts'
import { HALL } from './layout.ts'

export type Bay = { x: number; glazed: boolean; dim: boolean; door: 'roller' | 'cabinets' | null; bracing: boolean }
/** Glass starts above tall sheeting: high window strips, at the same height on both faces of the wall. */
export const SILL = 14.7
export const CHUNK = 60
export const chunks = Array.from({ length: (HALL.to - HALL.from) / CHUNK }, (_, i): [number, number] => [HALL.from + i * CHUNK, HALL.from + (i + 1) * CHUNK])

export function bays(a: number, b: number, seed: number): Bay[] {
  const next = random(seed)
  return Array.from({ length: Math.round((b - a) / HALL.bay) }, (_, i) => {
    const x = a + i * HALL.bay
    const glazed = next() > 0.12
    const dim = glazed && next() < 0.3
    const door = next()
    return { x, glazed, dim, door: door < 0.22 ? 'roller' : door < 0.5 ? 'cabinets' : null, bracing: Math.round((x - HALL.from) / HALL.bay) % 4 === 0 }
  })
}
export const backBays = chunks.flatMap(([a, b], i) => bays(a, b, 100 + i))
export const frontBays = chunks.flatMap(([a, b], i) => bays(a, b, 200 + i))
