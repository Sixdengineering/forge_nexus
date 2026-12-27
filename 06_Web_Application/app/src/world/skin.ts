// The outside of the mill hall, on the same columns, windows, skylights and ridge as the inside,
// and the real opening in its front wall with the doors that close it.
import { BoxGeometry, Group, Mesh, PlaneGeometry } from 'three'
import { backBays, chunks, frontBays, SILL } from '../plant/facade.ts'
import { HALL } from '../plant/layout.ts'
import { Batch, type P } from './batch.ts'
import { bayNumber, ENTRANCE, PORTS } from './site.ts'
import { numberBoards, signPlate } from './signs.ts'
import { siteMaterials } from './surfaces.ts'
import { BufferAttribute } from 'three'
import { tone } from './surfaces.ts'

const { from: X0, to: X1, back: Z0, front: Z1, eave: EAVE, ridge: RIDGE, bay: BAY } = HALL
const MID = (Z0 + Z1) / 2
const HALF = (Z1 - Z0) / 2
export const LOOK = { wall: '#a9b0b2', lower: '#70777a', frame: '#363e45', amber: '#d99a1c', roof: '#b4babc', galv: '#a7adaf' }
const roofAt = (z: number, lift = 0.8) => EAVE + lift + (RIDGE - EAVE) * (1 - Math.abs(z - MID) / HALF)

/** One long wall. `out` is +1 for the front and -1 for the back. */
function longWall(mass: Batch, fine: Batch, list: typeof frontBays, z: number, out: number, entrance: boolean) {
  const at = (d: number) => z + out * d
  const slab = (b: Batch, key: Parameters<Batch['box']>[0], x0: number, x1: number, y0: number, y1: number, d0: number, d1: number, color: string) =>
    b.box(key, (x0 + x1) / 2, y0, at((d0 + d1) / 2), x1 - x0, y1 - y0, Math.abs(d1 - d0), color)
  for (const bay of list) {
    const [a, b] = [bay.x, bay.x + BAY]
    const c = (a + b) / 2
    const way = entrance && Math.abs(c - ENTRANCE.x) < 1
    // column line outside, carrying the bay number
    slab(mass, 'steel', a - 0.32, a + 0.32, 0, EAVE + 0.4, 0.3, 0.95, LOOK.frame)
    if (!way) {
      slab(mass, 'concrete', a, b, 0, 1.25, 0.28, 0.62, '#8d8a83')
      slab(mass, 'sheet', a, b, 1.25, 9.05, 0.28, 0.5, LOOK.lower)
    }
    const low = way ? 13.3 : 9.05
    if (way) slab(mass, 'sheet', a, b, 12.6, low, 0.28, 0.5, LOOK.wall)
    if (bay.glazed) {
      slab(mass, 'sheet', a, b, low, SILL, 0.28, 0.5, LOOK.wall)
      mass.box('glass', c, SILL, at(0.36), BAY - 0.7, 20.6 - SILL, 0.08, '#ffffff')
    }
    else slab(mass, 'sheet', a, b, low, 20.6, 0.28, 0.5, LOOK.wall)
    slab(mass, 'sheet', a, b, 20.6, 22.5, 0.28, 0.55, LOOK.wall)
    mass.box('glass', c, 22.5, at(0.36), BAY - 0.7, 2.8, 0.08, '#ffffff')
    slab(mass, 'sheet', a, b, 25.3, EAVE + 0.75, 0.28, 0.6, LOOK.wall)
    // string courses that throw the grazing light into relief
    for (const y of [9.02, SILL - 0.1, 20.55, 22.45, 25.25]) if (!(way && y < 12)) slab(mass, 'steel', a, b, y, y + 0.2, 0.3, 0.78, LOOK.frame)
    if (!way && bay.door === 'roller') {
      slab(mass, 'steel', c - 4.3, c + 4.3, 0, 7.8, 0.5, 0.86, LOOK.frame)
      slab(mass, 'sheet', c - 3.7, c + 3.7, 0.1, 7.2, 0.6, 0.94, '#7e8a90')
      for (let y = 0.6; y < 7; y += 0.55) slab(fine, 'steel', c - 3.7, c + 3.7, y, y + 0.08, 0.94, 0.99, '#5e696f')
      for (const s of [-1, 1]) fine.round('steel', c + s * 4.9, at(1.9), 0, 1.1, 0.13, 0.13, LOOK.amber, 10)
      slab(fine, 'steel', c - 4.6, c + 4.6, 7.9, 8.05, 0.4, 2.2, LOOK.frame)
    } else if (!way && bay.door === 'cabinets') {
      for (const dx of [-4, 0, 4]) {
        slab(mass, 'steel', c + dx - 1.4, c + dx + 1.4, 3.4, 6.6, 0.4, 0.62, LOOK.frame)
        for (let y = 3.6; y < 6.5; y += 0.32) slab(fine, 'steel', c + dx - 1.3, c + dx + 1.3, y, y + 0.09, 0.6, 0.78, LOOK.galv)
      }
    }
    // window frames, seen from close by
    if (bay.glazed) {
      for (const y of [SILL, 17.65]) slab(fine, 'steel', a + 0.3, b - 0.3, y - 0.08, y + 0.1, 0.38, 0.56, LOOK.frame)
      for (let i = 1; i < 6; i++) slab(fine, 'steel', a + 0.6 + ((BAY - 1.2) * i) / 6 - 0.06, a + 0.6 + ((BAY - 1.2) * i) / 6 + 0.06, SILL, 20.5, 0.38, 0.52, LOOK.frame)
    }
    // rainwater pipe every other column, cable run and a lamp to each bay
    if (bayNumber(c) % 2 === 0 && !way) fine.pipe('metal', [[a + 0.75, EAVE + 0.4, at(1.05)], [a + 0.75, 0.4, at(1.05)]], 0.13, LOOK.galv, 8)
    if (!way) {
      slab(fine, 'metal', a, b, 7.95, 8.05, 0.55, 0.95, LOOK.galv)
      fine.box('steel', c, 8.35, at(0.95), 0.6, 0.34, 0.8, LOOK.frame)
      fine.box('glow', c, 8.3, at(1.05), 0.5, 0.05, 0.5, [5, 3.6, 1.9])
    }
  }
  // gutter and roof edge
  mass.box('metal', (X0 + X1) / 2, EAVE + 0.55, at(0.85), X1 - X0 + 1.4, 0.45, 0.6, LOOK.galv)
}

function gable(mass: Batch, fine: Batch, x: number, out: number, port: (typeof PORTS)['slabs']) {
  const at = (d: number) => x + out * d
  // panels between the port and the roof line, one per 6 m so the slope is followed
  const step = 6
  for (let z = Z0; z < Z1; z += step) {
    const [a, b] = [z, z + step]
    const inPort = b > port.z - port.width / 2 && a < port.z + port.width / 2
    const base = inPort ? port.height + 0.4 : 0
    const quad = (y0: number, ya: number, yb: number, d: number, key: 'sheet' | 'glass', color: string) => {
      const p: P[] = [[at(d), y0, a], [at(d), y0, b], [at(d), yb, b], [at(d), ya, a]]
      if (out > 0) mass.face(key, p[1], p[0], p[3], p[2], color)
      else mass.face(key, p[0], p[1], p[2], p[3], color)
    }
    quad(base, 12.9, 12.9, 0.45, 'sheet', LOOK.lower)
    if (z > Z0 + 1 && z < Z1 - step - 1) quad(12.9, 21.9, 21.9, 0.38, 'glass', '#ffffff')
    else quad(12.9, 21.9, 21.9, 0.45, 'sheet', LOOK.wall)
    quad(21.9, roofAt(a), roofAt(b), 0.45, 'sheet', LOOK.wall)
    mass.box('steel', at(0.66), 0, a, 0.5, roofAt(a) - 0.4, 0.5, LOOK.frame)
  }
  for (const y of [12.8, 21.8]) mass.box('steel', at(0.6), y, MID, 0.45, 0.24, Z1 - Z0 + 1, LOOK.frame)
  // the port's own frame
  for (const s of [-1, 1]) mass.box('steel', at(0.7), 0, port.z + s * (port.width / 2 + 0.35), 0.9, port.height + 0.9, 0.7, LOOK.amber)
  mass.box('steel', at(0.7), port.height, port.z, 0.9, 0.9, port.width + 1.4, LOOK.amber)
  // access stair tower on the corner
  const z = Z1 - 4
  for (const dx of [1.2, 4]) for (const dz of [-3, 3]) fine.box('steel', at(dx), 0, z + dz, 0.22, EAVE + 2, 0.22, LOOK.frame)
  for (let i = 0; i < 7; i++) {
    const [y0, y1] = [i * 3.8, (i + 1) * 3.8]
    const s = i % 2 ? 1 : -1
    fine.beam('steel', [at(2.6), y0, z - 2.6 * s], [at(2.6), y1, z + 2.6 * s], 1.1, LOOK.galv, 0.16)
    fine.box('steel', at(2.6), y1, z + 2.7 * s, 3, 0.1, 1.2, LOOK.galv)
    for (const dx of [1.3, 3.9]) fine.beam('steel', [at(dx), y0 + 1.1, z - 2.6 * s], [at(dx), y1 + 1.1, z + 2.6 * s], 0.07, LOOK.amber)
  }
}

function roof(mass: Batch, fine: Batch) {
  const e0 = X0 - 0.7
  for (const side of [-1, 1]) {
    const edge = MID + side * (HALF + 0.9)
    const slope = (x0: number, x1: number, za: number, zb: number, lift: number, key: 'sheet' | 'glass', color: string) => {
      const p: P[] = [[x0, roofAt(za, lift), za], [x1, roofAt(za, lift), za], [x1, roofAt(zb, lift), zb], [x0, roofAt(zb, lift), zb]]
      if (side > 0) mass.face(key, p[0], p[1], p[2], p[3], color)
      else mass.face(key, p[1], p[0], p[3], p[2], color)
    }
    for (const [a] of chunks) {
      for (let x = a; x < a + 60; x += BAY) {
        const strip = [x + BAY * 0.72, x + BAY]
        slope(x === X0 ? e0 : x, strip[0], edge, MID + side * 3.4, 0.8, 'sheet', LOOK.roof)
        // skylight strips, exactly over the ones inside
        slope(strip[0], strip[1], edge, MID + side * (HALF - 1.5), 0.8, 'sheet', LOOK.roof)
        slope(strip[0], strip[1], MID + side * (HALF - 1.5), MID + side * 3.4, 0.74, 'glass', '#ffffff')
        for (const s of strip) if (s < X1) fine.beam('metal', [s, roofAt(MID + side * (HALF - 1.4), 0.95), MID + side * (HALF - 1.4)], [s, roofAt(MID + side * 3.6, 0.95), MID + side * 3.6], 0.2, LOOK.galv, 0.28)
      }
      // powered extractors along the slope
      for (const x of [a + 12, a + 42]) {
        const z = MID + side * 19
        const y = roofAt(z)
        mass.box('concrete', x, y - 0.5, z, 3.2, 1.1, 3.2, '#8d908e')
        mass.round('metal', x, z, y + 0.5, y + 2.1, 1.35, 1.35, LOOK.galv, 18, false)
        mass.lathe('metal', x, z, [[1.75, y + 2.1], [1.75, y + 2.5], [0.9, y + 3.1], [0, y + 3.2]], LOOK.galv, 18)
      }
    }
  }
  // the long ridge ventilator with its louvres
  const top = RIDGE + 0.8
  mass.box('steel', 0, top - 0.5, MID, X1 - X0 - 6, 0.7, 7.4, LOOK.frame)
  for (const s of [-1, 1]) mass.box('steel', 0, top + 0.2, MID + s * 3.3, X1 - X0 - 6, 1.9, 0.16, '#20262c')
  for (let y = top + 0.3; y < top + 2; y += 0.42) for (const s of [-1, 1]) fine.box('metal', 0, y, MID + s * 3.5, X1 - X0 - 6, 0.1, 0.5, LOOK.galv)
  for (const s of [-1, 1]) {
    const p: P[] = [[X0 + 2, top + 2.1, MID + s * 4.3], [X1 - 2, top + 2.1, MID + s * 4.3], [X1 - 2, top + 2.9, MID], [X0 + 2, top + 2.9, MID]]
    if (s > 0) mass.face('sheet', p[0], p[1], p[2], p[3], LOOK.roof)
    else mass.face('sheet', p[1], p[0], p[3], p[2], LOOK.roof)
  }
  for (let x = X0 + 6; x < X1; x += 10) for (const s of [-1, 1]) mass.box('steel', x, top, MID + s * 3.45, 0.3, 2.2, 0.3, LOOK.frame)
  // roof walkway with its rail
  fine.box('metal', 0, roofAt(MID + 6, 1), MID + 6, X1 - X0 - 8, 0.08, 1, LOOK.galv)
  for (const h of [0.6, 1.1]) fine.beam('steel', [X0 + 4, roofAt(MID + 6.5, 1) + h, MID + 6.5], [X1 - 4, roofAt(MID + 6.5, 1) + h, MID + 6.5], 0.06, LOOK.amber)
  for (let x = X0 + 4; x < X1; x += 5) fine.box('steel', x, roofAt(MID + 6.5, 1), MID + 6.5, 0.06, 1.1, 0.06, LOOK.amber)
}

/** Air and fume plant on the drive side, and the reheating furnace's chimney base. */
function backPlant(mass: Batch, fine: Batch) {
  for (const x of [-60, -20, 70, 110, 160]) {
    mass.box('sheet', x, 0, Z0 - 7, 9, 7, 7, '#7f8b90')
    mass.round('metal', x - 1.5, Z0 - 7, 7, 13, 1.5, 1.5, LOOK.galv, 16)
    mass.pipe('metal', [[x + 2, 6, Z0 - 7], [x + 2, 15, Z0 - 7], [x + 2, 18, Z0 - 4], [x + 2, 18, Z0 + 0.4]], 1, LOOK.galv, 12)
    fine.box('steel', x, 7.05, Z0 - 7, 9.4, 0.16, 7.4, LOOK.frame)
  }
  // flue from the furnace up its chimney
  mass.box('concrete', -224, 26, -24, 6, 6, 6, '#8d8a83')
}

/** The entrance: portal frame, canopy, striped posts, lamps and two sliding leaves. */
function entrance(mass: Batch, fine: Batch) {
  const { x, z, width, height } = ENTRANCE
  for (const s of [-1, 1]) {
    mass.box('steel', x + s * (width / 2 + 0.75), 0, z + 0.45, 1.5, height + 1.4, 1.7, LOOK.frame)
    // safety stripes on both faces of the posts
    for (let i = 0; i < 7; i++) mass.box('steel', x + s * (width / 2 + 0.6), 0.2 + i * 0.5, z + 1.36, 1.1, 0.25, 0.06, i % 2 ? '#1a1b1c' : LOOK.amber)
    for (let i = 0; i < 7; i++) mass.box('steel', x + s * (width / 2 + 0.6), 0.2 + i * 0.5, z - 0.46, 1.1, 0.25, 0.06, i % 2 ? '#1a1b1c' : LOOK.amber)
    for (const d of [2.6, 4.6]) {
      mass.round('steel', x + s * (width / 2 + 0.5), z + d, 0, 1.2, 0.16, 0.16, LOOK.amber, 12)
      fine.round('steel', x + s * (width / 2 + 0.5), z + d, 0.7, 0.9, 0.168, 0.168, '#1a1b1c', 12, false)
    }
  }
  mass.box('steel', x, height, z + 0.45, width + 3, 1.4, 1.7, LOOK.frame)
  mass.box('steel', x, height + 0.35, z + 1.33, width + 2.6, 0.5, 0.06, LOOK.amber)
  // door track and canopy
  mass.box('steel', x, height + 0.9, z + 1.75, width * 2 + 4, 0.55, 0.5, LOOK.frame)
  mass.box('sheet', x, height + 2, z + 3.4, width + 6, 0.24, 5, LOOK.roof)
  for (const s of [-1, 0, 1]) mass.beam('steel', [x + s * 7.5, height + 5.4, z + 0.7], [x + s * 7.5, height + 2.1, z + 5.6], 0.2, LOOK.frame)
  for (const dx of [-5, -1.7, 1.7, 5]) {
    mass.box('steel', x + dx, height + 1.75, z + 4.3, 0.9, 0.26, 0.5, LOOK.frame)
    mass.box('glow', x + dx, height + 1.72, z + 4.3, 0.8, 0.03, 0.4, [9, 6.6, 3.6])
  }
}

function leaf(side: number) {
  const { width, height, z } = ENTRANCE
  const b = new Batch()
  const w = width / 2 + 0.5
  b.box('sheet', 0, 0.12, 0, w, height + 0.3, 0.22, '#8b979c')
  for (const y of [0.12, height * 0.36, height * 0.7, height + 0.2]) b.box('steel', 0, y, 0.05, w, 0.3, 0.34, LOOK.frame)
  for (const s of [-1, 1]) b.box('steel', (s * (w - 0.3)) / 2, 0.12, 0.05, 0.3, height + 0.3, 0.34, LOOK.frame)
  b.beam('steel', [-w / 2 + 0.2, 0.4, 0.14], [w / 2 - 0.2, height * 0.36, 0.14], 0.16, LOOK.frame)
  // striped leading edge
  for (let i = 0; i < 20; i++) b.box('steel', (-side * (w - 0.36)) / 2, 0.15 + i * 0.57, 0.06, 0.36, 0.285, 0.4, i % 2 ? '#1a1b1c' : LOOK.amber)
  for (const dx of [-2, 2]) b.round('steel', dx, 0.1, height + 0.4, height + 0.95, 0.2, 0.2, '#22272b', 10)
  const group = b.build('door-leaf')
  group.position.z = z + 1.55
  return group
}

export function buildSkin() {
  const root = new Group()
  root.name = 'hall-skin'
  const part = (name: string, make: (mass: Batch, fine: Batch) => void, far = 420) => {
    const [mass, fine] = [new Batch(), new Batch()]
    make(mass, fine)
    const group = new Group()
    group.name = name
    const detail = fine.build(name + '-fine')
    detail.userData.far = far
    group.add(mass.build(name), detail)
    // daylight has to reach the floor through the glazing
    group.traverse((node) => void (node.name.endsWith('-glass') && (node.castShadow = false)))
    root.add(group)
    return group
  }
  const front = part('skin-front', (m, f) => (longWall(m, f, frontBays, Z1, 1, true), entrance(m, f)))
  part('skin-back', (m, f) => (longWall(m, f, backBays, Z0, -1, false), backPlant(m, f)))
  part('skin-ends', (m, f) => (gable(m, f, X0, -1, PORTS.slabs), gable(m, f, X1, 1, PORTS.coils)))
  const top = part('skin-roof', roof, 300)

  // amber bay numbers on every column line and the mill's own name over the way in
  const boards = numberBoards(frontBays.map((b) => [b.x, 6.4, Z1 + 0.98, 1, bayNumber(b.x + 1), 1.5]), true)
  boards.userData.far = 480
  front.add(boards)
  const name = new Mesh(new PlaneGeometry(9.6, 1.6), signPlate('HOT STRIP MILL', { ink: '#efe9da', back: '#2b333a', ratio: 6 }))
  // standing on the front edge of the canopy, clear of its ties
  name.position.set(ENTRANCE.x, ENTRANCE.height + 3.3, Z1 + 5.95)
  front.add(name)

  const doors = new Group()
  doors.name = 'entrance-doors'
  const leaves = [-1, 1].map((side) => {
    const group = leaf(side)
    doors.add(group)
    return { group, side }
  })
  front.add(doors)
  let shown = -1
  /** 0 shut, 1 clear of the opening. Returns true when it moved. */
  function open(k: number) {
    if (Math.abs(k - shown) < 1e-4) return false
    shown = k
    for (const { group, side } of leaves) {
      group.position.x = ENTRANCE.x + side * (ENTRANCE.width / 4 + 0.22 + k * (ENTRANCE.width / 2 + 0.7))
      group.updateMatrixWorld(true)
    }
    return true
  }
  open(0)
  return { root, front, roof: top, open, opened: () => shown }
}

/** A white-painted box used where a plain exterior mesh is needed with vertex colours. */
export function painted(geometry: BoxGeometry, color: string) {
  const c = tone(color)
  const n = geometry.getAttribute('position').count
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(n * 3).map((_, i) => c[i % 3]), 3))
  return new Mesh(geometry, siteMaterials().steel)
}
