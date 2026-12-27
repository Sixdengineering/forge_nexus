// Worker movement: planted feet, leg reach, seamless rounds and clear routes.
import assert from 'node:assert/strict'
import test from 'node:test'
import { covered, footfall, LEG, moment, reach, schedule, STRIDE } from '../src/plant/gait.ts'
import { ROUNDS } from '../src/plant/rounds.ts'
import { walkable } from '../src/plant/layout.ts'

test('a planted foot stays where it is while the body walks over it', () => {
  const spots = []
  for (let d = 0.01; d < STRIDE * LEG.stance - 0.01; d += 0.02) spots.push(d + footfall((d / STRIDE) % 1).z)
  assert.ok(Math.max(...spots) - Math.min(...spots) < 1e-9)
  for (let u = 0; u < LEG.stance; u += 0.05) assert.equal(footfall(u).y, LEG.ankle)
  assert.ok(footfall(0.8).y > LEG.ankle + 0.08, 'the swinging foot lifts')
})

test('the leg angles put the ankle where the gait asks, at walking hip height', () => {
  for (let u = 0; u < 1; u += 0.01) {
    const step = footfall(u)
    // the hips are lowest as a heel strikes, as they are in the figure
    const height = LEG.walking - 0.012 * Math.cos(u * Math.PI * 4)
    const { hip, knee } = reach(step.z, step.y - height)
    assert.ok(knee >= 0, 'knees bend backwards only')
    const z = -LEG.thigh * Math.sin(hip) - LEG.shin * Math.sin(hip + knee)
    const y = -LEG.thigh * Math.cos(hip) - LEG.shin * Math.cos(hip + knee)
    assert.ok(Math.abs(z - step.z) < 1e-3 && Math.abs(y - (step.y - height)) < 1e-3, 'u=' + u.toFixed(2))
  }
})

test('walks ease in and out and arrive exactly', () => {
  assert.equal(covered(0, 8, 1.2), 0)
  assert.ok(Math.abs(covered(8 / 1.2 + 0.45, 8, 1.2) - 8) < 1e-9)
  let last = 0
  for (let t = 0; t < 8; t += 0.05) { const d = covered(t, 8, 1.2); assert.ok(d >= last && d - last < 0.07); last = d }
})

test('every round loops without a jump and keeps to clear ground', () => {
  for (const round of ROUNDS) {
    const plan = schedule(round.start, round.steps, round.speed)
    let before = moment(plan, 0)
    for (let t = 0.05; t < plan.period * 2.2; t += 0.05) {
      const now = moment(plan, t)
      assert.ok(Math.hypot(now.x - before.x, now.z - before.z) <= round.speed * 0.05 + 1e-6, 'position jumps at ' + t)
      const turn = Math.abs(Math.atan2(Math.sin(now.heading - before.heading), Math.cos(now.heading - before.heading)))
      assert.ok(turn < 0.4, 'heading jumps at ' + t + ' for the round from ' + round.start)
      assert.ok(now.walked >= before.walked - 1e-6)
      if (!round.y) assert.ok(walkable(now.x, now.z), 'walks into something at ' + now.x.toFixed(1) + ', ' + now.z.toFixed(1))
      before = now
    }
  }
})

test('rounds are not in step with one another and include distinct actions', () => {
  assert.ok(new Set(ROUNDS.map((r) => r.offset)).size === ROUNDS.length)
  const acts = new Set(ROUNDS.flatMap((r) => r.steps).filter((s) => 'act' in s).map((s) => s.act))
  for (const act of ['look', 'panel', 'tablet', 'point']) assert.ok(acts.has(act), act)
})
