// The heavy plant outside the sheds: blast furnaces, stoves, stacks, cooling towers and cells,
// gas holders, tanks, water treatment, conveyors, pipe bridges, crane yards, stockpiles and the
// switchyard. Fixed plant only; there is no road or rail vehicle anywhere on the site.
import { Group } from 'three'
import { random } from '../plant/noise.ts'
import { HALL } from '../plant/layout.ts'
import { Batch, type P } from './batch.ts'
import {
  CLARIFIERS, COOLING_CELLS, COOLING_TOWERS, FURNACES, GAS_HOLDERS, OVER_ENTRANCE, PILES, ROADS, ROUTES, STACKS, TANKS, TRANSFER_TOWERS, YARDS, type Route,
} from './site.ts'

const STEEL = '#4d565c'
const DARK = '#2c3236'
const GALV = '#a3a9ab'
const AMBER = '#d39a22'
const CONCRETE = '#a19d94'

export type Mover = { kind: 'fan' | 'wheel'; x: number; y: number; z: number; r: number; speed: number; axis?: 'x' | 'z'; yaw?: number }
export type Plume = { x: number; y: number; z: number; r: number; rise: number; drift: number; strength: number; count: number; tone?: 'steam' | 'smoke' | 'fume' }
export const movers: Mover[] = []
export const plumes: Plume[] = []

const lerp = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

/** A square lattice tower. */
function lattice(b: Batch, x: number, z: number, w: number, y0: number, y1: number, step: number, color: string, leg = 0.5, w1 = w, key: 'steel' | 'lattice' = 'steel') {
  const at = (sx: number, sz: number, y: number): P => {
    const half = (w + ((w1 - w) * (y - y0)) / (y1 - y0)) / 2
    return [x + sx * half, y, z + sz * half]
  }
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
  for (const [sx, sz] of corners) b.beam(key, at(sx, sz, y0), at(sx, sz, y1), leg, color)
  for (let y = y0, i = 0; y < y1 - 0.5; y += step, i++) {
    const top = Math.min(y1, y + step)
    corners.forEach(([sx, sz], k) => {
      const [tx, tz] = corners[(k + 1) % 4]
      b.beam(key, at(sx, sz, top), at(tx, tz, top), leg * 0.6, color)
      if (i % 2) b.beam(key, at(sx, sz, y), at(tx, tz, top), leg * 0.45, color)
      else b.beam(key, at(tx, tz, y), at(sx, sz, top), leg * 0.45, color)
    })
  }
}

function rail(b: Batch, from: P, to: P, color = AMBER) {
  for (const h of [0.55, 1.1]) b.beam('steel', [from[0], from[1] + h, from[2]], [to[0], to[1] + h, to[2]], 0.07, color)
  const n = Math.max(1, Math.round(Math.hypot(to[0] - from[0], to[2] - from[2]) / 2.4))
  for (let i = 0; i <= n; i++) {
    const p = lerp(from, to, i / n)
    b.box('steel', p[0], p[1], p[2], 0.07, 1.1, 0.07, color)
  }
}

function furnace(b: Batch, fine: Batch, x: number, z: number, h: number, seed: number) {
  const s = h / 80
  const shell = (y: number) => (y < 14 * s ? '#5b4a41' : y < 44 * s ? '#7a5140' : '#5f5650')
  b.lathe('steel', x, z, [[8.2, 0], [8.2, 9 * s], [7.6, 13 * s], [9.4, 20 * s], [9.2, 24 * s], [6.4, 47 * s], [4.6, 52 * s], [3.2, 56 * s], [3.2, 60 * s]], shell, 32)
  // hot blast main round the belly
  const ring: P[] = Array.from({ length: 25 }, (_, i) => [x + Math.cos((i / 24) * Math.PI * 2) * 12, 17 * s, z + Math.sin((i / 24) * Math.PI * 2) * 12])
  b.pipe('steel', ring, 1.1, '#8a6c5a', 10)
  for (let i = 0; i < 12; i++) {
    const [c, d] = [Math.cos((i / 12) * Math.PI * 2), Math.sin((i / 12) * Math.PI * 2)]
    b.pipe('steel', [[x + c * 12, 16.6 * s, z + d * 12], [x + c * 10.4, 12.4 * s, z + d * 10.4], [x + c * 8, 11.4 * s, z + d * 8]], 0.42, '#8a6c5a', 8)
  }
  lattice(b, x, z, 25, 0, h * 0.74, 9 * s, STEEL, 0.95, 22)
  for (const y of [22, 32, 42, 52, 59]) {
    const w = 25 - (y / 60) * 3
    for (const [dx, dz, sx, sz] of [[0, w / 2, w, 2.6], [0, -w / 2, w, 2.6], [w / 2, 0, 2.6, w], [-w / 2, 0, 2.6, w]]) {
      b.box('steel', x + dx, y * s, z + dz, sx, 0.3, sz, '#565c5f')
      if (sx > sz) rail(fine, [x - w / 2, y * s + 0.3, z + dz + Math.sign(dz) * 1.3], [x + w / 2, y * s + 0.3, z + dz + Math.sign(dz) * 1.3])
      else rail(fine, [x + dx + Math.sign(dx) * 1.3, y * s + 0.3, z - w / 2], [x + dx + Math.sign(dx) * 1.3, y * s + 0.3, z + w / 2])
    }
  }
  // top gear, uptakes and the downcomer to the dust catcher
  lattice(b, x, z, 11, h * 0.74, h, 6 * s, STEEL, 0.55)
  b.box('sheet', x, h * 0.9, z, 9, h * 0.08, 8, '#626d73')
  const top = h * 0.9
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.pipe('steel', [[x + sx * 2.4, 57 * s, z + sz * 2.4], [x + sx * 5, 64 * s, z + sz * 5], [x + sx * 5, top, z + sz * 5], [x + sx * 1.5, top + 7, z + sz * 1.5]], 1, '#7d5b49', 10)
  const cx = x + 34
  b.pipe('steel', [[x, top + 7, z], [x + 9, top + 5, z], [cx - 2, 38 * s, z + 6], [cx, 33 * s, z + 6]], 1.7, '#7d5b49', 14)
  b.lathe('steel', cx, z + 6, [[1.4, 8 * s], [5.8, 16 * s], [5.8, 27 * s], [1.8, 33 * s]], '#74584a', 24)
  lattice(b, cx, z + 6, 11, 0, 17 * s, 8 * s, STEEL, 0.5)
  // three hot stoves with their chimney
  for (let i = 0; i < 3; i++) {
    const sx = x - 27 - i * 12
    const tall = 41 * s
    b.lathe('steel', sx, z + 4, [[4.7, 0], [4.7, tall], [4.3, tall + 2.6], [2.9, tall + 4.6], [0.4, tall + 5.4]], (y) => (y > tall ? '#8b7466' : '#77614f'), 26)
    for (const y of [10, 20, 30, 39]) b.lathe('steel', sx, z + 4, [[4.78, y * s], [5.05, y * s], [5.05, y * s + 0.35], [4.78, y * s + 0.35]], STEEL, 26)
    b.pipe('steel', [[sx, 14 * s, z + 8.6], [sx, 14 * s, z + 12], [x - 6, 14 * s, z + 12]], 1, '#8a6c5a', 10)
  }
  b.pipe('steel', [[x - 56, 14 * s, z + 12], [x - 12, 14 * s, z + 12], [x - 9, 17 * s, z + 8]], 1.15, '#8a6c5a', 12)
  b.round('concrete', x - 62, z, 0, 66 * s, 2.7, 1.9, '#8e8a83', 20)
  const next = random(seed)
  plumes.push({ x: x + 2, y: h, z, r: 5, rise: 42, drift: 46, strength: 0.3, count: 9, tone: 'steam' }, { x: x - 62, y: 66 * s, z, r: 2.6, rise: 46, drift: 70, strength: 0.16 + next() * 0.05, count: 9, tone: 'smoke' })
  // slag runner steam at the foot
  plumes.push({ x: x + 6, y: 12, z: z + 42, r: 7, rise: 30, drift: 26, strength: 0.32, count: 8 })
}

function coolingTower(b: Batch, x: number, z: number, r: number, h: number) {
  const profile: [number, number][] = []
  for (let i = 0; i <= 14; i++) {
    const t = i / 14
    const y = 8 + (h - 8) * t
    const w = (t - 0.76) / 0.76
    profile.push([r * 0.58 * Math.sqrt(1 + w * w * 1.72), y])
  }
  b.lathe('concrete', x, z, profile, (y) => (y > h * 0.94 ? '#8a867e' : '#b0aca3'), 48)
  b.lathe('concrete', x, z, profile.slice(9).map(([a, y]): [number, number] => [a - 0.7, y]).concat([[profile[14][0], h]]), '#5e5b55', 48, true)
  const base = profile[0][0]
  for (let i = 0; i < 36; i++) {
    const [a, c] = [(i / 36) * Math.PI * 2, ((i + 0.5) / 36) * Math.PI * 2]
    b.beam('concrete', [x + Math.cos(a) * (base + 1), 0, z + Math.sin(a) * (base + 1)], [x + Math.cos(c) * base, 8.2, z + Math.sin(c) * base], 0.7, '#98948b')
    b.beam('concrete', [x + Math.cos(c + 0.087) * (base + 1), 0, z + Math.sin(c + 0.087) * (base + 1)], [x + Math.cos(c) * base, 8.2, z + Math.sin(c) * base], 0.7, '#98948b')
  }
  b.round('water', x, z, 0, 0.9, base - 1, base - 1, '#2c3a3c', 40)
  b.lathe('concrete', x, z, [[base + 2.4, 0], [base + 2.4, 1.3], [base + 1.9, 1.3], [base + 1.9, 0]], '#8b877f', 48)
  plumes.push({ x, y: h - 2, z, r: r * 0.56, rise: 84, drift: 118, strength: 0.62, count: 26 })
}

function stacks(b: Batch) {
  for (const s of STACKS) {
    const n = 14
    for (let i = 0; i < n; i++) {
      const [t0, t1] = [i / n, (i + 1) / n]
      const r = (t: number) => s.r * (1.35 - 0.5 * t)
      const banded = s.band && i > n - 6
      b.round(banded ? 'steel' : 'concrete', s.x, s.z, s.h * t0, s.h * t1, r(t0), r(t1), banded ? (i % 2 ? '#c8c4bb' : '#a5402f') : '#a39e95', 24, i === n - 1)
    }
    for (const t of [0.55, 0.92]) b.lathe('steel', s.x, s.z, [[s.r * 0.95, s.h * t], [s.r + 1.5, s.h * t], [s.r + 1.5, s.h * t + 0.25], [s.r * 0.95, s.h * t + 0.25]], DARK, 20)
    b.box('sheet', s.x, 0, s.z + s.r + 4, 6, 7, 5, '#727d82')
    plumes.push({ x: s.x, y: s.h, z: s.z, r: s.r * 0.9, rise: 40, drift: 100, strength: s.x === -224 ? 0.2 : 0.24, count: 11, tone: 'smoke' })
  }
}

function cells(b: Batch, fine: Batch) {
  for (const row of COOLING_CELLS) {
    const long = row.n * row.pitch
    b.box('concrete', row.x, 0, row.z, long + 3, 1.6, 17, CONCRETE)
    for (let i = 0; i < row.n; i++) {
      const x = row.x - long / 2 + (i + 0.5) * row.pitch
      b.box('sheet', x, 5, row.z, row.pitch - 0.3, row.h - 5, 13.6, '#848f8c')
      // open louvred sides over the basin
      for (const s of [-1, 1]) {
        b.box('steel', x, 1.6, row.z + s * 5.4, row.pitch - 0.5, 3.4, 0.2, '#1d2224')
        for (let k = 0; k < 5; k++) fine.box('steel', x, 1.8 + k * 0.66, row.z + s * 6.5, row.pitch - 0.4, 0.09, 0.9, GALV)
      }
      for (const dx of [-row.pitch / 2 + 0.2, 0]) for (const s of [-1, 1]) b.box('steel', x + dx, 1.6, row.z + s * 6.7, 0.35, 3.6, 0.35, STEEL)
      b.lathe('metal', x, row.z, [[4.5, row.h], [4.1, row.h + 1.2], [4.4, row.h + 2.8]], GALV, 26)
      b.lathe('metal', x, row.z, [[4.4, row.h], [4, row.h + 1.2], [4.4, row.h + 2.8]], '#3b4144', 26, true)
      b.disc('steel', x, row.h + 0.15, row.z, 4.3, '#15191b', 26)
      movers.push({ kind: 'fan', x, y: row.h + 1.7, z: row.z, r: 3.8, speed: 2.4 + ((i * 7) % 5) * 0.12 })
      plumes.push({ x, y: row.h + 2.6, z: row.z, r: 3.6, rise: 24, drift: 28, strength: 0.34, count: 7 })
    }
    rail(fine, [row.x - long / 2, row.h, row.z + 6.6], [row.x + long / 2, row.h, row.z + 6.6])
    rail(fine, [row.x - long / 2, row.h, row.z - 6.6], [row.x + long / 2, row.h, row.z - 6.6])
    for (const s of [-1, 1]) b.pipe('steel', [[row.x - long / 2 - 5, 1.2, row.z + s * 9.6], [row.x + long / 2, 1.2, row.z + s * 9.6]], 0.7, '#4f7d8a', 12)
  }
}

function water(b: Batch, fine: Batch) {
  for (const c of CLARIFIERS) {
    b.lathe('concrete', c.x, c.z, [[c.r + 0.5, 0], [c.r + 0.5, c.h], [c.r, c.h], [c.r, 0]], '#96928a', 40)
    b.lathe('concrete', c.x, c.z, [[c.r, 0], [c.r, c.h]], '#7c786f', 40, true)
    b.disc('water', c.x, c.h - 0.6, c.z, c.r, '#31474a', 40)
    b.box('steel', c.x, c.h + 0.3, c.z, c.r * 2 + 1, 0.35, 1.5, STEEL)
    for (const s of [-1, 1]) rail(fine, [c.x - c.r, c.h + 0.6, c.z + s * 0.75], [c.x + c.r, c.h + 0.6, c.z + s * 0.75])
    b.round('steel', c.x, c.z, c.h, c.h + 2.4, 0.9, 0.9, '#4f7d8a', 14)
  }
  // open settling basins beside the round ones
  for (const [x, z, w, d] of [[-150, -96, 24, 30], [230, 150, 46, 22]]) {
    b.box('concrete', x, 0, z, w + 1.4, 1.2, d + 1.4, '#8f8b83')
    b.box('water', x, 1.1, z, w, 0.16, d, '#2f4448')
    for (let i = 1; i < 3; i++) b.box('concrete', x - w / 2 + (w * i) / 3, 0, z, 0.6, 1.5, d, '#9a968d')
  }
}

function tanks(b: Batch, fine: Batch) {
  for (const t of TANKS) {
    const white = t.h > 15
    const color = white ? '#c3c4bf' : t.x > 500 ? '#a9adaa' : '#7f8d90'
    b.lathe('steel', t.x, t.z, [[t.r, 0.3], [t.r, t.h], [t.r * 0.62, t.h + t.r * 0.2], [0, t.h + t.r * 0.28]], color, 32)
    b.round('concrete', t.x, t.z, 0, 0.3, t.r + 1, t.r + 1, '#8c8880', 32)
    for (let y = 2.4; y < t.h; y += 2.4) b.lathe('steel', t.x, t.z, [[t.r + 0.02, y], [t.r + 0.09, y + 0.04], [t.r + 0.02, y + 0.08]], '#6a7274', 32)
    for (let i = 0; i < 16; i++) {
      const [a, c] = [i / 16, (i + 1) / 16].map((k) => k * 2.6)
      const p = (q: number, k: number): P => [t.x + Math.cos(q) * (t.r + 0.6), 0.3 + (t.h * k) / 16, t.z + Math.sin(q) * (t.r + 0.6)]
      fine.beam('steel', p(a, i), p(c, i + 1), 0.9, GALV, 0.12)
    }
    rail(fine, [t.x - t.r * 0.6, t.h + 0.6, t.z], [t.x + t.r * 0.6, t.h + 0.6, t.z])
  }
  for (const g of GAS_HOLDERS) {
    b.lathe('steel', g.x, g.z, [[g.r, 0], [g.r, g.h * 0.92], [g.r * 0.7, g.h * 0.98], [0, g.h]], (y) => (y > g.h * 0.78 && y < g.h * 0.86 ? '#a98b45' : '#7d8a80'), 48)
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2
      b.box('steel', g.x + Math.cos(a) * (g.r + 0.5), 0, g.z + Math.sin(a) * (g.r + 0.5), 0.7, g.h * 0.93, 0.7, '#5d6964', -a)
    }
    for (const y of [0.25, 0.5, 0.75, 0.93]) b.lathe('steel', g.x, g.z, [[g.r + 0.3, g.h * y], [g.r + 1.6, g.h * y], [g.r + 1.6, g.h * y + 0.4], [g.r + 0.3, g.h * y + 0.4]], '#5d6964', 48)
  }
}

/** A covered or open belt gallery between two points, on trestles down to the ground. */
function conveyor(b: Batch, fine: Batch, r: Route, open: boolean) {
  const [a, c] = [r.from, r.to]
  const flat = Math.hypot(c[0] - a[0], c[2] - a[2])
  const [ex, ez] = [(c[0] - a[0]) / flat, (c[2] - a[2]) / flat]
  const side = (p: P, s: number, up = 0): P => [p[0] - ez * s, p[1] + up, p[2] + ex * s]
  const run = (key: 'steel' | 'sheet' | 'metal', s: number, up: number, w: number, h: number, color: string, target = b) => target.beam(key, side(a, s, up), side(c, s, up), w, color, h)
  // trussed bridge
  for (const s of [-2.6, 2.6]) {
    run('steel', s, -2.2, 0.42, 0.42, STEEL)
    run('steel', s, 0, 0.42, 0.42, STEEL)
    const n = Math.round(flat / 4.5)
    for (let i = 0; i < n; i++) {
      const [p, q] = [lerp(a, c, i / n), lerp(a, c, (i + 1) / n)]
      b.beam('steel', side(p, s, i % 2 ? 0 : -2.2), side(q, s, i % 2 ? -2.2 : 0), 0.2, STEEL)
      if (i % 2 === 0) b.beam('steel', side(p, -2.6, -2.2), side(p, 2.6, -2.2), 0.2, STEEL)
    }
  }
  run('steel', 0, -0.12, 5.4, 0.12, '#5c6467')
  if (open) {
    // troughed belt with its idlers, walkways and rails
    run('steel', 0, 0.72, 1.9, 0.1, '#1b1d1e')
    for (const s of [-1.1, 1.1]) run('steel', s, 0.62, 0.14, 0.3, '#8a7434')
    const n = Math.round(flat / 3)
    for (let i = 0; i < n; i++) {
      const p = lerp(a, c, i / n)
      fine.beam('steel', side(p, -1.15, 0.05), side(p, -1.15, 0.65), 0.1, STEEL)
      fine.beam('steel', side(p, 1.15, 0.05), side(p, 1.15, 0.65), 0.1, STEEL)
      fine.beam('steel', side(p, -1.1, 0.52), side(p, 1.1, 0.52), 0.14, '#8b9194')
    }
    for (const s of [-2.6, 2.6]) {
      run('steel', s, 0.6, 0.08, 0.08, AMBER, fine)
      run('steel', s, 1.1, 0.08, 0.08, AMBER, fine)
      for (let i = 0; i <= flat / 3; i++) {
        const p = lerp(a, c, (i * 3) / flat)
        fine.beam('steel', side(p, s, 0), side(p, s, 1.1), 0.08, AMBER)
      }
      // hoops of the wind guard, every so often
    }
    for (let i = 1; i < flat / 24; i++) {
      const p = lerp(a, c, (i * 24) / flat)
      for (const s of [-2.6, 2.6]) b.beam('steel', side(p, s, 0), side(p, s, 3.4), 0.18, STEEL)
      b.beam('steel', side(p, -2.6, 3.4), side(p, 2.6, 3.4), 0.18, STEEL)
      b.box('glow', side(p, 0, 3.2)[0], side(p, 0, 3.2)[1], side(p, 0, 3.2)[2], 0.5, 0.06, 0.2, [6, 4.6, 2.6])
    }
    b.pipe('metal', [side(a, 3.2, -0.6), side(c, 3.2, -0.6)], 0.22, GALV, 8)
  } else {
    for (const s of [-2.75, 2.75]) {
      run('sheet', s, 0.65, 0.12, 1.3, '#87939a')
      run('sheet', s, 2.7, 0.12, 1, '#87939a')
    }
    for (const s of [-2.7, 2.7]) b.beam('glass', side(a, s, 1.75), side(c, s, 1.75), 0.08, '#ffffff', 0.9)
    run('sheet', 0, 3.3, 6.1, 0.14, '#a4adb0')
  }
  // trestles
  const n = Math.max(1, Math.round(flat / 38))
  for (let i = 1; i < n; i++) {
    const p = lerp(a, c, i / n)
    if (ROADS.some((d) => (d.along === 'x' ? Math.abs(p[2] - d.z) : Math.abs(p[0] - d.x)) < d.width / 2 + 3)) continue
    if (p[0] > HALL.from - 6 && p[0] < HALL.to + 6 && p[2] > HALL.back - 6 && p[2] < HALL.front + 6) continue
    const spread = 2.6 + p[1] * 0.09
    for (const s of [-1, 1]) {
      b.beam('steel', side([p[0], 0, p[2]], s * spread), side(p, s * 2.6, -2.2), 0.6, STEEL)
      const f = side([p[0], 0, p[2]], s * spread)
      b.box('concrete', f[0], 0, f[2], 1.8, 0.8, 1.8, CONCRETE)
    }
    const h = p[1] - 2.2
    const levels = Math.max(2, Math.round(h / 8))
    for (let k = 0; k < levels; k++) {
      const at = (q: number, s: number): P => {
        const w = spread + (2.6 - spread) * (q / levels)
        return side([p[0], (h * q) / levels, p[2]], s * w)
      }
      b.beam('steel', at(k, k % 2 ? 1 : -1), at(k + 1, k % 2 ? -1 : 1), 0.26, STEEL)
      b.beam('steel', at(k + 1, -1), at(k + 1, 1), 0.3, STEEL)
    }
  }
}

function towers(b: Batch, fine: Batch) {
  for (const t of TRANSFER_TOWERS) {
    lattice(b, t.x, t.z, t.w, 0, t.h - 12, 7, STEEL, 0.7)
    b.box('sheet', t.x, t.h - 13, t.z, t.w + 1.5, 11, t.d + 1.5, '#7c888e')
    b.box('glass', t.x, t.h - 7.4, t.z, t.w + 1.62, 2.2, t.d - 2, '#ffffff')
    b.box('sheet', t.x, t.h - 2, t.z, t.w + 2.4, 0.4, t.d + 2.4, '#a4adb0')
    b.box('steel', t.x, t.h - 13.4, t.z, t.w + 4.4, 0.4, t.d + 4.4, '#565e62')
    for (const s of [-1, 1]) {
      rail(fine, [t.x - t.w / 2 - 2.1, t.h - 13, t.z + s * (t.d / 2 + 2.1)], [t.x + t.w / 2 + 2.1, t.h - 13, t.z + s * (t.d / 2 + 2.1)])
      rail(fine, [t.x + s * (t.w / 2 + 2.1), t.h - 13, t.z - t.d / 2 - 2.1], [t.x + s * (t.w / 2 + 2.1), t.h - 13, t.z + t.d / 2 + 2.1])
    }
    // stair up one side
    for (let y = 0, i = 0; y < t.h - 14; y += 4.4, i++) {
      const [z0, z1] = i % 2 ? [t.z - 4, t.z + 4] : [t.z + 4, t.z - 4]
      fine.beam('steel', [t.x + t.w / 2 + 1.4, y, z0], [t.x + t.w / 2 + 1.4, Math.min(t.h - 13, y + 4.4), z1], 1.2, GALV, 0.16)
    }
    // winding gear on the roof: the sheaves turn (see motion)
    for (const s of [-1, 1]) {
      b.beam('steel', [t.x - 3, t.h - 1.6, t.z + s * 1.6], [t.x, t.h + 3, t.z + s * 1.6], 0.4, AMBER)
      b.beam('steel', [t.x + 3, t.h - 1.6, t.z + s * 1.6], [t.x, t.h + 3, t.z + s * 1.6], 0.4, AMBER)
    }
    b.box('steel', t.x - 4.6, t.h - 1.6, t.z, 2.2, 1.8, 3, '#3d6a88')
    movers.push({ kind: 'wheel', x: t.x, y: t.h + 3, z: t.z, r: 2.5, speed: 1.5, axis: 'z' })
  }
}

/** A pipe bridge: portal frames with two decks of pipes and a cable tray. */
function pipes(b: Batch, fine: Batch, r: Route, climbs: boolean) {
  const alongX = r.from[2] === r.to[2]
  const length = alongX ? r.to[0] - r.from[0] : r.to[2] - r.from[2]
  const n = Math.round(Math.abs(length) / 13.2)
  const at = (t: number, y: number, s: number): P => (alongX ? [r.from[0] + length * t, y, r.from[2] + s] : [r.from[0] + s, y, r.from[2] + length * t])
  const base = r.from[1]
  const over = OVER_ENTRANCE
  const [t0, t1] = climbs ? [(over.x0 - r.from[0]) / length, (over.x1 - r.from[0]) / length] : [2, 2]
  const inGap = (t: number) => t > t0 + 0.004 && t < t1 - 0.004
  const frames = new Set<number>()
  for (let i = 0; i <= n; i++) if (!inGap(i / n)) frames.add(i / n)
  if (climbs) frames.add(t0).add(t1)
  for (const t of frames) {
    const p = at(t, 0, 0)
    if (ROADS.some((d) => (d.along === 'x' ? Math.abs(p[2] - d.z) : Math.abs(p[0] - d.x)) < d.width / 2 + 2)) continue
    const tall = climbs && (t === t0 || t === t1) ? over.deck + 4 : base + 2.6
    for (const s of [-2.6, 2.6]) {
      const f = at(t, 0, s)
      b.box('steel', f[0], 0, f[2], 0.42, tall, 0.42, STEEL)
      b.box('concrete', f[0], 0, f[2], 1.1, 0.7, 1.1, CONCRETE)
    }
    for (const y of tall > base + 3 ? [base - 0.3, base + 2.3, over.deck - 0.3, over.deck + 2.4] : [base - 0.3, base + 2.3]) b.beam('steel', at(t, y, -3), at(t, y, 3), 0.36, STEEL)
    b.beam('steel', at(t, 1, -2.6), at(t, base - 0.6, 2.6), 0.16, STEEL)
  }
  const deck: [number, number, number, string, 'steel' | 'metal'][] = [
    [-1.9, 0.55, 0.62, '#b3b6b2', 'metal'], [-0.3, 0.42, 0.45, '#5f8f7c', 'steel'], [0.85, 0.32, 0.3, '#a65a3a', 'steel'], [1.7, 0.3, 0.28, '#4a7e93', 'steel'], [2.35, 0.24, 0.2, '#c79a3c', 'steel'],
    [-1.7, 3.05, 0.44, '#b3b6b2', 'metal'], [-0.4, 2.95, 0.34, '#7b8b8f', 'steel'], [0.7, 2.86, 0.24, '#5f8f7c', 'steel'],
  ]
  for (const [s, dy, radius, color, key] of deck) {
    const y = base + dy
    if (!climbs) {
      b.pipe(key, [at(0, y, s), at(1, y, s)], radius, color, 12)
      continue
    }
    const high = over.deck + dy
    const [a, c] = [t0 + (s + 3) * 0.0004, t1 - (s + 3) * 0.0004]
    b.pipe(key, [at(0, y, s), at(a, y, s), at(a, high, s), at(c, high, s), at(c, y, s), at(1, y, s)], radius, color, 12)
  }
  const tray = (ta: number, tb: number, y: number) => {
    b.beam('metal', at(ta, y, 1.9), at(tb, y, 1.9), 1.3, GALV, 0.16)
    b.beam('steel', at(ta, y + 0.14, 1.9), at(tb, y + 0.14, 1.9), 0.9, '#1e2123', 0.16)
  }
  if (climbs) {
    tray(0, t0, base + 2.7), tray(t0, t1, over.deck + 2.8), tray(t1, 1, base + 2.7)
    // the bridge over the way in: trussed, with a walkway
    for (const s of [-2.8, 2.8]) for (const y of [over.deck - 0.4, over.deck + 3.6]) b.beam('steel', at(t0, y, s), at(t1, y, s), 0.4, STEEL)
    const k = 10
    for (let i = 0; i < k; i++) for (const s of [-2.8, 2.8]) {
      const [q0, q1] = [t0 + ((t1 - t0) * i) / k, t0 + ((t1 - t0) * (i + 1)) / k]
      b.beam('steel', at(q0, i % 2 ? over.deck + 3.6 : over.deck - 0.4, s), at(q1, i % 2 ? over.deck - 0.4 : over.deck + 3.6, s), 0.24, STEEL)
    }
    b.beam('steel', at(t0, over.deck - 0.3, 3.7), at(t1, over.deck - 0.3, 3.7), 1.4, '#5c6467', 0.1)
    rail(fine, at(t0, over.deck - 0.25, 4.35), at(t1, over.deck - 0.25, 4.35))
    for (let i = 1; i < 6; i++) {
      const p = at(t0 + ((t1 - t0) * i) / 6, over.deck - 0.7, 3.2)
      b.box('steel', p[0], p[1], p[2], 0.7, 0.2, 0.5, DARK)
      b.box('glow', p[0], p[1] - 0.03, p[2], 0.6, 0.04, 0.4, [7, 5.2, 2.8])
    }
  } else tray(0, 1, base + 2.7)
  // supports that tie longitudinally, and valves now and then
  for (const s of [-2.6, 2.6]) for (const [a, c] of climbs ? [[0, t0], [t1, 1]] : [[0, 1]]) b.beam('steel', at(a, base - 0.5, s), at(c, base - 0.5, s), 0.3, STEEL)
  for (let i = 2; i < n; i += 5) {
    const t = i / n + 0.01
    if (inGap(t)) continue
    const p = at(t, base + 0.42, -0.3)
    fine.box('steel', p[0], p[1] - 0.6, p[2], 1, 1.2, 1.2, '#3d6a88')
    fine.pipe('steel', [p, [p[0], p[1] + 1.3, p[2]]], 0.12, AMBER, 8)
    fine.pipe('metal', [at(t, base + 0.55, -1.9), at(t, base + 0.55, -4.4), at(t, 0.4, -4.4)], 0.2, GALV, 8)
  }
  if (alongX) plumes.push({ x: r.from[0] + Math.abs(length) * 0.31, y: base + 3, z: r.from[2], r: 1.2, rise: 13, drift: 11, strength: 0.34, count: 7 })
}

/** Fixed gantry cranes on their runways, slab stacks and coil rows. */
function yards(b: Batch, fine: Batch) {
  const next = random(44)
  for (const y of YARDS) {
    const z = (y.z0 + y.z1) / 2
    const span = y.z1 - y.z0
    b.box('concrete', (y.x0 + y.x1) / 2, -0.05, z, y.x1 - y.x0 + 6, 0.09, span + 8, '#7d7a72')
    for (const s of [y.z0, y.z1]) {
      for (let x = y.x0; x <= y.x1 + 1; x += 15) {
        b.box('steel', x, 0, s, 0.8, y.h, 0.8, STEEL)
        b.box('concrete', x, 0, s, 1.9, 0.8, 1.9, CONCRETE)
        if (x + 15 <= y.x1 + 1 && ((x - y.x0) / 15) % 3 === 0) {
          b.beam('steel', [x, 0.8, s], [x + 15, y.h - 0.6, s], 0.24, STEEL)
          b.beam('steel', [x + 15, 0.8, s], [x, y.h - 0.6, s], 0.24, STEEL)
        }
      }
      b.beam('steel', [y.x0 - 1, y.h + 0.5, s], [y.x1 + 1, y.h + 0.5, s], 0.6, STEEL, 1.3)
      b.beam('steel', [y.x0 - 1, y.h + 1.25, s], [y.x1 + 1, y.h + 1.25, s], 0.16, '#8c8078', 0.2)
    }
    for (const x of y.cranes) {
      const top = y.h + 2.6
      for (const dx of [-2, 2]) b.box('steel', x + dx, top, z, 0.9, 1.9, span + 2, AMBER)
      for (const s of [y.z0, y.z1]) b.box('steel', x, y.h + 1.35, s, 7.4, 1.3, 1.3, AMBER)
      const t = z + (next() - 0.5) * span * 0.6
      b.box('steel', x, top + 1.9, t, 5.4, 0.7, 4, AMBER)
      b.box('steel', x - 0.8, top + 2.6, t, 2, 1.4, 1.8, '#3d6a88')
      b.round('steel', x + 1.4, t, top + 2.6, top + 3.8, 0.8, 0.8, DARK, 14)
      for (const dx of [-1, 1]) for (const dz of [-0.5, 0.5]) b.beam('steel', [x + dx, top, t + dz], [x + dx, 8, t + dz], 0.08, DARK)
      b.box('steel', x, 6.7, t, 3.4, 1.3, 1.3, AMBER)
      b.box('sheet', x + 3.2, y.h - 1.6, y.z0 + 3, 2.4, 2.6, 2.6, '#c1c5c4')
      rail(fine, [x + 2.7, top + 1.9, y.z0], [x + 2.7, top + 1.9, y.z1])
    }
    if (y.id === 'slab') {
      for (let x = y.x0 + 10; x < y.x1 - 8; x += 13) for (let s = y.z0 + 8; s < y.z1 - 6; s += 7.5) {
        if (next() < 0.16) continue
        const n = 2 + Math.floor(next() * 9)
        const hot = next() < 0.12
        for (let k = 0; k < n; k++) b.box('steel', x + (next() - 0.5) * 0.4, 0.1 + k * 0.42, s + (next() - 0.5) * 0.24, 10.4, 0.27, 1.9, hot && k > n - 3 ? '#7a3a24' : next() < 0.4 ? '#4a4140' : '#5a4a43')
      }
    } else {
      for (let x = y.x0 + 6; x < y.x1 - 4; x += 3.3) for (let s = y.z0 + 7; s < y.z1 - 4; s += 5.2) {
        if (next() < 0.2) continue
        coil(b, x, s, 0.1, 1 + next() * 0.12, 1.7)
        if (next() < 0.3) coil(b, x + 1.65, s, 1.76, 1, 1.7)
      }
    }
  }
}

/** A coil lying with its eye along z. */
export function coil(b: Batch, x: number, z: number, y: number, r: number, w: number, color = '#6d6f72') {
  const n = 18
  const p = (i: number, radius: number, s: number): P => [x + Math.cos((i / n) * Math.PI * 2) * radius, y + r + Math.sin((i / n) * Math.PI * 2) * radius, z + (s * w) / 2]
  for (let i = 0; i < n; i++) {
    b.face('metal', p(i, r, 1), p(i, r, -1), p(i + 1, r, -1), p(i + 1, r, 1), color)
    b.face('metal', p(i, 0.38, 1), p(i, r, 1), p(i + 1, r, 1), p(i + 1, 0.38, 1), '#55575a')
    b.face('metal', p(i, r, -1), p(i, 0.38, -1), p(i + 1, 0.38, -1), p(i + 1, r, -1), '#55575a')
  }
}

function piles(b: Batch) {
  const next = random(91)
  for (const p of PILES) {
    // ridges built by the stacker: a row of overlapping cones
    const n = Math.round(p.w / 13)
    for (let i = 0; i < n; i++) {
      const x = p.x - p.w / 2 + ((i + 0.5) * p.w) / n
      const h = p.h * (0.84 + next() * 0.2)
      b.round('soil', x, p.z + (next() - 0.5) * 3, -0.1, h, p.d / 2, 0.6, p.tone, 18, false)
    }
    // stacker boom beside each ridge
    const x = p.x + (next() - 0.5) * p.w * 0.5
    const z = p.z + p.d / 2 + 6
    lattice(b, x, z, 6, 0, 16, 5.4, AMBER, 0.5, 4)
    b.beam('steel', [x, 16, z + 10], [x, 25, z - p.d / 2 - 8], 1.8, AMBER, 1)
    b.beam('steel', [x, 27, z], [x, 25, z - p.d / 2 - 6], 0.2, DARK)
    b.beam('steel', [x, 16, z], [x, 27, z], 0.7, AMBER)
    b.box('concrete', x, 14, z + 10, 4, 4, 4, '#77736b')
  }
  // low walls along the stockyard
  for (const z of [-664, -738, -806]) b.box('concrete', -760, 0, z, 236, 2.2, 1, '#807c74')
}

function switchyard(b: Batch, fine: Batch) {
  const [x0, z0] = [226, -88]
  b.box('soil', x0 + 32, -0.05, z0 + 8, 74, 0.12, 44, '#8a857a')
  for (let i = 0; i < 4; i++) {
    const x = x0 + i * 18
    // transformer with radiators, conservator and bushings
    b.box('steel', x, 0.4, z0 + 20, 6, 4, 3.8, '#6c7a80')
    b.box('concrete', x, 0, z0 + 20, 9, 0.5, 7, '#8c8880')
    for (const s of [-1, 1]) for (let k = 0; k < 7; k++) b.box('metal', x - 2.4 + k * 0.8, 0.9, z0 + 20 + s * 2.7, 0.16, 3, 1.4, '#87939a')
    b.pipe('steel', [[x - 2.6, 5.4, z0 + 19], [x + 2.6, 5.4, z0 + 19]], 0.6, '#6c7a80', 12)
    for (const dx of [-1.6, 0, 1.6]) {
      b.round('steel', x + dx, z0 + 21, 4.4, 6.6, 0.22, 0.1, '#7a3f2b', 10)
      fine.pipe('metal', [[x + dx, 6.6, z0 + 21], [x + dx, 8.6, z0 + 14], [x + dx, 9.4, z0 + 4]], 0.05, GALV, 6)
    }
    b.box('concrete', x + 9, 0, z0 + 20, 0.5, 5.6, 8, '#9a968d')
  }
  for (const z of [z0 + 4, z0 - 9]) {
    for (let i = 0; i < 5; i++) lattice(b, x0 - 9 + i * 18, z, 1.4, 0, 11, 2.2, '#7d8488', 0.18, 0.8, 'lattice')
    b.beam('steel', [x0 - 9, 10.6, z], [x0 + 63, 10.6, z], 0.5, GALV)
  }
  // incoming line on pylons, out to the horizon
  const line: P[] = [[284, 0, -120], [330, 0, -360], [200, 0, -720], [140, 0, -1120], [60, 0, -1640]]
  for (const [i, [x, , z]] of line.entries()) {
    const h = i ? 44 : 22
    lattice(b, x, z, i ? 7 : 4, 0, h, 6, '#7d8488', 0.36, 1.2, 'lattice')
    if (i) for (const y of [h - 14, h - 7, h - 1]) b.beam('lattice', [x - 8, y, z], [x + 8, y, z], 0.5, GALV)
    if (!i) continue
    const [px, , pz] = line[i - 1]
    const ph = i > 1 ? 44 : 22
    for (const s of [-7.6, 7.6]) for (const dy of [14, 7, 1]) {
      const n = 10
      let last: P | null = null
      for (let k = 0; k <= n; k++) {
        const t = k / n
        const drop = 4 * t * (1 - t) * 8
        const q: P = [px + (x - px) * t + s, ph - dy * (ph / 44) + (h - ph) * t - drop, pz + (z - pz) * t]
        if (last) fine.beam('steel', last, q, 0.09, '#33383b')
        last = q
      }
    }
  }
}

/** Slab transfer from the caster and coil gallery to finishing: they join the mill's ends. */
function links(b: Batch, fine: Batch) {
  const gallery = (x0: number, x1: number, z: number, w: number, h: number) => {
    const m = (x0 + x1) / 2
    b.box('concrete', m, 0, z, x1 - x0, 1.1, w, '#86827a')
    for (const s of [-1, 1]) {
      b.box('sheet', m, 1.1, z + (s * w) / 2, x1 - x0, h * 0.42, 0.24, '#6d7980')
      b.box('glass', m, 1.1 + h * 0.42, z + (s * w) / 2, x1 - x0, h * 0.28, 0.14, '#ffffff')
      b.box('sheet', m, 1.1 + h * 0.7, z + (s * w) / 2, x1 - x0, h * 0.3 - 1.1, 0.24, '#98a3a8')
      const p: P[] = [[x0, h, z + s * (w / 2 + 0.6)], [x1, h, z + s * (w / 2 + 0.6)], [x1, h + 1.6, z], [x0, h + 1.6, z]]
      if (s > 0) b.face('sheet', p[0], p[1], p[2], p[3], '#a9afb1')
      else b.face('sheet', p[1], p[0], p[3], p[2], '#a9afb1')
      for (let x = x0; x <= x1; x += (x1 - x0) / 6) b.box('steel', x, 0, z + s * (w / 2 + 0.2), 0.44, h, 0.44, STEEL)
    }
  }
  gallery(-338, HALL.from - 0.6, 0, 9.5, 8.6)
  gallery(HALL.to + 0.6, 344, 8.5, 9, 7.8)
  // overhead walkway from the offices to the hall's gallery
  for (const s of [-1, 1]) {
    b.beam('steel', [40 + s * 1.7, 9, HALL.front + 0.8], [40 + s * 1.7, 9, 113], 0.3, STEEL)
    b.beam('steel', [40 + s * 1.7, 12, HALL.front + 0.8], [40 + s * 1.7, 12, 113], 0.3, STEEL)
    b.beam('glass', [40 + s * 1.72, 10.6, HALL.front + 0.8], [40 + s * 1.72, 10.6, 113], 0.08, '#ffffff', 1.7)
  }
  b.beam('steel', [40, 9, HALL.front + 0.8], [40, 9, 113], 3.6, '#59626a', 0.24)
  b.beam('sheet', [40, 12.2, HALL.front + 0.8], [40, 12.2, 113], 4.2, '#a9afb1', 0.16)
  for (const z of [74, 92]) for (const s of [-1, 1]) b.box('steel', 40 + s * 1.7, 0, z, 0.5, 9, 0.5, STEEL)
  // lamp posts along the front road, and tall masts over the yards
  for (let x = -280; x <= 290; x += 38) {
    if (Math.abs(x - 122) < 46) continue
    b.round('steel', x, 73.4, 0, 9.4, 0.14, 0.09, GALV, 10)
    fine.beam('steel', [x, 9.3, 73.4], [x, 9.7, 75.6], 0.1, GALV)
    b.box('steel', x, 9.6, 75.9, 0.42, 0.14, 1, DARK)
  }
  for (const [x, z] of [[-320, -150], [84, -150], [-120, -250], [340, 150], [330, -100], [-360, 86], [330, 40], [-720, 100], [700, 60]]) {
    lattice(b, x, z, 2.2, 0, 34, 3.4, '#7d8488', 0.2, 1, 'lattice')
    b.box('steel', x, 34, z, 4.4, 0.4, 2.4, STEEL)
    for (const s of [-1.4, 0, 1.4]) b.box('steel', x + s, 33.2, z + 1, 1, 0.8, 0.5, DARK)
  }
  // fence between the footway and the road, open at the way in
  for (const [x0, x1] of [[-290, 86], [139, 290]]) {
    for (const h of [0.5, 1.05]) b.beam('steel', [x0, h, 59.4], [x1, h, 59.4], 0.07, AMBER)
    for (let x = x0; x <= x1; x += 3) fine.box('steel', x, 0, 59.4, 0.08, 1.1, 0.08, AMBER)
  }
  // equipment along the foot of the front wall: small transformers, hydrants, cable boxes
  const next = random(17)
  for (let x = -286; x < 290; x += 15) {
    if (Math.abs(x + 5 - 112.5) < 16) continue
    const pick = next()
    if (pick < 0.3) {
      b.box('steel', x + 5, 0, 46.4, 3, 2.4, 1.6, '#5f7a70')
      for (let k = 0; k < 6; k++) fine.box('steel', x + 3.9 + k * 0.45, 0.5, 47.35, 0.1, 1.6, 0.3, DARK)
    } else if (pick < 0.5) {
      b.round('steel', x + 4, 46.6, 0, 1.1, 0.18, 0.18, '#b0392b', 10)
      b.box('steel', x + 6, 0, 45.6, 1.1, 1.9, 0.5, '#a9adaa')
    } else if (pick < 0.62) b.round('steel', x + 5, 46.6, 0, 3.4, 1.2, 1.2, '#b1b4b0', 18)
  }
}

export function buildWorks() {
  movers.length = plumes.length = 0
  const root = new Group()
  root.name = 'works'
  const part = (name: string, make: (mass: Batch, fine: Batch) => void, far = 420) => {
    const [mass, fine] = [new Batch(), new Batch()]
    make(mass, fine)
    const group = mass.build(name)
    const detail = fine.build(name + '-fine')
    detail.userData.far = far
    group.add(detail)
    root.add(group)
  }
  FURNACES.forEach((f, i) => part(`furnace-${i}`, (m, d) => furnace(m, d, f.x, f.z, f.h, i)))
  part('cooling-towers', (m) => COOLING_TOWERS.forEach((t) => coolingTower(m, t.x, t.z, t.r, t.h)))
  part('stacks', stacks)
  part('cooling-cells', cells, 260)
  part('water', water, 240)
  part('tanks', tanks, 300)
  for (const r of ROUTES) part(r.id, (m, d) => (r.kind === 'conveyor' ? conveyor(m, d, r, r.id === 'C1') : pipes(m, d, r, r.id === 'P1')), 300)
  part('transfer-towers', towers, 300)
  part('yards', yards, 300)
  part('stockyard', piles)
  part('switchyard', switchyard, 700)
  part('links', links, 260)
  // roof vents of the mill itself and the caster breathe as well
  for (const x of [-210, -115, 25, 70]) plumes.push({ x, y: 34.4, z: 6, r: 3.4, rise: 22, drift: 34, strength: 0.17, count: 7 })
  plumes.push({ x: -440, y: 48, z: -6, r: 6, rise: 34, drift: 52, strength: 0.3, count: 9 }, { x: -640, y: 86, z: -66, r: 6, rise: 48, drift: 66, strength: 0.34, count: 10 })
  return root
}
