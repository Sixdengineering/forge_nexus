// The land the works stand on: graded yards, grass and low hills, roads with kerbs and markings,
// drains, railway tracks, the entrance apron and the marked footway. Also the contact shade
// that buildings throw on whatever is near them, worked out from the plan.
import { BufferAttribute, BufferGeometry, Mesh } from 'three'
import { random } from '../plant/noise.ts'
import { HALL } from '../plant/layout.ts'
import { Batch } from './batch.ts'
import { buildGrass } from './grass.ts'
import {
  APRON, BUILDINGS, CLARIFIERS, COOLING_CELLS, COOLING_TOWERS, ENTRANCE, FOOTWAY, FURNACES, GAS_HOLDERS, PILES, ROADS, ROUTES, SITE, TANKS, TRACKS, TRANSFER_TOWERS, YARDS,
} from './site.ts'
import { shadeTexture, siteMaterials, tone } from './surfaces.ts'

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const wave = (x: number, z: number) =>
  Math.sin(x * 0.0021 + 1.3) * Math.cos(z * 0.0017 - 0.4) * 0.5 + Math.sin(x * 0.0057 + z * 0.0041) * 0.22 + Math.sin(x * 0.0113 - z * 0.0087 + 2) * 0.09 + 0.45

/** Ground height: level inside the works, rising to low hills beyond. */
export function terrain(x: number, z: number) {
  const out = Math.max(Math.abs(x) - 1080, z > 0 ? z - 470 : -z - 1010, 0)
  if (!out) return -0.06
  return -0.06 + smooth(60, 1900, out) * 175 * Math.max(0.05, wave(x, z)) + smooth(0, 200, out) * 5 * wave(x * 3, z * 3)
}

const GRASS = '#4c5a33'
const FIELD = '#6b6a3c'
const WOOD = '#38482b'
const GRAVEL = '#7b7468'
const YARD = '#615d56'
const HARD = '#6f6e6a'

/** Rectangles [x0, x1, z0, z1, tone] painted in order over the grass. */
const ZONES: [number, number, number, number, string][] = [
  [-1010, 960, -950, 262, GRAVEL],
  [-330, 330, 44, 92, HARD],
  [-420, 350, -140, -30, HARD],
  [-760, -300, -120, 110, YARD],
  [340, 780, -240, 60, HARD],
  [-330, 330, -290, -140, YARD],
  [-700, 330, -720, -430, '#54483f'],
  [-880, 260, -950, -680, '#443c36'],
  [330, 800, -660, -380, YARD],
  [-420, 330, 92, 190, GRAVEL],
  [340, 600, 66, 150, YARD],
  [-1010, 1010, 256, 298, '#5b554d'],
  // planted ground between the offices, the road and the ponds
  [-120, 150, 92, 112, GRASS], [70, 250, 100, 200, GRASS], [-300, -128, 92, 110, GRASS],
  [150, 330, 190, 254, GRASS], [-420, -100, 190, 254, GRASS], [-90, 60, 164, 252, GRASS], [-1010, -780, -40, 250, GRASS],
]

export function buildGround() {
  const library = siteMaterials()
  // graded: fine inside the works, coarse out to the hills
  const axis = (from: number, to: number, near: [number, number], fine: number) => {
    const list: number[] = []
    for (let v = near[0]; v <= near[1]; v += fine) list.push(v)
    for (let v = near[1] + 40, s = 60; v < to; v += s, s *= 1.22) list.push(v)
    list.push(to)
    for (let v = near[0] - 40, s = 60; v > from; v -= s, s *= 1.22) list.unshift(v)
    list.unshift(from)
    return list
  }
  const xs = axis(-6400, 6400, [-1080, 1080], 10)
  const zs = axis(-7000, 5200, [-1010, 520], 10)
  const position = new Float32Array(xs.length * zs.length * 3)
  const normal = new Float32Array(position.length)
  const color = new Float32Array(position.length)
  const next = random(61)
  zs.forEach((z, j) => xs.forEach((x, i) => {
    const k = (j * xs.length + i) * 3
    position.set([x, terrain(x, z), z], k)
    const e = 14
    const [dx, dz] = [terrain(x + e, z) - terrain(x - e, z), terrain(x, z + e) - terrain(x, z - e)]
    const l = Math.hypot(dx, dz, 2 * e)
    normal.set([-dx / l, (2 * e) / l, -dz / l], k)
    let c = tone(wave(x * 2.3, z * 2.9) > 0.62 ? FIELD : wave(x * 1.7 + 90, z * 2.1) > 0.6 ? WOOD : GRASS)
    for (const [x0, x1, z0, z1, t] of ZONES) if (x >= x0 && x <= x1 && z >= z0 && z <= z1) c = tone(t)
    const v = 0.9 + next() * 0.2
    color.set([c[0] * v, c[1] * v, c[2] * v], k)
  }))
  const index: number[] = []
  const w = xs.length
  for (let j = 0; j + 1 < zs.length; j++) for (let i = 0; i + 1 < w; i++) {
    const a = j * w + i
    // nothing is drawn under the hall: its own floor is there
    if (xs[i] >= HALL.from + 5 && xs[i + 1] <= HALL.to - 5 && zs[j] >= HALL.back + 2 && zs[j + 1] <= HALL.front - 2) continue
    index.push(a, a + w, a + 1, a + 1, a + w, a + w + 1)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(position, 3))
  g.setAttribute('normal', new BufferAttribute(normal, 3))
  g.setAttribute('color', new BufferAttribute(color, 3))
  g.setIndex(new BufferAttribute(new Uint32Array(index), 1))
  g.computeBoundingSphere()
  const land = new Mesh(g, library.soil)
  land.name = 'land'
  land.receiveShadow = true
  land.raycast = () => {}

  const roads = new Batch()
  const marks = new Batch()
  const TAR = '#54575a'
  const LINE = '#d8d6cb'
  const YELLOW = '#d6a02c'
  const strip = (b: Batch, key: 'asphalt' | 'concrete' | 'steel' | 'soil' | 'mark', x0: number, x1: number, z0: number, z1: number, y: number, color: string, base = -0.1) =>
    b.box(key, (x0 + x1) / 2, base, (z0 + z1) / 2, x1 - x0, y - base, z1 - z0, color)
  for (const r of ROADS) {
    const half = r.length / 2
    const w2 = r.width / 2
    const run = (from: number, to: number, a: number, b: number, y: number, key: 'asphalt' | 'concrete' | 'mark', color: string, to2 = marks) =>
      r.along === 'x' ? strip(to2, key, r.x + from, r.x + to, r.z + a, r.z + b, y, color) : strip(to2, key, r.x + a, r.x + b, r.z + from, r.z + to, y, color)
    run(-half, half, -w2, w2, r.along === 'x' ? 0.02 : 0.012, 'asphalt', TAR, roads)
    for (const s of [-1, 1]) run(-half, half, s * w2 - 0.14, s * w2 + 0.14, 0.13, 'mark', '#8f8d86')
    for (const s of [-1, 1]) run(-half, half, s * (w2 - 0.45) - 0.07, s * (w2 - 0.45) + 0.07, 0.034, 'mark', LINE)
    for (let v = -half + 6; v < half; v += 9) run(v, v + 3.6, -0.07, 0.07, 0.034, 'mark', LINE)
  }
  // entrance apron: poured slabs with joints, drains, and the marked way for people on foot
  strip(roads, 'concrete', APRON.x0, APRON.x1, APRON.z0 + 0.2, APRON.z1, 0.03, '#94918a')
  for (let x = APRON.x0 + 7; x < APRON.x1; x += 7) strip(marks, 'steel', x - 0.03, x + 0.03, APRON.z0 + 1, APRON.z1, 0.036, '#3b3a37')
  for (let z = APRON.z0 + 7; z < APRON.z1; z += 7) strip(marks, 'steel', APRON.x0, APRON.x1, z - 0.03, z + 0.03, 0.036, '#3b3a37')
  strip(marks, 'steel', APRON.x0, APRON.x1, 47.4, 48, 0.042, '#2a2c2e')
  for (let x = APRON.x0; x < APRON.x1; x += 0.6) strip(marks, 'steel', x, x + 0.08, 47.4, 48, 0.055, '#6b7074')
  for (const s of [-1, 1]) {
    const x = ENTRANCE.x + s * (ENTRANCE.width / 2 - 0.2)
    strip(marks, 'concrete', x - 0.09, x + 0.09, ENTRANCE.z - 0.4, APRON.z1, 0.045, YELLOW)
  }
  for (let i = -5; i <= 5; i++) strip(marks, 'concrete', ENTRANCE.x + i * 1.05 - 0.26, ENTRANCE.x + i * 1.05 + 0.26, 48.6, 50.4, 0.045, YELLOW)
  // footway along the front of the hall, fenced off from the road
  const f = FOOTWAY
  strip(roads, 'concrete', f.x0, f.x1, f.z - f.width / 2, f.z + f.width / 2, 0.05, '#7d7a72')
  for (const s of [-1, 1]) strip(marks, 'concrete', f.x0, f.x1, f.z + s * (f.width / 2 - 0.12) - 0.06, f.z + s * (f.width / 2 - 0.12) + 0.06, 0.062, YELLOW)
  // walls of the drains beside the road, and paving at the foot of the hall
  strip(roads, 'concrete', HALL.from - 4, HALL.to + 4, HALL.front + 0.2, HALL.front + 3, 0.028, '#8a8780')
  strip(roads, 'concrete', HALL.from - 4, HALL.to + 4, HALL.back - 4, HALL.back - 0.2, 0.028, '#8a8780')
  for (const z of [75.2, 89.4]) {
    strip(marks, 'concrete', -330, 330, z - 0.5, z + 0.5, 0.05, '#7f7c74')
    strip(marks, 'steel', -330, 330, z - 0.28, z + 0.28, 0.06, '#25282a')
  }
  // tracks: ballast, sleepers and rails. No rolling stock anywhere.
  for (const t of TRACKS) {
    const [a, b] = [t.x - t.length / 2, t.x + t.length / 2]
    strip(roads, 'soil', a, b, t.z - 1.9, t.z + 1.9, 0.16, '#6f665c')
    for (let x = Math.max(a, -420); x < Math.min(b, 460); x += 0.75) strip(marks, 'mark', x, x + 0.25, t.z - 1.25, t.z + 1.25, 0.24, '#5f574e', 0.1)
    for (const s of [-1, 1]) strip(roads, 'steel', a, b, t.z + s * 0.72 - 0.045, t.z + s * 0.72 + 0.045, 0.37, '#7a6a5c', 0.16)
  }
  const near = roads.build('roads', false)
  const paint = marks.build('markings', false)
  paint.userData.far = 900
  const grass = buildGrass()
  near.add(grass)
  return { land, roads: near, marks: paint }
}

/** Ground-level openness, 0 to 1, from the footprints and heights of what stands around. */
export function shadeMap() {
  const CELL = 4
  const w = Math.round((SITE.x1 - SITE.x0) / CELL)
  const h = Math.round((SITE.z1 - SITE.z0) / CELL)
  const mass = new Float32Array(w * h)
  const stamp = (x: number, z: number, dx: number, dz: number, height: number) => {
    const i0 = Math.max(0, Math.round((x - dx / 2 - SITE.x0) / CELL))
    const i1 = Math.min(w, Math.round((x + dx / 2 - SITE.x0) / CELL))
    const j0 = Math.max(0, Math.round((z - dz / 2 - SITE.z0) / CELL))
    const j1 = Math.min(h, Math.round((z + dz / 2 - SITE.z0) / CELL))
    const v = Math.min(1, height / 22)
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) mass[j * w + i] = Math.max(mass[j * w + i], v)
  }
  stamp((HALL.from + HALL.to) / 2, (HALL.back + HALL.front) / 2, HALL.to - HALL.from, HALL.front - HALL.back, 28)
  for (const b of BUILDINGS) stamp(b.x, b.z, b.w, b.d, b.h)
  for (const r of [...COOLING_TOWERS, ...GAS_HOLDERS, ...TANKS, ...CLARIFIERS]) stamp(r.x, r.z, r.r * 1.8, r.r * 1.8, r.h)
  for (const c of COOLING_CELLS) stamp(c.x, c.z, c.n * c.pitch, 14, c.h)
  for (const f of FURNACES) stamp(f.x, f.z, 44, 44, 40)
  for (const t of TRANSFER_TOWERS) stamp(t.x, t.z, t.w, t.d, 18)
  for (const p of PILES) stamp(p.x, p.z, p.w, p.d, p.h * 0.5)
  for (const y of YARDS) stamp((y.x0 + y.x1) / 2, (y.z0 + y.z1) / 2, y.x1 - y.x0, y.z1 - y.z0, 3)
  for (const r of ROUTES) if (r.kind === 'pipes') stamp((r.from[0] + r.to[0]) / 2, (r.from[2] + r.to[2]) / 2, Math.abs(r.to[0] - r.from[0]) + 6, Math.abs(r.to[2] - r.from[2]) + 6, 5)
  // two box blurs, narrow and wide, stand in for how much sky is hidden
  const blur = (source: Float32Array, radius: number) => {
    let from = source
    for (let pass = 0; pass < 2; pass++) for (const across of [true, false]) {
      const to = new Float32Array(w * h)
      const [lines, count, step, jump] = across ? [h, w, 1, w] : [w, h, w, 1]
      for (let l = 0; l < lines; l++) {
        let sum = 0
        const at = (i: number) => from[l * jump + Math.min(count - 1, Math.max(0, i)) * step]
        for (let i = -radius; i <= radius; i++) sum += at(i)
        for (let i = 0; i < count; i++) {
          to[l * jump + i * step] = sum / (radius * 2 + 1)
          sum += at(i + radius + 1) - at(i - radius)
        }
      }
      from = to
    }
    return from
  }
  const [tight, broad] = [blur(mass, 1), blur(mass, 4)]
  const data = new Uint8Array(w * h)
  for (let i = 0; i < data.length; i++) data[i] = Math.round(255 * (1 - Math.min(0.62, tight[i] * 0.34 + broad[i] * 0.4)))
  return shadeTexture(data, w, h)
}
