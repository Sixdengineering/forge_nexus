// The journey's shot list is pure data, so its promises can be checked without a browser.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CHAPTER_AT, timeline, toShot } from '../src/campus/timeline.ts'

const steps = Array.from({ length: 1001 }, (_, i) => i / 1000)

test('the site picture dissolves briefly into the campus, before the camera leaves its viewpoint', () => {
  const together = steps.filter((p) => timeline(p).photo > 0 && timeline(p).campus > 0)
  assert.ok(together.length > 0 && together.at(-1) - together[0] < 0.1)
  assert.ok(together.at(-1) <= 0.2)
})

test('the campus is seen whole, then the roof lifts, then the walls retract, then the light settles', () => {
  const start = (key) => steps.find((p) => timeline(p)[key] > 0)
  assert.ok(start('campus') < start('roof'))
  assert.ok(start('roof') < start('wall'))
  assert.ok(start('wall') < start('studio'))
  const site = timeline(toShot(CHAPTER_AT[1]))
  assert.deepEqual([site.photo, site.campus], [1, 0])
  const campus = timeline(toShot(CHAPTER_AT[2]))
  assert.deepEqual([campus.campus, campus.roof, campus.wall, campus.studio], [1, 0, 0, 0])
  const end = timeline(1)
  assert.deepEqual([end.roof, end.wall, end.studio], [1, 1, 1])
})

test('every value moves one way and smoothly, so scrolling back reverses it', () => {
  for (const key of Object.keys(timeline(0))) {
    const direction = key === 'photo' ? -1 : 1
    for (let i = 1; i < steps.length; i++) {
      const change = (timeline(steps[i])[key] - timeline(steps[i - 1])[key]) * direction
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
