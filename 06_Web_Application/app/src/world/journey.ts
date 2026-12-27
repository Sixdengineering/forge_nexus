// The guided route: one camera path in metres from the aerial view of the whole works, down
// beside the conveyor, through the open door of the mill and up to the view the visitor takes
// over. Everything is a function of the scroll position, so scrolling back reverses it exactly.
// Pure data and arithmetic: no three.js, so the page can use it without loading the 3D library.

/** 0 before `from`, 1 after `to`, eased in between. */
export const ramp = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)))
  return t * t * (3 - 2 * t)
}

/** Scroll fractions where the four chapters rest: steelworks, approach, campus, mill reveal. */
export const CHAPTER_AT = [0, 0.236, 0.536, 1]
/** Where the camera passes the plane of the front wall. */
export const THRESHOLD = 0.745
/** Until the interior is ready the camera waits here, outside the closed door. */
export const HOLD = 0.6

export type V = [number, number, number]
export type Shot = { position: V; target: V; fov: number }
/** scroll, position, point looked at, vertical field of view (landscape, portrait), pace here */
type Key = { s: number; p: V; at: V; fov: [number, number]; pace?: number }

const KEYS: Key[] = [
  { s: 0, p: [648, 286, 612], at: [-150, 30, -232], fov: [40, 54], pace: 0.25 },
  { s: 0.236, p: [428, 69, 343], at: [112, 14, 22], fov: [42, 56], pace: 0.45 },
  { s: 0.4, p: [286, 25, 207], at: [108, 9, 36], fov: [42, 58] },
  { s: 0.536, p: [181, 8.2, 117], at: [107, 7.2, 34], fov: [42, 60], pace: 0.4 },
  { s: 0.66, p: [131, 6, 70], at: [83, 6.6, 12], fov: [43, 61] },
  { s: THRESHOLD, p: [115.2, 5.7, 42], at: [64, 6.8, 2], fov: [43, 61] },
  { s: 0.83, p: [105.5, 7.6, 30], at: [40, 6.8, -2], fov: [43, 61] },
  { s: 0.92, p: [92, 12.2, 29.6], at: [18, 6.6, -1.4], fov: [43, 60] },
]

/** The slow reveal when the page opens: how far back and up the camera starts from the first view.
 * It settles by itself in REVEAL seconds, and sooner if the visitor sets off. */
export const REVEAL = 9
export const revealOffset = (seconds: number, s: number): V => {
  const left = (1 - ramp(0, REVEAL, seconds)) * (1 - ramp(0, 0.13, s))
  return [150 * left, 74 * left, 128 * left]
}

const minus = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const length = (a: V) => Math.hypot(a[0], a[1], a[2])

/** Seven numbers per key: position, unit direction of view, and the log of the viewing distance. */
const pack = (p: V, at: V, fov: number) => {
  const way = minus(at, p)
  const l = length(way)
  return [...p, way[0] / l, way[1] / l, way[2] / l, Math.log(l), fov]
}

/** The pose at a scroll position. `end` is the view the visitor takes control from: reached
 * exactly at 1, so the hand-over moves nothing. */
export function journeyPose(s: number, aspect: number, end: Shot): Shot {
  if (s >= 1) return end
  // portrait uses the wider lens; shapes in between blend
  const tall = 1 - ramp(0.8, 1.35, aspect)
  const knots = [...KEYS.map((k) => k.s), 1]
  const rows = [...KEYS.map((k) => pack(k.p, k.at, k.fov[0] + (k.fov[1] - k.fov[0]) * tall)), pack(end.position, end.target, end.fov)]
  const paces = [...KEYS.map((k) => k.pace ?? 1), 0.12]
  const v = Math.max(0, s)
  let i = 0
  while (i < knots.length - 2 && v > knots[i + 1]) i++
  const h = knots[i + 1] - knots[i]
  const t = (v - knots[i]) / h
  // cubic Hermite with central-difference slopes: position and velocity are continuous
  const slope = (k: number, c: number) => {
    const [a, b] = [Math.max(0, k - 1), Math.min(rows.length - 1, k + 1)]
    return ((rows[b][c] - rows[a][c]) / (knots[b] - knots[a])) * paces[k]
  }
  const [t2, t3] = [t * t, t * t * t]
  const out = rows[i].map((from, c) =>
    (2 * t3 - 3 * t2 + 1) * from + (t3 - 2 * t2 + t) * h * slope(i, c) + (3 * t2 - 2 * t3) * rows[i + 1][c] + (t3 - t2) * h * slope(i + 1, c))
  const way: V = [out[3], out[4], out[5]]
  const l = length(way) || 1
  const reach = Math.exp(out[6])
  const position: V = [out[0], out[1], out[2]]
  return { position, target: [position[0] + (way[0] / l) * reach, position[1] + (way[1] / l) * reach, position[2] + (way[2] / l) * reach], fov: out[7] }
}

/** How far the entrance doors stand open: parted on the approach, wide before anyone arrives. */
export const doorAt = (s: number) => ramp(0.3, 0.5, s)

/** What the page shows at a scroll position. */
export const timeline = (s: number) => ({
  heat: 1 - ramp(0.05, 0.16, s),
  site: ramp(0.17, 0.225, s) * (1 - ramp(0.29, 0.38, s)),
  mill: ramp(0.46, 0.52, s) * (1 - ramp(0.585, 0.65, s)),
  line: ramp(0.93, 0.985, s),
  chapter: s < 0.14 ? 0 : s < 0.41 ? 1 : s < 0.68 ? 2 : 3,
  door: doorAt(s),
})
