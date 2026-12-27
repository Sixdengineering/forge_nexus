// The journey's shot list is pure data, so its promises can be checked without a browser.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CHAPTER_AT, timeline, toShot } from '../src/campus/timeline.ts'

const steps = Array.from({ length: 1251 }, (_, i) => (i - 250) / 1000)

test('each leg of the flight settles at its chapter', () => {
  const shots = CHAPTER_AT.map(s => timeline(toShot(s)))
  assert.deepEqual(shots.map(s => [s.arrival,s.campus]), [[0,0],[1,0],[1,1],[1,1]])
})

test('the campus is seen whole, then the door opens, then the camera goes in; the hall is never cut open', () => {
  const start = (key) => steps.find((p) => timeline(p)[key] > 0)
  assert.ok(start('campus') < start('portal'))
  assert.ok(start('portal') < start('inside'))
  const site = timeline(toShot(CHAPTER_AT[1]))
  assert.deepEqual([site.arrival, site.campus], [1, 0])
  const campus = timeline(toShot(CHAPTER_AT[2]))
  assert.deepEqual([campus.campus, campus.portal, campus.inside], [1, 0, 0])
  const end = timeline(1)
  assert.deepEqual([end.portal, end.inside], [1, 1])
  for (const p of steps) assert.deepEqual([timeline(p).roof, timeline(p).wall, timeline(p).studio], [0, 0, 0])
})

test('every value moves one way and smoothly, so scrolling back reverses it', () => {
  for (const key of Object.keys(timeline(0))) {
    for (let i = 1; i < steps.length; i++) {
      const change = (timeline(steps[i])[key] - timeline(steps[i - 1])[key])
      assert.ok(change >= 0 && change < 0.03, `${key} at ${steps[i]}: ${change}`)
    }
  }
})

import { HSM } from '../src/campus/layout.ts'
import { LINE_LIFT } from '../src/campus/timeline.ts'
import { HALL, MILL_SCALE } from '../src/mill/hall.ts'

test('the revealed mill fits between the campus walls and below its roof', () => {
  assert.ok(HALL.halfLength * MILL_SCALE + .3 < HSM.w / 2)
  assert.ok(HALL.back * MILL_SCALE > HSM.z - HSM.d / 2)
  assert.ok(HALL.front * MILL_SCALE < HSM.z + HSM.d / 2)
  assert.ok(HALL.height * MILL_SCALE + LINE_LIFT < HSM.h)
  assert.ok(HALL.back < -14 && HALL.front > 13 && HALL.halfLength > 42)
})
