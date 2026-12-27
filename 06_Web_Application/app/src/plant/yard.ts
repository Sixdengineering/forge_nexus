// Everything that tells the eye how big the plant is: forklifts,
// spare rolls, cabins, cabinets, pallets, and the slab and coil stores at both ends.
import { CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, PlaneGeometry, RingGeometry, Vector3, Quaternion, Euler } from 'three'
import { random } from '../campus/textures.ts'
import { compose, Kit, type V3 } from './kit.ts'
import { plate } from './materials.ts'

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

function forklift() {
  const kit = new Kit()
  kit.box('craneYellow', [0, 0.75, -0.15], [1.35, 0.7, 2.1])
  kit.box('craneYellow', [0, 0.95, -1.25], [1.42, 1.1, 0.4])
  kit.cyl('craneYellow', [0, 0.95, -1.4], 0.55, 1.42, 'x', 32)
  kit.box('greenDark', [0, 1.12, -0.6], [1.2, 0.08, 0.9])
  kit.box('rubber', [0, 1.38, -0.78], [0.5, 0.5, 0.12])
  kit.box('rubber', [0, 1.2, -0.52], [0.5, 0.12, 0.46])
  kit.rod('rubber', [0, 1.1, 0.45], [0, 1.6, 0.15], 0.03)
  kit.ring('rubber', [0, 1.62, 0.14], 0.18, 0.022)
  for (const x of [-0.62, 0.62]) {
    kit.rod('steel', [x, 1.1, 0.75], [x, 2.35, 0.55], 0.035)
    kit.rod('steel', [x, 1.1, -1.05], [x, 2.35, -0.95], 0.035)
    kit.rod('steel', [x, 2.35, -0.95], [x, 2.35, 0.55], 0.035)
    for (const [z, r, width] of [[0.72, 0.5, 0.42], [-0.98, 0.36, 0.3]]) {
      kit.cyl('rubber', [x * 1.18, r, z], r, width, 'x', 32)
      kit.cyl('galvanized', [x * 1.18 + Math.sign(x) * (width / 2 + 0.01), r, z], r * 0.46, 0.03, 'x', 20)
      kit.cyl('castIron', [x * 1.18 + Math.sign(x) * (width / 2 + 0.03), r, z], r * 0.18, 0.05, 'x', 12)
      kit.box('craneYellow', [x * 1.12, r * 2 + 0.05, z], [0.4, 0.08, r * 1.9])
    }
  }
  for (let z = -0.9; z <= 0.5; z += 0.28) kit.box('steel', [0, 2.38, z], [1.28, 0.03, 0.05])
  kit.cyl('lamp', [0, 2.46, -0.8], 0.08, 0.09)
  // mast, carriage and forks
  for (const x of [-0.45, 0.45]) {
    kit.box('steel', [x, 1.55, 1.05], [0.11, 2.8, 0.13])
    kit.box('steel', [x * 0.6, 0.12, 1.75], [0.14, 0.07, 1.2])
    kit.box('steel', [x * 0.6, 0.45, 1.16], [0.14, 0.72, 0.07])
  }
  for (const y of [0.45, 0.95, 2.9]) kit.box('steel', [0, y, 1.1], [1, 0.12, 0.08])
  kit.rod('chrome', [0, 0.4, 0.98], [0, 2.5, 0.98], 0.045)
  kit.box('hazard', [0, 0.75, -1.635], [1.3, 0.45, 0.02])
  return kit.build('forklift')
}

/** A steel coil lying on its side, axis along x. */
function coil() {
  const kit = new Kit()
  // stored by the hundred, so kept light: banded wrap and flat wound end faces
  const turn = compose([0, 0, 0], undefined).makeRotationZ(Math.PI / 2)
  kit.add('steel', new CylinderGeometry(1, 1, 1.7, 24, 1, true).toNonIndexed(), turn)
  kit.add('castIron', new CylinderGeometry(0.4, 0.4, 1.7, 14, 1, true).toNonIndexed(), turn)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const inner = 0.4 + i * 0.1
      const face = new RingGeometry(inner, inner + 0.1, 24).toNonIndexed()
      kit.add(i === 5 ? 'brushed' : i % 2 ? 'oxidized' : 'steel', face, compose([s * 0.85, 0, 0], undefined).makeRotationY((s * Math.PI) / 2).setPosition(s * 0.85, 0, 0))
    }
  }
  for (const x of [-0.45, 0.45]) kit.add('galvanized', new CylinderGeometry(1.012, 1.012, 0.05, 24, 1, true).toNonIndexed(), compose([x, 0, 0], undefined).makeRotationZ(Math.PI / 2).setPosition(x, 0, 0))
  return kit.build('coil')
}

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
  // spare work rolls on stands, and bearing rings on pallets
  for (const [x0, z] of [[14, 30], [31, 30], [-108, 31]]) {
    for (let i = 0; i < 4; i++) {
      const zz = z + i * 1.5
      kit.cyl('brushed', [x0, 1.05, zz], 0.55, 5.2, 'x', 32)
      for (const s of [-1, 1]) {
        kit.cyl('steel', [x0 + s * 3.1, 1.05, zz], 0.3, 1, 'x', 20)
        kit.box('yellow', [x0 + s * 3.05, 0.4, zz], [0.55, 0.8, 0.9])
      }
    }
  }
  for (let i = 0; i < 26; i++) {
    const x = -230 + next() * 470
    const z = 26.5 + next() * 11
    if (x > -82 && x < 114) continue
    const kind = next()
    if (kind < 0.3) {
      // pallet stack
      for (let p = 0; p < 1 + next() * 3; p++) {
        for (let s = -0.45; s <= 0.45; s += 0.22) kit.box('oxidized', [x, 0.13 + p * 0.16, z + s], [1.2, 0.03, 0.14])
        for (const dx of [-0.52, 0, 0.52]) kit.box('oxidized', [x + dx, 0.06 + p * 0.16, z], [0.1, 0.1, 1.05])
      }
    } else if (kind < 0.55) {
      // tool cabinet and maintenance trolley
      kit.box('redPaint', [x, 0.75, z], [1.1, 1.3, 0.6])
      for (let d = 0.3; d < 1.3; d += 0.22) kit.box('galvanized', [x, d, z + 0.31], [0.96, 0.025, 0.02])
      kit.box('bluePaint', [x + 1.8, 0.8, z], [1.3, 0.08, 0.75])
      kit.box('bluePaint', [x + 1.8, 0.35, z], [1.3, 0.06, 0.75])
      for (const dx of [-0.6, 0.6]) {
        kit.rod('steel', [x + 1.8 + dx, 0.12, z], [x + 1.8 + dx, 1.05, z], 0.025)
        kit.cyl('rubber', [x + 1.8 + dx, 0.11, z], 0.11, 0.08, 'z')
      }
    } else if (kind < 0.8) {
      // ribbed container
      const w = 3 + next() * 3
      kit.box(next() < 0.5 ? 'bluePaint' : 'greenDark', [x, 1.3, z], [w, 2.6, 2.2])
      for (let dx = -w / 2 + 0.25; dx < w / 2; dx += 0.34) kit.box('steel', [x + dx, 1.3, z + 1.12], [0.08, 2.4, 0.05])
    } else {
      for (let k = 0; k < 6; k++) {
        const r = 0.5 + next() * 0.2
        const bx = x + (k % 3) * 1.5
        const bz = z + Math.floor(k / 3) * 1.5
        kit.box('oxidized', [bx, 0.09, bz], [1.3, 0.16, 1.3])
        kit.ring('steel', [bx, 0.36, bz], r, 0.17)
        kit.ring('brushed', [bx, 0.53, bz], r, 0.06)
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
  for (const [text, x] of [['01  REHEAT', -205], ['02  ROUGHING', -112], ['03  FINISHING', -17], ['04  COOLING', 92], ['05  COILING', 186], ['06  DISPATCH', 262]] as [string, number][]) {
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
  kit.box('drain', [15, 6.4, 39], [190, 0.1, 2.6])
  kit.box('structure', [15, 6.15, 37.75], [190, 0.4, 0.2])
  kit.rail([-80, 6.45, 37.75], [110, 6.45, 37.75])
  for (let x = -80; x <= 110; x += 7.5) {
    kit.box('structure', [x, 3.1, 37.85], [0.26, 6.2, 0.26])
    kit.box('concrete', [x, 0.15, 37.85], [0.7, 0.3, 0.7])
    kit.beam('structure', [x, 4.6, 37.9], [x, 6.1, 40.2], 0.12)
  }
  for (const x of [-42, 46]) kit.stair([x, 0, 35.4], [x + 10, 6.45, 35.4], 1.2)
  for (const x of [-42, 46]) kit.platform(x + 10, x + 12, 6.45, 34.8, 37.7, 'se', null)
  // pipe and cable rack below it
  for (const [y, z, r, key] of [[5.2, 38.6, 0.3, 'duct'], [4.5, 38.3, 0.16, 'greenDark'], [4.5, 39, 0.16, 'redPaint'], [3.9, 38.6, 0.12, 'bluePaint'], [3.4, 38.9, 0.1, 'galvanized']] as const) {
    kit.main(key, [-80, y, z], [110, y, z], r, 6)
    kit.rod(key, [-80, y, z], [-80, 0, z], r)
    kit.rod(key, [110, y, z], [110, 0, z], r)
  }
  kit.box('galvanized', [15, 2.7, 38.7], [190, 0.08, 0.8])
  kit.box('rubber', [15, 2.82, 38.6], [190, 0.16, 0.55])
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
  for (const x of [-52, -38, 58, 96, 108]) {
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

function controlPanel() {
  const kit = new Kit()
  for (const x of [-0.45, 0.45]) kit.box('structure', [33.6 + x, 0.5, 7.45], [0.09, 1, 0.09])
  kit.box('galvanized', [33.6, 1.22, 7.45], [1.2, 0.62, 0.3])
  kit.box('screen', [33.38, 1.33, 7.61], [0.46, 0.26, 0.02])
  for (let i = 0; i < 6; i++) kit.cyl(i % 3 === 0 ? 'redPaint' : i % 3 === 1 ? 'lamp' : 'rubber', [33.72 + (i % 3) * 0.14, 1.34 - Math.floor(i / 3) * 0.17, 7.62], 0.035, 0.035, 'z', 12)
  kit.box('hazard', [33.6, 0.02, 7.9], [1.5, 0.01, 0.2])
  return kit.build('control-panel')
}

export function buildYard() {
  const root = new Group()
  root.name = 'yard'
  root.add(controlPanel())
  root.add(props(), slabStore(), cabin(-6, 25), cabin(-93, 22), cabin(128, 22), zoneSigns(), services())

  // coil store: rows in cradles beyond the downcoiler, both sides of the aisle
  const next = random(63)
  const coils: Matrix4[] = []
  const cradles = new Kit()
  for (const z of [-24, -20.6, -17.2, -10, -6.6, 3, 6.4, 26, 29.4, 32.8]) {
    for (let x = z > 0 && z < 12 ? 232 : 224; x < 296; x += 2.5) {
      if (next() < 0.14) continue
      coils.push(at(x, 1.15, z, 0))
      cradles.box('greenDark', [x, 0.12, z], [1.9, 0.24, 1.9])
    }
  }
  // finished coils on the walking beam from the coiler
  for (let x = 213; x <= 223; x += 2.5) coils.push(at(x, 1.6, 0, 0))
  cradles.box('greenDark', [218, 0.25, 0], [15, 0.5, 2.4])
  root.add(scatter(coil(), coils), cradles.build('cradles'))

  const lifts = [at(62, 0, 17.4, -Math.PI / 2 - 0.12), at(-58, 0, 15.4, Math.PI / 2), at(-188, 0, 18.2, -Math.PI / 2), at(238, 0, 15.6, Math.PI / 2 + 0.2)]
  root.add(scatter(forklift(), lifts))

  return root
}
