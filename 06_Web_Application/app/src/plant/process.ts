// Furnace, descaler, roughing mill, laminar cooling, downcoilers, roller tables and the material,
// with the behaviour the simulation drives. Selectable groups are named by equipment ID.
import {
  BoxGeometry, BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute,
  Group, InstancedMesh, Mesh, MeshBasicMaterial, Object3D, PlaneGeometry, Points, PointsMaterial, RepeatWrapping, SRGBColorSpace,
} from 'three'
import { random } from './noise.ts'
import { coolingLevel } from '../mill/cooling.ts'
import { firing } from '../mill/reheating.ts'
import type { Snapshot } from '../sim/engine.ts'
import { compose, cylinderShape, Kit, type V3 } from './kit.ts'
import { COILER, PASS_LINE as PL, STAND_X, STRIP_WIDTH, TABLE_RUNS } from './layout.ts'
import { materials, plate } from './materials.ts'
import { buildProduct } from './product.ts'
import { COILERS, CONVEYOR, CORE, EXIT, SLAB, type Line } from './tracking.ts'

const ROLLER = { radius: 0.22, width: 2.5, pitch: 1.25 }

function sign(text: string, at: V3, size: [number, number], ratio = 2) {
  const mesh = new Mesh(new PlaneGeometry(...size), plate(text, '#1f2724', '#e6e2d0', ratio))
  mesh.position.set(...at)
  return mesh
}

// ---- reheating furnace, x -234 to -190 ----
function furnace() {
  const kit = new Kit()
  const [a, b, mid] = [-234, -190, -212]
  const L = b - a
  kit.box('concrete', [mid, 0.45, 0], [L + 2, 0.9, 17.4])
  // insulated shell in panels between buckstays
  for (const z of [-7.7, 7.7]) {
    const s = Math.sign(z)
    for (let x = a; x < b; x += 4) {
      for (const [y, h] of [[2.35, 2.9], [5.35, 2.9], [8.05, 2.3]]) kit.box('refractory', [x + 2, y, z], [3.86, h - 0.1, 0.45])
    }
    for (let x = a; x <= b; x += 2) {
      kit.box('steel', [x, 5.1, z + s * 0.38], [0.16, 8.4, 0.34])
      kit.box('steel', [x, 5.1, z + s * 0.56], [0.34, 8.4, 0.07])
      kit.box('castIron', [x, 9.45, z + s * 0.3], [0.5, 0.35, 0.7])
    }
    for (const y of [3.85, 6.85, 9.1]) kit.box('structure', [mid, y, z + s * 0.62], [L, 0.22, 0.14])
  }
  kit.box('refractory', [mid, 9.45, 0], [L, 0.5, 15.6])
  for (let x = a + 1; x < b; x += 2) kit.box('steel', [x, 9.82, 0], [0.18, 0.3, 15.8])
  // end walls round the charge and discharge openings
  for (const [x, s] of [[a, -1], [b, 1]]) {
    for (const z of [-4.7, 4.7]) kit.box('refractory', [x - s * 0.25, 5.1, z], [0.5, 8.4, 5.6])
    kit.box('refractory', [x - s * 0.25, 6.6, 0], [0.5, 5.4, 3.8])
    kit.box('concrete', [x - s * 0.25, 1.55, 0], [0.5, 1.3, 3.8])
    // lifting door, half raised, with its frame and hoist
    kit.box('oxidized', [x + s * 0.25, 4.9, 0], [0.35, 2, 4.1])
    for (let z = -1.6; z <= 1.6; z += 0.8) kit.box('steel', [x + s * 0.46, 4.9, z], [0.1, 1.9, 0.14])
    for (const z of [-2.25, 2.25]) {
      kit.box('steel', [x + s * 0.3, 5.3, z], [0.4, 6.6, 0.3])
      kit.ram([x + s * 0.55, 8.6, z * 0.8], [x + s * 0.55, 5.9, z * 0.8], 0.17)
    }
    kit.box('steel', [x + s * 0.3, 8.75, 0], [0.55, 0.45, 5])
  }
  // burners: two rows each side, fed from a gas main and a preheated-air duct
  for (const z of [-8.2, 8.2]) {
    const s = Math.sign(z)
    for (let x = a + 3; x < b - 1; x += 4) {
      for (const y of [3.05, 6.05]) {
        kit.cyl('castIron', [x, y, z + s * 0.25], 0.55, 0.45, 'z')
        kit.cyl('steel', [x, y, z + s * 0.62], 0.3, 0.5, 'z')
        kit.bolts([x, y, z + s * 0.5], 0.45, 8, 0.05)
        kit.pipe('oxidized', [[x, y, z + s * 0.8], [x, y, z + s * 1.15], [x, y + 0.9, z + s * 1.2], [x, 8, z + s * 1.2]], 0.1, 0.05)
        kit.box('redPaint', [x, y + 1.15, z + s * 1.34], [0.26, 0.26, 0.16])
      }
      kit.pipe('duct', [[x + 0.6, 8.7, z + s * 1.15], [x + 0.6, 4.2, z + s * 1.15], [x + 0.25, 3.05, z + s * 0.7]], 0.22, 0.05)
    }
    kit.main('duct', [a, 8.85, z + s * 1.15], [b, 8.85, z + s * 1.15], 0.55, 5)
    kit.main('yellow', [a, 8, z + s * 1.2], [b, 8, z + s * 1.2], 0.2, 5)
    for (let x = a; x <= b; x += 6) kit.beam('structure', [x, 7.4, z - s * 0.2], [x, 8.35, z + s * 1.5], 0.16)
  }
  // roof walkway, access stair and exhaust: two flues into a stack that leaves through the roof
  kit.platform(a, b, 10.3, 3.4, 7.6, 's', null)
  kit.platform(b, b + 2.4, 10.3, 5.2, 7.6, 'sen', 0)
  kit.stair([b + 1.2, 0, 19], [b + 1.2, 10.3, 7.6], 1.3)
  for (const x of [a + 6, a + 14]) {
    kit.cyl('duct', [x, 10.1, -2.5], 1.55, 0.9)
    kit.pipe('duct', [[x, 10, -2.5], [x, 12.6, -2.7], [x, 14, -5], [x + (x === a + 6 ? 4 : -4), 14.6, -14]], 1.15, 0.05)
    kit.ring('steel', [x, 11.3, -2.52], 1.2, 0.09)
  }
  kit.pipe('duct', [[a + 10, 14.6, -14], [a + 10, 15, -20], [a + 10, 17, -23.5], [a + 10, 22, -24], [a + 10, 34, -24]], 1.7, 0.02)
  for (const y of [18, 24, 29]) kit.ring('steel', [a + 10, y, -24], 1.78, 0.12)
  for (const x of [a + 8.2, a + 11.8]) kit.box('structure', [x, 7.2, -14], [0.4, 14.4, 0.4])
  kit.box('structure', [a + 10, 13.4, -14], [4.4, 0.4, 1.4])
  // combustion air fans and control cabinets
  for (const x of [b - 10, b - 4]) {
    kit.box('concrete', [x, 0.5, -13], [3, 1, 3])
    kit.cyl('greenDark', [x, 2.3, -13], 1.45, 1.1, 'z')
    kit.cyl('castIron', [x, 2.3, -12.3], 0.45, 0.4, 'z')
    kit.motor([x, 2.3, -15.2], 0.7, 1.9, 'z')
    kit.pipe('duct', [[x + 0.4, 3.5, -13], [x + 0.4, 6.5, -12], [x + 0.4, 8.85, -9.6]], 0.45, 0.05)
  }
  const fur = kit.build('HSM-FUR-01')

  // firing seen through the openings and inspection slits
  const heat = new MeshBasicMaterial({ color: '#ff8a1e', toneMapped: false })
  const glow = new Kit()
  const group = new Group()
  for (const x of [a + 0.3, b - 0.3]) {
    const mouth = new Mesh(new BoxGeometry(0.1, 1.7, 3.6), heat)
    mouth.position.set(x, 3.05, 0)
    group.add(mouth)
  }
  for (let x = a + 5; x < b - 2; x += 8) {
    for (const z of [-7.98, 7.98]) {
      glow.box('castIron', [x, 4.6, z], [1.2, 0.8, 0.12])
      const slit = new Mesh(new BoxGeometry(0.7, 0.3, 0.02), heat)
      slit.position.set(x, 4.6, z + Math.sign(z) * 0.075)
      group.add(slit)
    }
  }
  group.add(glow.build('doors'), sign('F-01', [b - 8, 6.9, 8.4], [3.6, 1.8]))
  group.traverse((node) => void (node.raycast = () => {}))
  fur.add(group)
  return { group: fur, heat }
}

// ---- descaler, x -180.5 to -169.5 ----
function sprayTexture() {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 256
  const g = c.getContext('2d')!
  const next = random(55)
  for (let i = 0; i < 900; i++) {
    const x = next() * 128
    const y = next() * 256
    const fade = g.createLinearGradient(x, y, x, y + 30)
    fade.addColorStop(0, 'rgba(235,246,255,0)')
    fade.addColorStop(0.5, `rgba(235,246,255,${0.25 + next() * 0.55})`)
    fade.addColorStop(1, 'rgba(235,246,255,0)')
    g.fillStyle = fade
    g.fillRect(x, y, 0.8 + next(), 30)
  }
  const texture = new CanvasTexture(c)
  texture.colorSpace = SRGBColorSpace
  texture.wrapS = texture.wrapT = RepeatWrapping
  return texture
}

/** A fan of water: narrow at the nozzles, wide where it lands. */
function fan(top: number, bottom: number, height: number, width: number) {
  const g = new BufferGeometry()
  const p = [-top / 2, height, 0, -bottom / 2, 0, 0, bottom / 2, 0, 0, -top / 2, height, 0, bottom / 2, 0, 0, top / 2, height, 0]
  g.setAttribute('position', new Float32BufferAttribute(p, 3))
  g.setAttribute('uv', new Float32BufferAttribute([0, 1, 0, 0, width, 0, 0, 1, width, 0, width, 1], 2))
  return g
}

function descaler() {
  const kit = new Kit()
  const [a, b, mid] = [-180.5, -169.5, -175]
  // chamber: closed drive side, open operator side between posts so the sprays show
  kit.box('concrete', [mid, 0.3, 0], [b - a + 1.4, 0.6, 10])
  kit.box('greenDark', [mid, 3.4, -3.5], [b - a, 5.2, 0.35])
  for (let x = a; x <= b; x += 2.2) {
    kit.box('green', [x, 3.4, -3.75], [0.24, 5.4, 0.3])
    for (const z of [3.5]) kit.box('green', [x, 3.4, z], [0.34, 5.6, 0.4])
  }
  kit.box('green', [mid, 6.15, 0], [b - a + 0.5, 0.5, 7.6])
  kit.box('green', [mid, 5.35, 3.55], [b - a, 1.1, 0.14])
  kit.box('green', [mid, 1.25, 3.55], [b - a, 1.3, 0.14])
  for (let x = a + 1.1; x < b; x += 2.2) for (const y of [1.25, 5.35]) kit.bolts([x, y, 3.64], 0.34, 6, 0.04)
  for (const x of [a, b]) {
    for (const z of [-2.4, 2.4]) kit.box('greenDark', [x, 2.9, z], [0.3, 4.6, 2])
    kit.box('greenDark', [x, 5.3, 0], [0.3, 1.2, 2.8])
    for (let z = -1.2; z <= 1.2; z += 0.3) kit.box('rubber', [x, 4.2, z], [0.05, 1.1, 0.24])
  }
  // high pressure water: mains, ring header and drops to the spray bars
  kit.main('bluePaint', [a - 5, 8.1, -5.6], [b + 3, 8.1, -5.6], 0.42, 3)
  kit.pipe('bluePaint', [[b + 3, 8.1, -5.6], [b + 3, 0.1, -5.6]], 0.42, 0)
  kit.main('bluePaint', [a - 5, 8.1, -5.6], [a - 5, 0.4, -5.6], 0.42, 3)
  for (const x of [mid - 3, mid + 3]) {
    kit.pipe('bluePaint', [[x, 8.1, -5.6], [x, 8, -2], [x, 6.6, -0.2], [x, PL + 1.5, 0]], 0.24, 0.05)
    kit.pipe('bluePaint', [[x + 0.6, 8.1, -5.6], [x + 0.6, 3, -4.6], [x, PL - 1, -3.2], [x, PL - 1, 0]], 0.2, 0.05)
    for (const y of [PL + 1.5, PL - 1]) {
      kit.cyl('galvanized', [x, y, 0], 0.18, 2.8, 'z')
      for (let z = -1.2; z <= 1.2; z += 0.2) kit.cyl('brushed', [x, y - Math.sign(y - PL) * 0.22, z], 0.035, 0.12)
    }
    kit.ring('redPaint', [x, 8.1, -4.4], 0.38, 0.05, 'z')
  }
  kit.platform(a, b, 6.45, -3.4, 3.4, 'nsw', null)
  kit.stair([b + 8, 0, 4.9], [b + 0.6, 6.4, 4.9], 1)
  kit.platform(b - 0.5, b + 0.8, 6.45, 3.4, 5.5, 'se', null)
  // pumps and scale trough on the service side
  for (const x of [a + 1.5, a + 6, a + 10.5]) {
    kit.motor([x, 1.4, -8], 0.65, 2, 'z')
    kit.cyl('bluePaint', [x, 1.4, -6.4], 0.75, 0.7, 'z')
    kit.pipe('bluePaint', [[x, 1.4, -6], [x, 2.4, -5.6], [x, 8.1, -5.6]], 0.2, 0.02)
  }
  kit.box('drain', [mid, 0.03, 5.6], [b - a + 4, 0.05, 1.4])
  for (let x = a - 2; x < b + 2; x += 0.35) kit.box('steel', [x, 0.07, 5.6], [0.08, 0.03, 1.4])
  // isolation valves with handwheels, header flanges and a gauge board
  for (const x of [mid - 4.2, mid - 1.4, mid + 1.4, mid + 4.2]) {
    kit.box('bluePaint', [x, 8.1, -5.6], [0.8, 1, 1])
    kit.rod('steel', [x, 8.6, -5.6], [x, 9.3, -5.6], 0.05)
    kit.ring('redPaint', [x, 9.32, -5.6], 0.42, 0.04)
    kit.rod('bluePaint', [x, 8.1, -5.1], [x, 8.1, -4.6], 0.2)
    kit.ring('steel', [x, 8.1, -4.6], 0.27, 0.05, 'z')
  }
  kit.box('galvanized', [a - 2.2, 1.9, 4.6], [1.6, 1.5, 0.2])
  kit.rod('structure', [a - 2.2, 0, 4.6], [a - 2.2, 1.2, 4.6], 0.07)
  for (let i = 0; i < 3; i++) kit.cyl('white', [a - 2.7 + i * 0.5, 2.1, 4.72], 0.17, 0.06, 'z')
  for (const x of [a + 1.6, mid, b - 1.6]) {
    // lift-off hood panels with their clamps and a steam stack
    kit.box('green', [x, 6.5, 0], [2.6, 0.22, 5.4])
    for (const z of [-2.2, 2.2]) for (const dx of [-1, 1]) kit.box('steel', [x + dx, 6.68, z], [0.16, 0.18, 0.4])
    kit.ring('steel', [x, 6.75, 0.9], 0.2, 0.035, 'x')
  }
  kit.cyl('duct', [mid - 4.2, 8.4, 1.4], 0.55, 3.4)
  kit.cyl('duct', [mid - 4.2, 10.2, 1.4], 0.78, 0.4)
  // scale curtain, drip lip and door handles on the operator face
  for (let x = a + 1.1; x < b; x += 2.2) {
    kit.box('greenDark', [x, 1.95, 3.66], [1.9, 0.1, 0.22])
    kit.box('steel', [x + 0.6, 1.25, 3.68], [0.08, 0.5, 0.1])
    for (const dx of [-0.85, 0.85]) kit.cyl('steel', [x + dx, 5.35, 3.66], 0.05, 0.9, 'y', 8)
  }
  // nitrogen accumulators for the high-pressure water
  for (let i = 0; i < 6; i++) {
    const x = b + 1.6 + i * 0.72
    kit.cyl('bluePaint', [x, 2.3, -7.6], 0.29, 3.4)
    kit.cyl('castIron', [x, 0.35, -7.6], 0.34, 0.5)
    kit.pipe('galvanized', [[x, 4, -7.6], [x, 4.5, -7.3], [x, 4.6, -6.6]], 0.06, 0.1)
  }
  kit.main('galvanized', [b + 1.2, 4.6, -6.6], [b + 5.8, 4.6, -6.6], 0.12, 2)
  for (const y of [1.2, 3.4]) kit.box('structure', [b + 3.4, y, -7.9], [4.6, 0.16, 0.12])
  // flexible drops down to the spray bars
  for (const x of [mid - 3, mid + 3]) for (const s of [-1, 1]) kit.pipe('rubber', [[x + s * 0.5, 6.6, 1.6], [x + s * 0.7, 5.4, 2.4], [x + s * 0.3, PL + 1.5, 1.5]], 0.07, 0.5)
  const group = kit.build('HSM-DSC-01')
  group.add(sign('D-01', [mid, 5.35, 3.66], [1.8, 0.9]))

  const map = sprayTexture()
  const water = new MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: DoubleSide, opacity: 0.6, color: '#dbeeff' })
  for (const x of [mid - 3, mid + 3]) {
    for (const [y, h, flip] of [[PL + 0.12, 1.4, 1], [PL - 0.12, 0.9, -1]]) {
      for (const [dz, turn, top, bottom] of [[0, Math.PI / 2, 2.4, 2.9], [0.95, 0, 0.35, 1.7], [0, 0, 0.35, 1.7], [-0.95, 0, 0.35, 1.7]]) {
        const sheet = new Mesh(fan(top, bottom, h, turn ? 3 : 1.6), water)
        sheet.position.set(x, y, dz)
        sheet.rotation.y = turn
        sheet.scale.y = flip
        sheet.raycast = () => {}
        group.add(sheet)
      }
    }
  }
  // pinch rolls at both ends of the chamber
  const rolls = [a + 1.2, b - 1.2].map((x) => {
    const roll = new Group()
    roll.position.set(x, PL + 0.68, 0)
    const barrel = new Mesh(cylinderShape(0.55, 2.6, 28), materials().brushed)
    barrel.rotation.x = Math.PI / 2
    const key = new Mesh(new BoxGeometry(0.75, 0.14, 0.05), materials().castIron)
    key.position.z = 1.34
    roll.add(barrel, key)
    group.add(roll)
    return roll
  })
  return { group, map, water, rolls }
}

// ---- roughing mill at x -115, edger at x -124 ----
const ROUGH = { x: -115, work: 0.6, backup: 1.35, edger: -123.9 }

/** What makes a stand read as a machine from the operator side. */
function rougherDetail(kit: Kit, x: number, e: number, workY: number, backupY: number) {
  // tie-rod nuts and lifting lugs on the crown, weld seams down the posts
  for (const z of [-3.5, 3.5]) for (const dx of [-2.25, 2.25]) {
    kit.cyl('castIron', [x + dx, 12.98, z], 0.52, 0.34, 'y', 6)
    kit.cyl('brushed', [x + dx, 13.25, z], 0.3, 0.5, 'y', 16)
    for (const s of [-1, 1]) kit.box('greenDark', [x + dx + s * 0.5, 6.2, z + Math.sign(z) * 0.66], [0.05, 11.4, 0.04])
  }
  // electric screwdown: two motors, a cross shaft and its gearboxes
  for (const z of [-3.5, 3.5]) {
    kit.box('green', [x + 1.75, 13.75, z], [1.5, 1.1, 1.3])
    kit.motor([x + 3.35, 13.9, z], 0.46, 1.5, 'x')
  }
  kit.cyl('brushed', [x + 1.75, 13.85, 0], 0.16, 5.7, 'z')
  for (const z of [-1.6, 1.6]) kit.cyl('castIron', [x + 1.75, 13.85, z], 0.32, 0.4, 'z')
  // operator face: liners in the window, balance cylinders, keeper plates over the chocks
  for (const dx of [-1.52, 1.52]) {
    kit.box('brushed', [x + dx, 6.1, 4.05], [0.08, 9.4, 0.5])
    for (const y of [PL + workY + 1.05, PL - workY - 1.05]) kit.ram([x + dx * 0.62, y, 4.25], [x + dx * 0.62, y + (y > PL ? -0.5 : 0.5), 4.25], 0.13)
    for (const y of [PL + backupY, PL - backupY]) if (y > 0.4) {
      kit.box('steel', [x + dx * 1.1, y, 4.42], [0.9, 0.5, 0.16])
      kit.bolts([x + dx * 1.1, y, 4.52], 0.18, 4, 0.045)
    }
  }
  // manifolds and hose loops on both posts
  for (const s of [-1, 1]) {
    const px = x + s * 2.35
    kit.box('castIron', [px, 1.75, 4.35], [0.9, 1.3, 0.38])
    for (let i = 0; i < 5; i++) {
      kit.cyl('brushed', [px - 0.3 + i * 0.15, 2.5, 4.38], 0.045, 0.22)
      kit.cyl('brushed', [px - 0.3 + i * 0.15, 1.3 + (i % 2) * 0.35, 4.58], 0.06, 0.1, 'z', 8)
    }
    for (let i = 0; i < 4; i++) {
      const dx = (i - 1.5) * 0.13
      kit.pipe('rubber', [[px + dx, 2.6, 4.38], [px + dx + s * 0.25, 3.6, 4.85 - i * 0.07], [px + dx + s * 0.05, 5.2, 4.4], [px + dx - s * 0.35, 6.5 + i * 0.35, 4.2], [px + dx - s * 0.8, 7.1 + i * 0.35, 4.25]], 0.055, 0.5)
    }
    for (const y of [4.6, 8.6, 10]) kit.box('steel', [px + s * 0.42, y, 4.28], [0.7, 0.1, 0.2])
    kit.cyl('redPaint', [x + s * 3.3, 3.05, 5.9], 0.09, 0.3)
    kit.rod('yellow', [x + s * 3.3, 0, 5.9], [x + s * 3.3, 2.9, 5.9], 0.05)
  }
  // entry and exit side guides pushed by rams, with a strip-wide gap
  for (const s of [-1, 1]) {
    const [from, to] = s < 0 ? [x - 5.6, x - 2.4] : [x + 2.4, x + 7.6]
    for (const z of [-1.28, 1.28]) {
      const o = Math.sign(z)
      kit.box('oxidized', [(from + to) / 2, PL + 0.2, z], [to - from, 0.55, 0.2])
      kit.box('steel', [(from + to) / 2, PL + 0.2, z - o * 0.11], [to - from, 0.3, 0.04])
      for (let gx = from + 0.7; gx < to; gx += 1.8) {
        kit.ram([gx, PL + 0.2, z + o * 1.7], [gx, PL + 0.2, z + o * 0.1], 0.13)
        kit.box('green', [gx, PL - 0.1, z + o * 1.75], [0.5, 1, 0.3])
      }
    }
    // spray header that washes the scale off before each pass
    const hx = x + s * 1.95
    for (const y of [PL + 1.05, PL - 1]) {
      kit.cyl('galvanized', [hx, y, 0], 0.12, 3.6, 'z')
      for (let z = -0.95; z <= 0.95; z += 0.19) kit.cyl('brushed', [hx - s * 0.06, y - Math.sign(y - PL) * 0.16, z], 0.03, 0.12, 'y', 6)
    }
  }
  // roll-change rails and the sled waiting on them
  for (const dx of [-0.95, 0.95]) kit.box('steel', [x + dx, 0.72, 5.6], [0.16, 0.2, 3.2])
  for (const z of [4.6, 5.8, 7]) kit.box('concrete', [x, 0.34, z], [2.8, 0.6, 0.5])
  // control cabinet, gauge column and floodlights
  kit.box('galvanized', [x + 6.4, 1.05, 5.4], [1.5, 2.1, 0.6])
  kit.box('screen', [x + 6.4, 1.55, 5.71], [0.9, 0.34, 0.02])
  for (let i = 0; i < 4; i++) kit.cyl(i % 2 ? 'redPaint' : 'white', [x + 6 + i * 0.27, 1.12, 5.73], 0.045, 0.05, 'z', 10)
  for (const s of [-1, 1]) kit.box('lamp', [x + s * 2.9, 11, 4.3], [0.5, 0.3, 0.16])
  // edger: slack adjusters, drive couplings and its own hoses
  for (const z of [-3.1, 3.1]) {
    const o = Math.sign(z)
    kit.box('greenDark', [e, 3, z + o * 0.62], [2.35, 0.24, 0.1])
    kit.box('greenDark', [e, 5.2, z + o * 0.62], [2.35, 0.24, 0.1])
    kit.cyl('castIron', [e, PL, z + o * 0.7], 0.42, 0.3, 'z')
    kit.bolts([e, PL, z + o * 0.87], 0.31, 8, 0.045)
    for (const dx of [-0.8, 0.8]) kit.pipe('rubber', [[e + dx, 1.1, z + o * 0.7], [e + dx * 1.35, 2, z + o * 1.1], [e + dx * 0.7, PL, z + o * 0.95]], 0.05, 0.5)
  }
  for (const z of [-1.62, 1.62]) kit.motor([e + 1.25, 7.55, z], 0.34, 0.9, 'x')
}

function rougher() {
  const kit = new Kit()
  const x = ROUGH.x
  const workY = 0.12 + ROUGH.work
  const backupY = workY + ROUGH.work + ROUGH.backup
  // closed-top housings: two heavy windows, one each side of the rolls
  for (const z of [-3.5, 3.5]) {
    for (const dx of [-2.25, 2.25]) {
      kit.box('green', [x + dx, 6.2, z], [1.35, 12.4, 1.25])
      for (const y of [1.2, 4.1, 7.2, 10.2]) kit.box('greenDark', [x + dx, y, z], [1.55, 0.28, 1.4])
    }
    kit.box('green', [x, 11.5, z], [5.9, 2.1, 1.35])
    kit.box('greenDark', [x, 12.7, z], [6.2, 0.3, 1.5])
    kit.box('green', [x, 0.35, z], [5.9, 0.7, 1.4])
    kit.box('concrete', [x, 0.3, z + Math.sign(z) * 0.9], [7, 0.6, 1.2])
  }
  for (const dx of [-2.25, 2.25]) kit.box('greenDark', [x + dx, 12.2, 0], [0.9, 0.9, 5.8])
  // screwdown cylinders and hydraulic crown
  for (const z of [-3.5, 3.5]) {
    kit.cyl('castIron', [x, 13.55, z], 1.05, 1.5)
    kit.cyl('steel', [x, 14.4, z], 1.2, 0.26)
    kit.cyl('bluePaint', [x, 15.1, z], 0.62, 1.2)
    kit.cyl('chrome', [x, 10.1, z * 0.92], 0.4, 0.9)
    for (const dx of [-0.8, 0.8]) kit.pipe('rubber', [[x + dx, 14, z], [x + dx * 2.2, 14.8, z], [x + dx * 2.6, 12.9, z - Math.sign(z) * 0.5]], 0.1, 0.5)
  }
  // chocks with bearing caps and bolt circles on the operator side
  for (const [y, size] of [[PL + backupY, 2.5], [PL - backupY, 2.5], [PL + workY, 1.15], [PL - workY, 1.15]]) {
    for (const z of [-3.35, 3.35]) {
      const s = Math.sign(z)
      kit.box('castIron', [x, y, z + s * 0.35], [Math.min(3.1, size * 1.2), size * 0.94, 0.9])
      kit.cyl('castIron', [x, y, z + s * 0.9], size * 0.34, 0.3, 'z', 36)
      kit.cyl('steel', [x, y, z + s * 1.08], size * 0.19, 0.2, 'z')
      kit.bolts([x, y, z + s * 1.08], size * 0.27, 10, size * 0.026)
    }
  }
  // drive spindles, pinion box and two main motors
  for (const y of [PL + workY, PL - workY]) {
    kit.cyl('brushed', [x, y, -7.2], 0.36, 5.4, 'z')
    for (const z of [-4.9, -9.6]) kit.cyl('castIron', [x, y, z], 0.55, 0.8, 'z')
  }
  kit.box('green', [x, 2.7, -11.2], [4.4, 4.6, 2.8])
  kit.box('greenDark', [x, 5.15, -11.2], [4.6, 0.3, 3])
  kit.box('concrete', [x, 0.35, -13.6], [5.4, 0.7, 9])
  kit.motor([x, 3, -15.3], 2.05, 4.4, 'z')
  kit.pipe('duct', [[x, 5.4, -15.5], [x, 8.4, -16.4], [x - 1, 9, -20], [x - 8, 9, -22]], 0.7)
  // lubrication and hydraulic lines down the operator posts
  for (const dx of [-3.05, 3.05]) {
    const s = Math.sign(dx)
    for (const [i, r] of [0.09, 0.07, 0.05].entries()) {
      kit.pipe('galvanized', [[x + dx + s * i * 0.2, 0.7, 4], [x + dx + s * i * 0.2, 9.8, 4], [x + dx - s * 1, 12.4, 4.1]], r, 0.02)
    }
    kit.pipe('rubber', [[x + dx, 1.2, 4.3], [x + dx + s * 0.9, 3, 4.6], [x + dx + s * 0.2, 6, 4.3], [x + dx - s * 0.5, 7.4, 3.9]], 0.11, 0.5)
    for (let i = 0; i < 3; i++) kit.cyl('bluePaint', [x + dx + s * (0.9 + i * 0.55), 1.5, -5.4], 0.22, 2.4)
  }
  // edger: vertical rolls on a portal with their own drives
  const e = ROUGH.edger
  for (const z of [-3.1, 3.1]) {
    kit.box('green', [e, 3, z], [2.2, 6, 1.2])
    kit.box('concrete', [e, 0.35, z], [2.8, 0.7, 1.8])
    kit.ram([e, PL, z - Math.sign(z) * 0.5], [e, PL, Math.sign(z) * 1.9], 0.3)
  }
  kit.box('greenDark', [e, 6.35, 0], [2.4, 0.7, 7.4])
  for (const z of [-1.62, 1.62]) {
    kit.cyl('bluePaint', [e, 7.7, z], 0.66, 1.9)
    kit.cyl('castIron', [e, 6.9, z], 0.8, 0.35)
    kit.cyl('brushed', [e, 5, z], 0.22, 2.6)
    kit.box('castIron', [e, PL + 1.05, z], [1.1, 0.55, 0.9])
    kit.box('castIron', [e, PL - 1.05, z], [1.1, 0.55, 0.9])
  }
  // walkways, stairs and guarding
  kit.platform(x - 3.4, x + 3.4, 13, 4.3, 5.5, 'swe', null)
  kit.platform(x - 3.4, x + 3.4, 13, -5.5, -4.3, 'nwe', null)
  kit.platform(x + 3.4, x + 4.8, 6.6, -6.2, -4.1, 'ne', 0)
  kit.stair([x + 12, 0, -5.4], [x + 4.8, 6.6, -5.4], 1.2)
  kit.stair([x + 4.1, 6.6, -4.9], [x - 1.5, 13, -4.9], 0.8)
  rougherDetail(kit, x, e, workY, backupY)
  kit.rail([x - 4, 0, 6.4], [x + 3, 0, 6.4])
  kit.rail([e - 2, 0, 5.2], [e + 2, 0, 5.2])
  // drive side: oil cellar units, pipe bundle and cable tray feeding the stand
  for (let i = 0; i < 4; i++) {
    kit.cyl('bluePaint', [x + 4.2 + i * 0.7, 1.7, -8], 0.28, 2.8)
    kit.cyl('brushed', [x + 4.2 + i * 0.7, 3.2, -8], 0.09, 0.26)
  }
  kit.box('greenDark', [x + 7.6, 1.2, -11.5], [3.4, 2.4, 2.2])
  for (const dx of [6.7, 8.5]) kit.motor([x + dx, 3, -11.5], 0.45, 1.2, 'z')
  for (const [i, key] of (['galvanized', 'greenDark', 'redPaint', 'galvanized'] as const).entries()) {
    kit.pipe(key, [[x + 7.6 - i * 0.3, 2.4, -10.6], [x + 6 - i * 0.3, 5.2 + i * 0.25, -7], [x + 3.3, 9.5 + i * 0.25, -4.6], [x + 3.3, 12.2, -3.9]], 0.09, 0.05)
  }
  kit.box('galvanized', [x, 9.1, -5.9], [9, 0.08, 0.6])
  kit.box('rubber', [x, 9.2, -5.9], [9, 0.14, 0.42])
  for (const dz of [-3.5, 3.5]) for (let y = 1.8; y < 10; y += 1.4) for (const dx of [-2.25, 2.25]) {
    for (const s of [-0.45, 0.45]) kit.cyl('steel', [x + dx + s, y, dz + Math.sign(dz) * 0.66], 0.07, 0.1, 'z', 8)
  }
  kit.rail([x - 4, 0, -18.5], [x + 10, 0, -18.5])
  const group = kit.build('HSM-RGH-01')
  group.add(sign('R-01', [x, 11.5, 4.2], [3, 1.5]))

  // turning rolls
  const roll = (radius: number, y: number, key: 'brushed' | 'steel') => {
    const node = new Group()
    node.position.set(x, y, 0)
    const barrel = new Mesh(cylinderShape(radius, 4.8, 48), materials()[key])
    barrel.rotation.x = Math.PI / 2
    const band = new Mesh(new BoxGeometry(radius * 1.5, radius * 0.11, 0.06), materials().castIron)
    band.position.z = 2.43
    node.add(barrel, band)
    node.traverse((part) => void (part.raycast = () => {}))
    group.add(node)
    return node
  }
  // backup lower, work lower, work upper, backup upper; then the two edger rolls
  const rolls = [
    roll(ROUGH.backup, PL - backupY, 'steel'), roll(ROUGH.work, PL - workY, 'brushed'),
    roll(ROUGH.work, PL + workY, 'brushed'), roll(ROUGH.backup, PL + backupY, 'steel'),
  ]
  const edgers = [-1, 1].map((side) => {
    const node = new Group()
    node.position.set(e, PL, side * 1.62)
    node.add(new Mesh(cylinderShape(0.65, 1.3, 36), materials().brushed))
    const band = new Mesh(new BoxGeometry(1, 0.05, 0.1), materials().castIron)
    band.position.y = 0.67
    node.add(band)
    group.add(node)
    return node
  })
  // turns per metre of surface, signed: work rolls draw the bar in, backups oppose them
  return { group, rolls, edgers, speeds: [1, -1, 1, -1].map((turn, i) => turn / (i === 0 || i === 3 ? ROUGH.backup : ROUGH.work)), open: [PL + workY, PL + backupY] }
}

// ---- laminar cooling, x 61 to 169 ----
const HEADERS = Array.from({ length: 24 }, (_, i) => 63 + i * 4.5)

function cooling() {
  const kit = new Kit()
  const [a, b, mid] = [61, 169, 115]
  for (const [i, x] of HEADERS.entries()) {
    for (const z of [-2.7, 2.7]) {
      kit.box('structure', [x, 3.35, z], [0.28, 6.7, 0.28])
      kit.box('concrete', [x, 0.2, z], [0.7, 0.4, 0.7])
    }
    kit.box('structure', [x, 6.75, 0], [0.34, 0.34, 5.8])
    kit.cyl('bluePaint', [x, PL + 2.55, 0], 0.26, 4.6, 'z')
    for (let z = -0.95; z <= 0.95; z += 0.19) kit.cyl('brushed', [x, PL + 2.23, z], 0.028, 0.18, 'y', 6)
    kit.cyl('bluePaint', [x, PL - 1.05, 0], 0.16, 4, 'z')
    kit.pipe('bluePaint', [[x, 7.6, -4.4], [x, 7.6, -2.6], [x, 6.3, -2.2], [x, PL + 2.55, -2.2]], 0.16, 0.05)
    kit.box('redPaint', [x, 6.1, -2.2], [0.42, 0.42, 0.42])
    kit.ring('redPaint', [x, 6.1, -1.85], 0.3, 0.035, 'z')
    if (i % 6 === 0) kit.pipe('bluePaint', [[x + 2, 1.1, -4.4], [x + 2, 7.6, -4.4]], 0.3)
  }
  kit.main('bluePaint', [a - 3, 7.6, -4.4], [b + 2, 7.6, -4.4], 0.6, 4.5)
  kit.main('bluePaint', [a - 3, 1.1, -4.4], [b + 2, 1.1, -4.4], 0.45, 4.5)
  for (const x of [a - 3, b + 2]) {
    kit.pipe('bluePaint', [[x, 7.6, -4.4], [x, 0.1, -4.4]], 0.45, 0)
    kit.box('concrete', [x, 0.15, -4.4], [1.3, 0.3, 1.3])
  }
  for (let x = a; x < b; x += 9) kit.box('structure', [x, 3.6, -4.95], [0.3, 7.2, 0.3])
  // drainage channels with grating both sides, guard rail on the operator side
  for (const z of [-2.15, 2.15]) {
    kit.box('drain', [mid, 0.04, z], [b - a, 0.06, 0.75])
    for (let x = a; x < b; x += 0.45) kit.box('steel', [x, 0.09, z], [0.09, 0.03, 0.75])
  }
  kit.rail([a, 0, 4.4], [b, 0, 4.4])
  kit.platform(a + 2, b - 2, 6.9, 2.95, 4.05, 's', null)
  kit.stair([a - 6, 0, 3.5], [a + 2, 6.9, 3.5], 0.9)
  for (let x = a + 14; x < b; x += 27) {
    kit.box('greenDark', [x, 1.2, -7.2], [2.6, 2.4, 1.8])
    kit.pipe('bluePaint', [[x, 2.4, -7.2], [x, 3.4, -6.4], [x, 7.6, -4.4]], 0.24, 0.05)
  }
  const group = kit.build('HSM-COL-01')
  group.add(sign('C-01', [a + 4, 6.75, 3], [2.4, 1.2]))

  const map = sprayTexture()
  const water = new MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: DoubleSide, opacity: 0.55, color: '#e4f3ff' })
  const sheets = new InstancedMesh(fan(2, 2.1, 2.2, 3), water, HEADERS.length)
  HEADERS.forEach((x, i) => sheets.setMatrixAt(i, compose([x, PL + 0.04, 0], undefined).multiply(compose([0, 0, 0]).makeRotationY(Math.PI / 2))))
  sheets.computeBoundingSphere()
  sheets.raycast = () => {}
  const sides = new InstancedMesh(fan(0.25, 0.95, 2.2, 1), water, HEADERS.length * 3)
  HEADERS.forEach((x, i) => [-0.75, 0, 0.75].forEach((z, k) => sides.setMatrixAt(i * 3 + k, compose([x, PL + 0.04, z]))))
  sides.computeBoundingSphere()
  sides.raycast = () => {}
  // splashes where the curtains land
  const next = random(91)
  const points: number[] = []
  for (const x of HEADERS) for (let i = 0; i < 70; i++) points.push(x + (next() - 0.5) * 1.1, PL + 0.06 + next() ** 2 * 0.5, (next() - 0.5) * (STRIP_WIDTH + 0.5))
  const cloud = new BufferGeometry()
  cloud.setAttribute('position', new Float32BufferAttribute(points, 3))
  const foam = new PointsMaterial({ color: '#ffffff', size: 0.09, transparent: true, opacity: 0.8, depthWrite: false })
  const splashes = new Points(cloud, foam)
  splashes.raycast = () => {}
  group.add(sheets, sides, splashes)
  return { group, map, water, foam }
}

// ---- downcoilers: one winding at x 194.5, one waiting at x 204 ----
const RIM = 0.34
const WRAPPERS = [150, -15, -40]

function coilers() {
  const kit = new Kit()
  const station = (x: number) => {
    for (const z of [-2.7, 2.7]) {
      for (const dx of [-1.8, 2.2]) kit.box('green', [x + dx, 2.6, z], [0.7, 5.2, 0.8])
      kit.box('green', [x + 0.2, 4.9, z], [4.6, 0.7, 0.9])
      kit.box('greenDark', [x + 0.2, 5.35, z], [4.9, 0.25, 1.1])
      kit.box('green', [x + 0.2, 0.45, z], [4.6, 0.5, 0.9])
      for (const dx of [-1.8, 2.2]) kit.bolts([x + dx, 4.9, z + Math.sign(z) * 0.47], 0.24, 6, 0.045)
    }
    kit.box('greenDark', [x + 2.2, 5.75, 0], [0.9, 0.5, 6])
    kit.box('concrete', [x + 0.2, 0.2, 0], [6, 0.4, 7.4])
    // pinch unit ahead of the mandrel
    for (const z of [-1.9, 1.9]) {
      kit.box('green', [x - 3.9, 2.9, z], [1.3, 5.8, 0.6])
      kit.ram([x - 3.9, 6.4, z], [x - 3.9, PL + 1.3, z], 0.24)
    }
    kit.box('greenDark', [x - 3.9, 6.1, 0], [1.6, 0.7, 4.6])
    // wrapper arms with their hydraulics
    for (const degrees of [150, -15, -40]) {
      const angle = (degrees * Math.PI) / 180
      const [cx, cy] = [x + Math.cos(angle) * (COILER.radius + RIM), COILER.y + Math.sin(angle) * (COILER.radius + RIM)]
      for (const z of [-1.3, 1.3]) {
        const foot: V3 = [x + Math.cos(angle) * 3, Math.max(0.5, COILER.y + Math.sin(angle) * 2.4), z]
        kit.beam('yellow', [cx, cy, z], foot, 0.22, 0.34)
        kit.ram([foot[0] + 0.5, 0.45, z], [(cx + foot[0]) / 2, (cy + foot[1]) / 2, z], 0.17)
      }
    }
    // operator face: outboard bearing arm swung clear, hydraulics, lube lines and a gauge
    kit.box('greenDark', [x + 2.2, 2.4, 3.3], [0.5, 2.6, 0.24])
    kit.ram([x + 2.2, 0.7, 3.5], [x + 2.2, 2.9, 3.5], 0.15)
    kit.cyl('castIron', [x + 1.6, 3.6, 3.35], 0.42, 0.5, 'z')
    kit.bolts([x + 1.6, 3.6, 3.62], 0.3, 8, 0.045)
    for (const dx of [-1.8, 2.2]) {
      const o = Math.sign(dx)
      for (const z of [-2.7, 2.7]) for (const y of [1.6, 3.2]) kit.box('greenDark', [x + dx, y, z], [0.86, 0.2, 0.95])
      for (let i = 0; i < 3; i++) kit.pipe('rubber', [[x + dx + i * 0.1, 0.8, 3.2], [x + dx + o * 0.35 + i * 0.1, 2, 3.5], [x + dx + i * 0.1, 3.4, 3.2], [x + dx - o * 0.6, 4.4, 3.05]], 0.045, 0.5)
      kit.pipe('galvanized', [[x + dx - o * 0.5, 0.6, 3.15], [x + dx - o * 0.5, 4.5, 3.15], [x + dx - o * 1.2, 5.6, 2.9]], 0.05, 0.05)
    }
    // strip deflector and gate over the pinch unit, tie rods, screwdowns
    kit.box('oxidized', [x - 2.6, PL + 0.5, 0], [1.5, 0.12, 2.2], [0, 0, -0.5])
    for (const z of [-1.9, 1.9]) {
      kit.cyl('castIron', [x - 3.9, 6.62, z], 0.34, 0.5)
      kit.cyl('bluePaint', [x - 3.9, 7.1, z], 0.26, 0.7)
      kit.cyl('castIron', [x - 3.9, PL + 0.57, z * 1.06], 0.62, 0.5, 'z')
      kit.cyl('castIron', [x - 3.9, PL - 0.57, z * 1.06], 0.62, 0.5, 'z')
      kit.bolts([x - 3.9, PL + 0.57, z * 1.06 + Math.sign(z) * 0.28], 0.42, 8, 0.05)
    }
    kit.motor([x - 3.9, PL + 0.57, -4.3], 0.6, 1.8, 'z')
    kit.motor([x - 3.9, PL - 0.75, -4.3], 0.6, 1.8, 'z')
    kit.box('lamp', [x + 0.2, 5.6, 2.9], [0.6, 0.2, 0.2])
    // drive side gearbox and motor
    kit.box('green', [x, 2, -5], [2.8, 3.4, 2.4])
    kit.box('greenDark', [x, 3.8, -5], [3, 0.24, 2.6])
    for (const dx of [-1.1, 1.1]) kit.bolts([x + dx, 2, -3.76], 0.22, 6, 0.05)
    kit.cyl('brushed', [x, COILER.y, -3.6], 0.45, 1.2, 'z')
    kit.motor([x, 2, -7.6], 1.15, 2.8, 'z')
    // coil car and its rails running out to the operator side
    for (const dx of [-0.8, 0.8]) kit.box('steel', [x + dx, 0.48, 7], [0.16, 0.16, 9])
  }
  station(COILER.x)
  station(COILER.x + 10)
  // guide table that carries the strip over the first coiler to the second
  for (let dx = -1.4; dx <= 4.6; dx += 0.75) kit.cyl('brushed', [COILER.x + dx, PL - 0.02 - 0.13, 0], 0.13, 2.3, 'z', 12)
  for (const z of [-1.3, 1.3]) kit.box('greenDark', [COILER.x + 1.6, PL - 0.2, z], [6.6, 0.36, 0.22])
  // walking-beam conveyor: takes finished coils out through the east wall
  const [ca, cb] = [COILER.x - 2, 300]
  for (const z of [-0.62, 0.62]) {
    kit.box('greenDark', [(ca + cb) / 2, 0.42, CONVEYOR.z + z], [cb - ca, 0.36, 0.42])
    kit.box('steel', [(ca + cb) / 2, 0.62, CONVEYOR.z + z], [cb - ca, 0.06, 0.5])
  }
  kit.box('drain', [(ca + cb) / 2, 0.06, CONVEYOR.z], [cb - ca, 0.1, 2.6])
  for (let x = ca + 1; x < cb; x += 3) {
    kit.box('castIron', [x, 0.2, CONVEYOR.z], [0.5, 0.4, 2])
    for (const z of [-0.62, 0.62]) kit.box('hazard', [x, 0.43, CONVEYOR.z + z * 1.36], [0.9, 0.3, 0.02])
  }
  kit.rail([ca + 16, 0, CONVEYOR.z + 1.9], [cb - 2, 0, CONVEYOR.z + 1.9])
  kit.platform(COILER.x - 5, COILER.x + 13, 6.4, -5.2, -3.6, 'n', 0)
  kit.rail([COILER.x - 6, 0, 3.9], [COILER.x - 2, 0, 3.9])
  // hydraulic unit, control desk and light guarding round the coilers
  kit.box('greenDark', [COILER.x + 5, 1.2, -9], [3.6, 2.4, 2.2])
  for (const dx of [3.8, 5, 6.2]) kit.motor([COILER.x + dx, 3, -9], 0.36, 1, 'z')
  for (const [i, key] of (['galvanized', 'redPaint', 'galvanized'] as const).entries()) {
    kit.pipe(key, [[COILER.x + 4 + i * 0.4, 2.4, -8], [COILER.x + 3 + i * 0.4, 5.6 + i * 0.2, -5.5], [COILER.x + 1.5 + i * 0.3, 6, -3]], 0.08, 0.05)
  }
  kit.box('galvanized', [COILER.x - 7.5, 0.55, 8.6], [1.6, 1.1, 0.7])
  kit.box('screen', [COILER.x - 7.5, 1.15, 8.96], [1.2, 0.34, 0.04])
  for (let dx = -5; dx <= 17; dx += 2.2) {
    kit.box('yellow', [COILER.x + dx, 0.75, -10.8], [0.12, 1.5, 0.12])
    for (const y of [0.55, 1.05, 1.45]) kit.box('yellow', [COILER.x + dx + 1.1, y, -10.8], [2.2, 0.04, 0.04])
  }
  const group = kit.build('HSM-COIL-01')
  group.add(sign('DC-01', [COILER.x + 1.6, 4.1, 3.27], [1.9, 0.95]))

  const steel = materials()
  const rotor = (x: number, y: number, radius: number, length: number, key: 'brushed' | 'steel') => {
    const node = new Group()
    node.position.set(x, y, 0)
    const barrel = new Mesh(cylinderShape(radius, length, 36), steel[key])
    barrel.rotation.x = Math.PI / 2
    const band = new Mesh(new BoxGeometry(radius * 1.6, radius * 0.14, 0.05), steel.castIron)
    band.position.z = length / 2 + 0.03
    node.add(barrel, band)
    group.add(node)
    return node
  }
  // each station: mandrel, pinch rolls, wrapper rolls that follow the growing coil, and the
  // saddle of its coil car. The coil itself is drawn with the rest of the material.
  const stations = COILERS.map((x) => {
    const mandrel = rotor(x, COILER.y, CORE - 0.02, 2.5, 'brushed')
    const key = new Mesh(new BoxGeometry(0.9, 0.12, 0.05), steel.white)
    key.position.z = 1.3
    mandrel.add(key)
    const pinch = [-1, 1].map((s) => rotor(x - 3.9, PL + s * (0.55 + 0.02), 0.55, 2.8, 'brushed'))
    const wrappers = WRAPPERS.map(() => rotor(x, COILER.y, RIM, 2.4, 'steel'))
    const saddle = new Group()
    const car = new Mesh(new BoxGeometry(2.1, 0.5, 2.1), steel.greenDark)
    car.name = 'car'
    saddle.add(car)
    for (const dx of [-0.52, 0.52]) {
      const cradle = new Mesh(new BoxGeometry(0.62, 0.24, 1.7), steel.yellow)
      cradle.rotation.z = -dx * 0.9
      cradle.position.set(dx, 0, 0)
      const ram = new Mesh(cylinderShape(0.16, 1.1, 14), steel.brushed)
      ram.position.set(dx, -0.6, 0)
      saddle.add(cradle, ram)
    }
    saddle.position.set(x, 0.2, 0)
    group.add(saddle)
    return { x, mandrel, pinch, wrappers, saddle }
  })
  group.traverse((node) => void (node.raycast = () => {}))
  /** Rolls and saddle at their places for this moment. `metres` is how much strip has passed. */
  function place(line: Line, metres: number[]) {
    stations.forEach((s, i) => {
      const coil = line.coils.find((c) => c.winding && c.x === s.x)
      const r = coil ? coil.r : CORE
      s.mandrel.rotation.z = -metres[i * 2]
      s.pinch.forEach((node, k) => (node.rotation.z = ((k ? -1 : 1) * metres[i * 2 + 1]) / 0.55))
      s.wrappers.forEach((node, k) => {
        const a = (WRAPPERS[k] * Math.PI) / 180
        // swung clear while a finished coil is taken off
        const away = r + RIM + 0.02 + (coil ? 0 : 0.9)
        node.position.set(s.x + Math.cos(a) * away, COILER.y + Math.sin(a) * away, 0)
        node.rotation.z = metres[i * 2 + 1] / RIM
      })
      const carried = line.coils.find((c) => !c.winding && c.age < 22 && Math.abs(c.x - s.x) < 0.01)
      s.saddle.position.set(s.x, carried ? carried.y - carried.r + 0.02 : 0.95, carried ? carried.z : CONVEYOR.z * 0.58)
      // the car stays on its rails while the saddle rises and sinks
      s.saddle.getObjectByName('car')!.position.y = 0.72 - s.saddle.position.y
    })
  }
  return { group, stations, place }
}

// ---- roller tables and material ----
function rollerPositions() {
  return TABLE_RUNS.flatMap(([a, b]) => {
    const n = Math.max(1, Math.round((b - a) / ROLLER.pitch))
    return Array.from({ length: n }, (_, i) => a + ((i + 0.5) * (b - a)) / n)
  })
}

function tables() {
  const kit = new Kit()
  const y = PL - ROLLER.radius - 0.13
  const rollers = rollerPositions()
  kit.rods('castIron', 0.17, 0.3, 'z', rollers.flatMap((x) => [-1.42, 1.42].map((z) => [x, y, z] as V3)))
  for (const [a, b] of TABLE_RUNS) {
    for (const z of [-1.45, 1.45]) {
      kit.box('greenDark', [(a + b) / 2, y - 0.34, z], [b - a, 0.42, 0.26])
      kit.box('steel', [(a + b) / 2, PL + 0.02, z + Math.sign(z) * 0.14], [b - a, 0.22, 0.08])
    }
    for (let x = a + 1; x < b; x += 3.75) {
      for (const z of [-1.45, 1.45]) kit.box('green', [x, (y - 0.5) / 2, z], [0.42, y - 0.55, 0.34])
      kit.box('concrete', [x, 0.15, 0], [0.9, 0.3, 4])
      kit.box('oxidized', [x, 0.9, 0], [0.16, 0.16, 2.8])
    }
    kit.box('drain', [(a + b) / 2, 0.35, 0], [b - a, 0.08, 1.8])
  }
  // the last rollers run up to the gable, where the gallery from the caster joins
  return { group: kit.build('tables'), rollers, y }
}

export type Kind = 'table' | 'backupLower' | 'workLower' | 'workUpper' | 'backupUpper' | 'coil'
type Mark = { kind: Kind; x: number; y: number; z: number; size: [number, number] }

export function buildProcess() {
  const fur = furnace()
  const dsc = descaler()
  const rgh = rougher()
  const col = cooling()
  const dc = coilers()
  const table = tables()
  const product = buildProduct()
  const steel = materials()

  // rollers turn one by one, at the speed of what lies on them
  const rollers = new InstancedMesh(cylinderShape(ROLLER.radius, ROLLER.width, 20).clone().rotateX(Math.PI / 2), steel.brushed, table.rollers.length)
  rollers.castShadow = rollers.receiveShadow = true
  rollers.raycast = () => {}

  // index marks on roll ends, so turning reads from a distance
  const marks: Mark[] = [
    ...table.rollers.map((x): Mark => ({ kind: 'table', x, y: table.y, z: 1.6, size: [0.28, 0.05] })),
    ...(['backupLower', 'workLower', 'workUpper', 'backupUpper'] as const).map((kind, i): Mark => ({
      kind, x: ROUGH.x, y: rgh.rolls[i].position.y, z: 4.54, size: [i === 0 || i === 3 ? 0.55 : 0.3, 0.06],
    })),
    { kind: 'coil', x: COILER.x, y: COILER.y, z: STRIP_WIDTH / 2 + 0.12, size: [0.9, 0.08] },
  ]
  const markMesh = new InstancedMesh(new BoxGeometry(1, 1, 0.02), steel.drain, marks.length)
  markMesh.raycast = () => {}
  markMesh.frustumCulled = false

  const state = {
    turned: 0, furnace: 0, cooling: 0,
    rough: 0, roughSpeed: 0, gap: 0.25,
    /** per roller: angle and speed */
    angle: new Float32Array(table.rollers.length), speed: new Float32Array(table.rollers.length),
    /** per station: mandrel angle, metres through the pinch rolls */
    coil: [0, 0, 0, 0], coilSpeed: [0, 0],
    spray: 0.35,
  }
  /** What a roller does when nothing lies on it. */
  const idle = table.rollers.map((x) => (x < -200 ? 0 : x > 46 ? EXIT.speed : x > -60 ? 1 : 1.4))
  const target = (line: Line, x: number, i: number) => {
    for (const p of line.pieces) if (x > p.from - 0.4 && x < p.to + 0.4) return p.v
    return idle[i]
  }
  const dummy = new Object3D()
  const shown = { spray: 0 }
  let line: Line | undefined
  table.rollers.forEach((x, i) => (state.speed[i] = idle[i] + 0 * x))
  function place(now: Line) {
    rgh.rolls.forEach((node, i) => (node.rotation.z = state.rough * rgh.speeds[i]))
    // the screwdown sets the upper rolls to the gap of the pass; the lower ones stay put
    const drop = SLAB.thickness - state.gap
    rgh.rolls[2].position.y = rgh.open[0] - drop
    rgh.rolls[3].position.y = rgh.open[1] - drop
    rgh.edgers.forEach((node, i) => (node.rotation.y = (state.rough * (i ? -1 : 1)) / 0.65))
    dc.place(now, state.coil)
    dsc.rolls.forEach((node) => (node.rotation.z = state.turned * 1.6))
    marks.forEach((mark, i) => {
      const rough = i - table.rollers.length
      dummy.position.set(mark.x, mark.kind === 'workUpper' || mark.kind === 'backupUpper' ? mark.y - drop : mark.y, mark.z)
      dummy.rotation.set(0, 0, mark.kind === 'coil' ? -state.coil[0] : mark.kind === 'table' ? -state.angle[i] : state.rough * rgh.speeds[rough])
      dummy.scale.set(mark.size[0], mark.size[1], 1)
      dummy.updateMatrix()
      markMesh.setMatrixAt(i, dummy.matrix)
      if (mark.kind !== 'table') return
      dummy.position.z = 0
      dummy.scale.set(1, 1, 1)
      dummy.updateMatrix()
      rollers.setMatrixAt(i, dummy.matrix)
    })
    markMesh.instanceMatrix.needsUpdate = rollers.instanceMatrix.needsUpdate = true
    product.update(now)
  }

  const heatFull = new Color('#ff9a2a')
  const heatResting = new Color('#a9430a')

  /** `now` is the tracked state of the line, `step` the seconds it moved since the last frame. */
  function update(snapshot: Snapshot, now: Line, step: number) {
    const running = snapshot.lineRunning
    if (step || now !== line) {
      const ease = line ? Math.min(1, step * 5) : 1
      state.turned += step
      state.roughSpeed += (now.rough.speed - state.roughSpeed) * ease
      state.gap += (now.rough.gap - state.gap) * (line ? Math.min(1, step * 2.4) : 1)
      state.rough += state.roughSpeed * step
      for (let i = 0; i < state.angle.length; i++) {
        state.speed[i] += (target(now, table.rollers[i], i) - state.speed[i]) * Math.min(1, ease * 1.6)
        state.angle[i] += (state.speed[i] / ROLLER.radius) * step
      }
      for (const s of [0, 1]) {
        const winding = now.coiler.active && now.coiler.index === s
        state.coilSpeed[s] += ((winding ? EXIT.speed : 0) - state.coilSpeed[s]) * Math.min(1, ease * 0.6)
        state.coil[s * 2] += (state.coilSpeed[s] / (winding ? now.coiler.radius : CORE)) * step
        state.coil[s * 2 + 1] += state.coilSpeed[s] * step
      }
      line = now
      place(now)
    }
    // furnace: flickers while firing, holds a dull residual heat otherwise
    const fire = firing(snapshot)
    if (step && fire > 0) state.furnace += step * 3
    fur.heat.color.copy(heatResting).lerp(heatFull, fire * (0.88 + 0.12 * Math.sin(state.furnace * 2.3) * Math.sin(state.furnace * 3.7)))
    // descaler sprays only while the line runs
    const spraying = running && snapshot.equipment['HSM-DSC-01'].operating === 'running'
    // headers idle at a low flow and open fully as a slab goes through
    state.spray += ((now.descaling ? 0.78 : 0.3) - state.spray) * Math.min(1, step * 3)
    dsc.water.opacity = shown.spray = spraying ? state.spray : 0
    if (step && spraying) dsc.map.offset.y += step * 2.6
    // run-out cooling follows the valve telemetry
    const level = coolingLevel(snapshot)
    col.water.opacity = Math.min(0.85, level * 0.78)
    col.foam.opacity = Math.min(0.85, level * 0.75)
    if (step && level > 0) {
      state.cooling += step
      col.map.offset.y += step * 1.9
    }
  }

  const groups = [fur.group, dsc.group, rgh.group, col.group, dc.group, table.group, product.group]
  const root = new Group()
  root.name = 'process'
  root.add(...groups, markMesh, rollers)

  const hooks = {
    __motion: () => state.turned,
    __rough: () => [...rgh.rolls.map((n) => n.rotation.z), ...rgh.edgers.map((n) => n.rotation.y)],
    // the station that is winding: mandrel, two pinch rolls, three wrapper rolls
    __coil: () => {
      const s = dc.stations[line?.coiler.index ?? 0]
      return [s.mandrel, ...s.pinch, ...s.wrappers].map((n) => n.rotation.z)
    },
    __line: () => line,
    __furnace: () => [state.furnace, fur.heat.color.r],
    __cooling: () => [state.cooling, col.water.opacity, col.foam.opacity],
    __descaler: () => [dsc.water.opacity, dsc.map.offset.y, ...dsc.rolls.map((n) => n.rotation.z)],
    __marks: () => {
      const m = markMesh.instanceMatrix.array
      return marks.map((mark, i) => ({ kind: mark.kind, x: mark.x, angle: Math.atan2(m[i * 16 + 1], m[i * 16]), speed: mark.kind === 'table' ? state.speed[i] : mark.kind === 'coil' ? state.coilSpeed[0] : state.roughSpeed }))
    },
  }
  return { root, update, hooks, stands: STAND_X }
}
