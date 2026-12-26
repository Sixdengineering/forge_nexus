// Small isometric line drawings of the six process sections, for the bottom navigation.
// Built from boxes and drums in one shared projection, painted back to front so hidden lines
// disappear. Original drawings; illustrative shapes, not engineering views.
import type { ReactNode } from 'react'
import type { AssetId } from '../mill/assets.ts'

type P = [number, number]
// x runs along the line, y is up, z comes towards the viewer
const iso = (x: number, y: number, z: number): P => [(x - z) * 0.866, (x + z) * 0.5 - y]
const poly = (points: P[]) => `M${points.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join('L')}Z`

type Shape = { d: string; tone?: 'face' | 'side' | 'hot' | 'line' }

/** The three visible faces of a box given its lower back-left corner and size. */
function box(x: number, y: number, z: number, w: number, h: number, d: number): Shape[] {
  const [X, Y, Z] = [x + w, y + h, z + d]
  return [
    { d: poly([iso(x, Y, z), iso(X, Y, z), iso(X, Y, Z), iso(x, Y, Z)]) },
    { d: poly([iso(x, y, Z), iso(X, y, Z), iso(X, Y, Z), iso(x, Y, Z)]) },
    { d: poly([iso(X, y, z), iso(X, y, Z), iso(X, Y, Z), iso(X, Y, z)]), tone: 'side' },
  ]
}

function hull(points: P[]): P[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const cross = (o: P, a: P, b: P) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const half = (list: P[]) => {
    const out: P[] = []
    for (const p of list) {
      while (out.length > 1 && cross(out[out.length - 2], out[out.length - 1], p) <= 0) out.pop()
      out.push(p)
    }
    out.pop()
    return out
  }
  return [...half(sorted), ...half([...sorted].reverse())]
}

/** A drum lying across the line (axis z): outline plus the near end and, optionally, winding rings. */
function drum(x: number, y: number, z: number, r: number, length: number, rings: number[] = []): Shape[] {
  const circle = (depth: number, radius: number) =>
    Array.from({ length: 20 }, (_, i) => {
      const a = (i / 20) * Math.PI * 2
      return iso(x + Math.cos(a) * radius, y + Math.sin(a) * radius, depth)
    })
  return [
    { d: poly(hull([...circle(z, r), ...circle(z + length, r)])), tone: 'side' },
    { d: poly(circle(z + length, r)) },
    ...rings.map((k): Shape => ({ d: poly(circle(z + length, r * k)), tone: 'line' })),
  ]
}

const line = (a: [number, number, number], b: [number, number, number]): Shape => ({ d: `M${iso(...a).join(' ')}L${iso(...b).join(' ')}`, tone: 'line' })

function furnace(): Shape[] {
  return [
    ...box(0, 0, 0, 7, 0.4, 3.2),
    ...box(0.3, 0.4, 0.3, 6.4, 2.4, 2.6),
    { d: poly([iso(1, 0.9, 2.9), iso(5.6, 0.9, 2.9), iso(5.6, 1.8, 2.9), iso(1, 1.8, 2.9)]), tone: 'hot' },
    ...[1.2, 3, 4.8].flatMap((x) => box(x, 2.8, 1.2, 0.7, 0.7, 0.7)),
    ...box(1, 3.5, 1.45, 4.8, 0.2, 0.2),
  ]
}

function descaler(): Shape[] {
  return [
    ...box(0, 0, 0, 6, 0.8, 3),
    ...box(1.2, 0.8, 0.1, 0.4, 1.9, 0.4),
    ...box(4.4, 0.8, 0.1, 0.4, 1.9, 0.4),
    ...box(1.2, 2.7, 0, 3.6, 0.8, 3),
    ...[1.8, 2.5, 3.2, 3.9].flatMap((x) => [line([x, 2.7, 2.6], [x - 0.35, 1, 2.6]), line([x, 2.7, 2.6], [x + 0.35, 1, 2.6])]),
    ...box(1.2, 0.8, 2.5, 0.4, 1.9, 0.4),
    ...box(4.4, 0.8, 2.5, 0.4, 1.9, 0.4),
  ]
}

function rougher(): Shape[] {
  return [
    ...box(0, 0, 0, 3.4, 0.4, 3.4),
    ...box(0.5, 0.4, 0.3, 2.4, 4.2, 0.6),
    ...drum(1.7, 1.75, 0.9, 0.75, 1.7),
    ...drum(1.7, 3.3, 0.9, 0.75, 1.7),
    ...box(0.5, 0.4, 2.6, 0.5, 4.2, 0.5),
    ...box(2.4, 0.4, 2.6, 0.5, 4.2, 0.5),
    ...box(0.5, 4.6, 0.3, 2.4, 0.5, 2.8),
  ]
}

function finishing(): Shape[] {
  const stand = (x: number): Shape[] => [
    ...box(x, 0.4, 0.2, 1.1, 3.6, 0.45),
    ...drum(x + 0.55, 1.6, 0.65, 0.4, 1.5),
    ...drum(x + 0.55, 2.6, 0.65, 0.4, 1.5),
    ...box(x, 0.4, 2.2, 0.22, 3.6, 0.35),
    ...box(x + 0.88, 0.4, 2.2, 0.22, 3.6, 0.35),
    ...box(x, 4, 0.2, 1.1, 0.4, 2.35),
  ]
  return [...box(-0.2, 0, 0, 7.6, 0.4, 2.8), ...[0, 2, 4, 6].flatMap(stand)]
}

function cooling(): Shape[] {
  return [
    ...[0.3, 3.4, 6.5, 9.4].flatMap((x) => box(x, 0, 0.3, 0.25, 0.9, 0.25)),
    ...[0.8, 3, 5.2, 7.4].flatMap((x) => box(x, 1.2, 0, 0.16, 1.9, 0.16)),
    ...box(0, 0.9, 0, 10, 0.3, 2.2),
    ...Array.from({ length: 9 }, (_, i) => drum(0.7 + i * 1.07, 1.35, 0.15, 0.26, 1.9)).flat(),
    ...[0.3, 3.4, 6.5, 9.4].flatMap((x) => box(x, 0, 1.9, 0.25, 0.9, 0.25)),
    ...[0.8, 3, 5.2, 7.4].flatMap((x) => [...box(x, 3.1, 0, 0.3, 0.3, 2.3), line([x + 0.15, 3.1, 1.2], [x + 0.15, 1.7, 1.2]), line([x + 0.15, 3.1, 2], [x + 0.15, 1.7, 2])]),
  ]
}

function coiler(): Shape[] {
  return [
    ...box(0, 0, 0, 5.4, 0.5, 3),
    ...box(0.4, 0.5, 0.2, 1.3, 2.2, 1),
    ...drum(3.3, 2.1, 0.6, 1.6, 1.7, [0.78, 0.56, 0.22]),
    ...box(0.4, 0.5, 2, 1.3, 1.1, 0.8),
  ]
}

const DRAWINGS: Record<AssetId, () => Shape[]> = {
  'HSM-FUR-01': furnace,
  'HSM-DSC-01': descaler,
  'HSM-RGH-01': rougher,
  'HSM-FM-01': finishing,
  'HSM-COL-01': cooling,
  'HSM-COIL-01': coiler,
}

function draw(id: AssetId): ReactNode {
  const shapes = DRAWINGS[id]()
  const numbers = shapes.flatMap((s) => s.d.match(/-?[\d.]+/g)!.map(Number))
  const xs = numbers.filter((_, i) => i % 2 === 0)
  const ys = numbers.filter((_, i) => i % 2 === 1)
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  return (
    <svg className="process__art" viewBox={`${x0 - 0.2} ${y0 - 0.2} ${x1 - x0 + 0.4} ${y1 - y0 + 0.4}`} aria-hidden="true">
      {shapes.map((shape, i) => (
        <path key={i} d={shape.d} className={`art art--${shape.tone ?? 'face'}`} vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  )
}

// drawn once: the geometry never changes
export const ART = Object.fromEntries((Object.keys(DRAWINGS) as AssetId[]).map((id) => [id, draw(id)])) as Record<AssetId, ReactNode>
