// The building: 600 m of bays with columns, window walls, roof trusses, skylights, galleries,
// services, floor markings and the overhead cranes. Built in 60 m chunks so that what is out of
// view is culled; roof, front wall and cranes are separate so the full-line cutaway can hide them.
import { BufferGeometry, Float32BufferAttribute, Group, Mesh, PlaneGeometry } from 'three'
import { random } from '../campus/textures.ts'
import { compose, Kit, type V3 } from './kit.ts'
import { CRANES, HALL } from './layout.ts'
import { materials, plate, type MaterialKey } from './materials.ts'

const { from: X0, to: X1, back: Z0, front: Z1, eave: EAVE, ridge: RIDGE, bay: BAY, railY: RAIL } = HALL
const MID = (Z0 + Z1) / 2
const CHUNK = 60
const chunks = Array.from({ length: (X1 - X0) / CHUNK }, (_, i) => [X0 + i * CHUNK, X0 + (i + 1) * CHUNK])
const baysIn = (a: number, b: number) => Array.from({ length: Math.round((b - a) / BAY) }, (_, i) => a + i * BAY)

/** A laced column: two flanged posts joined by zig-zag bracing, with a crane corbel. */
function column(kit: Kit, x: number, z: number, inward: number) {
  const depth = 1.3
  const [wall, face] = [z, z + inward * depth]
  for (const at of [wall, face]) {
    kit.box('structure', [x, RAIL / 2, at], [0.62, RAIL, 0.16])
    kit.box('structure', [x, RAIL / 2, at + 0.19], [0.1, RAIL, 0.3])
    kit.box('structure', [x, RAIL / 2, at - 0.19], [0.1, RAIL, 0.3])
  }
  for (let y = 0.6; y < RAIL - 1.6; y += 2.6) {
    kit.beam('structure', [x, y, wall], [x, y + 1.3, face], 0.1)
    kit.beam('structure', [x, y + 1.3, face], [x, y + 2.6, wall], 0.1)
    kit.beam('structure', [x, y, wall], [x, y, face], 0.12)
  }
  kit.box('structure', [x, (RAIL + EAVE) / 2, wall], [0.5, EAVE - RAIL, 0.5])
  kit.box('structure', [x, RAIL - 0.25, z + inward * 0.9], [0.8, 0.5, 2.1])
  kit.box('concrete', [x, 0.3, z + inward * 0.6], [1.2, 0.6, 2.4])
  kit.box('hazard', [x, 1.2, face + inward * 0.29], [0.7, 1.2, 0.04])
}

/** One wall of one chunk: sheeting, a band of tall windows, clerestory and roller doors. */
function wall(kit: Kit, a: number, b: number, z: number, inward: number, seed: number) {
  const next = random(seed)
  const thin = 0.25
  const span = b - a
  const mid = (a + b) / 2
  kit.box('cladding', [mid, 4.5, z - inward * thin], [span, 9, thin])
  kit.box('concrete', [mid, 0.6, z - inward * 0.02], [span, 1.2, 0.22])
  kit.box('cladding', [mid, 21.6, z - inward * thin], [span, 1.6, thin])
  kit.box('cladding', [mid, EAVE - 0.35, z - inward * thin], [span, 0.7, thin])
  for (const x of baysIn(a, b)) {
    const centre = x + BAY / 2
    // tall window, divided by mullions and transoms; a few bays are sheeted over
    if (next() > 0.12) {
      kit.box(next() < 0.3 ? 'windowDim' : 'window', [centre, 14.9, z - inward * 0.2], [BAY - 1.2, 11.4, 0.04])
      for (let i = 1; i < 6; i++) kit.box('structure', [x + 0.6 + ((BAY - 1.2) * i) / 6, 14.9, z - inward * 0.1], [0.12, 11.4, 0.1])
      for (const y of [9.2, 12.1, 15, 17.9, 20.6]) kit.box('structure', [centre, y, z - inward * 0.06], [BAY - 1.2, 0.18, 0.14])
    } else kit.box('cladding', [centre, 14.9, z - inward * 0.2], [BAY - 1.2, 11.4, 0.1])
    for (const edge of [x + 0.3, x + BAY - 0.3]) kit.box('cladding', [edge, 14.9, z - inward * thin], [0.6, 11.8, thin])
    // clerestory
    kit.box('window', [centre, 23.9, z - inward * 0.2], [BAY - 1.6, 2.6, 0.04])
    for (let i = 1; i < 8; i++) kit.box('structure', [x + 0.8 + ((BAY - 1.6) * i) / 8, 23.9, z - inward * 0.1], [0.09, 2.6, 0.08])
    // ribs of the lower sheeting
    for (let dx = 1.25; dx < BAY; dx += 1.25) kit.box('cladding', [x + dx, 5.1, z - inward * 0.06], [0.14, 7.8, 0.1])
    const door = next()
    if (door < 0.22) {
      kit.box('steel', [centre, 3.6, z + inward * 0.02], [7.4, 7.2, 0.16])
      for (let y = 0.5; y < 7; y += 0.45) kit.box('galvanized', [centre, y, z + inward * 0.11], [7, 0.32, 0.05])
      for (const s of [-1, 1]) kit.box('hazard', [centre + s * 3.95, 3.7, z + inward * 0.12], [0.35, 7.4, 0.12])
      kit.box('lamp', [centre, 7.7, z + inward * 0.2], [0.9, 0.22, 0.14])
    } else if (door < 0.5) {
      // electrical cabinets and a junction run
      for (let i = 0; i < 5; i++) {
        kit.box(i % 3 ? 'galvanized' : 'bluePaint', [x + 3 + i * 1.05, 1.15, z + inward * 0.45], [0.98, 2.3, 0.7])
        kit.box('screen', [x + 3 + i * 1.05, 1.75, z + inward * 0.81], [0.22, 0.14, 0.02])
      }
      kit.box('galvanized', [x + 5, 3.2, z + inward * 0.3], [6, 0.12, 0.45])
    }
    // wind bracing across every fourth bay
    if (Math.round((x - X0) / BAY) % 4 === 0) {
      kit.beam('structure', [x, 1, z + inward * 0.12], [x + BAY, 18, z + inward * 0.12], 0.14)
      kit.beam('structure', [x + BAY, 1, z + inward * 0.12], [x, 18, z + inward * 0.12], 0.14)
    }
  }
}

/** Services along a wall: a walkway gallery, pipe runs and cable trays. */
function services(kit: Kit, a: number, b: number, seed: number) {
  const next = random(seed + 50)
  const z = Z0 + 1.5
  const span = b - a
  const mid = (a + b) / 2
  kit.box('drain', [mid, 8, z + 1], [span, 0.1, 2])
  kit.box('structure', [mid, 7.75, z + 2], [span, 0.35, 0.18])
  kit.rail([a, 8.05, z + 2], [b, 8.05, z + 2])
  for (const x of baysIn(a, b)) kit.beam('structure', [x, 6.2, Z0 + 0.3], [x, 7.8, z + 1.9], 0.16)
  if (next() < 0.55) {
    const x = a + 8 + next() * 30
    kit.stair([x, 0, z + 2.7], [x + 11, 8, z + 2.7])
    kit.platform(x + 11, x + 13, 8.05, z + 2, z + 3.4, 'se', null)
  }
  for (const [y, r, key] of [[10.2, 0.34, 'duct'], [11.3, 0.2, 'greenDark'], [12, 0.14, 'redPaint'], [12.5, 0.14, 'bluePaint']] as [number, number, MaterialKey][]) {
    kit.main(key, [a, y, Z0 + 0.9], [b, y, Z0 + 0.9], r, 7.5)
  }
  for (const y of [5.4, 6.2]) {
    kit.box('galvanized', [mid, y, Z0 + 0.55], [span, 0.06, 0.6])
    kit.box('rubber', [mid, y + 0.09, Z0 + 0.5], [span, 0.11, 0.4])
  }
  for (const x of baysIn(a, b)) {
    kit.rod('greenDark', [x + 7.5, 0, Z0 + 0.9], [x + 7.5, 10.2, Z0 + 0.9], 0.11)
    kit.box('redPaint', [x + 7.5, 1.3, Z0 + 1.05], [0.34, 0.34, 0.34])
  }
}

function floorMarks(kit: Kit, a: number, b: number, seed: number) {
  const next = random(seed + 900)
  const mid = (a + b) / 2
  const span = b - a
  // vehicle aisle and pedestrian way on the operator side
  for (const z of [13.2, 20.2]) kit.box('lane', [mid, 0.012, z], [span, 0.004, 0.18])
  for (const z of [22, 23.4]) kit.box('lane', [mid, 0.012, z], [span, 0.004, 0.1])
  for (let x = a + 1; x < b; x += 3) kit.box('lane', [x, 0.012, 22.7], [0.7, 0.004, 1.1])
  kit.box('lane', [mid, 0.012, -21.5], [span, 0.004, 0.16])
  // drainage channel with cross bars beside the line
  kit.box('drain', [mid, 0.016, 6.9], [span, 0.012, 0.55])
  for (let x = a; x < b; x += 0.5) kit.box('steel', [x, 0.028, 6.9], [0.07, 0.012, 0.55])
  for (let i = 0; i < 5; i++) {
    const x = a + next() * span
    const z = 8 + next() * 22
    const mark = new Mesh(new PlaneGeometry(9 + next() * 9, 2.4), materials().tyres)
    mark.rotation.set(-Math.PI / 2, 0, (next() - 0.5) * 0.3)
    mark.position.set(x, 0.02 + i * 0.001, z)
    mark.receiveShadow = true
    kit.mesh(mark)
  }
  for (let i = 0; i < 4; i++) {
    // damp patches, mostly near the line where water and scale collect
    const at: V3 = [a + next() * span, 0.014, i < 2 ? 5 + next() * 3 : 9 + next() * 26]
    kit.repeat('damp', blot(), [compose(at, undefined, [1.2 + next() * 2.6, 1, 0.6 + next() * 1.4])])
  }
  for (let i = 0; i < 5; i++) kit.box('steel', [a + next() * span, 0.015, -8 + next() * 36], [1.2, 0.01, 0.9])
}

let disc: BufferGeometry | undefined
/** An irregular flat blot, for damp patches. */
function blot() {
  if (disc) return disc
  const next = random(12)
  const ring = Array.from({ length: 18 }, (_, i) => {
    const a = (i / 18) * Math.PI * 2
    const r = 0.6 + next() * 0.4
    return [Math.cos(a) * r, Math.sin(a) * r]
  })
  const points = ring.flatMap(([x, z], i) => [0, 0, 0, ring[(i + 1) % ring.length][0], 0, ring[(i + 1) % ring.length][1], x, 0, z])
  disc = new BufferGeometry()
  disc.setAttribute('position', new Float32BufferAttribute(points, 3))
  disc.setAttribute('normal', new Float32BufferAttribute(points.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3))
  return disc
}

function roof() {
  const kit = new Kit()
  const rise = RIDGE - EAVE
  const slope = Math.atan2(rise, (Z1 - Z0) / 2)
  for (let x = X0; x <= X1; x += BAY) {
    const top = (z: number) => EAVE + rise * (1 - Math.abs(z - MID) / ((Z1 - Z0) / 2))
    kit.beam('structure', [x, EAVE - 0.9, Z0], [x, EAVE - 0.9, Z1], 0.22, 0.3)
    for (const s of [Z0, Z1]) kit.beam('structure', [x, EAVE, s], [x, RIDGE, MID], 0.22, 0.34)
    const panels = 16
    for (let i = 0; i < panels; i++) {
      const [za, zb] = [Z0 + ((Z1 - Z0) * i) / panels, Z0 + ((Z1 - Z0) * (i + 1)) / panels]
      kit.beam('structure', [x, EAVE - 0.9, za], [x, top(za), za], 0.12)
      kit.beam('structure', [x, EAVE - 0.9, i < panels / 2 ? za : zb], [x, top(i < panels / 2 ? zb : za), i < panels / 2 ? zb : za], 0.12)
    }
  }
  // purlins, sheeting and skylight strips on both slopes
  const half = (Z1 - Z0) / 2
  for (const side of [-1, 1]) {
    for (let i = 0; i <= 6; i++) {
      const k = i / 6
      kit.box('structure', [0, EAVE + rise * k + 0.22, MID + side * half * (1 - k)], [X1 - X0, 0.18, 0.18])
    }
    for (const [x0] of chunks) {
      for (let x = x0; x < x0 + CHUNK; x += BAY) {
        kit.box('cladding', [x + BAY * 0.36, EAVE + rise / 2 + 0.45, MID + (side * half) / 2], [BAY * 0.72, 0.08, half / Math.cos(slope)], [side * slope, 0, 0])
        kit.box('skylight', [x + BAY * 0.86, EAVE + rise / 2 + 0.45, MID + (side * half) / 2], [BAY * 0.28, 0.04, half / Math.cos(slope) - 3], [side * slope, 0, 0])
      }
    }
  }
  // ridge ventilator
  kit.box('cladding', [0, RIDGE + 1.6, MID], [X1 - X0, 0.2, 7])
  for (let x = X0 + 5; x < X1; x += 10) for (const z of [-3, 3]) kit.box('structure', [x, RIDGE + 0.9, MID + z], [0.2, 1.4, 0.2])
  // high-bay lamps hung from the bottom chords
  for (let x = X0 + BAY; x < X1; x += BAY) {
    for (const z of [-17, 1, 19, 33]) {
      kit.rod('structure', [x, EAVE - 0.9, z], [x, EAVE - 2.1, z], 0.04)
      kit.cyl('galvanized', [x, EAVE - 2.25, z], 0.42, 0.3)
      kit.cyl('lamp', [x, EAVE - 2.42, z], 0.34, 0.06)
    }
  }
  return kit.build('roof')
}

/** A double-girder bridge crane with trolley, hoist drum, ropes and hook block. */
function crane({ x, label }: { x: number; label: string }, seed: number) {
  const kit = new Kit()
  const next = random(seed)
  const [a, b] = [Z0 + 1.2, Z1 - 1.2]
  const y = RAIL + 1.55
  const span = b - a
  const mid = (a + b) / 2
  for (const dx of [-1.7, 1.7]) {
    kit.box('craneYellow', [x + dx, y, mid], [0.75, 1.75, span])
    kit.box('steel', [x + dx, y + 0.92, mid], [0.95, 0.1, span])
    for (let z = a + 3; z < b; z += 3.4) kit.box('craneYellow', [x + dx, y, z], [0.84, 1.66, 0.12])
  }
  // walkway and rail on the outer girder
  kit.box('drain', [x + 2.65, y + 0.45, mid], [1.1, 0.08, span - 1])
  kit.rail([x + 3.15, y + 0.5, a + 0.5], [x + 3.15, y + 0.5, b - 0.5])
  // end carriages with wheels
  for (const z of [a, b]) {
    kit.box('craneYellow', [x, RAIL + 0.75, z], [6.4, 1.1, 1.1])
    for (const dx of [-2.6, 2.6]) kit.cyl('steel', [x + dx, RAIL + 0.42, z], 0.46, 0.3, 'z')
    kit.box('hazard', [x, RAIL + 0.75, z + (z > 0 ? -0.58 : 0.58)], [6.3, 0.5, 0.03])
  }
  // trolley with motor, drum and ropes down to the hook block
  const z = -8 + next() * 20
  const low = y - 5 - next() * 4
  kit.box('craneYellow', [x, y + 1.35, z], [4.6, 0.65, 3.4])
  kit.cyl('steel', [x, y + 2.15, z - 0.5], 0.55, 2.9, 'x')
  for (let i = 0; i < 14; i++) kit.ring('rubber', [x - 1.2 + i * 0.18, y + 2.15, z - 0.5], 0.57, 0.035, 'x')
  kit.box('bluePaint', [x - 1.3, y + 2.05, z + 0.9], [1.3, 0.8, 0.9])
  kit.cyl('bluePaint', [x + 0.4, y + 2.05, z + 0.9], 0.45, 1.6, 'x')
  kit.rail([x - 2.3, y + 1.7, z + 1.7], [x + 2.3, y + 1.7, z + 1.7], 1)
  for (const dx of [-0.55, 0.55]) for (const dz of [-0.3, 0.3]) kit.rod('rubber', [x + dx, y + 1.7, z + dz], [x + dx, low + 0.8, z + dz], 0.035)
  kit.box('craneYellow', [x, low, z], [1.7, 1.3, 0.75])
  kit.box('hazard', [x, low - 0.45, z + 0.39], [1.7, 0.35, 0.02])
  for (const dx of [-0.55, 0.55]) kit.cyl('steel', [x + dx, low + 0.55, z], 0.42, 0.34, 'z')
  kit.cyl('steel', [x, low - 0.95, z], 0.17, 0.7)
  kit.ring('steel', [x, low - 1.65, z], 0.42, 0.13, 'z')
  // operator cabin under one end
  kit.box('craneYellow', [x + 1.7, RAIL - 1.1, a + 3.2], [2.2, 2, 2.2])
  kit.box('glass', [x + 1.7, RAIL - 0.85, a + 4.33], [1.9, 1.1, 0.05])
  const sign = new Mesh(new PlaneGeometry(5, 1.25), plate(label, 'none', '#1d1a12', 4))
  sign.position.set(x + 2.09, y - 0.05, 4)
  sign.rotation.y = Math.PI / 2
  kit.mesh(sign)
  return kit.build('crane')
}

export function buildHall() {
  const shell = new Group()
  shell.name = 'hall'
  const front = new Group()
  front.name = 'front'
  chunks.forEach(([a, b], i) => {
    const kit = new Kit()
    wall(kit, a, b, Z0, 1, 100 + i)
    for (const x of baysIn(a, b)) column(kit, x, Z0 + 0.25, 1)
    for (const z of [Z0 + 1.15, Z1 - 1.15]) {
      if (z < 0) {
        kit.box('structure', [(a + b) / 2, RAIL, z], [b - a, 0.9, 0.5])
        kit.box('steel', [(a + b) / 2, RAIL + 0.5, z], [b - a, 0.12, 0.16])
      }
    }
    services(kit, a, b, i)
    floorMarks(kit, a, b, i)
    shell.add(kit.build(`bay-${i}`))

    const near = new Kit()
    wall(near, a, b, Z1, -1, 200 + i)
    for (const x of baysIn(a, b)) column(near, x + (i === 0 && x === X0 ? 0.4 : 0), Z1 - 0.25, -1)
    near.box('structure', [(a + b) / 2, RAIL, Z1 - 1.15], [b - a, 0.9, 0.5])
    near.box('steel', [(a + b) / 2, RAIL + 0.5, Z1 - 1.15], [b - a, 0.12, 0.16])
    front.add(near.build(`front-${i}`))
  })
  // end walls with a tall door in each
  const ends = new Kit()
  for (const [x, way] of [[X0, 1], [X1, -1]]) {
    ends.box('cladding', [x - way * 0.2, EAVE / 2, MID], [0.3, EAVE, Z1 - Z0])
    ends.box('steel', [x + way * 0.05, 5.5, 4], [0.2, 11, 14])
    ends.box('window', [x + way * 0.1, 17.5, MID], [0.05, 9, Z1 - Z0 - 8])
    for (let z = Z0 + 4; z < Z1 - 3; z += 4) ends.box('structure', [x + way * 0.18, 17.5, z], [0.12, 9, 0.2])
  }
  shell.add(ends.build('ends'))

  const floor = new Mesh(new PlaneGeometry(X1 - X0, Z1 - Z0), materials().floor)
  floor.rotation.x = -Math.PI / 2
  floor.position.set(0, 0, MID)
  floor.receiveShadow = true
  floor.raycast = () => {}
  shell.add(floor)

  // ground around the building, seen only in the cut-away
  const ground = new Mesh(new PlaneGeometry(4000, 3000), materials().ground)
  ground.rotation.x = -Math.PI / 2
  ground.position.y = -0.2
  ground.visible = false
  ground.raycast = () => {}
  shell.add(ground)

  const cranes = new Group()
  cranes.name = 'cranes'
  CRANES.forEach((c, i) => cranes.add(crane(c, 300 + i)))
  return { shell, front, roof: roof(), cranes, ground }
}
