// Builds large static scenery quickly: boxes, cylinders, roofs and struts are written straight
// into one vertex buffer per material, with the colour of each piece in the vertices.
import { BufferAttribute, BufferGeometry, Group, Mesh } from 'three'
import { siteMaterials, tone, type SiteKey } from './surfaces.ts'

export type P = [number, number, number]
type Tint = string | [number, number, number]
const tint = (c: Tint) => (typeof c === 'string' ? tone(c) : c)

class Sink {
  position: number[] = []
  normal: number[] = []
  color: number[] = []
  index: number[] = []
  vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number, c: [number, number, number]) {
    this.position.push(x, y, z)
    this.normal.push(nx, ny, nz)
    this.color.push(c[0], c[1], c[2])
  }
}

export class Batch {
  private sinks = new Map<SiteKey, Sink>()
  private sink(key: SiteKey) {
    let s = this.sinks.get(key)
    if (!s) this.sinks.set(key, (s = new Sink()))
    return s
  }

  /** A flat face through four corners, anticlockwise seen from outside. */
  face(key: SiteKey, a: P, b: P, c: P, d: P, color: Tint) {
    const s = this.sink(key)
    const t = tint(color)
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    const [vx, vy, vz] = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]
    let [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]
    const l = Math.hypot(nx, ny, nz) || 1
    ;[nx, ny, nz] = [nx / l, ny / l, nz / l]
    const at = s.position.length / 3
    for (const p of [a, b, c, d]) s.vertex(p[0], p[1], p[2], nx, ny, nz, t)
    s.index.push(at, at + 1, at + 2, at, at + 2, at + 3)
  }
  tri(key: SiteKey, a: P, b: P, c: P, color: Tint) {
    this.face(key, a, b, c, c, color)
  }

  /** Box centred in plan on (x, z), standing on y, turned by yaw. */
  box(key: SiteKey, x: number, y: number, z: number, w: number, h: number, d: number, color: Tint, yaw = 0) {
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)]
    const at = (i: number, j: number, k: number): P => {
      const [px, pz] = [(i * w) / 2, (k * d) / 2]
      return [x + px * c + pz * s, y + j * h, z - px * s + pz * c]
    }
    const f = (a: P, b: P, e: P, g: P) => this.face(key, a, b, e, g, color)
    f(at(-1, 0, 1), at(1, 0, 1), at(1, 1, 1), at(-1, 1, 1))
    f(at(1, 0, -1), at(-1, 0, -1), at(-1, 1, -1), at(1, 1, -1))
    f(at(1, 0, 1), at(1, 0, -1), at(1, 1, -1), at(1, 1, 1))
    f(at(-1, 0, -1), at(-1, 0, 1), at(-1, 1, 1), at(-1, 1, -1))
    f(at(-1, 1, 1), at(1, 1, 1), at(1, 1, -1), at(-1, 1, -1))
    if (y > 0.6) f(at(-1, 0, -1), at(1, 0, -1), at(1, 0, 1), at(-1, 0, 1))
  }

  /** A face turned to look away from `centre`, whichever way its corners were given. */
  private away(key: SiteKey, q: P[], centre: P, color: Tint) {
    const [a, b, c, d] = q
    const [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], d[0] - a[0], d[1] - a[1], d[2] - a[2]]
    const out = (uy * vz - uz * vy) * ((a[0] + c[0]) / 2 - centre[0]) + (uz * vx - ux * vz) * ((a[1] + c[1]) / 2 - centre[1]) + (ux * vy - uy * vx) * ((a[2] + c[2]) / 2 - centre[2])
    if (out >= 0) this.face(key, a, b, c, d, color)
    else this.face(key, d, c, b, a, color)
  }

  /** Square-section member between two points. */
  beam(key: SiteKey, a: P, b: P, w: number, color: Tint, h = w) {
    const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    const flat = Math.hypot(dx, dz)
    const l = Math.hypot(dx, dy, dz) || 1
    // sideways and upwards directions of the section
    const [sx, sz] = flat > 1e-4 ? [-dz / flat, dx / flat] : [1, 0]
    const [ex, ey, ez] = [dx / l, dy / l, dz / l]
    const [ux, uy, uz] = [-sz * ey, sz * ex - sx * ez, sx * ey]
    const at = (o: P, i: number, j: number): P => [o[0] + (sx * i * w + ux * j * h) / 2, o[1] + (uy * j * h) / 2, o[2] + (sz * i * w + uz * j * h) / 2]
    const ring = (o: P) => [at(o, -1, -1), at(o, 1, -1), at(o, 1, 1), at(o, -1, 1)]
    const [r, q] = [ring(a), ring(b)]
    const centre: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]
    for (let i = 0; i < 4; i++) this.away(key, [r[i], r[(i + 1) % 4], q[(i + 1) % 4], q[i]], centre, color)
  }

  /** Upright cylinder or cone from y0 to y1. `cap` closes the top. */
  round(key: SiteKey, x: number, z: number, y0: number, y1: number, r0: number, r1: number, color: Tint, sides = 20, cap = true) {
    this.lathe(key, x, z, [[r0, y0], [r1, y1]], color, sides)
    if (cap && r1 > 0.05) this.disc(key, x, y1, z, r1, color, sides)
  }
  disc(key: SiteKey, x: number, y: number, z: number, r: number, color: Tint, sides = 20) {
    const s = this.sink(key)
    const t = tint(color)
    const at = s.position.length / 3
    s.vertex(x, y, z, 0, 1, 0, t)
    for (let i = 0; i <= sides; i++) s.vertex(x + Math.cos((i / sides) * Math.PI * 2) * r, y, z + Math.sin((i / sides) * Math.PI * 2) * r, 0, 1, 0, t)
    for (let i = 0; i < sides; i++) s.index.push(at, at + i + 2, at + i + 1)
  }
  /** Surface of revolution through [radius, height] points, bottom to top. */
  lathe(key: SiteKey, x: number, z: number, profile: [number, number][], color: Tint | ((y: number) => Tint), sides = 24, inward = false) {
    const s = this.sink(key)
    for (let k = 0; k + 1 < profile.length; k++) {
      const [[r0, y0], [r1, y1]] = [profile[k], profile[k + 1]]
      const t = tint(typeof color === 'function' ? color((y0 + y1) / 2) : color)
      const l = Math.hypot(y1 - y0, r0 - r1) || 1
      const way = inward ? -1 : 1
      const [nr, ny] = [((y1 - y0) / l) * way, ((r0 - r1) / l) * way]
      const at = s.position.length / 3
      for (let i = 0; i <= sides; i++) {
        const [c, d] = [Math.cos((i / sides) * Math.PI * 2), Math.sin((i / sides) * Math.PI * 2)]
        s.vertex(x + c * r0, y0, z + d * r0, c * nr, ny, d * nr, t)
        s.vertex(x + c * r1, y1, z + d * r1, c * nr, ny, d * nr, t)
      }
      for (let i = 0; i < sides; i++) {
        const [a, b, c, d] = [at + i * 2, at + i * 2 + 1, at + i * 2 + 2, at + i * 2 + 3]
        if (inward) s.index.push(a, c, b, b, c, d)
        else s.index.push(a, b, c, b, d, c)
      }
    }
  }

  /** Pipe through the points, mitred at the bends. */
  pipe(key: SiteKey, points: P[], r: number, color: Tint, sides = 10) {
    const s = this.sink(key)
    const t = tint(color)
    const n = points.length
    let side: P = [0, 0, 0]
    const at = s.position.length / 3
    for (let k = 0; k < n; k++) {
      const a = points[Math.max(0, k - 1)]
      const b = points[Math.min(n - 1, k + 1)]
      const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1
      const e: P = [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l]
      if (!k) {
        const h = Math.hypot(e[0], e[2])
        side = h > 1e-3 ? [-e[2] / h, 0, e[0] / h] : [1, 0, 0]
      } else {
        const dot = side[0] * e[0] + side[1] * e[1] + side[2] * e[2]
        side = [side[0] - e[0] * dot, side[1] - e[1] * dot, side[2] - e[2] * dot]
        const m = Math.hypot(...side) || 1
        side = [side[0] / m, side[1] / m, side[2] / m]
      }
      const up: P = [side[1] * e[2] - side[2] * e[1], side[2] * e[0] - side[0] * e[2], side[0] * e[1] - side[1] * e[0]]
      for (let i = 0; i <= sides; i++) {
        const [c, d] = [Math.cos((i / sides) * Math.PI * 2), Math.sin((i / sides) * Math.PI * 2)]
        const m: P = [side[0] * c + up[0] * d, side[1] * c + up[1] * d, side[2] * c + up[2] * d]
        s.vertex(points[k][0] + m[0] * r, points[k][1] + m[1] * r, points[k][2] + m[2] * r, m[0], m[1], m[2], t)
      }
    }
    const row = sides + 1
    for (let k = 0; k + 1 < n; k++) for (let i = 0; i < sides; i++) {
      const [a, b] = [at + k * row + i, at + (k + 1) * row + i]
      s.index.push(a, b, a + 1, a + 1, b, b + 1)
    }
  }

  build(name: string, cast = true): Group {
    const group = new Group()
    group.name = name
    const library = siteMaterials()
    for (const [key, s] of this.sinks) {
      const g = new BufferGeometry()
      g.setAttribute('position', new BufferAttribute(new Float32Array(s.position), 3))
      g.setAttribute('normal', new BufferAttribute(new Float32Array(s.normal), 3))
      g.setAttribute('color', new BufferAttribute(new Float32Array(s.color), 3))
      g.setIndex(s.position.length / 3 > 65535 ? new BufferAttribute(new Uint32Array(s.index), 1) : new BufferAttribute(new Uint16Array(s.index), 1))
      g.computeBoundingSphere()
      const mesh = new Mesh(g, library[key])
      mesh.name = `${name}-${key}`
      mesh.castShadow = cast && key !== 'glow' && key !== 'water' && key !== 'asphalt' && key !== 'soil'
      mesh.receiveShadow = key !== 'glow'
      mesh.raycast = () => {}
      group.add(mesh)
    }
    this.sinks.clear()
    return group
  }
}
