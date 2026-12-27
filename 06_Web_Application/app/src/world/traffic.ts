// One slow freight train and a few heavy trucks, on the works' own tracks and roads. Bodies are
// bevelled profiles with their own surfaces (paint, glass, rubber, bare metal), wheels turn by the
// distance travelled, and everything moves with the outdoors' own time. None enters the mill.
import {
  BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, ExtrudeGeometry, Group, InstancedMesh, LatheGeometry, Matrix4,
  MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Quaternion, Shape, TorusGeometry, Vector2, Vector3, type Texture,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { random } from '../plant/noise.ts'
import { circuitLength, CIRCUITS, DRIVERS, onCircuit, RAIL, trainAt } from './routes.ts'
import { outdoors } from './surfaces.ts'

type V = [number, number, number]
type Skin = [color: string, rough: number, metal: number]
const PAINT: Skin = ['#ffffff', 0.38, 0.35]
const DARK: Skin = ['#1e2225', 0.6, 0.45]
const BLACK: Skin = ['#121314', 0.92, 0]
const RUBBER: Skin = ['#17181a', 0.88, 0]
const GLASS: Skin = ['#1b2a33', 0.06, 0.92]
const ALLOY: Skin = ['#a9aeb2', 0.3, 0.9]
const STEEL: Skin = ['#565b5f', 0.52, 0.7]
const RUST: Skin = ['#5e4233', 0.78, 0.3]
const LAMP: Skin = ['#f4efdc', 0.12, 0.6]
const TAIL: Skin = ['#8c1c14', 0.2, 0.3]
const STRAP: Skin = ['#b8902c', 0.6, 0.1]
const COIL: Skin = ['#44474d', 0.42, 0.75]

/** Collects coloured parts and merges them into one shape. */
class Body {
  private parts: BufferGeometry[] = []
  add(shape: BufferGeometry, [color, rough, metal]: Skin, at: V = [0, 0, 0], turn: V = [0, 0, 0]) {
    const g = shape.index ? shape.toNonIndexed() : shape
    g.deleteAttribute('uv')
    g.clearGroups()
    g.rotateX(turn[0]).rotateY(turn[1]).rotateZ(turn[2]).translate(...at)
    const n = g.getAttribute('position').count
    const c = new Color(color)
    g.setAttribute('color', new BufferAttribute(new Float32Array(n * 3).map((_, i) => [c.r, c.g, c.b][i % 3]), 3))
    g.setAttribute('surf', new BufferAttribute(new Float32Array(n * 2).map((_, i) => (i % 2 ? metal : rough)), 2))
    this.parts.push(g)
    return this
  }
  box(skin: Skin, at: V, size: V, turn?: V) {
    return this.add(new BoxGeometry(...size), skin, at, turn)
  }
  soft(skin: Skin, at: V, size: V, round = 0.08, turn?: V) {
    return this.add(new RoundedBoxGeometry(...size, 2, Math.min(round, Math.min(...size) * 0.45)), skin, at, turn)
  }
  /** A side profile in x and y, carried across the vehicle with rounded edges. */
  profile(skin: Skin, points: [number, number][], width: number, z = 0, bevel = 0.09) {
    const shape = new Shape(points.map(([x, y]) => new Vector2(x, y)))
    const g = new ExtrudeGeometry(shape, { depth: width - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 6 })
    return this.add(g, skin, [0, 0, z - width / 2 + bevel])
  }
  rod(skin: Skin, at: V, r: number, length: number, axis: 'x' | 'y' | 'z', sides = 12) {
    return this.add(new CylinderGeometry(r, r, length, sides), skin, at, axis === 'x' ? [0, 0, Math.PI / 2] : axis === 'z' ? [Math.PI / 2, 0, 0] : [0, 0, 0])
  }
  /** A wound coil lying across the vehicle, with a hollow eye and broken edges. */
  coil(x: number, y: number, r: number, width: number) {
    const w = width / 2
    const profile = [[0.34 * r, -w], [0.92 * r, -w], [r, -w + 0.08], [r, w - 0.08], [0.92 * r, w], [0.34 * r, w], [0.34 * r, -w]].map(([a, b]) => new Vector2(a, b))
    this.add(new LatheGeometry(profile, 28), COIL, [x, y, 0], [Math.PI / 2, 0, 0])
    for (const s of [-1, 1]) for (const k of [0.52, 0.72, 0.88]) this.add(new TorusGeometry(r * k, 0.012, 4, 28), DARK, [x, y, s * (w + 0.005)])
    for (const z of [-w * 0.5, w * 0.5]) this.add(new TorusGeometry(r + 0.012, 0.028, 4, 20, Math.PI), STRAP, [x, y, z])
    for (const s of [-1, 1]) this.profile(RUST, [[x + s * 0.25, y - r - 0.06], [x + s * 1.02, y - r - 0.06], [x + s * 1.02, y - r * 0.66], [x + s * 0.8, y - r * 0.62]], width * 0.92, 0, 0.03)
    return this
  }
  build() {
    const g = mergeGeometries(this.parts)!
    for (const p of this.parts) p.dispose()
    g.computeBoundingSphere()
    return g
  }
}

/** One wheel, axle along z, its face towards +z: tyre, dished rim, hub and ten studs. */
function roadWheel() {
  const R = 0.52
  const tyre = [[0.31, -0.19], [0.44, -0.2], [0.505, -0.16], [R, -0.08], [R, 0.08], [0.505, 0.16], [0.44, 0.2], [0.31, 0.19]].map(([r, z]) => new Vector2(r, z))
  const b = new Body().add(new LatheGeometry(tyre, 28), RUBBER, [0, 0, 0], [Math.PI / 2, 0, 0])
  b.rod(ALLOY, [0, 0, 0.1], 0.32, 0.12, 'z', 24).rod(DARK, [0, 0, 0.165], 0.23, 0.02, 'z', 20).rod(ALLOY, [0, 0, 0.19], 0.11, 0.09, 'z', 14)
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2
    b.rod(i % 2 ? STEEL : BLACK, [Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.18], i % 2 ? 0.028 : 0.05, 0.03, 'z', 8)
  }
  return b.build()
}
function railWheel() {
  const b = new Body().rod(STEEL, [0, 0, 0], 0.46, 0.13, 'z', 24).rod(RUST, [0, 0, 0.07], 0.36, 0.03, 'z', 20).rod(DARK, [0, 0, 0.11], 0.12, 0.08, 'z', 12)
  for (let i = 0; i < 5; i++) b.rod(BLACK, [Math.cos(i * 1.2566) * 0.24, Math.sin(i * 1.2566) * 0.24, 0.09], 0.06, 0.03, 'z', 8)
  return b.build()
}

/** The driver's cab: the part that carries the vehicle's own colour. */
function cabShell() {
  const b = new Body()
  b.profile(PAINT, [[4.45, 1.2], [6.55, 1.2], [6.76, 1.42], [6.76, 2.22], [6.5, 3.34], [6.18, 3.68], [4.62, 3.72], [4.45, 3.55]], 2.44, 0, 0.14)
  b.profile(PAINT, [[4.6, 3.66], [6.02, 3.66], [4.62, 4.12]], 2.2, 0, 0.1)
  b.soft(PAINT, [6.72, 1.02, 0], [0.34, 0.52, 2.46], 0.14)
  for (const s of [-1, 1]) b.add(new TorusGeometry(0.64, 0.09, 6, 16, Math.PI), PAINT, [5.6, 0.55, s * 1.12])
  return b.build()
}

/** Glass, grille, mirrors, chassis and the flat trailer with its two coils. */
function lorry() {
  const b = new Body()
  const lean = Math.atan2(0.26, 1.12)
  b.soft(GLASS, [6.655, 2.79, 0], [0.05, 0.98, 2.12], 0.02, [0, 0, lean])
  b.box(DARK, [6.67, 2.34, 0.45], [0.03, 0.03, 0.8], [0, 0, lean]).box(DARK, [6.67, 2.34, -0.5], [0.03, 0.03, 0.8], [0, 0, lean])
  for (const s of [-1, 1]) {
    b.profile(GLASS, [[5.45, 2.34], [6.44, 2.34], [6.24, 3.22], [5.45, 3.22]], 0.04, s * 1.225, 0)
    b.box(DARK, [5.38, 2.2, s * 1.228], [0.03, 2.0, 0.02]).box(DARK, [4.62, 2.2, s * 1.228], [0.03, 2.0, 0.02]).box(ALLOY, [5.2, 2.05, s * 1.24], [0.24, 0.06, 0.03])
    // mirrors on their arms
    b.rod(DARK, [6.5, 2.95, s * 1.34], 0.025, 0.34, 'z', 6).rod(DARK, [6.5, 2.2, s * 1.34], 0.025, 0.34, 'z', 6)
    b.soft(DARK, [6.5, 2.58, s * 1.52], [0.16, 0.66, 0.24], 0.07).box(GLASS, [6.41, 2.58, s * 1.52], [0.01, 0.54, 0.18])
    b.soft(LAMP, [6.9, 1.02, s * 0.88], [0.05, 0.18, 0.4], 0.02).box(STRAP, [6.9, 1.02, s * 1.14], [0.04, 0.16, 0.08])
    b.soft(DARK, [5.6, 0.95, s * 1.14], [0.5, 0.14, 0.22], 0.03).soft(DARK, [5.0, 0.62, s * 1.1], [0.36, 0.1, 0.34], 0.02)
    // tank, air cylinders and side guards
    b.rod(ALLOY, [3.65, 0.74, s * 0.86], 0.36, 1.35, 'x', 20)
    for (const x of [3.2, 4.1]) b.add(new TorusGeometry(0.37, 0.022, 4, 20), DARK, [x, 0.74, s * 0.86], [0, Math.PI / 2, 0])
    for (const y of [0.62, 0.86]) b.soft(ALLOY, [-0.7, y, s * 1.16], [4.3, 0.09, 0.05], 0.02)
    // wheel guards over the trailer axles
    b.soft(DARK, [-4.65, 1.085, s * 1.05], [3.9, 0.05, 0.46], 0.02)
    b.box(BLACK, [-6.72, 0.62, s * 0.92], [0.04, 0.62, 0.5]).box(BLACK, [1.6, 0.62, s * 0.92], [0.04, 0.5, 0.46])
    b.soft(TAIL, [-6.9, 0.98, s * 0.95], [0.06, 0.16, 0.38], 0.02)
    // landing legs, stake pockets and the deck's edge rail
    b.box(STEEL, [1.0, 0.62, s * 0.82], [0.16, 0.86, 0.16]).box(DARK, [1.0, 0.18, s * 0.82], [0.34, 0.08, 0.34])
    b.soft(STEEL, [-1.45, 1.2, s * 1.24], [10.8, 0.17, 0.06], 0.02)
    for (let x = -6.4; x < 3.8; x += 0.9) b.box(DARK, [x, 1.2, s * 1.275], [0.1, 0.14, 0.03])
    b.profile(DARK, [[-6.85, 0.92], [3.0, 0.92], [3.0, 0.66], [-6.85, 0.66]], 0.12, s * 0.5, 0.02)
  }
  // grille and its slats, badge-free
  b.soft(BLACK, [6.79, 1.66, 0], [0.05, 0.62, 1.66], 0.02)
  for (let i = 0; i < 5; i++) b.soft(ALLOY, [6.825, 1.44 + i * 0.11, 0], [0.025, 0.035, 1.56], 0.01)
  b.soft(DARK, [6.86, 0.82, 0], [0.12, 0.2, 2.2], 0.05)
  b.rod(STEEL, [4.3, 2.4, -0.9], 0.11, 2.6, 'y').rod(DARK, [4.3, 3.75, -0.9], 0.13, 0.16, 'y')
  b.box(DARK, [4.2, 0.86, 0], [4.6, 0.3, 0.9]).rod(STEEL, [2.35, 1.06, 0], 0.55, 0.12, 'y', 20)
  for (const x of [5.6, 2.35, -3.4, -4.65, -5.9]) b.rod(DARK, [x, 0.52, 0], 0.09, 2.0, 'z', 8)
  b.soft(STEEL, [-1.45, 1.09, 0], [10.8, 0.14, 2.46], 0.03)
  b.soft(DARK, [3.88, 1.72, 0], [0.12, 1.12, 2.4], 0.04)
  for (const z of [-0.8, 0, 0.8]) b.box(STEEL, [3.96, 1.72, z], [0.06, 1.0, 0.09])
  b.box(RUST, [-6.88, 0.72, 0], [0.1, 0.16, 2.3])
  for (const x of [-3.6, 0.6]) b.coil(x, 2.24, 0.95, 1.6)
  return b.build()
}

/** Two side frames, springs, bolster and brake gear; the wheels are drawn apart so they can turn. */
function bogie(b: Body, x: number) {
  for (const s of [-1, 1]) {
    b.profile(DARK, [[x - 1.45, 0.62], [x - 1.2, 0.36], [x - 0.55, 0.36], [x - 0.3, 0.24], [x + 0.3, 0.24], [x + 0.55, 0.36], [x + 1.2, 0.36], [x + 1.45, 0.62], [x + 0.9, 0.78], [x - 0.9, 0.78]], 0.14, s * 0.99, 0.025)
    for (const d of [-0.16, 0.16]) b.add(new CylinderGeometry(0.1, 0.1, 0.34, 10), STEEL, [x + d, 0.55, s * 1.08])
    for (const d of [-0.95, 0.95]) b.soft(RUST, [x + d, 0.46, s * 1.09], [0.3, 0.3, 0.09], 0.05)
  }
  b.soft(DARK, [x, 0.72, 0], [0.7, 0.24, 2.05], 0.05)
}
const coupler = (b: Body, x: number, way: number) => {
  b.box(RUST, [x, 0.98, 0], [0.55, 0.2, 0.22]).soft(RUST, [x + way * 0.36, 0.98, 0], [0.24, 0.3, 0.34], 0.07)
}

function locomotive() {
  const b = new Body()
  const BLUE: Skin = ['#31495c', 0.42, 0.35], ROOF: Skin = ['#24333f', 0.55, 0.35], LINE: Skin = ['#b8933a', 0.45, 0.25]
  for (const x of [-5.6, 5.6]) bogie(b, x)
  b.soft(DARK, [0, 1.2, 0], [17.6, 0.46, 2.72], 0.07)
  b.soft(STEEL, [0, 0.66, 0], [4.6, 0.72, 2.3], 0.34)
  // long hood with its doors and louvred panels, cab, short nose
  b.profile(BLUE, [[-8.4, 1.42], [3.5, 1.42], [3.5, 3.72], [-8.0, 3.72], [-8.4, 3.35]], 1.86, 0, 0.14)
  b.profile(BLUE, [[3.45, 1.42], [6.45, 1.42], [6.45, 3.45], [6.05, 4.45], [3.45, 4.45]], 2.72, 0, 0.14)
  b.profile(BLUE, [[6.4, 1.42], [8.4, 1.42], [8.4, 2.62], [8.02, 3.02], [6.4, 3.12]], 1.9, 0, 0.14)
  b.soft(ROOF, [4.78, 4.5, 0], [2.9, 0.16, 2.84], 0.07)
  b.soft(ROOF, [-2.4, 3.8, 0], [10.6, 0.16, 1.5], 0.06)
  for (const x of [-6.6, -4.8, -3.0]) {
    b.rod(ROOF, [x, 3.97, 0], 0.66, 0.2, 'y', 24).rod(BLACK, [x, 4.08, 0], 0.55, 0.03, 'y', 24)
    for (let i = 0; i < 4; i++) b.box(STEEL, [x, 4.11, 0], [1.14, 0.03, 0.05], [0, (i * Math.PI) / 4, 0])
  }
  b.soft(DARK, [-0.6, 4.05, 0], [1.3, 0.34, 0.8], 0.1).rod(BLACK, [-0.6, 4.3, 0], 0.16, 0.22, 'y')
  for (const s of [-1, 1]) {
    for (let i = 0; i < 8; i++) b.box(DARK, [-7.6 + i * 1.3, 2.55, s * 0.935], [0.03, 2.0, 0.015])
    for (const x0 of [-7.2, -5.9, -4.6]) for (let k = 0; k < 9; k++) b.box(DARK, [x0, 2.6 + k * 0.1, s * 0.95], [1.05, 0.035, 0.04], [s * 0.35, 0, 0])
    b.soft(LINE, [-2.45, 1.62, s * 0.94], [11.8, 0.14, 0.02], 0.01).soft(LINE, [4.95, 1.62, s * 1.37], [2.9, 0.14, 0.02], 0.01)
    for (const x of [4.3, 5.5]) b.soft(DARK, [x, 3.55, s * 1.36], [0.98, 0.82, 0.04], 0.02).soft(GLASS, [x, 3.55, s * 1.385], [0.86, 0.7, 0.02], 0.01)
    b.soft(GLASS, [6.31, 3.95, s * 0.66], [0.04, 0.74, 1.05], 0.02, [0, 0, Math.atan2(0.4, 1.0)])
    b.rod(LINE, [-2.5, 2.42, s * 1.3], 0.03, 11.8, 'x', 6)
    for (let x = -8.4; x < 3.5; x += 1.7) b.rod(LINE, [x, 1.92, s * 1.3], 0.028, 1.0, 'y', 6)
    for (const x of [-8.55, 8.55]) for (let k = 0; k < 3; k++) b.box(STEEL, [x, 0.42 + k * 0.28, s * 1.12], [0.36, 0.05, 0.44])
    b.rod(ALLOY, [0, 1.62, s * 1.34], 0.05, 0.9, 'x', 8)
  }
  for (const way of [-1, 1]) {
    b.soft(LINE, [way * 8.8, 1.14, 0], [0.16, 0.46, 2.6], 0.05)
    coupler(b, way * 9.0, way)
    for (const s of [-1, 1]) b.soft(LAMP, [way * 8.43, 2.3, s * 0.62], [0.08, 0.2, 0.3], 0.03)
  }
  b.soft(LAMP, [8.25, 2.92, 0], [0.12, 0.18, 0.5], 0.04)
  return b.build()
}

/** An open box wagon heaped with ore, or a flat one carrying three coils. */
function wagon(coils: boolean) {
  const b = new Body()
  for (const x of [-4.3, 4.3]) bogie(b, x)
  b.soft(DARK, [0, 1.06, 0], [13, 0.34, 2.5], 0.05)
  for (const way of [-1, 1]) coupler(b, way * 6.7, way)
  if (coils) {
    b.soft(RUST, [0, 1.29, 0], [12.6, 0.14, 2.7], 0.03)
    for (const x of [-4, 0, 4]) b.coil(x, 2.42, 0.98, 1.7)
    for (const s of [-1, 1]) for (let x = -6; x <= 6; x += 2) b.box(STEEL, [x, 1.5, s * 1.32], [0.09, 0.36, 0.07])
    return b.build()
  }
  const next = random(33)
  const load = new PlaneGeometry(12.4, 2.6, 24, 6).rotateX(-Math.PI / 2)
  const p = load.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const [x, z] = [p.getX(i), p.getZ(i)]
    const rim = Math.max(0, 1 - (z / 1.3) ** 2) * Math.max(0, 1 - (x / 6.2) ** 8)
    p.setY(i, rim * (0.5 + 0.28 * Math.abs(Math.sin(x * 1.45)) + next() * 0.2))
  }
  load.computeVertexNormals()
  b.add(load, ['#4a3329', 0.95, 0.1], [0, 2.86, 0])
  return b.build()
}
/** The sides of an open wagon: pressed steel with ribs, each wagon its own faded colour. */
function sides() {
  const b = new Body()
  for (const s of [-1, 1]) {
    b.soft(PAINT, [0, 2.2, s * 1.36], [12.8, 1.82, 0.07], 0.02)
    for (let x = -6.2; x <= 6.3; x += 1.55) b.soft(['#d2d2d2', 0.5, 0.35], [x, 2.18, s * 1.43], [0.17, 1.9, 0.1], 0.03)
    b.soft(['#ececec', 0.45, 0.4], [0, 3.14, s * 1.4], [13, 0.14, 0.2], 0.05)
    b.soft(PAINT, [s * 6.4, 2.2, 0], [0.08, 1.82, 2.74], 0.02)
  }
  return b.build()
}

/** The soft dark patch where something meets the ground. */
function shade() {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 64
  const g = c.getContext('2d')!
  g.filter = 'blur(6px)'
  g.fillStyle = '#000'
  g.fillRect(12, 17, 104, 30)
  const material = new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, opacity: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })
  Object.assign(material, { defines: { SITE: '' } })
  return material
}

function surface(sky: Texture | null) {
  const paint = outdoors(new MeshStandardMaterial({ vertexColors: true, envMap: sky }))
  paint.name = 'site-traffic'
  paint.onBeforeCompile = (shader) => {
    shader.vertexShader = 'attribute vec2 surf; varying vec2 vSurf;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n      vSurf = surf;')
    shader.fragmentShader = 'varying vec2 vSurf;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n      // road film gathers low down\n      diffuseColor.rgb *= 1. - .1 * vSurf.x;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurf.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y;')
  }
  paint.customProgramCacheKey = () => 'site-traffic'
  return paint
}

const ROAD_AXLES = [5.6, 2.35, -3.4, -4.65, -5.9]
const RAIL_AXLES = (bogies: number) => [-bogies - 0.95, -bogies + 0.95, bogies - 0.95, bogies + 0.95]

export function buildTraffic(sky: Texture | null) {
  const root = new Group()
  root.name = 'traffic'
  const paint = surface(sky)
  const next = random(640)
  const add = (shape: BufferGeometry, count: number, tints: string[] | null) => {
    const mesh = new InstancedMesh(shape, paint, count)
    const c = new Color()
    for (let i = 0; i < count; i++) mesh.setColorAt(i, tints ? c.set(tints[i % tints.length]).multiplyScalar(0.85 + next() * 0.3) : c.set('#ffffff'))
    mesh.frustumCulled = false
    mesh.receiveShadow = true
    mesh.raycast = () => {}
    root.add(mesh)
    return mesh
  }
  const order = Array.from({ length: RAIL.wagons }, (_, i) => i % 6 > 3)
  const open = order.filter((c) => !c).length
  const engine = add(locomotive(), 1, null)
  const flats = add(wagon(true), RAIL.wagons - open, null)
  const loads = add(wagon(false), open, null)
  const boxes = add(sides(), open, ['#6f4234', '#57473c', '#67655a', '#48545a', '#764c39'])
  const bodies = add(lorry(), DRIVERS.length, null)
  const cabs = add(cabShell(), DRIVERS.length, ['#b9bab4', '#7c3b28', '#34526a', '#8a7440', '#48604f'])
  const roadWheels = add(roadWheel(), DRIVERS.length * ROAD_AXLES.length * 2, null)
  const railWheels = add(railWheel(), (1 + RAIL.wagons) * 8, null)
  const under = new InstancedMesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), shade(), 1 + RAIL.wagons + DRIVERS.length)
  under.frustumCulled = false
  under.raycast = () => {}
  under.renderOrder = 1
  root.add(under)

  const m = new Matrix4(), w = new Matrix4(), spin = new Matrix4(), flip = new Matrix4().makeRotationY(Math.PI)
  const q = new Quaternion()
  const up = new Vector3(0, 1, 0), p = new Vector3(), s = new Vector3()
  const lengths = CIRCUITS.map(circuitLength)
  /** A wheel on the vehicle placed by `m`: at (x, y, z), turned as far as `travelled` metres ask. */
  const wheel = (mesh: InstancedMesh, i: number, x: number, y: number, z: number, travelled: number) => {
    // the far side is turned about, so its face looks outwards and its spin reverses with it
    w.makeTranslation(x, y, z)
    if (z < 0) w.multiply(flip)
    w.multiply(spin.makeRotationZ(((z < 0 ? 1 : -1) * travelled) / y))
    mesh.setMatrixAt(i, w.premultiply(m))
  }
  function update(time: number) {
    let dark = 0, rail = 0, road = 0
    const front = trainAt(time)
    const onRail = (meshes: InstancedMesh[], i: number, x: number, half: number, bogies: number) => {
      // inside the hills at either end there is nothing to draw
      const shown = Math.abs(x) < RAIL.tunnel + half ? 1 : 0
      m.compose(p.set(x, 0.36, RAIL.z), q.identity(), s.setScalar(shown))
      for (const mesh of meshes) mesh.setMatrixAt(i, m)
      for (const axle of RAIL_AXLES(bogies)) for (const z of [-0.79, 0.79]) wheel(railWheels, rail++, axle, 0.46, z, time * RAIL.speed)
      under.setMatrixAt(dark++, m.compose(p.set(x + 0.4, 0.2, RAIL.z - 0.5), q, s.set((half * 2 + 1.4) * shown, shown, 4.4 * shown)))
    }
    onRail([engine], 0, front - RAIL.lead / 2, 9, 5.6)
    let a = 0, b = 0
    order.forEach((coils, i) => onRail(coils ? [flats] : [loads, boxes], coils ? a++ : b++, front - RAIL.lead - RAIL.pitch * (i + 0.5), 7, 4.3))
    DRIVERS.forEach((d, i) => {
      // nobody holds quite the same speed: each gains and loses a little in its own time
      const travelled = d.at * lengths[d.circuit] + time * d.speed + 5 * Math.sin(time * (0.11 + i * 0.017) + i * 2.3)
      const at = onCircuit(CIRCUITS[d.circuit], travelled)
      q.setFromAxisAngle(up, at.heading)
      m.compose(p.set(at.x, 0.03, at.z), q, s.setScalar(1))
      bodies.setMatrixAt(i, m)
      cabs.setMatrixAt(i, m)
      for (const axle of ROAD_AXLES) for (const z of [-1.02, 1.02]) wheel(roadWheels, road++, axle, 0.52, z, travelled)
      under.setMatrixAt(dark++, m.compose(p.set(at.x + 0.35, 0.06, at.z - 0.4), q, s.set(16, 1, 4)))
    })
    for (const mesh of [engine, flats, loads, boxes, bodies, cabs, roadWheels, railWheels, under]) mesh.instanceMatrix.needsUpdate = true
  }
  update(0)
  return { root, update, paint }
}
