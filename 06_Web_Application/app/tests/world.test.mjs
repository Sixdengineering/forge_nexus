// One world for the outside and the inside: the way in, the camera's route and the site plan.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { HALL } from '../src/plant/layout.ts'
import { OUTSIDE } from '../src/plant/rounds.ts'
import { moment, schedule } from '../src/plant/gait.ts'
import { APRON, BUILDINGS, CLARIFIERS, COOLING_TOWERS, ENTRANCE, GAS_HOLDERS, STACKS, TANKS, FOOTWAY, insideBuilding, OVER_ENTRANCE, ROADS, TRACKS, TREES, bayNumber } from '../src/world/site.ts'
import { CHAPTER_AT, doorAt, HOLD, journeyPose, REVEAL, revealOffset, THRESHOLD, timeline } from '../src/world/journey.ts'
import { circuitLength, CIRCUITS, DRIVERS, onCircuit, RAIL, TRAIN_LENGTH, trainAt } from '../src/world/routes.ts'
import { underRoof } from '../src/world/shared.ts'
import { FAST, lastStep, nextStep, pixelRatio, SLOW, STEPS } from '../src/world/resolution.ts'

// as plant/camera.ts frames the overview, with its wider lens for a phone
const end = (aspect) => ({ position: [80, 15.5, 31], target: [22, 6, -2], fov: aspect < 1 ? 52 : 40 })
const END = end(1.78)
const steps = Array.from({ length: 2001 }, (_, i) => i / 2000)

test('the camera ends exactly where the visitor takes over, whatever the window', () => {
  for (const aspect of [0.46, 1, 1.78, 2.4]) assert.deepEqual(journeyPose(1, aspect, end(aspect)), end(aspect))
})

test('the route is one smooth path: no jump in place, speed, direction or lens', () => {
  for (const aspect of [0.46, 1.78]) {
    let [last, pace] = [journeyPose(0, aspect, end(aspect)), null]
    for (const s of steps.slice(1)) {
      const now = journeyPose(s, aspect, end(aspect))
      const move = now.position.map((v, i) => v - last.position[i])
      assert.ok(Math.hypot(...move) < 1.4, `moves ${Math.hypot(...move).toFixed(2)} m at ${s}`)
      if (pace) assert.ok(Math.hypot(...move.map((v, i) => v - pace[i])) < 0.05, `speed jumps at ${s}`)
      const way = (p) => { const d = p.target.map((v, i) => v - p.position[i]); const l = Math.hypot(...d); return d.map((v) => v / l) }
      const [a, b] = [way(now), way(last)]
      assert.ok(Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])) < 0.006, `turns too fast at ${s}`)
      assert.ok(Math.abs(now.fov - last.fov) < 0.12, 'the lens hardly moves')
      ;[last, pace] = [now, move]
    }
  }
})

test('the camera goes in through the open door and through nothing else', () => {
  let crossings = 0
  let last = journeyPose(0, 1.78, END).position
  for (const s of steps.slice(1)) {
    const p = journeyPose(s, 1.78, END).position
    assert.ok(!insideBuilding(...p), `inside ${insideBuilding(...p)?.name} at ${s}`)
    if (last[2] > HALL.front !== p[2] > HALL.front) {
      crossings++
      assert.ok(Math.abs(p[0] - ENTRANCE.x) < ENTRANCE.width / 2 - 1.5, 'clear of the posts')
      assert.ok(p[1] > 1.5 && p[1] < ENTRANCE.height - 1.5, 'clear of the lintel')
      assert.equal(doorAt(s), 1, 'the door is wide open by then')
      assert.ok(Math.abs(s - THRESHOLD) < 0.02)
    }
    last = p
  }
  assert.equal(crossings, 1)
  assert.ok(journeyPose(HOLD, 1.78, END).position[2] > HALL.front + 15, 'waits outside while the mill loads')
})

test('chapters come in order and every cue moves one way at a time', () => {
  assert.deepEqual(CHAPTER_AT.map((s) => timeline(s).chapter), [0, 1, 2, 3])
  for (let i = 1; i < steps.length; i++) assert.ok(timeline(steps[i]).chapter >= timeline(steps[i - 1]).chapter && doorAt(steps[i]) >= doorAt(steps[i - 1]))
})

test('the entrance is a real bay of the front wall with a clear way up to it', () => {
  assert.equal(ENTRANCE.z, HALL.front)
  assert.equal((ENTRANCE.x - HALL.bay / 2 - HALL.from) % HALL.bay, 0, 'between two columns')
  assert.equal(bayNumber(ENTRANCE.x), ENTRANCE.bay)
  assert.ok(ENTRANCE.width < HALL.bay && ENTRANCE.height < HALL.eave)
  assert.ok(APRON.x0 < ENTRANCE.x - ENTRANCE.width && APRON.x1 > ENTRANCE.x + ENTRANCE.width && APRON.z0 === HALL.front)
  assert.ok(!BUILDINGS.some((b) => b.x + b.w / 2 > APRON.x0 && b.x - b.w / 2 < APRON.x1 && b.z + b.d / 2 > APRON.z0 && b.z - b.d / 2 < APRON.z1))
  assert.ok(OVER_ENTRANCE.deck > ENTRANCE.height + 4 && OVER_ENTRANCE.x0 < APRON.x0 && OVER_ENTRANCE.x1 > APRON.x1, 'pipes climb over it')
})

test('buildings stand clear of the hall, the roads and one another', () => {
  const box = (b) => [b.x - b.w / 2, b.x + b.w / 2, b.z - b.d / 2, b.z + b.d / 2]
  const meets = (a, b) => a[0] < b[1] && a[1] > b[0] && a[2] < b[3] && a[3] > b[2]
  const hall = [HALL.from, HALL.to, HALL.back, HALL.front]
  const road = (r) => (r.along === 'x' ? [r.x - r.length / 2, r.x + r.length / 2, r.z - r.width / 2, r.z + r.width / 2] : [r.x - r.width / 2, r.x + r.width / 2, r.z - r.length / 2, r.z + r.length / 2])
  // towers that rise out of a larger shop
  const joined = new Set(['SMS-01 SMS-02', 'GAL-01 GAL-02', 'PWR-01 PWR-02'])
  const round = (c) => [c.x - c.r, c.x + c.r, c.z - c.r, c.z + c.r]
  for (const c of [...COOLING_TOWERS, ...STACKS, ...GAS_HOLDERS, ...TANKS, ...CLARIFIERS]) {
    for (const r of ROADS) assert.ok(!meets(round(c), road(r)), `a round structure at ${c.x}, ${c.z} stands on a road`)
    if (!STACKS.includes(c)) for (const b of BUILDINGS) assert.ok(!meets(round(c), box(b)), `a round structure at ${c.x}, ${c.z} meets ${b.id}`)
  }
  BUILDINGS.forEach((b, i) => {
    assert.ok(!meets(box(b), hall), `${b.id} stands in the hall`)
    for (const r of ROADS) assert.ok(!meets(box(b), road(r)), `${b.id} stands on a road at ${r.x}, ${r.z}`)
    for (const c of BUILDINGS.slice(i + 1)) assert.ok(!meets(box(b), box(c)) || joined.has(`${b.id} ${c.id}`), `${b.id} meets ${c.id}`)
  })
})

test('people outside keep to the footway and the entrance, off the road', () => {
  const road = ROADS[0]
  for (const r of OUTSIDE) {
    const plan = schedule(r.start, r.steps, r.speed)
    for (let t = 0; t < plan.period; t += 0.25) {
      const { x, z } = moment(plan, t)
      assert.ok(z < road.z - road.width / 2 - 1, 'on the road')
      assert.ok(Math.abs(z - FOOTWAY.z) <= FOOTWAY.width / 2 || (x > APRON.x0 && x < APRON.x1 && z > HALL.front + 2), `at ${x.toFixed(1)}, ${z.toFixed(1)}`)
    }
  }
})

// The owner lifted the earlier ban on vehicles for the outdoors only (M4A.8).
const OUTDOORS = new Set(['world/traffic.ts', 'world/routes.ts'])
test('vehicles exist out of doors only, and there is no cut-open or inset view of the mill', () => {
  const root = new URL('../src/', import.meta.url)
  const files = readdirSync(root, { recursive: true }).filter((f) => /\.(tsx?|css)$/.test(f))
  assert.ok(files.length > 60)
  for (const file of files) {
    // comments may say what is left out
    const code = readFileSync(new URL(file.replaceAll('\\', '/'), root), 'utf8').replace(/\/\*[\s\S]*?\*\/|(^|\s)\/\/.*$/gm, '')
    if (!OUTDOORS.has(file.replaceAll('\\', '/'))) assert.ok(!/forklift|\btrucks?\b|lorry|\bwagons?\b|locomotive|rail ?cars?\b|\btrailers?\b|vehicle/i.test(code), `a vehicle in ${file}`)
    assert.ok(!/clip-path(?!: inset\(50%\))|journey__plant|journey__campus|portal-plant/i.test(code), `an inset view in ${file}`)
  }
})

test('a slow machine gets a smaller picture, a fast one keeps it', () => {
  assert.equal(pixelRatio('performance', 0, 2), 1)
  assert.equal(pixelRatio('balanced', 0, 2), 1.5)
  assert.ok(pixelRatio('performance', STEPS.length - 1, 1) >= 0.5)
  for (let i = 0; i < STEPS.length; i++) for (const q of ['balanced', 'ultra']) assert.ok(pixelRatio(q, i, 1) === 1, 'never coarse unless Performance is chosen')
  assert.equal(lastStep('balanced', 1), 0)
  const last = lastStep('performance', 1)
  assert.equal(last, STEPS.length - 1)
  assert.equal(nextStep(0, SLOW * 1.2, 0, last), 1)
  assert.equal(nextStep(last, SLOW * 2, 0, last), last)
  assert.equal(nextStep(1, FAST * 0.8, 3, last), 1, 'waits before going back up')
  assert.equal(nextStep(1, FAST * 0.8, 9, last), 0)
  assert.equal(nextStep(1, (SLOW + FAST) / 2, 9, last), 1)
})

test('the worker model is self-contained and within its budget', () => {
  const bytes = readFileSync(new URL('../src/assets/worker.glb', import.meta.url))
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF')
  const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)))
  assert.ok(gltf.buffers.every((b) => !b.uri) && !(gltf.images?.length))
  assert.equal(gltf.skins[0].joints.length, 19)
  const triangles = (name) => { const mesh = gltf.meshes[gltf.nodes.find((n) => n.name === name).mesh]; return mesh.primitives.reduce((sum, p) => sum + gltf.accessors[p.indices].count / 3, 0) }
  assert.ok(triangles('Worker_Near') < 30000 && triangles('Worker_Far') < 5000)
  assert.ok(bytes.length < 1.1e6)
})

test('road vehicles keep to their lane on the works roads, clear of buildings, people and the hall', () => {
  const box = (b) => [b.x - b.w / 2, b.x + b.w / 2, b.z - b.d / 2, b.z + b.d / 2]
  const on = (r, x, z) => (r.along === 'x' ? Math.abs(z - r.z) < r.width / 2 - 1.2 && Math.abs(x - r.x) < r.length / 2 : Math.abs(x - r.x) < r.width / 2 - 1.2 && Math.abs(z - r.z) < r.length / 2)
  for (const c of CIRCUITS) {
    const all = circuitLength(c)
    let last = onCircuit(c, all - 1)
    for (let d = 0; d < all; d += 1) {
      const p = onCircuit(c, d)
      assert.ok(Math.abs(Math.hypot(p.x - last.x, p.z - last.z) - 1) < 0.03, 'never jumps, the end of a round included')
      // it faces the way it goes
      assert.ok(Math.cos(p.heading) * (p.x - last.x) - Math.sin(p.heading) * (p.z - last.z) > 0.97)
      const corner = Math.min(Math.abs(p.x - c.x0), Math.abs(p.x - c.x1)) < 14 && Math.min(Math.abs(p.z - c.z0), Math.abs(p.z - c.z1)) < 14
      assert.ok(corner || ROADS.some((r) => on(r, p.x, p.z)), `off the road at ${p.x}, ${p.z}`)
      assert.ok(!insideBuilding(p.x, 1, p.z, 2.5) && !underRoof({ x: p.x, y: 1, z: p.z }, 3))
      assert.ok(Math.abs(p.x) > FOOTWAY.x1 + 5 || Math.abs(p.z - FOOTWAY.z) > 8)
      last = p
    }
  }
  assert.equal(DRIVERS.length <= 6, true, 'occasional')
})

test('the freight train runs on a real track, clear of everything, and turns round out of sight', () => {
  const track = TRACKS.find((t) => t.z === RAIL.z)
  assert.ok(track && track.length / 2 > RAIL.tunnel)
  for (const b of BUILDINGS) assert.ok(Math.abs(b.z - RAIL.z) > b.d / 2 + 4)
  for (const [, z, , d] of TREES) assert.ok(Math.abs(z - RAIL.z) > d / 2 + 5 || d > 200, `trees at ${z}`)
  let wrapped = 0
  for (let t = 0; t < 1400; t += 0.5) {
    const [a, b] = [trainAt(t), trainAt(t + 0.5)]
    if (b > a) assert.ok(Math.abs(b - a - RAIL.speed * 0.5) < 1e-6)
    else {
      wrapped++
      assert.ok(a - TRAIN_LENGTH > RAIL.tunnel && b <= -RAIL.tunnel + RAIL.speed, 'the last wagon is in the tunnel first')
    }
  }
  assert.ok(wrapped >= 1)
})

test('the opening settles by itself, never turns back, and is over before the approach', () => {
  let last = Infinity
  for (let t = 0; t <= REVEAL; t += 0.1) { const [x] = revealOffset(t, 0); assert.ok(x <= last + 1e-9); last = x }
  assert.deepEqual(revealOffset(REVEAL, 0).map(Math.abs), [0, 0, 0])
  assert.deepEqual(revealOffset(0, 0.13).map(Math.abs), [0, 0, 0])
})
