// The finishing mill. Each stand is the Blender F4 model at plant size (its miniature walkway
// clipped away) inside real-size crown, walkways, stairs, hydraulics and drives. F4 keeps its own
// meshes so it can be inspected; the other four are instanced.
import {
  BufferGeometry, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial,
  Object3D, PlaneGeometry,
} from 'three'
import { F4_ROLLS } from '../mill/f4.ts'
import { STAND_IDS } from '../sim/config.ts'
import { compose, Kit, type V3 } from './kit.ts'
import { PASS_LINE, STAND_MODEL, STAND_PITCH, STAND_X } from './layout.ts'
import { hallLight, plate } from './materials.ts'
import { STAND_SPEED } from './tracking.ts'

const CLIP = 3.8

/** The model's walkway and rails sit above the housing; at plant size they would read as a toy. */
function clipped(source: BufferGeometry) {
  const g = source.index ? source.toNonIndexed() : source.clone()
  const position = g.getAttribute('position')
  const keep: number[] = []
  for (let i = 0; i < position.count; i += 3) {
    if (Math.min(position.getY(i), position.getY(i + 1), position.getY(i + 2)) < CLIP) keep.push(i, i + 1, i + 2)
  }
  if (keep.length === position.count) return source
  const out = new BufferGeometry()
  for (const [name, attribute] of Object.entries(g.attributes)) {
    const data = new Float32Array(keep.length * attribute.itemSize)
    keep.forEach((from, to) => {
      for (let k = 0; k < attribute.itemSize; k++) data[to * attribute.itemSize + k] = attribute.getComponent(from, k)
    })
    out.setAttribute(name, new Float32BufferAttribute(data, attribute.itemSize))
  }
  return out
}

/** Structure that belongs to a stand and is outlined with it. Origin: stand centre on the floor. */
function body() {
  const kit = new Kit()
  // crown over the housing posts, with cap plates, stiffeners and access covers
  kit.box('green', [0, 10.55, -0.3], [5.2, 1.6, 6.6])
  kit.box('greenDark', [0, 11.43, -0.3], [5.45, 0.18, 6.85])
  kit.box('greenDark', [0, 9.72, -0.3], [5.4, 0.16, 6.8])
  for (const x of [-2.62, 2.62]) for (const z of [-2.6, -1.1, 0.5, 2]) kit.box('greenDark', [x, 10.55, z], [0.09, 1.5, 0.14])
  for (const x of [-1.5, 1.5]) {
    kit.box('green', [x, 10.45, 3.04], [1.5, 1.05, 0.08])
    for (const dx of [-0.62, 0.62]) for (const y of [10.05, 10.85]) kit.cyl('steel', [x + dx, y, 3.1], 0.055, 0.08, 'z', 8)
  }
  // roll-force cylinders and their pipework on top
  for (const z of [-1.9, 1.4]) {
    kit.cyl('castIron', [0, 12.2, z], 0.82, 1.3)
    kit.cyl('steel', [0, 12.95, z], 0.95, 0.22)
    kit.cyl('chrome', [0, 13.25, z], 0.32, 0.4)
    kit.pipe('galvanized', [[0.8, 12.4, z], [1.6, 12.9, z], [1.9, 11.6, z - 0.4], [1.9, 11.5, -3.4]], 0.09)
    kit.pipe('rubber', [[-0.8, 12.1, z], [-1.7, 12.6, z + 0.2], [-2.3, 11.7, z + 0.3]], 0.07, 0.5)
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      kit.cyl('steel', [Math.cos(a) * 0.72, 12.92, z + Math.sin(a) * 0.72], 0.07, 0.34, 'y', 6)
    }
  }
  // foundations, base plates and holding-down bolts
  for (const x of [-2.25, 2.25]) {
    kit.box('concrete', [x, 0.3, 0.2], [1.5, 0.6, 7.4])
    kit.box('steel', [x, 0.68, 0.2], [1.25, 0.16, 7])
    for (const z of [-3, -1.8, -0.6, 0.9, 2.1, 3.3]) for (const dx of [-0.46, 0.46]) {
      kit.cyl('castIron', [x + dx, 0.86, z], 0.11, 0.2, 'y', 8)
      kit.cyl('brushed', [x + dx, 1.02, z], 0.055, 0.16, 'y', 6)
    }
    // gussets bracing the housing to its plate
    for (const z of [3.55, -3.2]) kit.beam('green', [x + Math.sign(x) * 0.62, 0.8, z], [x, 2.5, z], 0.22, 0.14)
  }
  // operator-face hydraulics: manifolds, hoses up the post, rigid lines and clamps
  for (const x of [-2.35, 2.35]) {
    const s = Math.sign(x)
    kit.box('castIron', [x, 1.55, 3.95], [0.55, 0.85, 0.3])
    for (let i = 0; i < 4; i++) kit.cyl('brushed', [x - 0.17 + i * 0.115, 2.06, 3.97], 0.036, 0.18)
    for (let i = 0; i < 3; i++) {
      const dx = (i - 1) * 0.14
      kit.pipe('rubber', [
        [x + dx, 2.1, 3.98], [x + dx + s * 0.32, 3, 4.42 - i * 0.1], [x + dx + s * 0.2, 4.6, 4.05], [x + dx, 6.2, 3.86], [x + dx, 8.3, 3.82], [x + dx - s * 0.5, 9.4, 3.5],
      ], 0.052, 0.5)
    }
    for (const y of [5.6, 6.9, 8]) kit.box('steel', [x, y, 3.84], [0.56, 0.09, 0.16])
    for (const [dx, r] of [[0.34, 0.045], [0.45, 0.03]]) {
      kit.pipe('galvanized', [[x + s * dx, 0.7, 3.8], [x + s * dx, 8.8, 3.8], [x + s * (dx - 0.4), 9.6, 3.2]], r, 0.05)
    }
  }
  // roll cooling headers either side of the strip
  for (const x of [-2.45, 2.45]) for (const y of [PASS_LINE + 0.75, PASS_LINE - 0.75]) {
    kit.cyl('galvanized', [x, y, 0], 0.13, 4.4, 'z')
    for (let z = -1.1; z <= 1.1; z += 0.22) kit.cyl('brushed', [x - Math.sign(x) * 0.14, y, z], 0.025, 0.16, 'x', 6)
  }
  // strip side guides and entry aprons
  for (const z of [-1.25, 1.25]) kit.box('oxidized', [-2.9, PASS_LINE, z], [1.3, 0.34, 0.16])
  return kit.build('stand-body')
}

/** Walkways, stairs, guarding and drive train: around the stand, not part of its outline. */
function around() {
  const kit = new Kit()
  const gap = -STAND_PITCH / 2
  // top walkway round the crown and a link to the next stand
  kit.platform(-3.2, 3.2, 11.6, 3.1, 4.3, 'swe', null)
  kit.platform(-3.2, 3.2, 11.6, -4.9, -3.7, 'nwe', null)
  kit.platform(gap - 1.3, -3.2, 11.6, 3.1, 4.3, 'ns', null)
  for (const x of [-2.9, 0, 2.9]) kit.beam('structure', [x, 9.9, 3.2], [x, 11.4, 4.2], 0.12)
  // yellow guarding along the foot of the stand
  kit.rail([-3, 0, 5.7], [3, 0, 5.7], 1.15)
  for (const x of [-3, 3]) kit.rail([x, 0, 4.4], [x, 0, 5.7], 1.15)
  for (const x of [-2.2, 2.2]) kit.box('hazard', [x, 0.02, 6.3], [1.2, 0.01, 0.35])
  // accumulators beside the manifolds
  for (let i = 0; i < 3; i++) {
    kit.cyl('bluePaint', [gap + 1.25 + i * 0.5, 1.35, -5.6], 0.2, 2.1)
    kit.cyl('brushed', [gap + 1.25 + i * 0.5, 2.5, -5.6], 0.07, 0.2)
  }
  // strip looper between stands
  kit.cyl('brushed', [gap, PASS_LINE - 0.24, 0], 0.2, 2.6, 'z')
  for (const z of [-1.45, 1.45]) {
    kit.beam('oxidized', [gap, PASS_LINE - 0.24, z], [gap - 0.7, 0.9, z], 0.2, 0.3)
    kit.box('concrete', [gap - 0.7, 0.45, z], [0.8, 0.9, 0.5])
  }
  // drive side: pinion gearbox, couplings, main motor and cooling ducts
  kit.box('green', [0, 2.75, -9.6], [3.8, 4.1, 2.6])
  kit.box('greenDark', [0, 4.95, -9.6], [4, 0.3, 2.8])
  kit.box('concrete', [0, 0.4, -12], [4.4, 0.8, 9.4])
  for (const y of [1.97, 3.23]) {
    kit.cyl('castIron', [0, y, -8.1], 0.5, 0.45, 'z')
    kit.ring('steel', [0, y, -8.1], 0.52, 0.06, 'z')
  }
  kit.cyl('brushed', [0, 2.6, -11.35], 0.42, 1, 'z')
  kit.box('yellow', [0, 2.6, -11.35], [1.25, 1.25, 0.6])
  kit.motor([0, 2.85, -14.4], 1.75, 4.6, 'z')
  kit.box('galvanized', [0, 5.1, -15], [2.2, 0.9, 2.2])
  kit.pipe('duct', [[0, 5.5, -15], [0, 7.2, -15.6], [0, 7.6, -18.5]], 0.62)
  kit.platform(-2.8, -2, 1.6, -16, -8.5, 'w', 0)
  return kit.build('stand-around')
}

/** Access stair in the gap upstream of a stand, to the chock level and on to the top walkway. */
function access() {
  const kit = new Kit()
  const gap = -STAND_PITCH / 2
  kit.platform(gap - 1.1, gap + 1.1, 5.2, 3, 5.2, 'we', 0)
  kit.stair([gap, 0, 12.2], [gap, 5.2, 5.2], 1.2)
  kit.stair([gap + 0.55, 5.2, 3.2], [gap + 0.55, 11.6, 3.2], 0.8)
  return kit.build('stand-access')
}

/** One main motor cooling main and a lubrication pipe bridge serve all five stands. */
function shared() {
  const kit = new Kit()
  const [a, b] = [STAND_X[0] - 6, STAND_X[4] + 6]
  kit.main('duct', [a, 7.6, -18.5], [b, 7.6, -18.5], 0.85, 5)
  for (let x = a + 2; x < b; x += 6) kit.box('structure', [x, 3.4, -18.5], [0.3, 6.8, 0.3])
  for (const [y, r] of [[13.5, 0.14], [13.9, 0.09]]) kit.main('galvanized', [a, y, -4.6], [b, y, -4.6], r, 4)
  // the duct and lubrication lines turn down into the floor at both ends
  for (const x of [a, b]) {
    kit.pipe('duct', [[x, 7.6, -18.5], [x, 0.1, -18.5]], 0.85, 0)
    for (const [y, r] of [[13.5, 0.14], [13.9, 0.09]]) kit.pipe('galvanized', [[x, y, -4.6], [x, y - 0.6, -12], [x, 0.1, -12]], r, 0.02)
  }
  kit.box('greenDark', [a - 1, 2.2, -12], [1.2, 4.4, 2])
  return kit.build('finishing-services')
}

export type Bank = {
  root: Group
  advance: (delta: number) => void
  angles: () => number[][]
  dispose: () => void
}

export function buildFinishing(model: Group): Bank {
  const root = new Group()
  root.name = 'HSM-FM-01'
  const clones = new Map<MeshStandardMaterial, MeshStandardMaterial>()
  const shapes = new Map<BufferGeometry, BufferGeometry>()
  const owned: { dispose(): void }[] = []
  const prototype = model.clone(true)
  prototype.getObjectByName('F4_Label')?.removeFromParent()
  prototype.traverse((node) => {
    const mesh = node as Mesh
    if (!mesh.isMesh) return
    let shape = shapes.get(mesh.geometry)
    if (!shape) shapes.set(mesh.geometry, (shape = clipped(mesh.geometry)))
    let material = clones.get(mesh.material as MeshStandardMaterial)
    if (!material) {
      material = (mesh.material as MeshStandardMaterial).clone()
      // the plant has distance haze; the homepage's copy of these materials does not
      material.fog = true
      material.envMapIntensity *= 1.15
      hallLight(material)
      clones.set(mesh.material as MeshStandardMaterial, material)
      owned.push(material)
    }
    mesh.geometry = shape
    mesh.material = material
  })

  const bodyMesh = body()
  const aroundMesh = around()
  const numbers = new PlaneGeometry(2.4, 1.2)
  const others: number[] = [0, 1, 2, 4]
  const parts = new Map<string, Mesh[]>()
  const copies: Record<string, Object3D | undefined> = {}
  const trains = STAND_IDS.map((id, index) => {
    const stand = new Group()
    stand.name = `stand-${id}`
    stand.position.x = STAND_X[index]
    const machine = prototype.clone(true)
    machine.position.y = STAND_MODEL.lift
    machine.scale.set(STAND_MODEL.scale, STAND_MODEL.scale, STAND_MODEL.scaleZ)
    const rolls = F4_ROLLS.map(({ node, turn, radius }) => {
      const roll = machine.getObjectByName(node)!
      // the surface runs at the stand's own strip speed
      return { roll, speed: (turn * STAND_SPEED[index]) / (radius * STAND_MODEL.scale) }
    })
    stand.add(machine)
    const badge = plate(`F${index + 1}`, '#1c4f9c', '#f4f6f8')
    owned.push(badge.map!, badge)
    const sign = new Mesh(numbers, badge)
    // between the brackets of the walkway above
    sign.position.set(1.45, 10.45, 3.1)
    sign.raycast = () => {}
    // the same number again at eye level, on the guard rail
    const low = new Mesh(numbers, badge)
    low.scale.setScalar(0.46)
    low.position.set(STAND_X[index] - 2, 0.72, 5.76)
    low.raycast = () => {}
    root.add(low)
    // and on the housing, over the F4 stencilled into the paint that all five share
    const own = new Mesh(numbers, badge)
    own.scale.setScalar(0.5)
    own.position.set(STAND_X[index] - 1.02, 9.02, 3.13)
    own.raycast = () => {}
    root.add(own)
    machine.traverse((node) => {
      const mesh = node as Mesh
      if (!mesh.isMesh) return
      mesh.raycast = () => {}
      mesh.castShadow = mesh.receiveShadow = true
      if (index === 3) return
      const list = parts.get(mesh.name) ?? []
      list.push(mesh)
      parts.set(mesh.name, list)
      mesh.name = mesh.name.replace(/^F4_/, `F${index + 1}_`)
    })
    stand.updateMatrixWorld(true)
    if (index === 3) {
      const surroundings = aroundMesh.clone()
      // walkways and drives stay out of the selection outline
      surroundings.userData.noOutline = true
      stand.add(bodyMesh.clone(), surroundings, sign)
      root.add(stand)
    } else {
      sign.position.x += STAND_X[index]
      root.add(sign)
      // an off-scene copy carries the pose of each part, also for the selection outline
      const outline = bodyMesh.clone()
      stand.add(outline)
      stand.updateMatrixWorld(true)
      copies[id] = stand
    }
    return { stand, machine, rolls }
  })

  const batches: InstancedMesh[] = []
  const moving: (() => void)[] = []
  for (const [name, meshes] of parts) {
    const source = meshes[0]
    const batch = new InstancedMesh(source.geometry, source.material, meshes.length)
    batch.name = name.replace(/^F4_/, 'Bank_')
    batch.castShadow = batch.receiveShadow = true
    batch.raycast = () => {}
    const update = () => {
      meshes.forEach((mesh, i) => batch.setMatrixAt(i, mesh.matrixWorld))
      batch.instanceMatrix.needsUpdate = true
    }
    update()
    if (/^F4_(Roll|Spindle)_/.test(name)) moving.push(update)
    batch.computeBoundingSphere()
    batches.push(batch)
    root.add(batch)
  }
  const at = new Matrix4()
  for (const template of [bodyMesh, aroundMesh]) {
    for (const child of template.children) {
      const mesh = child as InstancedMesh
      const local = mesh.isInstancedMesh ? Array.from({ length: mesh.count }, (_, i) => (mesh.getMatrixAt(i, at), at.clone())) : [new Matrix4()]
      const batch = new InstancedMesh(mesh.geometry, mesh.material, local.length * others.length)
      others.forEach((stand, s) => local.forEach((m, i) => batch.setMatrixAt(s * local.length + i, compose([STAND_X[stand], 0, 0]).multiply(m))))
      batch.castShadow = mesh.castShadow
      batch.receiveShadow = mesh.receiveShadow
      batch.raycast = () => {}
      batch.computeBoundingSphere()
      batches.push(batch)
      root.add(batch)
    }
  }
  root.add(shared())
  // access stairs before F2 and F3 only, clear of the F4 views
  const stairs = access()
  for (const i of [1, 2]) {
    const flight = stairs.clone()
    flight.position.x = STAND_X[i]
    root.add(flight)
  }
  root.userData.copies = copies

  // strip cover between stands: a dark apron under the pass line
  const apron = new Kit()
  for (let i = 0; i < 4; i++) apron.box('oxidized', [(STAND_X[i] + STAND_X[i + 1]) / 2, PASS_LINE - 0.8, 0] as V3, [3.4, 0.12, 2.4])
  root.add(apron.build('aprons'))

  let elapsed = 0
  function advance(delta: number) {
    elapsed += delta
    trains.forEach(({ rolls, stand }, i) => {
      for (const { roll, speed } of rolls) roll.rotation.z = elapsed * speed
      if (i !== 3) stand.updateMatrixWorld(true)
    })
    for (const update of moving) update()
  }
  // Read back the drawn transforms for browser QA, including both child spindles.
  function angles() {
    const matrix = new Matrix4()
    return trains.map(({ rolls }, i) => {
      const nodes = [...rolls.map((r) => r.roll), ...rolls.flatMap(({ roll }) => roll.children.filter((c) => c.name.includes('Spindle')))]
      return nodes.map((node) => {
        if (i === 3) return node.name.includes('Spindle') ? node.parent!.rotation.z : node.rotation.z
        const batch = batches.find((b) => b.name === node.name.replace(/^F\d_/, 'Bank_'))!
        batch.getMatrixAt(others.indexOf(i), matrix)
        return Math.atan2(matrix.elements[1], matrix.elements[0])
      })
    })
  }
  return {
    root,
    advance,
    angles,
    dispose() {
      for (const item of [...batches, ...owned]) item.dispose()
    },
  }
}
