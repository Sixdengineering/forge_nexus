// The overhead cranes: bridge, trolley, ropes and hook block are separate parts, moved by the
// plan in lifting.ts. Loads hang from the hook or stand in their place, never in between.
import { CylinderGeometry, Group, Mesh, Vector3, type Camera } from 'three'
import { Kit } from './kit.ts'
import { HALL } from './layout.ts'
import { BRIDGE_Y, craneAt, HIGH, JOBS, round, type Job } from './lifting.ts'
import { materials, plate } from './materials.ts'
import { coil } from './stores.ts'
import { PlaneGeometry } from 'three'

const { back: Z0, front: Z1, railY: RAIL } = HALL

function bridge({ label }: Job) {
  const kit = new Kit()
  const [a, b] = [Z0 + 1.2, Z1 - 1.2]
  const y = BRIDGE_Y
  const span = b - a
  const mid = (a + b) / 2
  for (const dx of [-1.7, 1.7]) {
    // plated box girders: stiffeners outside, rail on top, bolted splices
    kit.box('craneYellow', [dx, y, mid], [0.75, 1.75, span])
    kit.box('steel', [dx, y + 0.92, mid], [0.95, 0.1, span])
    kit.box('brushed', [dx, y + 1.02, mid], [0.1, 0.12, span])
    for (const dy of [-0.9, 0.86]) kit.box('craneYellow', [dx, y + dy, mid], [0.98, 0.07, span])
    for (let z = a + 3; z < b; z += 3.4) kit.box('craneYellow', [dx, y, z], [0.84, 1.66, 0.12])
    for (const z of [a + 14, mid, b - 14]) {
      kit.box('craneYellow', [dx, y, z], [0.8, 1.3, 1.1])
      for (const s of [-1, 1]) for (let i = -2; i <= 2; i++) for (const dz of [-0.38, 0.38]) kit.cyl('steel', [dx + s * 0.41, y + i * 0.24, z + dz], 0.05, 0.05, 'x', 6)
    }
  }
  kit.box('drain', [2.65, y + 0.45, mid], [1.1, 0.08, span - 1])
  kit.rail([3.15, y + 0.5, a + 0.5], [3.15, y + 0.5, b - 0.5])
  for (let z = a + 4; z < b; z += 6) kit.beam('craneYellow', [2.05, y - 0.5, z], [3.1, y + 0.4, z], 0.1)
  // festoon cable under its own rail
  kit.box('steel', [-2.45, y + 0.5, mid], [0.12, 0.16, span - 2])
  for (let z = a + 2; z < b - 2; z += 2.2) kit.pipe('rubber', [[-2.45, y + 0.4, z], [-2.45, y - 0.35, z + 1.1], [-2.45, y + 0.4, z + 2.2]], 0.045, 0.4)
  for (const z of [a, b]) {
    kit.box('craneYellow', [0, RAIL + 0.95, z], [6.6, 0.9, 0.9])
    for (const dx of [-2.7, -1.7, 1.7, 2.7]) kit.cyl('steel', [dx, RAIL + 0.5, z], 0.38, 0.26, 'z')
    for (const dx of [-3.45, 3.45]) kit.cyl('rubber', [dx, RAIL + 0.95, z], 0.2, 0.32, 'x', 14)
    kit.box('hazard', [0, RAIL + 0.95, z + (z > 0 ? -0.47 : 0.47)], [6.3, 0.42, 0.03])
    kit.motor([2.2, RAIL + 1.6, z], 0.26, 0.8, 'x')
  }
  // cabin under one end, with its lamps
  kit.box('craneYellow', [1.7, RAIL - 1.1, a + 3.2], [2.2, 2, 2.2])
  kit.box('glass', [1.7, RAIL - 0.85, a + 4.33], [1.9, 1.1, 0.05])
  kit.box('structure', [1.7, RAIL + 0.3, a + 3.2], [0.4, 0.9, 1.8])
  for (const z of [mid - 24, mid - 12, mid, mid + 12, mid + 24]) {
    kit.box('structure', [0, y - 1.05, z], [0.5, 0.3, 0.5])
    kit.box('lamp', [0, y - 1.23, z], [0.42, 0.05, 0.42])
  }
  // travel lights at both ends: green while the bridge is free to move
  for (const z of [a + 1.2, b - 1.2]) for (const s of [-1, 1]) {
    kit.box('structure', [s * 2.25, y - 0.75, z], [0.16, 0.5, 0.3])
    kit.box('signal', [s * 2.35, y - 0.62, z], [0.06, 0.18, 0.18])
  }
  // ladder and landing at the driver's cab
  kit.platform(0.2, 0.62, RAIL - 2.1, a + 2.1, a + 4.3, 'w', null)
  for (const dz of [-0.22, 0.22]) kit.rod('yellow', [0.35, RAIL - 2.1, a + 2.4 + dz], [0.35, RAIL + 1.6, a + 2.4 + dz], 0.03)
  for (let r = RAIL - 1.8; r < RAIL + 1.5; r += 0.3) kit.rod('yellow', [0.35, r, a + 2.18], [0.35, r, a + 2.62], 0.02)
  for (const s of [-1, 1]) {
    const sign = new Mesh(new PlaneGeometry(5, 1.25), plate(label, '#15181b', '#f2cf4a', 4))
    sign.position.set(s * 2.14, y - 0.05, 4)
    sign.rotation.y = (s * Math.PI) / 2
    kit.mesh(sign)
  }
  return kit.build('crane-bridge')
}

function trolley() {
  const kit = new Kit()
  const y = BRIDGE_Y
  kit.box('craneYellow', [0, y + 1.42, 0], [4.6, 0.5, 3.6])
  for (const dx of [-1.7, 1.7]) for (const dz of [-1.3, 1.3]) kit.cyl('steel', [dx, y + 1.26, dz], 0.24, 0.2, 'x')
  kit.cyl('steel', [0, y + 2.15, -0.5], 0.55, 2.9, 'x')
  for (let i = 0; i < 14; i++) kit.ring('rubber', [-1.2 + i * 0.18, y + 2.15, -0.5], 0.57, 0.035, 'x')
  for (const dx of [-1.6, 1.6]) kit.box('craneYellow', [dx, y + 2, -0.5], [0.16, 1, 1.1])
  kit.box('bluePaint', [-1.3, y + 2.05, 0.9], [1.3, 0.8, 0.9])
  kit.cyl('bluePaint', [0.4, y + 2.05, 0.9], 0.45, 1.6, 'x')
  for (let i = 0; i < 6; i++) kit.ring('bluePaint', [-0.2 + i * 0.22, y + 2.05, 0.9], 0.45, 0.03, 'x')
  kit.rail([-2.3, y + 1.7, 1.8], [2.3, y + 1.7, 1.8], 1)
  kit.rail([-2.3, y + 1.7, -1.8], [2.3, y + 1.7, -1.8], 1)
  return kit.build('crane-trolley')
}

/** The hook block, its centre at the origin, and the gear for what this crane lifts. */
function hook(load: Job['load']) {
  const kit = new Kit()
  kit.box('craneYellow', [0, 0, 0], [1.7, 1.1, 0.7])
  for (const s of [-1, 1]) kit.box('hazard', [0, -0.3, s * 0.36], [1.7, 0.35, 0.02])
  for (const dx of [-0.55, 0.55]) kit.cyl('steel', [dx, 0.45, 0], 0.42, 0.34, 'z')
  kit.cyl('steel', [0, -0.78, 0], 0.15, 0.6)
  if (load === 'slab') {
    // spreader with two pairs of tongs
    kit.box('craneYellow', [0, -1.15, 0], [6.4, 0.34, 0.4])
    for (const dx of [-2.6, 2.6]) for (const s of [-1, 1]) {
      kit.beam('steel', [dx, -1.15, s * 0.2], [dx, -1.8, s * 1.18], 0.15)
      kit.beam('steel', [dx, -1.8, s * 1.18], [dx, -2.5, s * 1.1], 0.14)
    }
  } else if (load === 'roll') {
    kit.box('craneYellow', [0, -1.1, 0], [6.2, 0.36, 0.42])
    for (const dx of [-2.95, 2.95]) {
      kit.rod('steel', [dx, -1.1, 0.24], [dx, -2.3, 0.33], 0.045)
      kit.rod('steel', [dx, -1.1, -0.24], [dx, -2.3, -0.33], 0.045)
      kit.ring('steel', [dx, -2.25, 0], 0.36, 0.05, 'x')
    }
  } else if (load === 'coil') {
    // C-hook: its lower arm goes through the eye of the coil
    kit.box('craneYellow', [0, -1.2, 0], [2.7, 0.5, 0.5])
    kit.box('craneYellow', [1.25, -2.2, 0], [0.4, 2.2, 0.5])
    kit.box('steel', [0.2, -2.72, 0], [2.3, 0.4, 0.34])
  } else {
    kit.ring('steel', [0, -1.35, 0], 0.36, 0.12, 'z')
  }
  return kit.build('crane-hook')
}

/** The load, hung at its height below the hook block's centre. */
function cargo(load: NonNullable<Job['load']>) {
  const kit = new Kit()
  if (load === 'slab') kit.box('oxidized', [0, -2.42, 0], [8.6, 0.25, 2.1])
  else if (load === 'roll') {
    // the same bright barrel between dark square blocks as the sets on the floor
    kit.cyl('brushed', [0, -2.25, 0], 0.55, 3.3, 'x', 40)
    for (const s of [-1, 1]) {
      kit.box('castIron', [s * 2.2, -2.25, 0], [1.02, 1.06, 1.16])
      for (const c of [-1, 1]) kit.box('yellow', [s * 2.2, -2.2, c * 0.59], [0.3, 0.22, 0.02])
      kit.cyl('steel', [s * 3.1, -2.25, 0], 0.3, 1, 'x', 20)
    }
  } else {
    const load = new Group()
    const body = coil('crane-load')
    body.position.y = -2.75
    load.add(body)
    return load
  }
  return kit.build('crane-load')
}

/** Cradles that the loads stand in at either end of a round. */
function cradles() {
  const kit = new Kit()
  for (const job of JOBS) for (const s of job.load ? job.spots : []) {
    if (job.load === 'slab') {
      const top = s.y - 2.42 - 0.125
      for (let y = 0.15; y + 0.26 < top + 0.01; y += 0.3) {
        kit.box('oxidized', [s.x, y, s.z], [8.6, 0.25, 2.1])
        for (const dx of [-3, 3]) kit.box('castIron', [s.x + dx, y + 0.15, s.z], [0.2, 0.05, 2.1])
      }
    } else if (job.load === 'roll') for (const e of [-1, 1]) {
      // a welded saddle: base plate, two cheeks sloping up to the neck it carries
      kit.box('greenDark', [s.x + e * 3.25, 0.1, s.z], [0.62, 0.2, 1.3])
      for (const c of [-1, 1]) kit.box('yellow', [s.x + e * 3.25, 0.42, s.z + c * 0.36], [0.34, 0.6, 0.2], [c * -0.42, 0, 0])
      kit.box('steel', [s.x + e * 3.25, 0.3, s.z], [0.3, 0.2, 0.6])
    }
    else for (const e of [-1, 1]) kit.box('greenDark', [s.x, 0.12, s.z + e * 0.62], [1.9, 0.34, 0.5])
  }
  return kit.build('crane-cradles')
}

export function buildCranes() {
  const root = new Group()
  root.name = 'cranes'
  root.add(cradles())
  const ropeShape = new CylinderGeometry(0.035, 0.035, 1, 6, 1, true).translate(0, -0.5, 0)
  const units = JOBS.map((job) => {
    const travel = new Group()
    const cross = new Group()
    const lift = hook(job.load)
    const ropes = [-0.55, -0.2, 0.2, 0.55].flatMap((dx) => [-0.26, 0.26].map((dz) => {
      const rope = new Mesh(ropeShape, materials().rubber)
      rope.position.set(dx, BRIDGE_Y + 1.9, dz)
      rope.castShadow = true
      rope.raycast = () => {}
      return rope
    }))
    cross.add(trolley(), lift, ...ropes)
    travel.add(bridge(job), cross)
    root.add(travel)
    const load = job.load && cargo(job.load)
    if (load) root.add(load)
    travel.name = job.id
    return { job, plan: round(job), travel, cross, lift, ropes, load, pose: craneAt(job, round(job), 0) }
  })
  const eye = new Vector3()
  /** Moves every crane to its place at this time; returns whether one near the camera moved. */
  function update(time: number, camera: Camera) {
    let near = false
    camera.getWorldPosition(eye)
    for (const u of units) {
      const p = (u.pose = craneAt(u.job, u.plan, time))
      u.travel.position.x = p.x
      u.cross.position.z = p.z
      u.lift.position.y = p.y
      for (const rope of u.ropes) rope.scale.y = BRIDGE_Y + 1.9 - (p.y + 0.45)
      if (u.load) u.load.position.set(p.carrying ? p.x : p.at.x, p.carrying ? p.y : p.at.y, p.carrying ? p.z : p.at.z)
      if (p.moving && Math.abs(eye.x - p.x) < 90) near = true
    }
    return near
  }
  const report = () => units.map(({ job, pose, load }) => ({ id: job.id, x: pose.x, z: pose.z, y: pose.y, carrying: pose.carrying, load: load ? load.position.toArray() : null, high: HIGH }))
  return { root, update, report }
}
