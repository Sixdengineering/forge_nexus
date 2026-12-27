// Walking the floor: speeds, sliding, stairs and the painted ways.
import assert from 'node:assert/strict'
import test from 'node:test'
import { HALL, OBSTACLES, STAND_X, WALK } from '../src/plant/layout.ts'
import { CROSSING, DECKS, offPath, PATHS } from '../src/plant/paths.ts'
import { ROUNDS } from '../src/plant/rounds.ts'
import { moment, schedule } from '../src/plant/gait.ts'
import { viewPose } from '../src/plant/camera.ts'
import { floorAt, pace, solid, stride } from '../src/plant/walk.ts'
import { FENCE, OPENINGS, PULPIT } from '../src/plant/safety.ts'

/** Holds the keys for some seconds at a frame rate; returns the speed reached and the feet. */
const go = (feet, ahead, side, yaw, seconds, fps, fast = false) => {
  let v = [0, 0]
  for (let i = 0; i < seconds * fps; i++) {
    v = pace(v, ahead, side, yaw, fast, 1 / fps)
    stride(feet, v[0] / fps, v[1] / fps)
  }
  return Math.hypot(...v)
}

test('the walk starts on clear floor at eye level', () => {
  for (const [w, h] of [[1600, 900], [390, 844]]) {
    const { position } = viewPose('floor', w, h)
    assert.equal(position.y, WALK.eye)
    assert.equal(floorAt(position.x, position.z, 0), 0)
  }
  assert.ok(Math.abs(WALK.eye - 1.7) < 0.051)
})

test('speed is the same in every direction and at every frame rate', () => {
  for (const fps of [20, 60, 144]) {
    const ends = [[1, 0], [1, 1], [0, -1]].map(([a, s]) => go({ x: 100, z: 25, y: 0 }, a, s, 0.4, 1, fps))
    for (const v of ends) assert.ok(Math.abs(v - WALK.speed) < 0.01, `${v} at ${fps}`)
    assert.ok(Math.abs(go({ x: 100, z: 25, y: 0 }, 1, 0, Math.PI / 2, 1, fps, true) - WALK.run) < 0.01)
  }
  const [slow, quick] = [20, 144].map((fps) => { const f = { x: 60, z: 28, y: 0 }; go(f, 1, 0, -Math.PI / 2, 2, fps); return f.x })
  assert.ok(Math.abs(slow - quick) < 0.25, `${slow} and ${quick}`)
})

test('forward follows the view, and letting go brakes to a stop', () => {
  // looking along -z, then along +x
  const a = { x: 100, z: 30, y: 0 }
  go(a, 1, 0, 0, 1, 60)
  assert.ok(a.z < 27 && Math.abs(a.x - 100) < 1e-6)
  const b = { x: 100, z: 30, y: 0 }
  go(b, 1, 0, -Math.PI / 2, 1, 60)
  assert.ok(b.x > 103 && Math.abs(b.z - 30) < 1e-6)
  let v = [WALK.speed, 0]
  for (let i = 0; i < 60; i++) v = pace(v, 0, 0, 0, false, 1 / 60)
  assert.deepEqual(v, [0, 0])
})

test('nobody gets into a machine, through a wall or off the floor, however fast', () => {
  for (const [x, z] of [[43.6, 15.6], [-150, 12], [120, 12], [200, 14], [-280, 30]]) for (let k = 0; k < 16; k++) {
    const f = { x, z, y: 0 }
    go(f, 1, 0, (k / 16) * Math.PI * 2, 14, 20, true)
    assert.ok(floorAt(f.x, f.z, f.y) !== null)
    assert.ok(f.x >= HALL.from + 2.9 && f.x <= HALL.to - 2.9 && f.z >= HALL.back + 1.9 && f.z <= HALL.front - 1.9)
    if (f.y === 0) for (const [x0, x1, z0, z1] of OBSTACLES) assert.ok(!(f.x > x0 && f.x < x1 && f.z > z0 && f.z < z1))
  }
  // walking at the stands on a slant slides along them
  const f = { x: STAND_X[3], z: 9, y: 0 }
  go(f, 1, 0, -Math.PI / 5, 1.4, 60)
  assert.ok(f.x > STAND_X[3] + 1.8 && f.z >= 6.19)
})

test('the crossing leads up, over the line and down again; its sides hold', () => {
  const f = { x: CROSSING.x, z: 16, y: 0 }
  let top = 0
  for (let i = 0; i < 900; i++) {
    const before = f.y
    stride(f, 0, -0.06)
    assert.ok(Math.abs(f.y - before) < 0.12, 'a step no higher than a stair')
    top = Math.max(top, f.y)
  }
  assert.ok(top === CROSSING.y && f.y === 0 && f.z < -14, `reached ${f.z}, up to ${top}`)
  const over = { x: CROSSING.x, z: 0, y: CROSSING.y }
  stride(over, 3, 0)
  assert.ok(over.x < CROSSING.x + 0.31 && over.y === CROSSING.y, 'the rail stops a visitor')
})

test('raised floors join up with what they lead to', () => {
  for (const deck of DECKS.filter((d) => d.along)) {
    const axis = deck.along
    const low = deck.y[0] < deck.y[1] ? 0 : 1
    const other = axis === 'x' ? 'z' : 'x'
    const mid = (deck[other][0] + deck[other][1]) / 2
    const at = (v) => (axis === 'x' ? [v, mid] : [mid, v])
    const f = { x: at(deck[axis][low])[0], z: at(deck[axis][low])[1], y: 0 }
    assert.equal(floorAt(f.x, f.z, 0), 0)
    const way = low ? -0.05 : 0.05
    let top = 0
    for (let i = 0; i < 400; i++) {
      stride(f, axis === 'x' ? way : 0, axis === 'z' ? way : 0)
      top = Math.max(top, f.y)
    }
    assert.ok(Math.abs(top - Math.max(...deck.y)) < 1e-6, `a stair at ${mid} leads to ${top}`)
  }
})

test('people are walked round, and one who comes too close never traps the visitor', () => {
  const f = { x: 100, z: 28, y: 0 }
  const person = [{ x: 101, z: 28, y: 0 }]
  stride(f, 1, 0, person)
  assert.ok(Math.hypot(f.x - 101, f.z - 28) >= 0.69)
  const close = { x: 100.8, z: 28, y: 0 }
  stride(close, -1, 0, person)
  assert.ok(close.x < 100)
})

test('a post or a person met head on is slipped round; a wall is not', () => {
  solid.triangle(100, 0, 26, 100.1, 1.2, 26, 100, 1, 26.1)
  const f = { x: 100.05, z: 30, y: 0 }
  go(f, 1, 0, 0, 2.2, 60)
  assert.ok(f.z < 24.5 && Math.abs(f.x - 100) < 1.2, `got to ${f.x}, ${f.z}`)
  solid.cells.fill(0)
  const g = { x: 100, z: 30, y: 0 }
  for (let i = 0; i < 120; i++) stride(g, 0, -0.05, [{ x: 100, z: 27, y: 0 }])
  assert.ok(g.z < 25.5, `past the person at ${g.z}`)
  const w = { x: 100, z: 39.5, y: 0 }
  go(w, 1, 0, Math.PI, 2, 60)
  assert.ok(Math.abs(w.x - 100) < 1e-6 && w.z <= HALL.front - 2, 'no drift along the wall')
})

test('what stands on the floor is widened by the visitor and can be cleared', () => {
  assert.equal(floorAt(100, 28, 0), 0)
  solid.triangle(100, 0, 28, 100.1, 1.5, 28, 100, 1, 28.1)
  assert.equal(floorAt(100, 28, 0), null)
  solid.cells.fill(0)
  solid.triangle(100, 0, 28, 104, 0.05, 28, 100, 0, 32)
  solid.triangle(100, 6, 28, 104, 7, 28, 100, 6, 32)
  assert.equal(floorAt(100, 28, 0), 0, 'paint and roof steel are not in the way')
})

test('the painted ways are clear of the machines and lead somewhere', () => {
  for (const { points } of PATHS) for (let i = 1; i < points.length; i++) for (let t = 0; t <= 1; t += 0.1) {
    const [x, z] = [0, 1].map((c) => points[i - 1][c] + (points[i][c] - points[i - 1][c]) * t)
    if (z < HALL.front - 2) assert.ok(floorAt(x, z, 0) !== null, `a machine on the way at ${x}, ${z}`)
  }
  // every branch starts from the long way
  for (const path of PATHS.slice(1)) assert.ok([path.points[0], path.points.at(-1)].some(([x, z]) => { const long = { ...PATHS[0] }; return z === 21.4 && x > long.points[0][0] && x < long.points.at(-1)[0] }))
})

test('people who are on their way keep to the paint', () => {
  const walking = ROUNDS.filter((r) => r.y === undefined && Math.abs(r.start[1] - 21.4) < 5 && r.steps.filter((s) => s.to).length > 1)
  assert.ok(walking.length >= 5)
  for (const r of walking) {
    const plan = schedule(r.start, r.steps, r.speed)
    for (let t = 0; t < plan.period; t += 0.5) { const m = moment(plan, t); assert.ok(offPath(m.x, m.z) < 0.3, `off the paint at ${m.x.toFixed(1)}, ${m.z.toFixed(1)}`) }
  }
})

test('floor workers stay on the walking side of the line fence', () => {
  for (const r of ROUNDS.filter((r) => r.y === undefined)) {
    const plan = schedule(r.start, r.steps, r.speed)
    for (let t = 0; t < plan.period; t += 0.25) { const m = moment(plan, t); assert.ok(m.z > FENCE.z + 1.5, `inside the fence at ${m.x.toFixed(1)}, ${m.z.toFixed(1)}`) }
  }
  assert.ok(ROUNDS.filter((r) => r.y === PULPIT.floor).length === 2, 'two operators in the pulpit')
  for (const [a, b] of OPENINGS) assert.ok(b - a < 2.5)
})
