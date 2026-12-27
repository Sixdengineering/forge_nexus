// Everything that tells the eye how big the plant is:
// spare rolls, cabins, cabinets, pallets, and the slab and coil stores at both ends.
import { Group, InstancedMesh, Matrix4, Mesh, PlaneGeometry, Vector3, Quaternion, Euler } from 'three'
import { random } from './noise.ts'
import { Kit, type V3 } from './kit.ts'
import { plate } from './materials.ts'
import { CABINS, CROSSING, offPath } from './paths.ts'
import { coil, ROLL_SETS, rollSet } from './stores.ts'

/** Repeats a built template at many places (position and heading). */
export function scatter(template: Group, places: Matrix4[]) {
  const group = new Group()
  group.name = template.name
  for (const child of [...template.children]) {
    const source = child as InstancedMesh
    const local = source.isInstancedMesh ? Array.from({ length: source.count }, (_, i) => {
      const m = new Matrix4()
      source.getMatrixAt(i, m)
      return m
    }) : [new Matrix4()]
    const batch = new InstancedMesh(source.geometry, source.material, places.length * local.length)
    places.forEach((place, p) => local.forEach((m, i) => batch.setMatrixAt(p * local.length + i, place.clone().multiply(m))))
    batch.computeBoundingSphere()
    batch.castShadow = source.castShadow
    batch.receiveShadow = source.receiveShadow
    batch.raycast = () => {}
    group.add(batch)
  }
  return group
}

const at = (x: number, y: number, z: number, yaw = 0) => new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(0, yaw, 0)), new Vector3(1, 1, 1))

function cabin(x: number, z: number) {
  const kit = new Kit()
  for (const dx of [-3.4, 3.4]) for (const dz of [-1.8, 1.8]) kit.box('structure', [x + dx, 2, z + dz], [0.3, 4, 0.3])
  kit.box('structure', [x, 4.1, z], [7.6, 0.3, 4.4])
  kit.box('cladding', [x, 4.85, z], [7.4, 1.2, 4.2])
  kit.box('glass', [x, 6.15, z - 2.08], [7.2, 1.4, 0.06])
  kit.box('glass', [x, 6.15, z + 2.08], [7.2, 1.4, 0.06])
  for (const dx of [-3.65, 3.65]) kit.box('glass', [x + dx, 6.15, z], [0.06, 1.4, 4.1])
  for (let dx = -3.65; dx <= 3.66; dx += 1.46) for (const dz of [-2.1, 2.1]) kit.box('greenDark', [x + dx, 6.15, z + dz], [0.1, 1.45, 0.08])
  kit.box('cladding', [x, 7.1, z], [7.8, 0.5, 4.6])
  kit.box('galvanized', [x - 1.8, 7.65, z], [1.6, 0.6, 1.4])
  // consoles and their screens, seen through the glass
  for (let i = -2; i <= 2; i++) {
    kit.box('castIron', [x + i * 1.3, 5.7, z - 1.2], [1, 0.5, 0.6])
    kit.box('screen', [x + i * 1.3, 6.15, z - 1.35], [0.8, 0.42, 0.04])
  }
  kit.platform(x + 3.8, x + 5.2, 4.2, z - 2.2, z + 2.2, 'ne', 0)
  kit.stair([x + 4.5, 0, z + 9], [x + 4.5, 4.2, z + 2.2], 1.1)
  kit.rail([x - 4.5, 0, z + 2.8], [x + 3, 0, z + 2.8])
  return kit.build('cabin')
}

function props() {
  const next = random(2024)
  const kit = new Kit()
  for (const set of ROLL_SETS) rollSet(kit, set)
  for (let i = 0; i < 26; i++) {
    const x = -230 + next() * 470
    const z = 26.5 + next() * 11
    // clear of the front bay, the entrance and the cranes' set-down places
    if ((x > -82 && x < 136) || (x > 228 && z > 33)) continue
    const kind = next()
    // and clear of the painted ways and the roll store
    if (offPath(x, z) < 3 || Math.abs(x + 108) < 9) continue
    if (kind < 0.3) {
      // pallet stack
      for (let p = 0; p < 1 + next() * 3; p++) {
        for (let s = -0.45; s <= 0.45; s += 0.22) kit.box('oxidized', [x, 0.13 + p * 0.16, z + s], [1.2, 0.03, 0.14])
        for (const dx of [-0.52, 0, 0.52]) kit.box('oxidized', [x + dx, 0.06 + p * 0.16, z], [0.1, 0.1, 1.05])
      }
    } else if (kind < 0.55) {
      // tool cabinet and a fixed work bench
      kit.box('greenDark', [x, 0.75, z], [1.1, 1.3, 0.6])
      for (let d = 0.3; d < 1.3; d += 0.22) kit.box('galvanized', [x, d, z + 0.31], [0.96, 0.025, 0.02])
      kit.box('oxidized', [x + 1.8, 0.8, z], [1.3, 0.08, 0.75])
      kit.box('steel', [x + 1.8, 0.35, z], [1.3, 0.06, 0.75])
      for (const dx of [-0.6, 0.6]) for (const dz of [-0.32, 0.32]) kit.box('steel', [x + 1.8 + dx, 0.39, z + dz], [0.06, 0.78, 0.06])
      kit.box('steel', [x + 2.1, 0.94, z - 0.1], [0.34, 0.2, 0.26])
    } else if (kind < 0.8) {
      // ribbed container
      const w = 3 + next() * 3
      kit.box(next() < 0.5 ? 'bluePaint' : 'greenDark', [x, 1.3, z], [w, 2.6, 2.2])
      for (let dx = -w / 2 + 0.25; dx < w / 2; dx += 0.34) kit.box('steel', [x + dx, 1.3, z + 1.12], [0.08, 2.4, 0.05])
    } else {
      // bearing blocks waiting for their rolls, on timbers
      for (let k = 0; k < 4; k++) {
        const bx = x + (k % 2) * 1.7
        const bz = z + Math.floor(k / 2) * 1.6
        kit.box('oxidized', [bx, 0.09, bz], [1.4, 0.16, 1.3])
        kit.box('steel', [bx, 0.62, bz], [0.94, 0.9, 1.04])
        kit.cyl('steel', [bx + 0.48, 0.62, bz], 0.3, 0.06, 'x', 20)
        kit.cyl('brushed', [bx + 0.52, 0.62, bz], 0.17, 0.08, 'x', 20)
        for (const dz of [-0.36, 0.36]) for (const dy of [-0.3, 0.3]) kit.cyl('steel', [bx + 0.49, 0.62 + dy, bz + dz], 0.045, 0.06, 'x', 8)
      }
    }
  }
  // electrical rooms along the drive side
  for (const x of [-205, -135, -44, 82, 150]) {
    kit.box('cladding', [x, 2.6, -23], [13, 5.2, 4.6])
    kit.box('galvanized', [x, 5.35, -23], [13.4, 0.3, 5])
    for (let dx = -5; dx <= 5; dx += 2.5) {
      kit.box('windowDim', [x + dx, 3.6, -20.66], [1.4, 0.8, 0.04])
      kit.box('galvanized', [x + dx, 1.3, -20.66], [1.3, 2.5, 0.06])
    }
    kit.box('galvanized', [x - 4, 6, -23], [2.4, 1.1, 2])
  }
  // bollards along the aisle
  for (let x = -250; x <= 270; x += 8) {
    kit.cyl('yellow', [x, 0.55, 12.2], 0.11, 1.1)
    kit.cyl('rubber', [x, 1.13, 12.2], 0.12, 0.07)
  }
  return kit.build('props')
}

function slabStore() {
  const kit = new Kit()
  const next = random(17)
  for (const z of [-22, -16, -10, 14, 20]) {
    for (let x = -292; x <= -250; x += 10.5) {
      const layers = 2 + Math.floor(next() * 7)
      for (let i = 0; i < layers; i++) {
        kit.box(next() < 0.7 ? 'oxidized' : 'steel', [x + (next() - 0.5) * 0.4, 0.2 + i * 0.3, z + (next() - 0.5) * 0.2], [8.6, 0.25, 2.1])
        for (const dx of [-3, 3]) if (i) kit.box('castIron', [x + dx, 0.05 + i * 0.3, z], [0.2, 0.05, 2.1])
      }
    }
  }
  return kit.build('slab-store')
}

/** Zone boards hung from the trusses over each stage of the process. */
function zoneSigns() {
  const kit = new Kit()
  const group = new Group()
  for (const [text, x] of [['01  FURNACE', -205], ['02  DESCALER', -166], ['03  ROUGHER', -112], ['04  FINISHING MILL', -17], ['05  COOLING TABLE', 92], ['06  DOWNCOILER', 186], ['COIL DISPATCH', 262]] as [string, number][]) {
    const at: V3 = [x, 17.2, -9]
    const board = new Mesh(new PlaneGeometry(10, 2.2), plate(text, '#141b24', '#e9edf2', 5))
    board.position.set(at[0], at[1], at[2])
    board.rotation.y = Math.PI / 4
    const back = board.clone()
    back.rotation.y += Math.PI
    group.add(board, back)
    const [dx, dz] = [Math.cos(Math.PI / 4) * 5, -Math.sin(Math.PI / 4) * 5]
    for (const s of [-1, 1]) {
      kit.rod('structure', [x + s * dx * 0.9, at[1] + 1.1, at[2] + s * dz * 0.9], [x + s * dx * 0.9, 25.1, at[2] + s * dz * 0.9], 0.05)
      kit.box('craneYellow', [x + s * dx, at[1], at[2] + s * dz], [0.16, 2.3, 0.16])
    }
    kit.beam('structure', [x - dx, at[1] + 1.18, at[2] - dz], [x + dx, at[1] + 1.18, at[2] + dz], 0.14)
  }
  group.traverse((node) => void (node.raycast = () => {}))
  group.add(kit.build('sign-frames'))
  return group
}

/** The operator-side foreground: a service gallery, a pipe and cable rack, hydraulic power
 * units and stock waiting in bays, all clear of the aisle and the walkway. */
function services() {
  const kit = new Kit()
  const next = random(5150)
  // gallery along the front wall with its stairs
  kit.box('drain', [4, 6.4, 39], [168, 0.1, 2.6])
  kit.box('structure', [4, 6.15, 37.75], [168, 0.4, 0.2])
  // open where the two stairs arrive
  for (const [a, b] of [[-80, -32], [-30, 56], [58, 88]]) kit.rail([a, 6.45, 37.75], [b, 6.45, 37.75])
  kit.rail([88, 6.45, 37.75], [88, 6.45, 40.2])
  for (let x = -80; x <= 88; x += 7) {
    kit.box('structure', [x, 3.1, 37.85], [0.26, 6.2, 0.26])
    kit.box('concrete', [x, 0.15, 37.85], [0.7, 0.3, 0.7])
    kit.beam('structure', [x, 4.6, 37.9], [x, 6.1, 40.2], 0.12)
  }
  for (const x of [-42, 46]) kit.stair([x, 0, 35.4], [x + 10, 6.45, 35.4], 1.2)
  for (const x of [-42, 46]) kit.platform(x + 10, x + 12, 6.45, 34.8, 37.7, 'ne', null)
  // pipe and cable rack below it
  for (const [y, z, r, key] of [[5.2, 38.6, 0.3, 'duct'], [4.5, 38.3, 0.16, 'greenDark'], [4.5, 39, 0.16, 'redPaint'], [3.9, 38.6, 0.12, 'bluePaint'], [3.4, 38.9, 0.1, 'galvanized']] as const) {
    kit.main(key, [-80, y, z], [88, y, z], r, 6)
    kit.rod(key, [-80, y, z], [-80, 0, z], r)
    kit.rod(key, [88, y, z], [88, 0, z], r)
  }
  kit.box('galvanized', [4, 2.7, 38.7], [168, 0.08, 0.8])
  kit.box('rubber', [4, 2.82, 38.6], [168, 0.16, 0.55])
  // hydraulic power units: tank, pumps with their motors, accumulators and manifold
  for (const x of [-66, -22, 4, 30, 72]) {
    kit.box('concrete', [x, 0.15, 31.5], [7.4, 0.3, 4])
    kit.box('greenDark', [x - 1.2, 1.35, 31.2], [4.2, 2.1, 2.4])
    kit.box('steel', [x - 1.2, 2.46, 31.2], [4.4, 0.12, 2.6])
    for (const dx of [-2.4, -0.8, 0.8]) kit.motor([x + dx, 3.05, 31.2], 0.38, 1.1, 'z')
    for (let i = 0; i < 4; i++) {
      kit.cyl('bluePaint', [x + 1.7 + i * 0.52, 1.5, 30.3], 0.21, 2.1)
      kit.cyl('brushed', [x + 1.7 + i * 0.52, 2.65, 30.3], 0.07, 0.22)
    }
    kit.box('castIron', [x + 2.4, 1, 32.4], [1.9, 1.1, 0.5])
    for (let i = 0; i < 6; i++) kit.cyl('brushed', [x + 1.6 + i * 0.32, 1.66, 32.4], 0.05, 0.22)
    kit.pipe('galvanized', [[x - 1.2, 2.5, 31.2], [x + 0.4, 3.4, 32.2], [x + 2.4, 1.6, 32.5]], 0.09, 0.3)
    kit.rail([x - 3.7, 0.3, 29.3], [x + 3.7, 0.3, 29.3])
  }
  // stock bays: plate packs and transfer bars
  for (const x of [-52, -38, 58]) {
    for (const z of [29.5, 33]) {
      const layers = 2 + Math.floor(next() * 5)
      for (let i = 0; i < layers; i++) {
        kit.box(next() < 0.5 ? 'steel' : 'oxidized', [x + (next() - 0.5) * 0.3, 0.32 + i * 0.26, z], [8, 0.2, 2.4])
        for (const dx of [-2.8, 0, 2.8]) kit.box('castIron', [x + dx, 0.19 + i * 0.26, z], [0.18, 0.06, 2.4])
      }
      kit.box('hazard', [x + 4.3, 0.02, z], [0.3, 0.01, 2.6])
    }
  }
  return kit.build('services')
}

/** The operator's desk at F4: a sheet-steel cabinet with a sloping top, display and controls. */
function controlPanel() {
  const kit = new Kit()
  const [x, z] = [33.6, 7.35]
  kit.box('concrete', [x, 0.05, z], [1.5, 0.1, 0.6])
  kit.box('panel', [x, 0.5, z], [1.36, 0.82, 0.42])
  for (const dx of [-0.34, 0.34]) {
    kit.box('castIron', [x + dx, 0.5, z + 0.213], [0.62, 0.72, 0.008])
    kit.box('panel', [x + dx, 0.5, z + 0.217], [0.605, 0.705, 0.01])
    kit.box('brushed', [x + dx * 0.24, 0.55, z + 0.228], [0.022, 0.1, 0.02])
  }
  kit.box('castIron', [x, 0.95, z - 0.03], [1.3, 0.1, 0.34])
  // sloping desk with its buttons, and the display standing behind it
  const slope = 0.42
  const desk = (dx: number, along: number, up = 0): [number, number, number] => [x + dx, 1.0 - Math.sin(slope) * along + Math.cos(slope) * up, z + 0.12 + Math.cos(slope) * along + Math.sin(slope) * up]
  kit.box('panel', desk(0, 0, -0.03), [1.36, 0.06, 0.52], [slope, 0, 0])
  kit.box('rubber', desk(0, 0.255, 0), [1.36, 0.05, 0.02], [slope, 0, 0])
  kit.box('castIron', desk(0.1, 0.01, 0.002), [1.02, 0.006, 0.38], [slope, 0, 0])
  for (let row = 0; row < 3; row++) for (let i = 0; i < 7; i++) {
    const at = desk(-0.3 + i * 0.13, -0.11 + row * 0.12, 0.012)
    const key = (i * 5 + row * 3) % 7
    kit.box(key === 0 ? 'lamp' : key === 3 ? 'green' : 'rubber', at, [0.045, 0.026, 0.045], [slope, 0, 0])
  }
  kit.cyl('yellow', desk(-0.53, 0.05, 0.012), 0.06, 0.02)
  kit.cyl('redPaint', desk(-0.53, 0.05, 0.05), 0.042, 0.05)
  kit.box('castIron', [x, 1.38, z - 0.1], [1.3, 0.56, 0.1])
  for (const dx of [-0.31, 0.31]) {
    kit.box('rubber', [x + dx, 1.38, z - 0.047], [0.6, 0.48, 0.012])
    kit.box('screen', [x + dx, 1.38, z - 0.04], [0.55, 0.42, 0.012])
  }
  kit.box('panel', [x, 1.69, z - 0.03], [1.36, 0.03, 0.3])
  kit.pipe('rubber', [[x + 0.6, 0.6, z - 0.2], [x + 0.75, 0.35, z - 0.4], [x + 0.8, 0.06, z - 0.7]], 0.03)
  kit.box('hazard', [x, 0.012, 7.98], [1.5, 0.01, 0.12])
  return kit.build('control-panel')
}

/** The bridge over the transfer table: the one way to the drive side for people on foot. */
function crossing() {
  const kit = new Kit()
  const { x, y, half, foot, width } = CROSSING
  kit.platform(x - width / 2, x + width / 2, y, -half, half, 'we', null)
  for (const s of [-1, 1]) {
    kit.stair([x, 0, s * foot], [x, y, s * half], width)
    for (const dx of [-1, 1]) {
      kit.box('structure', [x + (dx * width) / 2, y / 2 - 0.1, s * (half - 0.25)], [0.2, y - 0.2, 0.2])
      kit.box('concrete', [x + (dx * width) / 2, 0.12, s * (half - 0.25)], [0.5, 0.24, 0.5])
      kit.beam('structure', [x + (dx * width) / 2, y - 1.4, s * (half - 0.25)], [x + (dx * width) / 2, y - 0.3, s * (half - 1.5)], 0.1)
    }
    // heat shield over the hot bar
    kit.box('galvanized', [x, y - 0.42, s * 1.1], [width + 0.7, 0.05, 2.1])
    kit.box('hazard', [x, y + 0.18, s * (half - 0.02)], [width - 0.1, 0.05, 0.12])
  }
  return kit.build('crossing')
}

export function buildYard() {
  const root = new Group()
  root.name = 'yard'
  root.add(controlPanel())
  root.add(props(), slabStore(), ...CABINS.map(({ x, z }) => cabin(x, z)), zoneSigns(), services(), crossing())

  // coil store: rows in cradles beyond the downcoiler, both sides of the aisle
  const next = random(63)
  const coils: Matrix4[] = []
  const cradles = new Kit()
  for (const z of [-24, -20.6, -17.2, -10, -6.6, 0.4, 3.8, 26.4, 29.6, 32.8]) {
    for (let x = z > 0 && z < 12 ? 232 : 224; x < 296; x += 2.5) {
      if (next() < 0.14) continue
      coils.push(at(x, 1.15, z, 0))
      // two sloping chocks under each coil
      for (const s of [-1, 1]) cradles.box('oxidized', [x, 0.2, z + s * 0.62], [1.5, 0.2, 0.62], [s * -0.5, 0, 0])
      cradles.box('castIron', [x, 0.06, z], [1.7, 0.12, 1.9])
    }
  }
  // the two sides of the aisle are left out of the picture separately
  const one = coil()
  root.add(...[coils.filter((m) => m.elements[14] < 12), coils.filter((m) => m.elements[14] >= 12)].map((side) => scatter(one, side)), cradles.build('cradles'))

  return root
}
