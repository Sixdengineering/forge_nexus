// The painted walkways of the hall: wide green paths that bend round the cabins and lead to the
// entrance, the stairs and the operators' places. Pure data, shared by the floor that is drawn,
// the workers' rounds and the unit tests. Metres, on the plan of layout.ts.
import { ENTRANCE } from '../world/site.ts'
import type { Deck } from './walk.ts'

export type Path = { width: number; points: [number, number][] }

/** Middle of the long way beside the line. */
export const MAIN = 21.4
export const CABINS = [{ x: -6, z: 25 }, { x: -93, z: 22 }, { x: 128, z: 22 }]

/** The bridge over the transfer table, the one way across to the drive side. */
export const CROSSING = { x: -38, y: 5.4, half: 5, foot: 13.4, width: 1.4 }

const round = (x: number): [number, number][] => [[x - 13, MAIN], [x - 8.5, 17], [x + 8.5, 17], [x + 13, MAIN]]

export const PATHS: Path[] = [
  // the long way, passing in front of the two cabins that stand on its line
  { width: 3, points: [[-240, MAIN], ...round(-93), ...round(128), [292, MAIN]] },
  // in from the entrance
  { width: 4.2, points: [[ENTRANCE.x, 41.6], [ENTRANCE.x, MAIN]] },
  // to the guarded observation point before F4
  { width: 2.2, points: [[34, MAIN], [34, 14]] },
  // to the gallery stairs, between the stock and the pump sets
  { width: 2.2, points: [[43.6, MAIN], [43.6, 33.6], [45.4, 35.4], [46.6, 35.4]] },
  { width: 2.2, points: [[-45, MAIN], [-45, 33.6], [-43.2, 35.4], [-42.2, 35.4]] },
  // to the stairs of the three cabins
  { width: 2.2, points: [[-14.4, MAIN], [-14.4, 33], [-12, 35.4], [-1.5, 35.4], [-1.5, 34.4]] },
  { width: 2.2, points: [[-79, MAIN], [-79, 30], [-81.4, 32.4], [-88.5, 32.4], [-88.5, 31.4]] },
  { width: 2.2, points: [[142, MAIN], [142, 30], [139.6, 32.4], [132.5, 32.4], [132.5, 31.4]] },
  // to the crossing and to the downcoiler's observation point
  { width: 2.2, points: [[CROSSING.x, MAIN], [CROSSING.x, CROSSING.foot + 0.4]] },
  { width: 2.2, points: [[187, MAIN], [187, 14.6]] },
]

/** Distance from a point to the middle of the nearest path, less half its width: below 0 is on it. */
export function offPath(x: number, z: number) {
  let least = Infinity
  for (const { width, points } of PATHS) for (let i = 1; i < points.length; i++) {
    const [[ax, az], [bx, bz]] = [points[i - 1], points[i]]
    const [dx, dz] = [bx - ax, bz - az]
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)))
    least = Math.min(least, Math.hypot(x - ax - dx * t, z - az - dz * t) - width / 2)
  }
  return least
}

/** Raised floors a visitor can reach, and the stairs up to them. Limits are for the middle of the
 * body, so they already stand clear of the handrails. */
const LEAD = 0.9
export const DECKS: Deck[] = [
  // crossing: up, over, down
  { x: [CROSSING.x - 0.3, CROSSING.x + 0.3], z: [CROSSING.half - 0.2, CROSSING.foot + LEAD], y: [CROSSING.y, 0], along: 'z', run: [CROSSING.half, CROSSING.foot] },
  { x: [CROSSING.x - 0.3, CROSSING.x + 0.3], z: [-CROSSING.half - 0.1, CROSSING.half + 0.1], y: [CROSSING.y, CROSSING.y] },
  { x: [CROSSING.x - 0.3, CROSSING.x + 0.3], z: [-CROSSING.foot - LEAD, -CROSSING.half + 0.2], y: [0, CROSSING.y], along: 'z', run: [-CROSSING.foot, -CROSSING.half] },
  // stairs and landings between the first finishing stands
  ...[11.5, 20.5].flatMap((x): Deck[] => [
    { x: [x - 0.28, x + 0.28], z: [5, 12.2 + LEAD], y: [5.2, 0], along: 'z', run: [5.2, 12.2] },
    { x: [x - 0.75, x + 0.75], z: [3.7, 5.25], y: [5.2, 5.2] },
  ]),
  // the walkway along the cooling table
  { x: [55 - LEAD, 63.2], z: [3.42, 3.66], y: [0, 6.9], along: 'x', run: [55, 63] },
  { x: [62.9, 166.4], z: [3.3, 3.7], y: [6.9, 6.9] },
  // the service gallery along the front wall
  ...[-42, 46].flatMap((x): Deck[] => [
    { x: [x - LEAD, x + 10.2], z: [35.15, 35.65], y: [0, 6.45], along: 'x', run: [x, x + 10] },
    { x: [x + 10, x + 11.6], z: [35.1, 38.2], y: [6.45, 6.45] },
  ]),
  { x: [-79.4, 87.4], z: [38.1, 39.9], y: [6.45, 6.45] },
  // the cabins' landings
  ...CABINS.flatMap(({ x, z }): Deck[] => [
    { x: [x + 4.25, x + 4.75], z: [z + 2, z + 9 + LEAD], y: [4.2, 0], along: 'z', run: [z + 2.2, z + 9] },
    { x: [x + 4.15, x + 4.85], z: [z - 1.8, z + 2.3], y: [4.2, 4.2] },
  ]),
]
