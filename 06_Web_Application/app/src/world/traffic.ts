// One slow freight train and an occasional truck, on the works' own tracks and roads. They move
// with the time of the outdoors and never enter the mill.
import { BufferGeometry, CanvasTexture, Color, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Quaternion, Vector3, type Texture } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { random } from '../plant/noise.ts'
import { Batch } from './batch.ts'
import { circuitLength, CIRCUITS, DRIVERS, onCircuit, RAIL, trainAt } from './routes.ts'
import { outdoors } from './surfaces.ts'

/** Everything of a batch as one painted shape. */
function one(make: (b: Batch) => void) {
  const b = new Batch()
  make(b)
  const parts: BufferGeometry[] = []
  b.build('part').traverse((node) => node instanceof Mesh && parts.push(node.geometry))
  const shape = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)))!
  for (const g of parts) g.dispose()
  shape.computeBoundingSphere()
  return shape
}
const DARK = '#22272b'

/** Two axles, their frames and springs, at a place along the underframe. */
function bogie(b: Batch, x: number) {
  for (const dx of [-0.95, 0.95]) for (const s of [-1, 1]) for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI
    b.box('steel', x + dx, 0.46 - 0.46, s * 0.74, 0.92 * Math.abs(Math.cos(a)) + 0.06, 0.92 * Math.abs(Math.sin(a)) * 0.5 + 0.46, 0.13, '#3b3a39')
  }
  for (const s of [-1, 1]) b.box('steel', x, 0.38, s * 0.92, 2.7, 0.34, 0.14, DARK)
  b.box('steel', x, 0.6, 0, 0.8, 0.24, 2, DARK)
}

const locomotive = () => one((b) => {
  const [BLUE, CREAM] = ['#2c4a63', '#c9a23a']
  for (const x of [-5.6, 5.6]) bogie(b, x)
  b.box('steel', 0, 0.95, 0, 17.6, 0.5, 2.7, DARK)
  b.box('steel', 0, 0.45, 0, 5.4, 0.6, 2.2, '#2f3437')
  // long hood, cab near the front, short hood
  b.box('steel', -2.6, 1.45, 0, 11.4, 2.25, 1.8, BLUE)
  b.box('steel', -2.6, 3.7, 0, 11, 0.14, 1.5, '#20384c')
  b.box('steel', 4.9, 1.45, 0, 2.9, 2.95, 2.75, BLUE)
  b.box('steel', 4.9, 4.4, 0, 3.2, 0.14, 2.9, '#20384c')
  b.box('steel', 7.35, 1.45, 0, 2, 1.7, 1.8, BLUE)
  for (const s of [-1, 1]) {
    b.box('steel', 4.9, 3, s * 1.39, 1.7, 0.9, 0.04, '#0d1418')
    b.box('steel', -2.6, 2.2, s * 0.92, 11.4, 0.34, 0.03, CREAM)
    for (let i = 0; i < 7; i++) b.box('steel', -7.4 + i * 1.6, 2.65, s * 0.91, 1.1, 0.7, 0.05, '#1c3040')
    // walkway rails
    b.beam('steel', [-8.4, 2.4, s * 1.28], [3.3, 2.4, s * 1.28], 0.06, CREAM)
    for (let x = -8.4; x < 3.4; x += 1.95) b.box('steel', x, 1.45, s * 1.28, 0.06, 0.95, 0.06, CREAM)
    b.box('steel', 6.38, 3, s * 0.72, 0.04, 0.85, 1, '#0d1418')
  }
  for (const x of [-6.4, -3.4]) b.round('steel', x, 0, 3.8, 4.15, 0.62, 0.62, '#2a3338', 12)
  b.box('steel', -0.4, 3.8, 0, 1.2, 0.5, 0.5, '#2a3338')
  for (const [x, o] of [[8.75, 1], [-8.75, -1]] as const) {
    b.box('steel', x, 0.35, 0, 0.16, 1, 2.6, CREAM)
    for (const s of [-1, 1]) b.box('glow', x + o * 0.02, 1.7, s * 0.7, 0.2, 0.2, 0.26, [7, 5.8, 4])
  }
})

/** An open box wagon heaped with ore, or a flat one carrying three coils. */
const wagon = (coils: boolean) => one((b) => {
  for (const x of [-4.3, 4.3]) bogie(b, x)
  b.box('steel', 0, 0.95, 0, 13, 0.34, 2.5, DARK)
  for (const x of [-6.9, 6.9]) b.box('steel', x, 0.85, 0, 0.8, 0.26, 0.3, '#3b3a39')
  if (coils) {
    b.box('steel', 0, 1.29, 0, 12.6, 0.14, 2.7, '#574a40')
    for (const x of [-4, 0, 4]) {
      for (const s of [-1, 1]) b.box('steel', x + s * 0.85, 1.43, 0, 0.4, 0.4, 2.4, '#6b4a34')
      // lying across the wagon
      const n = 18
      const at = (i: number, r: number, z: number): [number, number, number] => [x + Math.cos((i / n) * 6.2832) * r, 2.42 + Math.sin((i / n) * 6.2832) * r, z]
      for (let i = 0; i < n; i++) {
        b.face('steel', at(i, 0.98, 0.85), at(i, 0.98, -0.85), at(i + 1, 0.98, -0.85), at(i + 1, 0.98, 0.85), '#4a4d52')
        for (const s of [-1, 1]) {
          const q = [at(i, 0.38, s * 0.85), at(i, 0.98, s * 0.85), at(i + 1, 0.98, s * 0.85), at(i + 1, 0.38, s * 0.85)] as const
          if (s > 0) b.face('steel', q[0], q[1], q[2], q[3], i % 2 ? '#3f3d3b' : '#46433f')
          else b.face('steel', q[3], q[2], q[1], q[0], i % 2 ? '#3f3d3b' : '#46433f')
        }
      }
    }
    return
  }
  // the load, heaped along the middle
  const next = random(33)
  for (let i = 0; i < 6; i++) {
    const x = -5.2 + i * 2.08
    const top: [number, number, number] = [x, 3.35 + next() * 0.35, (next() - 0.5) * 0.4]
    const c: [number, number, number][] = [[x - 1.1, 2.85, 1.3], [x + 1.1, 2.85, 1.3], [x + 1.1, 2.85, -1.3], [x - 1.1, 2.85, -1.3]]
    for (let k = 0; k < 4; k++) b.tri('steel', c[k], c[(k + 1) % 4], top, k % 2 ? '#5a3f33' : '#4a342b')
  }
})

/** The sides of an open wagon, each wagon its own faded colour. */
const box = () => one((b) => {
  for (const s of [-1, 1]) {
    b.box('steel', 0, 1.29, s * 1.38, 12.8, 1.9, 0.1, '#ffffff')
    for (let x = -6; x <= 6; x += 1.5) b.box('steel', x, 1.2, s * 1.47, 0.16, 2, 0.12, '#d0d0d0')
    b.box('steel', s * 6.4, 1.29, 0, 0.1, 1.9, 2.7, '#ffffff')
    b.box('steel', 0, 3.15, s * 1.42, 13, 0.12, 0.2, '#e4e4e4')
  }
})

/** The driver's cab, in the instance's own colour. */
const cab = () => one((b) => {
  b.box('steel', 5.55, 0.95, 0, 2.05, 2.05, 2.44, '#ffffff')
  b.box('steel', 5.4, 3, 0, 1.7, 0.5, 2.3, '#ffffff')
  b.box('steel', 6.4, 0.95, 0, 0.35, 0.9, 2.4, '#e6e6e6')
})

/** A tractor and flat trailer with two coils under straps. */
const lorry = () => one((b) => {
  const wheel = (x: number) => {
    for (const s of [-1, 1]) {
      const n = 14
      const at = (i: number, r: number, z: number): [number, number, number] => [x + Math.cos((i / n) * 6.2832) * r, 0.52 + Math.sin((i / n) * 6.2832) * r, z]
      const [z0, z1] = [s * 1.22, s * 0.82]
      for (let i = 0; i < n; i++) {
        if (s > 0) b.face('steel', at(i, 0.52, z0), at(i, 0.52, z1), at(i + 1, 0.52, z1), at(i + 1, 0.52, z0), '#17181a')
        else b.face('steel', at(i + 1, 0.52, z0), at(i + 1, 0.52, z1), at(i, 0.52, z1), at(i, 0.52, z0), '#17181a')
        const q = [at(i, 0.03, z0), at(i, 0.52, z0), at(i + 1, 0.52, z0), at(i + 1, 0.03, z0)] as const
        if (s > 0) b.face('steel', q[0], q[1], q[2], q[3], i % 2 ? '#1c1d1f' : '#212326')
        else b.face('steel', q[3], q[2], q[1], q[0], i % 2 ? '#1c1d1f' : '#212326')
        const h = [at(i, 0.02, z0 + s * 0.01), at(i, 0.27, z0 + s * 0.01), at(i + 1, 0.27, z0 + s * 0.01), at(i + 1, 0.02, z0 + s * 0.01)] as const
        if (s > 0) b.face('steel', h[0], h[1], h[2], h[3], '#8f9396')
        else b.face('steel', h[3], h[2], h[1], h[0], '#8f9396')
      }
    }
  }
  for (const x of [5.6, 2.35, -3.4, -4.65, -5.9]) wheel(x)
  // tractor: chassis, glass, tank
  b.box('steel', 4.2, 0.7, 0, 5, 0.3, 1, DARK)
  b.box('steel', 6.59, 2.02, 0, 0.05, 0.86, 2.1, '#0f171c')
  b.box('steel', 6.6, 0.62, 0, 0.12, 0.62, 2.44, '#3a4045')
  b.box('steel', 6.61, 1.35, 0, 0.06, 0.5, 1.5, '#2a3035')
  for (const s of [-1, 1]) {
    b.box('steel', 5.7, 2.05, s * 1.225, 0.95, 0.8, 0.03, '#0f171c')
    b.box('steel', 6.35, 1.95, s * 1.42, 0.12, 0.65, 0.22, DARK)
    b.box('steel', 3.6, 0.55, s * 0.95, 1, 0.5, 0.5, '#9a9fa2')
    b.box('glow', 6.67, 0.85, s * 0.95, 0.05, 0.18, 0.34, [6, 5.4, 4.4])
    b.box('glow', -6.87, 0.95, s * 0.95, 0.05, 0.14, 0.34, [2.2, 0.12, 0.06])
  }
  // trailer
  b.box('steel', -1.45, 1.1, 0, 10.8, 0.22, 2.48, '#5d6266')
  for (const s of [-1, 1]) b.box('steel', -1.6, 0.78, s * 0.5, 10, 0.34, 0.16, DARK)
  b.box('steel', 3.85, 1.3, 0, 0.12, 1.1, 2.44, '#5d6266')
  for (const x of [-3.6, 0.6]) {
    for (const s of [-1, 1]) b.box('steel', x + s * 0.8, 1.32, 0, 0.36, 0.34, 2.1, '#6b4a34')
    const n = 22
    const at = (i: number, r: number, z: number): [number, number, number] => [x + Math.cos((i / n) * 6.2832) * r, 2.3 + Math.sin((i / n) * 6.2832) * r, z]
    for (let i = 0; i < n; i++) {
      b.face('steel', at(i, 0.95, 0.8), at(i, 0.95, -0.8), at(i + 1, 0.95, -0.8), at(i + 1, 0.95, 0.8), '#4b4f55')
      for (const s of [-1, 1]) for (const [r0, r1, c] of [[0.36, 0.6, '#383634'], [0.6, 0.82, '#474441'], [0.82, 0.95, '#3a3836']] as const) {
        const q = [at(i, r0, s * 0.8), at(i, r1, s * 0.8), at(i + 1, r1, s * 0.8), at(i + 1, r0, s * 0.8)] as const
        if (s > 0) b.face('steel', q[0], q[1], q[2], q[3], c)
        else b.face('steel', q[3], q[2], q[1], q[0], c)
      }
    }
    b.box('steel', x, 3.24, 0, 0.1, 0.03, 1.7, '#c9a23a')
  }
})

/** The soft dark patch under something that stands on the ground, a little towards the lee side. */
function shade() {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 64
  const g = c.getContext('2d')!
  g.filter = 'blur(7px)'
  g.fillStyle = '#000'
  g.fillRect(16, 16, 96, 32)
  const map = new CanvasTexture(c)
  const material = new MeshBasicMaterial({ map, transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })
  Object.assign(material, { defines: { SITE: '' } })
  return material
}

export function buildTraffic(sky: Texture | null) {
  const root = new Group()
  root.name = 'traffic'
  const paint = outdoors(new MeshStandardMaterial({ vertexColors: true, roughness: 0.56, metalness: 0.28, envMap: sky }))
  paint.name = 'site-traffic'
  const next = random(640)
  const add = (shape: BufferGeometry, count: number, tints: string[] | null) => {
    const mesh = new InstancedMesh(shape, paint, count)
    const c = new Color()
    for (let i = 0; i < count; i++) mesh.setColorAt(i, tints ? c.set(tints[Math.floor(next() * tints.length)]).multiplyScalar(0.8 + next() * 0.4) : c.set('#ffffff'))
    mesh.frustumCulled = false
    mesh.receiveShadow = true
    mesh.raycast = () => {}
    root.add(mesh)
    return mesh
  }
  const order = Array.from({ length: RAIL.wagons }, (_, i) => i % 6 > 3)
  const engine = add(locomotive(), 1, null)
  const flats = add(wagon(true), order.filter(Boolean).length, null)
  const open = order.filter((c) => !c).length
  const loads = add(wagon(false), open, null)
  const boxes = add(box(), open, ['#7a4632', '#5f4a3c', '#6d6a60', '#4f5b5e', '#83523a'])
  const cars = add(lorry(), DRIVERS.length, null)
  const cabs = add(cab(), DRIVERS.length, ['#b9bcb8', '#a5431f', '#2f5d80', '#c79a2c', '#5b7466'])
  const total = 1 + RAIL.wagons + DRIVERS.length
  const under = new InstancedMesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), shade(), total)
  under.frustumCulled = false
  under.raycast = () => {}
  under.renderOrder = 1
  root.add(under)

  const m = new Matrix4()
  const q = new Quaternion()
  const up = new Vector3(0, 1, 0)
  const p = new Vector3()
  const s = new Vector3()
  const lengths = CIRCUITS.map(circuitLength)
  function update(time: number) {
    let dark = 0
    const front = trainAt(time)
    const onRail = (meshes: InstancedMesh[], i: number, x: number, half: number) => {
      // inside the hills at either end there is nothing to draw
      const shown = Math.abs(x) < RAIL.tunnel + half ? 1 : 0
      m.compose(p.set(x, 0.36, RAIL.z), q.identity(), s.setScalar(shown))
      for (const mesh of meshes) mesh.setMatrixAt(i, m)
      under.setMatrixAt(dark++, m.compose(p.set(x + 0.5, 0.2, RAIL.z - 0.9), q, s.set((half * 2 + 2) * shown, shown, 5.6 * shown)))
    }
    onRail([engine], 0, front - RAIL.lead / 2, 9)
    let [a, b] = [0, 0]
    order.forEach((coils, i) => onRail(coils ? [flats] : [loads, boxes], coils ? a++ : b++, front - RAIL.lead - RAIL.pitch * (i + 0.5), 7))
    DRIVERS.forEach((d, i) => {
      const at = onCircuit(CIRCUITS[d.circuit], d.at * lengths[d.circuit] + time * d.speed)
      q.setFromAxisAngle(up, at.heading)
      m.compose(p.set(at.x, 0.03, at.z), q, s.setScalar(1))
      cars.setMatrixAt(i, m)
      cabs.setMatrixAt(i, m)
      under.setMatrixAt(dark++, m.compose(p.set(at.x + 0.6, 0.06, at.z - 0.7), q, s.set(17, 1, 5.4)))
    })
    for (const mesh of [engine, flats, loads, boxes, cars, cabs, under]) mesh.instanceMatrix.needsUpdate = true
  }
  update(0)
  return { root, update, paint }
}
