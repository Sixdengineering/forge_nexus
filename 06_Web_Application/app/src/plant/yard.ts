// Everything that tells the eye how big the plant is: people in protective equipment, forklifts,
// spare rolls, cabins, cabinets, pallets, and the slab and coil stores at both ends.
import { CylinderGeometry, Group, InstancedMesh, Matrix4, RingGeometry, SphereGeometry, Vector3, Quaternion, Euler } from 'three'
import { random } from '../campus/textures.ts'
import { compose, Kit, type V3 } from './kit.ts'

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

/** A standing worker, 1.75 m to the top of the helmet, facing +z. */
function worker(vest: 'orange' | 'yellow') {
  const kit = new Kit()
  const limb = (key: 'navy' | 'skin' | 'rubber' | 'orange' | 'yellow', a: V3, b: V3, ra: number, rb: number) => {
    const from = new Vector3(...a)
    const way = new Vector3(...b).sub(from)
    const turn = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), way.clone().normalize())
    kit.add(key, new CylinderGeometry(rb, ra, way.length(), 14, 1).toNonIndexed(), new Matrix4().compose(from.addScaledVector(way, 0.5), turn, new Vector3(1, 1, 1)))
    for (const [p, r] of [[a, ra], [b, rb]] as const) ball(key, p, r)
  }
  const ball = (key: 'navy' | 'skin' | 'rubber' | 'orange' | 'yellow' | 'white' | 'redPaint', p: V3, r: number, scale: V3 = [1, 1, 1]) =>
    kit.add(key, new SphereGeometry(r, 16, 12).toNonIndexed(), compose(p, undefined, scale))
  for (const s of [-1, 1]) {
    kit.box('rubber', [s * 0.105, 0.065, 0.045], [0.13, 0.13, 0.29])
    limb('navy', [s * 0.105, 0.14, 0], [s * 0.1, 0.52, 0.012], 0.062, 0.077)
    limb('navy', [s * 0.1, 0.52, 0.012], [s * 0.095, 0.93, 0], 0.077, 0.1)
    kit.cyl('reflective', [s * 0.105, 0.34, 0.006], 0.077, 0.055, 'y', 14)
    limb('navy', [s * 0.235, 1.4, 0], [s * 0.285, 1.11, -0.012], 0.066, 0.052)
    limb('navy', [s * 0.285, 1.11, -0.012], [s * 0.3, 0.86, 0.03], 0.052, 0.038)
    ball('rubber', [s * 0.303, 0.8, 0.035], 0.048, [0.8, 1.25, 1])
    ball('redPaint', [s * 0.108, 1.615, -0.005], 0.048, [0.6, 1.1, 1])
  }
  ball('navy', [0, 0.96, 0], 0.16, [1.12, 0.85, 0.82])
  limb('navy', [0, 0.98, 0], [0, 1.37, 0], 0.145, 0.178)
  // vest with reflective bands over the jacket
  kit.add(vest, new CylinderGeometry(0.19, 0.162, 0.42, 18, 1, true).toNonIndexed(), compose([0, 1.22, 0], undefined, [1.05, 1, 0.86]))
  for (const y of [1.08, 1.17]) kit.add('reflective', new CylinderGeometry(0.182 + (y - 1.08) * 0.07, 0.178 + (y - 1.08) * 0.07, 0.04, 18, 1, true).toNonIndexed(), compose([0, y, 0], undefined, [1.07, 1, 0.88]))
  ball(vest, [0, 1.41, 0], 0.19, [1.2, 0.52, 0.82])
  kit.cyl('skin', [0, 1.51, 0], 0.055, 0.09, 'y', 12)
  ball('skin', [0, 1.61, 0.005], 0.103, [0.92, 1.1, 0.98])
  kit.add('white', new SphereGeometry(0.128, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).toNonIndexed(), compose([0, 1.645, 0], undefined, [1, 0.82, 1.08]))
  kit.cyl('white', [0, 1.65, 0.012], 0.143, 0.016, 'y', 24)
  return kit.build('worker')
}

function forklift() {
  const kit = new Kit()
  kit.box('craneYellow', [0, 0.75, -0.15], [1.35, 0.7, 2.1])
  kit.box('craneYellow', [0, 0.95, -1.35], [1.42, 1.1, 0.55])
  kit.box('greenDark', [0, 1.12, -0.6], [1.2, 0.08, 0.9])
  kit.box('rubber', [0, 1.38, -0.78], [0.5, 0.5, 0.12])
  kit.box('rubber', [0, 1.2, -0.52], [0.5, 0.12, 0.46])
  kit.rod('rubber', [0, 1.1, 0.45], [0, 1.6, 0.15], 0.03)
  kit.ring('rubber', [0, 1.62, 0.14], 0.18, 0.022)
  for (const x of [-0.62, 0.62]) {
    kit.rod('steel', [x, 1.1, 0.75], [x, 2.35, 0.55], 0.035)
    kit.rod('steel', [x, 1.1, -1.05], [x, 2.35, -0.95], 0.035)
    kit.rod('steel', [x, 2.35, -0.95], [x, 2.35, 0.55], 0.035)
    for (const z of [0.62, -0.95]) {
      kit.cyl('rubber', [x * 1.16, 0.38, z], 0.38, 0.3, 'x', 28)
      kit.cyl('galvanized', [x * 1.42, 0.38, z], 0.17, 0.03, 'x', 20)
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
    if (Math.abs(x - 22) < 26 || Math.abs(x - 58) < 9) continue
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

export function buildYard() {
  const root = new Group()
  root.name = 'yard'
  root.add(props(), slabStore(), cabin(-6, 25), cabin(-93, 22), cabin(128, 22))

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

  // people stay on the marked walkway, galleries and guarded platforms
  const orange = [
    at(53, 0, 22.7, -1.9), at(54.2, 0, 22.4, 2.4), at(19, 0, 22.8, 1.5), at(-84, 0, 22.6, -1.6), at(-186, 0, 22.9, 1.4),
    at(116, 0, 22.6, -1.5), at(207, 0, 22.8, 0.4), at(39, 8.05, -27.4, 0.2), at(-118, 8.05, -27.4, -0.3),
  ]
  const yellow = [at(27, 0, 10.4, Math.PI - 0.4), at(34.4, 0, 10.9, -2.1), at(44.5, 0, 23, -1.4), at(-2.5, 0, 23.1, 0.6), at(-7.2, 4.25, 23.9, Math.PI), at(96, 8.05, -27.4, 0), at(-228, 0, 22.7, 1.8), at(246, 0, 21.6, -2.6)]
  root.add(scatter(worker('orange'), orange), scatter(worker('yellow'), yellow))

  return root
}
