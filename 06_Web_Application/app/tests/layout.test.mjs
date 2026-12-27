// The expanded plant's layout: dimensions, order, continuity and walking limits.
import assert from 'node:assert/strict'
import test from 'node:test'
import { HALL, OBSTACLES, PASS_LINE, PLACES, SECTIONS, STAND_X, STRIP_RUNS, TABLE_RUNS, bearingAnchor, step, walkable, clampInside } from '../src/plant/layout.ts'

test('production allocation is contiguous and 600 m long inside the hall', () => {
  for (let i = 1; i < SECTIONS.length; i++) assert.equal(SECTIONS[i].from, SECTIONS[i - 1].to)
  assert.equal(SECTIONS.at(-1).to - SECTIONS[0].from, 600)
  assert.deepEqual([HALL.from, HALL.to], [SECTIONS[0].from, SECTIONS.at(-1).to])
  assert.ok(HALL.front - HALL.back >= 60 && HALL.front - HALL.back <= 90)
  assert.ok(HALL.ridge >= 25 && HALL.ridge <= 35)
})

test('equipment stands in process order without overlapping, inside the hall', () => {
  const order = ['HSM-FUR-01', 'HSM-DSC-01', 'HSM-RGH-01', 'HSM-FM-01', 'HSM-COL-01', 'HSM-COIL-01']
  for (let i = 1; i < order.length; i++) {
    const [a, b] = [PLACES[order[i - 1]], PLACES[order[i]]]
    assert.ok(a.x + a.length / 2 <= b.x - b.length / 2 + 1e-9, `${order[i - 1]} overlaps ${order[i]}`)
  }
  for (const p of Object.values(PLACES)) assert.ok(p.x > HALL.from && p.x < HALL.to && p.height < HALL.eave)
})

test('five stands 9 m apart, in order, within the finishing mill', () => {
  assert.deepEqual(STAND_X.slice(1).map((x, i) => x - STAND_X[i]), [9, 9, 9, 9])
  const mill = PLACES['HSM-FM-01']
  for (const x of STAND_X) assert.ok(Math.abs(x - mill.x) <= mill.length / 2)
})

test('material runs unbroken from the hearth to the coiler', () => {
  for (let i = 1; i < STRIP_RUNS.length; i++) {
    assert.equal(STRIP_RUNS[i][0], STRIP_RUNS[i - 1][1])
    assert.ok(STRIP_RUNS[i][2] < STRIP_RUNS[i - 1][2], 'thickness only ever falls')
  }
  const fur = PLACES['HSM-FUR-01']
  assert.ok(STRIP_RUNS[0][0] < fur.x && STRIP_RUNS.at(-1)[1] > PLACES['HSM-COIL-01'].x - 8)
})

test('roller tables leave gaps only where a machine carries the material', () => {
  const machines = [[-236, -189.5], [-126.6, -121.4], [-119, -111], [3.6, 46.4]]
  for (let i = 1; i < TABLE_RUNS.length; i++) assert.deepEqual([TABLE_RUNS[i - 1][1], TABLE_RUNS[i][0]], machines[i - 1])
})

test('the F4 bearing anchor lands on stand F4 above the pass line', () => {
  const face = bearingAnchor([0, 2.065, 1.6])
  assert.equal(face.x, STAND_X[3])
  assert.ok(face.y > PASS_LINE && face.y < PLACES['HSM-FM-F4'].height)
})

test('a visitor cannot walk into machines or out of the building', () => {
  assert.ok(walkable(43.6, 15.6), 'the factory floor viewpoint is free')
  for (const [x0, x1, z0, z1] of OBSTACLES) assert.ok(!walkable((x0 + x1) / 2, (z0 + z1) / 2))
  assert.ok(!walkable(0, 60) && !walkable(400, 10))
  // walking into the stands slides along them instead
  let [x, z] = [34, 7]
  for (let i = 0; i < 50; i++) [x, z] = step(x, z, 0.3, -0.3)
  assert.ok(z > 3.4 && x > 34)
  assert.deepEqual(clampInside({ x: 999, y: -4, z: 999 }), { x: HALL.to - 4, y: 1.2, z: HALL.front - 1.5 })
})
