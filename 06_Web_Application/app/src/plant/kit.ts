// A small construction kit: parts are placed in metres and merged. All painted and steel parts
// share one mesh, so a whole machine costs a handful of draw calls. Also the recurring industrial pieces
// (railings, stairs, platforms, pipe runs, motors, cylinders).
import {
  BoxGeometry, BufferGeometry, CatmullRomCurve3, CylinderGeometry, Euler, Group, InstancedMesh, Matrix4, Mesh,
  Int16BufferAttribute, Uint8BufferAttribute, Quaternion, TorusGeometry, TubeGeometry, Vector3,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { materials, toneOf, type MaterialKey } from './materials.ts'

export type V3 = [number, number, number]

const flat = (geometry: BufferGeometry) => {
  const g = geometry.index ? geometry.toNonIndexed() : geometry
  g.deleteAttribute('uv')
  g.clearGroups()
  if (!g.hasAttribute('rim')) g.setAttribute('rim', new Int16BufferAttribute(new Int16Array(g.getAttribute('position').count * 4), 4))
  return g
}

/** Where a point lies on its face and how big the face is, in 5 mm steps: paint wears at edges.
 * `half` is the half size of the part; a round one is given as [radius, half length]. */
function rimmed(geometry: BufferGeometry, half: V3 | [number, number]) {
  const g = flat(geometry)
  const [position, normal, rim] = [g.getAttribute('position'), g.getAttribute('normal'), g.getAttribute('rim')]
  const pack = (v: number, h: number) => {
    const k = Math.min(1, 150 / h)
    return [Math.round(v * k * 200), Math.round(h * k * 200)]
  }
  for (let t = 0; t < position.count; t += 3) {
    // one face for the whole triangle, or the figures would not agree across it
    const n = [0, 1, 2].map((c) => Math.abs(normal.getComponent(t, c) + normal.getComponent(t + 1, c) + normal.getComponent(t + 2, c)))
    const axis = n.indexOf(Math.max(...n))
    for (let i = t; i < t + 3; i++) {
      const p = [position.getX(i), position.getY(i), position.getZ(i)]
      const [a, b] = half.length === 3 ? [0, 1, 2].filter((c) => c !== axis).map((c) => pack(p[c], half[c]))
        : axis === 1 ? [pack(Math.hypot(p[0], p[2]), half[0]), [0, 20000]] : [pack(p[1], half[1]), [0, 20000]]
      rim.setXYZW(i, a[0], b[0], a[1], b[1])
    }
  }
  return g
}

const cache = new Map<string, BufferGeometry>()
function cached(key: string, make: () => BufferGeometry) {
  let g = cache.get(key)
  if (!g) cache.set(key, (g = flat(make())))
  return g
}
/** Boxes of real thickness get a chamfer, which is what catches the light on an edge. */
const boxShape = (w: number, h: number, d: number) =>
  cached(`b${w},${h},${d}`, () => {
    const least = Math.min(w, h, d)
    return rimmed(least >= 0.3 ? new RoundedBoxGeometry(w, h, d, 1, Math.min(0.05, least * 0.075)) : new BoxGeometry(w, h, d), [w / 2, h / 2, d / 2])
  })
export const cylinderShape = (r: number, length: number, segments = 0, top = r, open = false) => {
  const n = segments || (r > 0.9 ? 32 : r > 0.3 ? 20 : r > 0.09 ? 10 : 6)
  return cached(`c${r},${top},${length},${n},${open}`, () => rimmed(new CylinderGeometry(top, r, length, n, 1, open), [r, length / 2]))
}

const AXIS: Record<'x' | 'y' | 'z', Euler> = {
  x: new Euler(0, 0, -Math.PI / 2),
  y: new Euler(0, 0, 0),
  z: new Euler(Math.PI / 2, 0, 0),
}

export class Kit {
  private parts = new Map<MaterialKey, BufferGeometry[]>()
  private repeats: { shape: BufferGeometry; key: MaterialKey; at: Matrix4[] }[] = []
  private extras: Mesh[] = []

  add(key: MaterialKey, shape: BufferGeometry, matrix: Matrix4) {
    let list = this.parts.get(key)
    if (!list) this.parts.set(key, (list = []))
    list.push(flat(shape.clone()).applyMatrix4(matrix))
  }

  box(key: MaterialKey, at: V3, size: V3, turn: V3 = [0, 0, 0]) {
    this.add(key, boxShape(...size), compose(at, new Euler(...turn)))
  }

  /** A cylinder of radius r along an axis, centred on `at`. */
  cyl(key: MaterialKey, at: V3, r: number, length: number, axis: 'x' | 'y' | 'z' = 'y', segments = 0) {
    this.add(key, cylinderShape(r, length, segments), compose(at, AXIS[axis]))
  }

  /** A round bar or strut between two points. */
  rod(key: MaterialKey, from: V3, to: V3, r: number, segments = 0) {
    const a = new Vector3(...from)
    const b = new Vector3(...to)
    const way = b.clone().sub(a)
    const turn = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), way.clone().normalize())
    this.add(key, cylinderShape(r, way.length(), segments), new Matrix4().compose(a.add(b).multiplyScalar(0.5), turn, new Vector3(1, 1, 1)))
  }

  /** A square-section member between two points (braces, truss webs). */
  beam(key: MaterialKey, from: V3, to: V3, w: number, h = w) {
    const a = new Vector3(...from)
    const b = new Vector3(...to)
    const way = b.clone().sub(a)
    const turn = new Quaternion().setFromUnitVectors(new Vector3(1, 0, 0), way.clone().normalize())
    this.add(key, rimmed(new BoxGeometry(way.length(), h, w), [way.length() / 2, h / 2, w / 2]), new Matrix4().compose(a.add(b).multiplyScalar(0.5), turn, new Vector3(1, 1, 1)))
  }

  /** A bent pipe or hose through the points. */
  pipe(key: MaterialKey, points: V3[], r: number, tension = 0.1) {
    const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)), false, 'catmullrom', tension)
    this.add(key, flat(new TubeGeometry(curve, Math.max(12, points.length * 7), r, r > 0.3 ? 14 : 8)), new Matrix4())
  }

  ring(key: MaterialKey, at: V3, r: number, thickness: number, axis: 'x' | 'y' | 'z' = 'y') {
    const turn = axis === 'y' ? new Euler(Math.PI / 2, 0, 0) : axis === 'x' ? new Euler(0, Math.PI / 2, 0) : new Euler()
    this.add(key, cached(`t${r},${thickness}`, () => new TorusGeometry(r, thickness, r > 1.2 ? 8 : 6, r > 1.2 ? 40 : 26)), compose(at, turn))
  }

  /** Many identical parts, drawn as instances. */
  repeat(key: MaterialKey, shape: BufferGeometry, places: (V3 | Matrix4)[]) {
    this.repeats.push({ shape, key, at: places.map((p) => (p instanceof Matrix4 ? p : new Matrix4().makeTranslation(...p))) })
  }
  boxes(key: MaterialKey, size: V3, places: V3[]) {
    this.repeat(key, boxShape(...size), places)
  }
  rods(key: MaterialKey, r: number, length: number, axis: 'x' | 'y' | 'z', places: V3[]) {
    this.repeat(key, cylinderShape(r, length), places.map((p) => compose(p, AXIS[axis])))
  }

  mesh(mesh: Mesh) {
    this.extras.push(mesh)
  }

  build(name: string) {
    const library = materials()
    const group = new Group()
    group.name = name
    // small runs of a repeated part are merged like the rest; long ones stay instanced
    const batches = new Map<BufferGeometry, Map<MaterialKey, Matrix4[]>>()
    for (const { shape, key, at } of this.repeats) {
      const triangles = (shape.getAttribute('position').count / 3) * at.length
      if (toneOf(key) >= 0 && triangles < 5000) for (const m of at) this.add(key, shape, m)
      else {
        const same = batches.get(shape) ?? new Map<MaterialKey, Matrix4[]>()
        same.set(key, [...(same.get(key) ?? []), ...at])
        batches.set(shape, same)
      }
    }
    const painted: BufferGeometry[] = []
    for (const [key, list] of this.parts) {
      const tone = toneOf(key)
      if (tone < 0) continue
      for (const g of list) painted.push(g.setAttribute('tone', new Uint8BufferAttribute(new Uint8Array(g.getAttribute('position').count).fill(tone), 1)))
      this.parts.delete(key)
    }
    for (const [key, list] of [...this.parts, ...(painted.length ? [['paint', painted] as const] : [])]) {
      const merged = mergeGeometries(list)!
      for (const g of list) g.dispose()
      merged.computeBoundingSphere()
      group.add(Object.assign(new Mesh(merged, library[key]), { name: key }))
    }
    for (const [shape, same] of batches) for (const [key, at] of same) {
      const batch = new InstancedMesh(shape, library[key], at.length)
      at.forEach((m, i) => batch.setMatrixAt(i, m))
      batch.computeBoundingSphere()
      group.add(batch)
    }
    if (this.extras.length) group.add(...this.extras)
    group.traverse((node) => {
      const mesh = node as Mesh
      if (!mesh.isMesh) return
      const material = mesh.material as { isMeshStandardMaterial?: boolean; transparent?: boolean }
      mesh.castShadow = mesh.receiveShadow = !!material.isMeshStandardMaterial && !material.transparent
      // selection goes through simple hit boxes, never through the detail
      mesh.raycast = () => {}
    })
    return group
  }

  // ---- recurring pieces ----

  /** Guard rail: posts, top and knee rails, toe board. Runs from a to b at floor height a[1]. */
  rail(a: V3, b: V3, height = 1.1, key: MaterialKey = 'yellow') {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    const n = Math.max(1, Math.round(length / 1.6))
    const posts: V3[] = Array.from({ length: n + 1 }, (_, i) => [
      a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n + height / 2, a[2] + ((b[2] - a[2]) * i) / n,
    ])
    this.rods(key, 0.035, height, 'y', posts)
    for (const [h, r] of [[height, 0.045], [height * 0.52, 0.028]]) this.rod(key, [a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], r, 6)
    this.beam(key, [a[0], a[1] + 0.07, a[2]], [b[0], b[1] + 0.07, b[2]], 0.02, 0.12)
  }

  /** Steel deck with rails on the chosen edges, on posts down to `foot`. */
  platform(x0: number, x1: number, y: number, z0: number, z1: number, edges = 'nsew', foot: number | null = 0) {
    this.box('drain', [(x0 + x1) / 2, y - 0.04, (z0 + z1) / 2], [x1 - x0, 0.08, z1 - z0])
    for (const z of [z0, z1]) this.box('structure', [(x0 + x1) / 2, y - 0.2, z], [x1 - x0, 0.26, 0.14])
    for (const x of [x0, x1]) this.box('structure', [x, y - 0.2, (z0 + z1) / 2], [0.14, 0.26, z1 - z0])
    if (edges.includes('n')) this.rail([x0, y, z0], [x1, y, z0])
    if (edges.includes('s')) this.rail([x0, y, z1], [x1, y, z1])
    if (edges.includes('w')) this.rail([x0, y, z0], [x0, y, z1])
    if (edges.includes('e')) this.rail([x1, y, z0], [x1, y, z1])
    if (foot !== null) {
      for (const x of [x0 + 0.2, x1 - 0.2]) for (const z of [z0 + 0.2, z1 - 0.2]) {
        this.box('structure', [x, (y + foot) / 2 - 0.15, z], [0.18, y - foot - 0.3, 0.18])
        this.box('concrete', [x, foot + 0.08, z], [0.5, 0.16, 0.5])
      }
    }
  }

  /** Stair flight from a to b (b higher), with stringers, treads and handrails. */
  stair(a: V3, b: V3, width = 1.1) {
    const rise = b[1] - a[1]
    const steps = Math.max(2, Math.round(rise / 0.21))
    const way = new Vector3(b[0] - a[0], 0, b[2] - a[2]).normalize()
    const side: V3 = [-way.z * (width / 2), 0, way.x * (width / 2)]
    const yaw = -Math.atan2(way.z, way.x)
    for (let i = 1; i <= steps; i++) {
      const k = (i - 0.5) / steps
      this.box('drain', [a[0] + (b[0] - a[0]) * k, a[1] + (rise * i) / steps, a[2] + (b[2] - a[2]) * k], [0.3, 0.05, width], [0, yaw, 0])
    }
    for (const s of [-1, 1]) {
      const from: V3 = [a[0] + side[0] * s, a[1] + 0.05, a[2] + side[2] * s]
      const to: V3 = [b[0] + side[0] * s, b[1] + 0.05, b[2] + side[2] * s]
      this.beam('structure', from, to, 0.08, 0.3)
      this.rail(from, to, 1.05)
    }
  }

  /** Electric motor lying along an axis: finned casing, end shields, terminal box, plinth. */
  motor(at: V3, r: number, length: number, axis: 'x' | 'z' = 'z', key: MaterialKey = 'bluePaint') {
    const along = (d: number): V3 => (axis === 'x' ? [at[0] + d, at[1], at[2]] : [at[0], at[1], at[2] + d])
    this.cyl(key, at, r, length, axis)
    for (let i = -5; i <= 5; i++) this.ring(key, along(i * length * 0.075), r * 1.02, r * 0.035, axis)
    for (const s of [-1, 1]) this.cyl('castIron', along(s * length * 0.53), r * 0.86, length * 0.08, axis)
    this.cyl('brushed', along(length * 0.66), r * 0.22, length * 0.2, axis)
    this.box('castIron', [at[0], at[1] + r * 1.08, at[2]], [r * 0.7, r * 0.35, r * 0.7])
    this.box('concrete', [at[0], (at[1] - r) / 2, at[2]], axis === 'x' ? [length * 0.9, at[1] - r + 0.2, r * 1.8] : [r * 1.8, at[1] - r + 0.2, length * 0.9])
  }

  /** Hydraulic cylinder from the barrel end to the rod end. */
  ram(from: V3, to: V3, r: number) {
    const a = new Vector3(...from)
    const b = new Vector3(...to)
    const mid = a.clone().lerp(b, 0.62)
    this.rod('castIron', from, mid.toArray() as V3, r)
    this.rod('chrome', mid.toArray() as V3, to, r * 0.55)
    for (const [p, k] of [[a, 1.25], [mid, 1.18], [b, 0.85]] as const) {
      const d = b.clone().sub(a).normalize().multiplyScalar(r * 0.18)
      this.rod('steel', p.clone().sub(d).toArray() as V3, p.clone().add(d).toArray() as V3, r * k)
    }
  }

  /** A pipe run on supports, with flanges. */
  main(key: MaterialKey, from: V3, to: V3, r: number, flange = 6) {
    this.rod(key, from, to, r)
    const a = new Vector3(...from)
    const way = new Vector3(...to).sub(a)
    const n = Math.floor(way.length() / flange)
    for (let i = 1; i <= n; i++) {
      const p = a.clone().addScaledVector(way, i / (n + 1))
      const d = way.clone().normalize().multiplyScalar(r * 0.22)
      this.rod('steel', p.clone().sub(d).toArray() as V3, p.clone().add(d).toArray() as V3, r * 1.28)
    }
  }

  /** Bolt heads round a circle facing z. */
  bolts(at: V3, radius: number, count: number, size: number) {
    this.rods('steel', size, size, 'z', Array.from({ length: count }, (_, i) => {
      const a = (i / count) * Math.PI * 2
      return [at[0] + Math.cos(a) * radius, at[1] + Math.sin(a) * radius, at[2]] as V3
    }))
  }
}

export function compose(at: V3, turn = new Euler(), scale: V3 = [1, 1, 1]) {
  return new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(turn), new Vector3(...scale))
}
