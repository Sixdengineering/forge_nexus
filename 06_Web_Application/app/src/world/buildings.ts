// The other sheds, shops and offices of the works, each built from its line in the site plan:
// plinth, sheeting, columns, glazing, the right kind of roof, and the plant that stands on it.
import { Group } from 'three'
import { random } from '../plant/noise.ts'
import { Batch, type P } from './batch.ts'
import { BUILDINGS, type Building } from './site.ts'

const FRAME = '#3a434a'
const GALV = '#a4aaac'
const ROOF = '#a9afb1'

export function buildBuildings() {
  const root = new Group()
  root.name = 'buildings'
  BUILDINGS.forEach((b, i) => root.add(building(b, 500 + i)))
  return root
}

function building(b: Building, seed: number) {
  const next = random(seed)
  const [mass, fine] = [new Batch(), new Batch()]
  // u runs along the ridge, v across it
  const lengthwise = (b.along ?? (b.w >= b.d ? 'x' : 'z')) === 'x'
  const [L, D] = lengthwise ? [b.w, b.d] : [b.d, b.w]
  const at = (u: number, y: number, v: number): P => (lengthwise ? [b.x + u, y, b.z + v] : [b.x + v, y, b.z - u])
  const quad = (key: 'sheet' | 'glass' | 'concrete', p: P[], color: string, target = mass) => target.face(key, p[0], p[1], p[2], p[3], color)
  const box = (target: Batch, key: Parameters<Batch['box']>[0], u: number, y: number, v: number, du: number, h: number, dv: number, color: string) => {
    const c = at(u, y, v)
    target.box(key, c[0], y, c[2], lengthwise ? du : dv, h, lengthwise ? dv : du, color)
  }
  const wall = b.wall ?? '#8c979c'
  const top = b.top ?? ROOF
  const H = b.h
  const glazed = b.glazed ?? 0
  const bay = L > 150 ? 12 : L > 60 ? 10 : 7.5
  const nu = Math.max(2, Math.round(L / bay))
  const nv = Math.max(1, Math.round(D / 11))

  /** One wall as stacked bands; `p(t)` runs along it, `out` is the outward side. */
  const side = (length: number, n: number, p: (t: number, y: number, o: number) => P) => {
    const band = (key: 'sheet' | 'glass' | 'concrete', y0: number, y1: number, o: number, color: string, t0 = -length / 2, t1 = length / 2) =>
      quad(key, [p(t0, y0, o), p(t1, y0, o), p(t1, y1, o), p(t0, y1, o)], color)
    band('concrete', 0, 1.2, 0.12, '#837f78')
    const step = length / n
    if (glazed < 0.12) band('sheet', 1.2, H, 0, wall)
    else {
      const [g0, g1] = b.h < 16 ? [H * 0.36, H * 0.78] : [H * 0.42, H * 0.42 + H * 0.36 * Math.min(1, 0.6 + glazed)]
      band('sheet', 1.2, g0, 0, wall)
      band('sheet', g1, H, 0, wall)
      for (let i = 0; i < n; i++) {
        const t = -length / 2 + i * step
        band(next() < 0.35 + glazed ? 'glass' : 'sheet', g0, g1, 0, wall, t, t + step)
      }
      for (const y of [g0, g1]) quad('sheet', [p(-length / 2, y - 0.12, 0.25), p(length / 2, y - 0.12, 0.25), p(length / 2, y + 0.16, 0.25), p(-length / 2, y + 0.16, 0.25)], FRAME, fine)
    }
    // columns, doors and vents along the wall
    for (let i = 0; i <= n; i++) {
      const c = p(-length / 2 + i * step, 0, 0.18)
      mass.box('steel', c[0], 0, c[2], 0.5, H + 0.2, 0.5, FRAME)
    }
    for (let i = 0; i < n; i++) {
      const t = -length / 2 + (i + 0.5) * step
      const pick = next()
      const tall = Math.min(6.4, H * 0.4)
      if (pick < 0.2) {
        const [w, d] = [step * 0.52, 0.2]
        quad('sheet', [p(t - w / 2, 0.05, d), p(t + w / 2, 0.05, d), p(t + w / 2, tall, d), p(t - w / 2, tall, d)], '#66727a')
        quad('sheet', [p(t - w / 2 - 0.4, tall, d + 0.12), p(t + w / 2 + 0.4, tall, d + 0.12), p(t + w / 2 + 0.4, tall + 0.4, d + 0.12), p(t - w / 2 - 0.4, tall + 0.4, d + 0.12)], '#c08a22', fine)
      } else if (pick < 0.34) {
        const c = p(t, 0, 0.75)
        fine.pipe('metal', [p(t, 1, 0.75), p(t, H - 0.6, 0.75), p(t, H + 1.6, -1.4)], 0.42, GALV, 10)
        fine.box('steel', c[0], 0, c[2], 1.5, 1.1, 1.5, '#69757c')
      } else if (pick < 0.46) {
        for (const dy of [0, 0.5, 1]) quad('sheet', [p(t - 1.5, H * 0.24 + dy, 0.34), p(t + 1.5, H * 0.24 + dy, 0.34), p(t + 1.5, H * 0.24 + dy + 0.3, 0.12), p(t - 1.5, H * 0.24 + dy + 0.3, 0.12)], GALV, fine)
      }
    }
  }
  const [hu, hv] = [L / 2, D / 2]
  side(L, nu, (t, y, o) => at(t, y, hv + o))
  side(L, nu, (t, y, o) => at(-t, y, -hv - o))
  side(D, nv, (t, y, o) => at(hu + o, y, -t))
  side(D, nv, (t, y, o) => at(-hu - o, y, t))

  /** Pitched roof over v0..v1 with its gable ends. */
  const pitched = (v0: number, v1: number, y: number, rise: number, u0 = -hu, u1 = hu) => {
    const m = (v0 + v1) / 2
    const o = 0.7
    quad('sheet', [at(u0 - o, y, v1 + o), at(u1 + o, y, v1 + o), at(u1 + o, y + rise, m), at(u0 - o, y + rise, m)], top)
    quad('sheet', [at(u1 + o, y, v0 - o), at(u0 - o, y, v0 - o), at(u0 - o, y + rise, m), at(u1 + o, y + rise, m)], top)
    mass.tri('sheet', at(u1 + 0.02, y - 0.02, v1), at(u1 + 0.02, y - 0.02, v0), at(u1 + 0.02, y + rise, m), wall)
    mass.tri('sheet', at(u0 - 0.02, y - 0.02, v0), at(u0 - 0.02, y - 0.02, v1), at(u0 - 0.02, y + rise, m), wall)
    for (const v of [v0 - o, v1 + o]) mass.beam('metal', at(u0 - o, y - 0.05, v), at(u1 + o, y - 0.05, v), 0.42, GALV)
    mass.beam('metal', at(u0 - o, y + rise + 0.06, m), at(u1 + o, y + rise + 0.06, m), 0.7, GALV, 0.2)
    // roof lights in every second bay
    for (let i = 1; i < nu; i += 2) {
      const u = u0 + ((i + 0.5) * (u1 - u0)) / nu
      for (const s of [-1, 1]) {
        const [va, vb] = [m + s * (v1 - m) * 0.82, m + s * (v1 - m) * 0.2]
        const [ya, yb] = [y + rise * 0.18 + 0.12, y + rise * 0.8 + 0.12]
        const p = [at(u - 0.9, ya, va), at(u + 0.9, ya, va), at(u + 0.9, yb, vb), at(u - 0.9, yb, vb)]
        quad('glass', s > 0 ? p : [p[1], p[0], p[3], p[2]], '#ffffff', fine)
      }
    }
  }
  const vents = (count: number, y: (v: number) => number, spread: number) => {
    for (let i = 0; i < count; i++) {
      const [u, v] = [(next() - 0.5) * L * 0.9, (next() - 0.5) * D * spread]
      const c = at(u, 0, v)
      const base = y(v)
      const kind = next()
      if (kind < 0.55) {
        const r = 0.7 + next() * 0.7
        mass.round('metal', c[0], c[2], base - 0.6, base + 1.6, r, r, GALV, 14, false)
        mass.lathe('metal', c[0], c[2], [[r * 1.45, base + 1.6], [r * 1.45, base + 1.9], [0, base + 2.6]], GALV, 14)
      } else if (kind < 0.8) box(mass, 'sheet', u, base - 0.6, v, 3 + next() * 3, 2.4 + next(), 2.4 + next() * 2, '#7f8a90')
      else mass.pipe('metal', [[c[0], base - 0.5, c[2]], [c[0], base + 3.4, c[2]], [c[0] + 1.5, base + 4.2, c[2]]], 0.4, GALV, 10)
    }
  }
  const area = L * D
  const roofTone = '#7b8184'
  if (b.roof === 'gable') {
    const rise = D * 0.13
    pitched(-hv, hv, H, rise)
    vents(Math.min(14, Math.round(area / 700)), (v) => H + rise * (1 - Math.abs(v) / hv), 0.8)
    box(mass, 'metal', 0, H + rise - 0.1, 0, L * 0.7, 1.3, 2.2, '#7f898e')
  } else if (b.roof === 'multi') {
    const n = b.spans ?? 2
    const step = D / n
    for (let i = 0; i < n; i++) pitched(-hv + i * step, -hv + (i + 1) * step, H, step * 0.15)
    for (let i = 0; i < n; i++) box(mass, 'metal', 0, H + step * 0.14, -hv + (i + 0.5) * step, L * 0.62, 1.2, 1.9, '#7f898e')
    vents(Math.min(16, Math.round(area / 800)), () => H + step * 0.06, 0.9)
  } else if (b.roof === 'monitor') {
    const rise = D * 0.09
    pitched(-hv, hv, H, rise)
    // raised lantern with glazing on both long sides
    const [w, u] = [D * 0.17, hu * 0.9]
    const [y0, y1] = [H + rise * 0.5, H + rise + 4.6]
    for (const s of [-1, 1]) {
      const p = [at(-u, y0, s * w), at(u, y0, s * w), at(u, y1, s * w), at(-u, y1, s * w)]
      quad('glass', s > 0 ? p : [p[1], p[0], p[3], p[2]], '#ffffff')
      for (let i = 0; i <= nu; i++) box(mass, 'steel', -u + (2 * u * i) / nu, y0, s * (w + 0.05), 0.35, y1 - y0, 0.3, FRAME)
    }
    for (const s of [-1, 1]) {
      const p = [at(s * u, y0, s * w), at(s * u, y0, -s * w), at(s * u, y1, -s * w), at(s * u, y1, s * w)]
      quad('sheet', p, wall)
    }
    pitched(-w, w, y1, w * 0.24, -u, u)
    vents(Math.min(12, Math.round(area / 1100)), (v) => H + rise * (1 - Math.abs(v) / hv), 0.86)
  } else if (b.roof === 'saw') {
    const n = Math.round(L / 17)
    const step = L / n
    const rise = 6.2
    for (let i = 0; i < n; i++) {
      const [a, c] = [-hu + i * step, -hu + (i + 1) * step]
      quad('sheet', [at(a, H, hv + 0.5), at(c, H + rise, hv + 0.5), at(c, H + rise, -hv - 0.5), at(a, H, -hv - 0.5)], top)
      quad('glass', [at(c, H + 0.7, hv), at(c, H + 0.7, -hv), at(c, H + rise - 0.3, -hv), at(c, H + rise - 0.3, hv)], '#ffffff')
      mass.tri('sheet', at(a, H, hv), at(c, H, hv), at(c, H + rise, hv), wall)
      mass.tri('sheet', at(c, H, -hv), at(a, H, -hv), at(c, H + rise, -hv), wall)
      mass.beam('metal', at(c, H + rise, -hv - 0.6), at(c, H + rise, hv + 0.6), 0.5, GALV)
      mass.beam('metal', at(c, H + 0.35, -hv), at(c, H + 0.35, hv), 0.8, GALV, 0.7)
    }
  } else {
    // flat roof behind a parapet, with coolers, ducts and a stair head
    quad('concrete', [at(-hu, H, hv), at(hu, H, hv), at(hu, H, -hv), at(-hu, H, -hv)], roofTone)
    for (const s of [-1, 1]) {
      box(mass, 'metal', 0, H - 0.2, s * hv, L + 0.6, 1.2, 0.4, GALV)
      box(mass, 'metal', s * hu, H - 0.2, 0, 0.4, 1.2, D, GALV)
    }
    box(mass, 'sheet', -hu * 0.62, H, 0, Math.min(6, L * 0.2), 3.2, Math.min(5, D * 0.4), wall)
    vents(Math.max(4, Math.min(12, Math.round(area / 260))), () => H + 0.6, 0.7)
    for (let i = 0; i < Math.min(5, L / 12); i++) {
      const u = -hu * 0.35 + i * 7
      if (u > hu - 3) break
      box(mass, 'metal', u, H + 0.5, hv * 0.3, 4.2, 2, 2.4, '#8b9498')
      const c = at(u, 0, hv * 0.3)
      mass.round('steel', c[0], c[2], H + 2.5, H + 2.9, 0.9, 0.9, '#2b3035', 14)
    }
    // tall blocks carry floor bands and a stair tower
    if (H > 40) {
      for (let y = 10; y < H - 4; y += 9.5) {
        for (const s of [-1, 1]) box(mass, 'steel', 0, y, s * (hv + 0.5), L + 1, 0.4, 1.1, FRAME)
        for (const s of [-1, 1]) box(mass, 'steel', s * (hu + 0.5), y, 0, 1.1, 0.4, D + 1, FRAME)
      }
      for (const [du, dv] of [[0, 0], [4.4, 0], [0, 4.4], [4.4, 4.4]]) box(mass, 'steel', hu + 1.4 + du, 0, -hv + 2 + dv, 0.4, H + 3, 0.4, FRAME)
      for (let y = 0, i = 0; y < H; y += 4.5, i++) {
        const [v0, v1] = i % 2 ? [-hv + 2.4, -hv + 6] : [-hv + 6, -hv + 2.4]
        mass.beam('steel', at(hu + 3.6, y, v0), at(hu + 3.6, y + 4.5, v1), 1.8, GALV, 0.24)
        box(mass, 'steel', hu + 3.6, y + 4.4, v1, 4.4, 0.2, 1.5, GALV)
      }
    }
  }
  const group = mass.build(b.id)
  const detail = fine.build(b.id + '-fine')
  detail.userData.far = 520
  group.add(detail)
  return group
}
