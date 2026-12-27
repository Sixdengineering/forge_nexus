// The overhead cranes: limits, smooth moves, and loads that are always somewhere.
import assert from 'node:assert/strict'
import test from 'node:test'
import { craneAt, HIGH, JOBS, RATES, round, TROLLEY } from '../src/plant/lifting.ts'
import { HALL } from '../src/plant/layout.ts'
import { ROUNDS } from '../src/plant/rounds.ts'

const dt = 0.05
const walk = (job, each) => {
  const plan = round(job)
  for (let t = 0; t < plan.length * 1.1; t += dt) each(craneAt(job, plan, t), craneAt(job, plan, t - dt), craneAt(job, plan, t - 2 * dt), t)
}

test('every crane stays within its own stretch of runway and clear of its neighbours', () => {
  const byX = [...JOBS].sort((a, b) => a.range[0] - b.range[0])
  for (let i = 1; i < byX.length; i++) assert.ok(byX[i].range[0] - byX[i - 1].range[1] > 9, `${byX[i].id} can reach ${byX[i - 1].id}`)
  for (const job of JOBS) walk(job, (p) => {
    assert.ok(p.x >= job.range[0] && p.x <= job.range[1] && p.x - 4 > HALL.from && p.x + 4 < HALL.to)
    assert.ok(p.z >= TROLLEY.from && p.z <= TROLLEY.to && p.y <= HIGH + 1e-9 && p.y > 2)
  })
})

test('travel, traverse and hoist speed up and brake within their limits', () => {
  for (const job of JOBS) walk(job, (a, b, c, t) => {
    for (const [axis, { v, a: most }] of [['x', RATES.travel], ['z', RATES.traverse], ['y', RATES.hoist]]) {
      const now = (a[axis] - b[axis]) / dt
      const before = (b[axis] - c[axis]) / dt
      assert.ok(Math.abs(now) <= v + 1e-6, `${job.id} ${axis} at ${now.toFixed(2)} m/s`)
      assert.ok(Math.abs(now - before) / dt <= most * 1.05 + 1e-6, `${job.id} ${axis} lurches at ${t.toFixed(1)}`)
    }
  })
})

test('a load is on the hook or standing where it was put, and never jumps between the two', () => {
  for (const job of JOBS.filter((j) => j.load)) {
    const load = (p) => (p.carrying ? p : p.at)
    walk(job, (a, b) => assert.ok(Math.hypot(load(a).x - load(b).x, load(a).y - load(b).y, load(a).z - load(b).z) < 0.1, job.id))
  }
})

test('nobody walks or stands under a load', () => {
  for (const job of JOBS.filter((j) => j.load)) {
    const [a, b] = job.spots
    for (const r of ROUNDS.filter((r) => !r.y)) for (const s of [{ to: r.start }, ...r.steps]) {
      if (!('to' in s)) continue
      const t = Math.min(1, Math.max(0, ((s.to[0] - a.x) * (b.x - a.x) + (s.to[1] - a.z) * (b.z - a.z)) / ((b.x - a.x) ** 2 + (b.z - a.z) ** 2)))
      assert.ok(Math.hypot(s.to[0] - a.x - t * (b.x - a.x), s.to[1] - a.z - t * (b.z - a.z)) > 3, `${job.id} passes over ${s.to}`)
    }
  }
})
