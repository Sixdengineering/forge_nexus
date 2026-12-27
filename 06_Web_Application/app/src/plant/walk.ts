// Walking: where a visitor's feet may go. The floor is a grid of what stands on it, worked out
// from the drawn plant itself so that nothing visible can be walked through; stairs and raised
// floors are listed by hand (paths.ts). No three.js here, so it can be unit tested.
import { HALL, WALK, walkable } from './layout.ts'
import { DECKS } from './paths.ts'

/** A raised floor, or a stair when `along` is set: its height runs between the ends of `run`. */
export type Deck = { x: [number, number]; z: [number, number]; y: [number, number]; along?: 'x' | 'z'; run?: [number, number] }

const CELL = 0.25
const W = Math.round((HALL.to - HALL.from) / CELL)
const D = Math.round((HALL.front - HALL.back) / CELL)
/** Between a kerb that can be stepped over and headroom. */
export const BAND = { low: 0.32, high: 1.85 }
const STEP_UP = 0.5

/** What stands in the way at floor level, already widened by the visitor's own size. */
export const solid = {
  cells: new Uint8Array(W * D),
  /** set once the whole plant has been taken in */
  ready: false,
  mark(x: number, z: number) {
    const i = Math.floor((x - HALL.from) / CELL)
    const j = Math.floor((z - HALL.back) / CELL)
    for (let b = Math.max(0, j - 1); b <= Math.min(D - 1, j + 1); b++) for (let a = Math.max(0, i - 1); a <= Math.min(W - 1, i + 1); a++) this.cells[b * W + a] = 1
  },
  /** Takes in one triangle, cut into pieces no bigger than a cell. */
  triangle(ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, depth = 0) {
    if (Math.min(ay, by, cy) > BAND.high || Math.max(ay, by, cy) < BAND.low) return
    const ab = (ax - bx) ** 2 + (ay - by) ** 2 + (az - bz) ** 2
    const bc = (bx - cx) ** 2 + (by - cy) ** 2 + (bz - cz) ** 2
    const ca = (cx - ax) ** 2 + (cy - ay) ** 2 + (cz - az) ** 2
    const most = Math.max(ab, bc, ca)
    if (most < 0.12 || depth > 26) return this.mark((ax + bx + cx) / 3, (az + bz + cz) / 3)
    // halve the longest side
    if (ab === most) {
      const [x, y, z] = [(ax + bx) / 2, (ay + by) / 2, (az + bz) / 2]
      this.triangle(ax, ay, az, x, y, z, cx, cy, cz, depth + 1)
      this.triangle(x, y, z, bx, by, bz, cx, cy, cz, depth + 1)
    } else if (bc === most) {
      const [x, y, z] = [(bx + cx) / 2, (by + cy) / 2, (bz + cz) / 2]
      this.triangle(ax, ay, az, bx, by, bz, x, y, z, depth + 1)
      this.triangle(ax, ay, az, x, y, z, cx, cy, cz, depth + 1)
    } else {
      const [x, y, z] = [(ax + cx) / 2, (ay + cy) / 2, (az + cz) / 2]
      this.triangle(ax, ay, az, bx, by, bz, x, y, z, depth + 1)
      this.triangle(x, y, z, bx, by, bz, cx, cy, cz, depth + 1)
    }
  },
}

/** Is the hall's own floor free here? */
export const clear = (x: number, z: number) =>
  walkable(x, z) && !solid.cells[Math.floor((z - HALL.back) / CELL) * W + Math.floor((x - HALL.from) / CELL)]

export function deckHeight(deck: Deck, x: number, z: number): number | null {
  if (x < deck.x[0] || x > deck.x[1] || z < deck.z[0] || z > deck.z[1]) return null
  if (!deck.along || !deck.run) return deck.y[0]
  const t = Math.min(1, Math.max(0, ((deck.along === 'x' ? x : z) - deck.run[0]) / (deck.run[1] - deck.run[0])))
  return deck.y[0] + (deck.y[1] - deck.y[0]) * t
}

/** Height of the floor someone standing at height y finds at a place, or null if they cannot go there. */
export function floorAt(x: number, z: number, y: number): number | null {
  let found: number | null = null
  for (const deck of DECKS) {
    const h = deckHeight(deck, x, z)
    if (h !== null && Math.abs(h - y) <= STEP_UP && (found === null || h > found)) found = h
  }
  if (found === null && y <= STEP_UP && clear(x, z)) return 0
  return found
}

export type Person = { x: number; z: number; y: number }
const ROOM = 0.7
/** People are walked round, not through; whoever is already close may always step away. */
const crowded = (x: number, z: number, fromX: number, fromZ: number, y: number, people: Person[]) =>
  people.some((p) => Math.abs(p.y - y) < 1.5 && Math.hypot(x - p.x, z - p.z) < ROOM && Math.hypot(x - p.x, z - p.z) < Math.hypot(fromX - p.x, fromZ - p.z))

/** A step to the side, if within an arm's length there is a way on past what is ahead. Along a
 * plain wall there is none, so nobody drifts there. */
function aside(feet: Feet, sx: number, sz: number, go: (sx: number, sz: number) => boolean) {
  const l = Math.hypot(sx, sz)
  const [fx, fz] = [sx / l, sz / l]
  for (const d of [0.25, 0.5, 0.75]) for (const side of [1, -1]) {
    const [x, z] = [feet.x - fz * side * d, feet.z + fx * side * d]
    const y = floorAt(x, z, feet.y)
    if (y === null || floorAt(x + fx * 0.5, z + fz * 0.5, y) === null) continue
    if (go(-fz * side * l * 0.75, fx * side * l * 0.75)) return true
  }
  return false
}

export type Feet = { x: number; z: number; y: number }
/** Moves the feet by a stretch of ground in short steps, sliding along whatever is in the way.
 * Returns which directions were stopped. */
export function stride(feet: Feet, dx: number, dz: number, people: Person[] = []) {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.1))
  const stopped = { x: false, z: false }
  const go = (sx: number, sz: number) => {
    const [x, z] = [feet.x + sx, feet.z + sz]
    const y = floorAt(x, z, feet.y)
    if (y === null || crowded(x, z, feet.x, feet.z, feet.y, people)) return false
    Object.assign(feet, { x, z, y })
    return true
  }
  for (let i = 0; i < n; i++) {
    const [sx, sz] = [dx / n, dz / n]
    if (go(sx, sz)) continue
    // along a wall first; then round a post, or a person, that is met head on
    const alongX = !!sx && go(sx, 0)
    const alongZ = !alongX && !!sz && go(0, sz)
    if (!alongX && !alongZ && aside(feet, sx, sz, go)) continue
    if (!alongX) stopped.x = true
    if (!alongZ) stopped.z = true
    if (!alongX && !alongZ) break
  }
  return stopped
}

/** Walking speed after `dt` seconds: picks up and brakes smoothly, the same on every machine. */
export function pace(velocity: [number, number], ahead: number, side: number, yaw: number, fast: boolean, dt: number, smooth = true): [number, number] {
  const l = Math.hypot(ahead, side)
  const top = l ? (fast ? WALK.run : WALK.speed) / l : 0
  const [wx, wz] = [(-Math.sin(yaw) * ahead + Math.cos(yaw) * side) * top, (-Math.cos(yaw) * ahead - Math.sin(yaw) * side) * top]
  const k = smooth ? 1 - Math.exp(-dt * (l ? 12 : 16)) : 1
  const next: [number, number] = [velocity[0] + (wx - velocity[0]) * k, velocity[1] + (wz - velocity[1]) * k]
  return !l && Math.hypot(...next) < 0.03 ? [0, 0] : next
}
