// Worker movement: feet planted in the world, legs that reach, seamless rounds, clear routes.
import assert from 'node:assert/strict'
import test from 'node:test'
import { covered, hipHeight, LEG, moment, reach, schedule } from '../src/plant/gait.ts'
import { OUTSIDE, ROUNDS } from '../src/plant/rounds.ts'
import { walkable } from '../src/plant/layout.ts'

const DT = 1 / 60
const plans = [...ROUNDS, ...OUTSIDE].map((r) => ({ round: r, plan: schedule(r.start, r.steps, r.speed) }))

/** The point a planted foot turns on: the ball while the heel is up, the heel as it lands. */
function pivot(foot, pitch) {
  const p = pitch > 0 ? LEG.ball : LEG.heel
  const along = p.z * Math.cos(foot.pitch) + p.y * Math.sin(foot.pitch)
  return { along }
}

test('a planted foot does not move until it is lifted again', () => {
  for (const { round, plan } of plans) {
    let last = null
    for (let t = 0; t < plan.period * 1.3; t += DT) {
      const now = moment(plan, t)
      if (last) now.feet.forEach((foot, i) => {
        const before = last.feet[i]
        if (!foot.planted || !before.planted || Math.sign(foot.pitch) * Math.sign(before.pitch) < 0) return
        const turned = foot.pitch || before.pitch
        const [a, b] = [pivot(foot, turned), pivot(before, turned)]
        const heading = now.heading
        const slip = Math.hypot(foot.x + Math.sin(heading) * a.along - before.x - Math.sin(last.heading) * b.along, foot.z + Math.cos(heading) * a.along - before.z - Math.cos(last.heading) * b.along)
        // flat feet are compared at the ankle: turning the body does not turn them
        const held = foot.pitch === 0 && before.pitch === 0 ? Math.hypot(foot.x - before.x, foot.z - before.z) : slip
        assert.ok(held < 0.004, `foot ${i} slides ${(held * 1000).toFixed(1)} mm at ${t.toFixed(2)} s on the round from ${round.start}`)
      })
      last = now
    }
  }
})

test('one foot at least is always down, soles never sink, and swinging feet clear the floor', () => {
  for (const { plan } of plans) {
    let highest = 0
    for (let t = 0; t < plan.period; t += DT) {
      const { feet } = moment(plan, t)
      assert.ok(feet[0].planted || feet[1].planted, 'both feet in the air at ' + t)
      for (const foot of feet) {
        assert.ok(foot.y > LEG.ankle - 0.004, 'sinks to ' + foot.y)
        if (!foot.planted) highest = Math.max(highest, foot.y)
      }
    }
    if (plan.walked) assert.ok(highest > LEG.ankle + 0.03 && highest < 0.32, 'lifts to ' + highest)
  }
})

test('the legs reach both feet without being stretched', () => {
  for (const { plan } of plans) for (let t = 0; t < plan.period; t += DT * 2) {
    const m = moment(plan, t)
    for (const foot of m.feet) {
      const drop = hipHeight(m.walking, m.phase, m.turning) - foot.y
      const away = Math.hypot(foot.x - m.x, foot.z - m.z)
      assert.ok(Math.hypot(Math.max(0, away - LEG.hip), drop) < LEG.thigh + LEG.shin + 0.02, `out of reach at ${t.toFixed(2)}`)
    }
  }
  for (let dz = -0.4; dz <= 0.4; dz += 0.05) for (let dy = -0.88; dy < -0.6; dy += 0.04) {
    if (Math.hypot(dz, dy) > LEG.thigh + LEG.shin - 0.001) continue
    const { hip, knee } = reach(dz, dy)
    assert.ok(knee >= 0, 'knees bend one way only')
    const z = -LEG.thigh * Math.sin(hip) - LEG.shin * Math.sin(hip + knee)
    const y = -LEG.thigh * Math.cos(hip) - LEG.shin * Math.cos(hip + knee)
    assert.ok(Math.abs(z - dz) < 1e-3 && Math.abs(y - dy) < 1e-3)
  }
})

test('walks ease in and out and arrive exactly', () => {
  assert.equal(covered(0, 8, 1.2), 0)
  assert.ok(Math.abs(covered(8 / 1.2 + 0.7, 8, 1.2) - 8) < 1e-9)
  let last = 0
  for (let t = 0; t < 8; t += 0.05) { const d = covered(t, 8, 1.2); assert.ok(d >= last && d - last < 0.07); last = d }
})

test('every round loops without a jump, and indoor ones keep to clear ground', () => {
  for (const { round, plan } of plans) {
    let before = moment(plan, 0)
    for (let t = 0.05; t < plan.period * 2.2; t += 0.05) {
      const now = moment(plan, t)
      assert.ok(Math.hypot(now.x - before.x, now.z - before.z) <= round.speed * 0.05 + 1e-6, 'position jumps at ' + t)
      const turn = Math.abs(Math.atan2(Math.sin(now.heading - before.heading), Math.cos(now.heading - before.heading)))
      assert.ok(turn < 0.2, 'heading jumps at ' + t + ' for the round from ' + round.start)
      now.feet.forEach((f, i) => assert.ok(Math.hypot(f.x - before.feet[i].x, f.z - before.feet[i].z) < 0.28, 'a foot jumps at ' + t))
      assert.ok(now.walked >= before.walked - 1e-6)
      if (round.y === undefined) assert.ok(walkable(now.x, now.z), 'walks into something at ' + now.x.toFixed(1) + ', ' + now.z.toFixed(1))
      before = now
    }
  }
})

test('rounds are not in step with one another and include distinct actions', () => {
  assert.equal(new Set(ROUNDS.map((r) => r.offset)).size, ROUNDS.length)
  const acts = new Set([...ROUNDS, ...OUTSIDE].flatMap((r) => r.steps).filter((s) => 'act' in s).map((s) => s.act))
  for (const act of ['look', 'panel', 'tablet', 'point', 'talk', 'signal']) assert.ok(acts.has(act), act)
  assert.ok(new Set(ROUNDS.map((r) => r.outfit)).size >= 5)
})
