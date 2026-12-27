// Furnace, descaler, roughing mill, laminar cooling, downcoilers, roller tables and the material,
// with the behaviour the simulation drives. Selectable groups are named by equipment ID.
import {
  AdditiveBlending, BoxGeometry, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute,
  Group, InstancedMesh, Mesh, MeshBasicMaterial, Object3D, PlaneGeometry, Points, PointsMaterial, RepeatWrapping, SRGBColorSpace,
} from 'three'
import { random } from '../campus/textures.ts'
import { windingRate } from '../mill/coiling.ts'
import { coolingLevel } from '../mill/cooling.ts'
import { firing } from '../mill/reheating.ts'
import type { Snapshot } from '../sim/engine.ts'
import { compose, cylinderShape, Kit, type V3 } from './kit.ts'
import { COILER, PASS_LINE as PL, STAND_X, STRIP_RUNS, STRIP_WIDTH, TABLE_RUNS } from './layout.ts'
import { materials, plate } from './materials.ts'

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
  kit.platform(x + 3.4, x + 4.8, 6.6, 3.4, 5.5, 'se', 0)
  kit.stair([x + 12, 0, 5], [x + 4.8, 6.6, 5], 1.2)
  kit.stair([x + 4.1, 6.6, 4.6], [x - 1.5, 13, 5], 0.8)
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
  return { group, rolls, edgers, speeds: [1, -1, 1, -1].map((turn, i) => (turn * 0.9) / (i === 0 || i === 3 ? ROUGH.backup : ROUGH.work)) }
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

function coilShape(radius: number, width: number) {
  const kit = new Kit()
  kit.add('oxidized', new CylinderGeometry(radius, radius, width, 48, 1, true).toNonIndexed(), compose([0, 0, 0], undefined).makeRotationX(Math.PI / 2))
  for (let r = 0.55; r <= radius; r += 0.07) for (const z of [-width / 2, width / 2]) kit.ring(r > radius - 0.08 || Math.round(r * 100) % 3 === 0 ? 'oxidized' : 'steel', [0, 0, z], r, 0.033, 'z')
  return kit
}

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
    // drive side gearbox and motor
    kit.box('green', [x, 2, -5], [2.8, 3.4, 2.4])
    kit.cyl('brushed', [x, COILER.y, -3.6], 0.45, 1.2, 'z')
    kit.motor([x, 2, -7.6], 1.15, 2.8, 'z')
    // coil car and its rails running out to the operator side
    for (const dx of [-0.8, 0.8]) kit.box('steel', [x + dx, 0.48, 7], [0.16, 0.16, 9])
    kit.box('yellow', [x, 0.8, 5.2], [2.2, 0.45, 2])
    for (const dx of [-0.6, 0.6]) kit.cyl('steel', [x + dx, 1.15, 5.2], 0.22, 1.8, 'z')
  }
  station(COILER.x)
  station(COILER.x + 10)
  kit.cyl('brushed', [COILER.x + 10, COILER.y, 0], 0.55, 2.6, 'z', 32)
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
  // the mandrel carries a fixed-size coil whose outer wrap still glows
  const mandrel = new Group()
  mandrel.position.set(COILER.x, COILER.y, 0)
  const coil = coilShape(COILER.radius, STRIP_WIDTH).build('coil')
  const hot = new Mesh(new CylinderGeometry(COILER.radius + 0.012, COILER.radius + 0.012, STRIP_WIDTH, 48, 1, true, -0.4, 2.4), new MeshBasicMaterial({ color: '#8f3208', toneMapped: false }))
  hot.rotation.x = Math.PI / 2
  const key = new Mesh(new BoxGeometry(0.9, 0.12, 0.05), steel.white)
  key.position.z = STRIP_WIDTH / 2 + 0.04
  mandrel.add(coil, hot, key)
  group.add(mandrel)
  const pinch = [-1, 1].map((s) => rotor(COILER.x - 3.9, PL + s * (0.55 + 0.02), 0.55, 2.8, 'brushed'))
  const wrappers = [150, -15, -40].map((degrees) => {
    const angle = (degrees * Math.PI) / 180
    return rotor(COILER.x + Math.cos(angle) * (COILER.radius + RIM), COILER.y + Math.sin(angle) * (COILER.radius + RIM), RIM, 2.4, 'steel')
  })
  group.traverse((node) => void (node.raycast = () => {}))
  const big = COILER.radius / 0.55
  return { group, shafts: [mandrel, ...pinch, ...wrappers], ratios: [1, big, -big, -COILER.radius / RIM, -COILER.radius / RIM, -COILER.radius / RIM] }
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
  kit.rods('brushed', ROLLER.radius, ROLLER.width, 'z', rollers.map((x) => [x, y, 0]))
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
  // cold slabs waiting on the charging table
  for (const x of [-257, -248.5, -240]) kit.box('oxidized', [x, PL + 0.12, 0], [7, 0.24, STRIP_WIDTH - 0.1])
  return { group: kit.build('tables'), rollers, y }
}

const HEAT: [number, string][] = [[-233, '#ffc15c'], [-175, '#ffae3d'], [-115, '#ffa434'], [7, '#ff9a2b'], [45, '#ff8720'], [70, '#f0660f'], [120, '#b8440a'], [170, '#7c2d09'], [194, '#66250a']]
function heatAt(x: number) {
  const i = Math.max(1, HEAT.findIndex(([at]) => at >= x))
  const [[a, from], [b, to]] = [HEAT[i - 1], HEAT[i] ?? HEAT[HEAT.length - 1]]
  return new Color(from).lerp(new Color(to), Math.min(1, Math.max(0, (x - a) / (b - a || 1))))
}

function strip() {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 64
  const g = c.getContext('2d')!
  g.fillStyle = '#ffffff'
  g.fillRect(0, 0, 512, 64)
  const next = random(381)
  for (let i = 0; i < 900; i++) {
    g.fillStyle = next() < 0.75 ? 'rgba(90,30,6,0.2)' : 'rgba(255,240,200,0.3)'
    g.fillRect(next() * 512, next() * 64, 2 + next() ** 3 * 30, 1 + next())
  }
  const edge = g.createLinearGradient(0, 0, 0, 64)
  edge.addColorStop(0, 'rgba(110,35,8,0.6)')
  edge.addColorStop(0.14, 'rgba(110,35,8,0)')
  edge.addColorStop(0.86, 'rgba(110,35,8,0)')
  edge.addColorStop(1, 'rgba(110,35,8,0.6)')
  g.fillStyle = edge
  g.fillRect(0, 0, 512, 64)
  const map = new CanvasTexture(c)
  map.colorSpace = SRGBColorSpace
  map.wrapS = RepeatWrapping
  map.anisotropy = 8
  const material = new MeshBasicMaterial({ map, vertexColors: true, toneMapped: false })
  const group = new Group()
  group.name = 'strip'
  for (const [a, b, thickness] of STRIP_RUNS) {
    const shape = new BoxGeometry(b - a, thickness, STRIP_WIDTH, Math.ceil((b - a) / 4), 1, 1)
    const { position, uv } = shape.attributes
    const tint = new Float32BufferAttribute(new Float32Array(position.count * 3), 3)
    for (let i = 0; i < position.count; i++) {
      const x = (a + b) / 2 + position.getX(i)
      heatAt(x).toArray(tint.array, i * 3)
      uv.setX(i, x / 14)
    }
    shape.setAttribute('color', tint)
    const mesh = new Mesh(shape, material)
    mesh.position.set((a + b) / 2, PL - thickness / 2, 0)
    mesh.raycast = () => {}
    group.add(mesh)
  }
  // soft orange glow thrown onto the table beneath
  const halo = new MeshBasicMaterial({ color: '#ff6a10', transparent: true, opacity: 0.16, blending: AdditiveBlending, depthWrite: false, toneMapped: false })
  for (const [a, b] of [[-189.5, -126.6], [-111, 3.6], [46.4, 80]]) {
    const pool = new Mesh(new PlaneGeometry(b - a, 4.2), halo)
    pool.rotation.x = -Math.PI / 2
    pool.position.set((a + b) / 2, PL - 0.75, 0)
    pool.raycast = () => {}
    group.add(pool)
  }
  return { group, material, map, halo }
}

export type Kind = 'table' | 'backupLower' | 'workLower' | 'workUpper' | 'backupUpper' | 'coil'
type Mark = { kind: Kind; x: number; y: number; z: number; speed: number; size: [number, number] }

export function buildProcess() {
  const fur = furnace()
  const dsc = descaler()
  const rgh = rougher()
  const col = cooling()
  const dc = coilers()
  const table = tables()
  const hot = strip()
  const steel = materials()

  // index marks on roll ends, so turning reads from a distance
  const marks: Mark[] = [
    ...table.rollers.map((x): Mark => ({ kind: 'table', x, y: table.y, z: 1.6, speed: -3.2, size: [0.28, 0.05] })),
    ...(['backupLower', 'workLower', 'workUpper', 'backupUpper'] as const).map((kind, i): Mark => ({
      kind, x: ROUGH.x, y: rgh.rolls[i].position.y, z: i === 0 || i === 3 ? 4.54 : 4.54, speed: rgh.speeds[i], size: [i === 0 || i === 3 ? 0.55 : 0.3, 0.06],
    })),
    { kind: 'coil', x: COILER.x, y: COILER.y, z: STRIP_WIDTH / 2 + 0.12, speed: -2.2, size: [0.9, 0.08] },
  ]
  const markMesh = new InstancedMesh(new BoxGeometry(1, 1, 0.02), steel.drain, marks.length)
  markMesh.raycast = () => {}
  markMesh.frustumCulled = false

  const state = { turned: 0, angle: 0, furnace: 0, cooling: 0 }
  const dummy = new Object3D()
  const shown = { spray: 0 }
  function place() {
    rgh.rolls.forEach((node, i) => (node.rotation.z = state.turned * rgh.speeds[i]))
    rgh.edgers.forEach((node, i) => (node.rotation.y = state.turned * (i ? -1.3 : 1.3)))
    dc.shafts.forEach((node, i) => (node.rotation.z = state.angle * dc.ratios[i]))
    dsc.rolls.forEach((node) => (node.rotation.z = state.turned * 1.6))
    marks.forEach((mark, i) => {
      dummy.position.set(mark.x, mark.y, mark.z)
      dummy.rotation.set(0, 0, mark.kind === 'coil' ? state.angle : state.turned * mark.speed)
      dummy.scale.set(mark.size[0], mark.size[1], 1)
      dummy.updateMatrix()
      markMesh.setMatrixAt(i, dummy.matrix)
    })
    markMesh.instanceMatrix.needsUpdate = true
  }
  place()

  const heatFull = new Color('#ff9a2a')
  const heatResting = new Color('#a9430a')

  /** `move` is false when the visitor asks for reduced motion. */
  function update(delta: number, snapshot: Snapshot, paused: boolean, move: boolean) {
    const running = snapshot.lineRunning
    const step = move && !paused && running ? Math.min(delta, 0.05) : 0
    if (step) {
      state.turned += step
      state.angle += step * windingRate(snapshot)
      place()
    }
    // furnace: flickers while firing, holds a dull residual heat otherwise
    const fire = firing(snapshot)
    if (step && fire > 0) state.furnace += step * 3
    fur.heat.color.copy(heatResting).lerp(heatFull, fire * (0.88 + 0.12 * Math.sin(state.furnace * 2.3) * Math.sin(state.furnace * 3.7)))
    // descaler sprays only while the line runs
    const spraying = running && snapshot.equipment['HSM-DSC-01'].operating === 'running'
    dsc.water.opacity = shown.spray = spraying ? 0.62 : 0
    if (step && spraying) dsc.map.offset.y += step * 2.6
    // run-out cooling follows the valve telemetry
    const level = coolingLevel(snapshot)
    col.water.opacity = Math.min(0.85, level * 0.78)
    col.foam.opacity = Math.min(0.85, level * 0.75)
    if (step && level > 0) {
      state.cooling += step
      col.map.offset.y += step * 1.9
    }
    hot.material.color.set(running ? '#ffffff' : '#8c6f66')
    hot.halo.opacity = running ? 0.16 : 0.05
    if (step) hot.map.offset.x -= step * 0.35
  }

  const groups = [fur.group, dsc.group, rgh.group, col.group, dc.group, table.group, hot.group]
  const root = new Group()
  root.name = 'process'
  root.add(...groups, markMesh)

  const hooks = {
    __motion: () => state.turned,
    __rough: () => [...rgh.rolls.map((n) => n.rotation.z), ...rgh.edgers.map((n) => n.rotation.y)],
    __coil: () => dc.shafts.map((n) => n.rotation.z),
    __furnace: () => [state.furnace, fur.heat.color.r],
    __cooling: () => [state.cooling, col.water.opacity, col.foam.opacity],
    __descaler: () => [dsc.water.opacity, dsc.map.offset.y, ...dsc.rolls.map((n) => n.rotation.z)],
    __marks: () => {
      const m = markMesh.instanceMatrix.array
      return marks.map((mark, i) => ({ kind: mark.kind, x: mark.x, angle: Math.atan2(m[i * 16 + 1], m[i * 16]) }))
    },
  }
  return { root, update, hooks, stands: STAND_X }
}
