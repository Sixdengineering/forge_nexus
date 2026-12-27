// Slabs, strip and coils: one piece of steel followed from the furnace to the conveyor.
import assert from 'node:assert/strict'
import test from 'node:test'
import { AREA, COILERS, CONVEYOR, CORE, CYCLE, EXIT, FULL, PASSES, SLAB, STAND_SPEED, START, coilAt, gaugeAfter, lineAt, pieceAt, radiusAfter } from '../src/plant/tracking.ts'
import { HALL, STAND_X } from '../src/plant/layout.ts'

const steel = (n, t) => {
  const coil = coilAt(n, t)
  return pieceAt(n, t).reduce((sum, p) => sum + (p.to - p.from) * p.thickness, 0) + (coil ? Math.PI * (coil.r ** 2 - CORE ** 2) : 0)
}

test('no steel appears or is lost between the furnace and the finished coil', () => {
  for (const n of [0, 1]) for (let t = 0; t < 260; t += 0.5) {
    if (!pieceAt(n, t).length && !coilAt(n, t)) continue
    assert.ok(Math.abs(steel(n, t) / AREA - 1) < 0.02, `piece ${n} at ${t} s: ${(steel(n, t) / AREA).toFixed(3)} of a slab`)
  }
})

test('material only gets thinner, and each stand runs faster than the one before', () => {
  let last = SLAB.thickness
  for (const pass of PASSES) { assert.ok(pass.out < last); last = pass.out }
  STAND_X.forEach((_, i) => { assert.ok(gaugeAfter(i) < last); last = gaugeAfter(i) })
  assert.ok(Math.abs(last - EXIT.thickness) < 1e-12)
  // what goes in comes out: speed times thickness is the same at every stand
  for (let i = 0; i < 5; i++) assert.ok(Math.abs(STAND_SPEED[i] * gaugeAfter(i) - EXIT.speed * EXIT.thickness) < 1e-9)
  assert.ok(STAND_SPEED.every((v, i) => !i || v > STAND_SPEED[i - 1]))
})

test('pieces never overlap one another and never jump', () => {
  const dt = 0.1
  const ends = new Map()
  for (let t = 0; t < CYCLE * 3; t += dt) {
    const pieces = lineAt(t).pieces.sort((a, b) => a.from - b.from)
    for (let i = 1; i < pieces.length; i++) assert.ok(pieces[i].from - pieces[i - 1].to > (pieces[i].n === pieces[i - 1].n ? -1e-6 : 0.3), `overlap at ${t.toFixed(1)}`)
    const seen = new Map()
    for (const p of pieces) { const e = seen.get(p.n) ?? [Infinity, -Infinity]; seen.set(p.n, [Math.min(e[0], p.from), Math.max(e[1], p.to)]) }
    for (const [n, e] of seen) {
      const before = ends.get(n)
      if (before) for (const k of [0, 1]) assert.ok(Math.abs(e[k] - before[k]) <= EXIT.speed * dt + 0.06, `piece ${n} jumps ${(e[k] - before[k]).toFixed(2)} m at ${t.toFixed(1)}`)
      ends.set(n, e)
    }
  }
})

test('coils grow to a fixed size on alternate coilers, then leave without a jump', () => {
  assert.ok(Math.abs(radiusAfter(1e6) - radiusAfter(1e6)) < 1e-9 && FULL > CORE && FULL < 1.2)
  for (const n of [0, 1]) {
    let before = null
    let wound = 0
    for (let t = 0; t < 600; t += 0.1) {
      const c = coilAt(n, t)
      if (!c) { if (before) break; continue }
      assert.ok(c.r <= FULL + 1e-9)
      if (before) {
        assert.ok(c.r >= before.r - 1e-12 && c.angle >= before.angle)
        assert.ok(Math.hypot(c.x - before.x, c.y - before.y, c.z - before.z) < 0.12, `coil ${n} jumps at ${t.toFixed(1)}`)
      } else assert.equal(c.x, COILERS[n])
      if (!c.winding) wound = c.r
      before = c
    }
    assert.ok(Math.abs(wound - FULL) < 1e-6)
    assert.ok(before.x > HALL.to && before.x <= CONVEYOR.end, 'it goes out through the wall before it is taken away')
  }
})

test('the line is busy from the first moment and works in a steady rhythm', () => {
  const now = lineAt(0)
  assert.ok(now.pieces.length > 5 && now.coils.length > 1 && now.bite.some(Boolean))
  // everything but the names repeats every second piece, since the coilers alternate
  const shape = (l) => JSON.stringify([l.pieces.map((p) => [p.from, p.to, p.thickness, p.v].map((v) => +v.toFixed(6))).sort(), l.rough, l.bite])
  for (const t of [3, 41, 77]) assert.equal(shape(lineAt(t + START)), shape(lineAt(t + START + 2 * CYCLE)))
})

test('the rougher runs back for its second pass and closes its gap each time', () => {
  const passes = new Map()
  for (let t = 0; t < CYCLE; t += 0.1) { const { rough } = lineAt(t); if (rough.pass) passes.set(rough.pass, rough) }
  assert.deepEqual([1, 2, 3].map((p) => Math.sign(passes.get(p).speed)), [1, -1, 1])
  assert.ok(passes.get(1).gap > passes.get(2).gap && passes.get(2).gap > passes.get(3).gap)
})
