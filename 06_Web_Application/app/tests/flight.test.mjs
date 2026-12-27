// The free camera: forward follows the view in three dimensions, and the hall's shell holds.
import assert from 'node:assert/strict'
import test from 'node:test'
import { FLY, fly, viewDirection } from '../src/plant/freeFlight.ts'

const at = () => ({ x: 0, y: 10, z: 10 })

test('W goes where the camera looks, up and down included', () => {
  const up = at(), down = at()
  fly(up, 0, 0.8, 1, 0, 0.5)
  fly(down, 0, -0.8, 1, 0, 0.5)
  assert.ok(up.y > 14 && down.y < 6 && up.z < 10)
})

test('diagonals and frame rate do not change speed; A and D strafe level', () => {
  for (const [a, s] of [[1, 0], [1, 1], [0, -1]]) {
    const p = at()
    for (let i = 0; i < 30; i++) fly(p, 0.3, 0.2, a, s, 1 / 60)
    assert.ok(Math.abs(Math.hypot(p.x, p.y - 10, p.z - 10) - FLY.speed / 2) < 1e-6)
  }
  const d = at()
  fly(d, 0, 1.2, 0, 1, 0.2)
  assert.ok(d.x > 3 && Math.abs(d.y - 10) < 1e-9)
})

test('no release drift, no escape from the hall, no roll over the top', () => {
  const p = at()
  assert.equal(fly(p, 0, 0, 0, 0, 1), false)
  assert.deepEqual(p, at())
  for (let i = 0; i < 2000; i++) fly(p, 1, 1.5, 1, 1, 0.1)
  for (const k of ['x', 'y', 'z']) assert.ok(p[k] >= FLY.bounds[k][0] && p[k] <= FLY.bounds[k][1])
  assert.ok(FLY.pitch < Math.PI / 2 && viewDirection(0, FLY.pitch).z < 0)
})
