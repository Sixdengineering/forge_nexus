import assert from 'node:assert/strict'
import { test } from 'node:test'
import { district } from '../src/campus/district.ts'
import { HSM } from '../src/campus/layout.ts'

test('the projection and the visible district generate identical, valid instances', () => {
  const scene = district()
  assert.deepEqual(scene, district())
  for (const { p, s, r = [] } of Object.values(scene).flat()) {
    assert.ok([...p, ...s, ...r].every(Number.isFinite))
    assert.ok(s.every(n => n > 0))
  }
})

test('road markings stay outside the interactive mill footprint', () => {
  const { markings } = district()
  assert.ok(markings.length > 0)
  for (const { p: [x, , z], s: [w, , d] } of markings) {
    assert.ok(Math.abs(x - HSM.x) >= (HSM.w + w) / 2 || Math.abs(z - HSM.z) >= (HSM.d + d) / 2)
  }
})
