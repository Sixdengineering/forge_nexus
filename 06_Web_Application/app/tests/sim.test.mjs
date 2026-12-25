// Simulation logic tests. Run: npm.cmd test   (Node strips the TypeScript types; no test library.)
import assert from 'node:assert/strict'
import { stripTint } from '../src/mill/heatTint.ts'
import { chockWidth, edgerFootWidth, edgerRadius, edgerX, feedSpans, tableLegs, tableRadius, tableRollers } from '../src/mill/rollMarks.ts'
import { coilY, radius, rotors, windingRate, wrap } from '../src/mill/coiling.ts'
import { coolingProgress, coolingLevel, headers, outlets, nozzleY, runoutStart, stripTop, table } from '../src/mill/cooling.ts'
import { door, firing, hearthStart, skidTop } from '../src/mill/reheating.ts'
import { PASS_LINE } from '../src/mill/assets.ts'
import { jets, pinchRadius, pinchX, slabTop, sprayLevel, tipY } from '../src/mill/descaling.ts'
import { test } from 'node:test'
import { bite, layout, rolls, roughRolls, ROUGH_X } from '../src/mill/rollMarks.ts'
import { BEARING_LIMITS, EQUIPMENT_IDS, SCENARIOS, SIM, STAND_IDS } from '../src/sim/config.ts'
import { healthFor, snapshot, worstHealth } from '../src/sim/engine.ts'
import { createSimStore } from '../src/sim/store.ts'

const reading = (snap, id, key) => snap.equipment[id].readings.find((r) => r.key === key)
const read = (snap, id, key) => reading(snap, id, key).value
/** Equipment whose health or operating state departs from normal production. */
const unhealthy = (snap) => EQUIPMENT_IDS.filter((id) => snap.equipment[id].health !== 'normal')
const leaves = EQUIPMENT_IDS.filter((id) => id !== 'HSM-FM-01')
const state = (snap, id) => `${snap.equipment[id].health}/${snap.equipment[id].operating}`
const SCENARIO_IDS = Object.keys(SCENARIOS)

test('same seed, scenario and tick give identical snapshots', () => {
  for (const scenario of SCENARIO_IDS)
    for (const tick of [-5, 0, 2, 3, 17, 300]) assert.deepEqual(snapshot(scenario, tick, SIM.seed), snapshot(scenario, tick, SIM.seed))
})

test('a different seed gives different readings', () => {
  assert.notDeepEqual(snapshot('normal', 10, 1).equipment, snapshot('normal', 10, 2).equipment)
})

test('normal production: everything healthy and running for ten simulated minutes', () => {
  for (let tick = 0; tick <= 600; tick++) {
    const snap = snapshot('normal', tick, SIM.seed)
    assert.deepEqual(snap.alerts, [])
    assert.deepEqual(snap.line, { health: 'normal', operating: 'running' })
    for (const id of EQUIPMENT_IDS) assert.equal(state(snap, id), 'normal/running', `${id} at ${tick}`)
  }
})

test('F4 warning rises across 90 °C towards 94 °C; only F4 originates it', () => {
  let previous = 0
  let crossedAt = null
  for (let tick = 5; tick <= 120; tick++) {
    const snap = snapshot('f4Bearing', tick, SIM.seed)
    const temp = read(snap, 'HSM-FM-F4', 'bearingTemp')
    const { health } = snap.equipment['HSM-FM-F4']
    assert.equal(health, temp >= BEARING_LIMITS.warnAt ? 'warning' : 'normal')
    assert.deepEqual(snap.alerts.map((a) => a.equipmentId), health === 'warning' ? ['HSM-FM-F4'] : [])
    if (health === 'warning') crossedAt ??= tick
    if (crossedAt !== null) assert.equal(health, 'warning', `warning flickered at tick ${tick}`)
    if (tick <= 34) assert.ok(temp >= previous, `temperature fell during the ramp at tick ${tick}`)
    previous = temp
  }
  assert.ok(crossedAt > 10 && crossedAt < 34, `crossed at ${crossedAt}`)
  assert.ok(Math.abs(previous - 94) <= 0.3, `settled at ${previous}`)
})

test('a child warning propagates to the finishing mill and the line, not to healthy stands', () => {
  const snap = snapshot('f4Bearing', 60, SIM.seed)
  assert.equal(state(snap, 'HSM-FM-F4'), 'warning/running')
  assert.equal(state(snap, 'HSM-FM-01'), 'warning/running')
  assert.deepEqual(snap.line, { health: 'warning', operating: 'running' })
  assert.deepEqual(unhealthy(snap).sort(), ['HSM-FM-01', 'HSM-FM-F4'])
  // Before the threshold is crossed, parents are still normal.
  const before = snapshot('f4Bearing', 5, SIM.seed)
  assert.equal(before.equipment['HSM-FM-01'].health, 'normal')
  assert.equal(before.line.health, 'normal')
})

test('section health is the worst of its stands', () => {
  assert.equal(worstHealth(['normal', 'normal']), 'normal')
  assert.equal(worstHealth(['normal', 'warning', 'critical']), 'critical')
  assert.equal(worstHealth(['unavailable', 'warning']), 'warning', 'a warning is not hidden by a missing sibling')
  assert.equal(worstHealth(['normal', 'unavailable']), 'unavailable')
})

test('parent summaries never add alert records or change the count', () => {
  for (const scenario of SCENARIO_IDS)
    for (const tick of [0, 3, 20, 60, 200]) {
      const { alerts } = snapshot(scenario, tick, SIM.seed)
      assert.ok(alerts.length <= 1, `${scenario} ${tick}: ${alerts.length} records`)
      assert.ok(!alerts.some((a) => a.equipmentId === 'HSM-FM-01'))
      assert.equal(new Set(alerts.map((a) => a.equipmentId)).size, alerts.length)
    }
})

test('F3 offline: F3 offline and unavailable, healthy stands on standby, section and line stopped', () => {
  assert.equal(state(snapshot('offline', 2, SIM.seed), 'HSM-FM-F3'), 'normal/running')
  const snap = snapshot('offline', 20, SIM.seed)
  assert.equal(state(snap, 'HSM-FM-F3'), 'unavailable/offline')
  assert.ok(snap.equipment['HSM-FM-F3'].readings.every((r) => r.value === null && r.note === 'No data'))
  for (const id of STAND_IDS.filter((id) => id !== 'HSM-FM-F3')) assert.equal(state(snap, id), 'normal/standby', id)
  for (const id of leaves.filter((id) => !id.startsWith('HSM-FM-'))) assert.equal(state(snap, id), 'normal/standby', id)
  assert.equal(snap.equipment['HSM-FM-01'].operating, 'stopped')
  assert.equal(snap.line.operating, 'stopped')
  assert.equal(snap.lineRunning, false)
  assert.deepEqual(snap.alerts.map((a) => `${a.equipmentId}:${a.kind}`), ['HSM-FM-F3:offline'])
  assert.equal(read(snap, 'HSM-FM-01', 'standsOnline'), 4)
})

test('missing strip temperatures are null with a reason, never zero', () => {
  const snap = snapshot('offline', 20, SIM.seed)
  for (const [id, key] of [['HSM-COL-01', 'entryTemp'], ['HSM-COL-01', 'exitTemp'], ['HSM-COIL-01', 'coilingTemp']]) {
    assert.equal(read(snap, id, key), null, `${id} ${key}`)
    assert.equal(reading(snap, id, key).note, 'No strip measurement')
    assert.equal(typeof read(snapshot('normal', 20, SIM.seed), id, key), 'number')
    assert.equal(typeof read(snapshot('offline', 2, SIM.seed), id, key), 'number', 'still measured before the stop')
  }
  for (const scenario of SCENARIO_IDS)
    for (let tick = 0; tick <= 120; tick++)
      for (const equipment of Object.values(snapshot(scenario, tick, SIM.seed).equipment))
        for (const r of equipment.readings.filter((r) => r.unit === '°C')) assert.notEqual(r.value, 0, `${r.key} read 0 °C`)
  // Quantities that really are zero when stopped stay zero.
  assert.equal(read(snap, 'HSM-COIL-01', 'mandrelSpeed'), 0)
  assert.equal(read(snap, 'HSM-FM-F2', 'rollSpeed'), 0)
})

// Surface velocity of a roll at a given point, from its angular velocity about +z.
const velocity = (mark, y, x, centreY) => [-mark.speed * (y - centreY), mark.speed * (x - mark.x)]

test('contacting rolls counter-rotate and move the strip towards +x', () => {
  const marks = layout()
  const stands = new Set(marks.filter((m) => m.kind === 'workUpper').map((m) => m.x))
  assert.equal(stands.size, 6, 'roughing stand and F1–F5')
  for (const x of stands) {
    const [backupLower, workLower, workUpper, backupUpper] = ['backupLower', 'workLower', 'workUpper', 'backupUpper'].map((kind) =>
      marks.find((m) => m.kind === kind && m.x === x),
    )
    assert.ok(workUpper.speed > 0, 'upper work roll anticlockwise')
    assert.ok(workLower.speed < 0, 'lower work roll clockwise')
    assert.ok(backupUpper.speed < 0 && backupLower.speed > 0, 'backups oppose their work rolls')
    // Underside of the upper roll and top of the lower roll both travel forwards.
    assert.ok(velocity(workUpper, workUpper.y - workUpper.radius, x, workUpper.y)[0] > 0)
    assert.ok(velocity(workLower, workLower.y + workLower.radius, x, workLower.y)[0] > 0)
    // No slip: every roll in the stand has the same rim speed.
    const rim = [backupLower, workLower, workUpper, backupUpper].map((m) => Math.abs(m.speed) * m.radius)
    for (const value of rim) assert.ok(Math.abs(value - rim[0]) < 1e-9)
  }
  assert.equal(rolls.length, 4)
})

test('table rollers and coil turn the way the strip travels', () => {
  const marks = layout()
  for (const m of marks.filter((m) => m.kind === 'table')) assert.ok(velocity(m, m.y + m.radius, m.x, m.y)[0] > 0)
  const coil = marks.find((m) => m.kind === 'coil')
  assert.ok(velocity(coil, coil.y + coil.radius, coil.x, coil.y)[0] > 0, 'strip wraps over the top')
})

test('alert texts name the affected stand', () => {
  assert.equal(snapshot('f4Bearing', 60, SIM.seed).alerts[0].short, 'F4 bearing temperature warning')
  assert.equal(snapshot('offline', 20, SIM.seed).alerts[0].short, 'F3 offline · line stopped')
  assert.match(snapshot('f4Bearing', 60, SIM.seed).alerts[0].message, /^F4 .*90 °C demo limit/)
})

test('section figures agree with the stands', () => {
  const snap = snapshot('f4Bearing', 60, SIM.seed)
  assert.equal(read(snap, 'HSM-FM-01', 'maxBearing'), Math.max(...STAND_IDS.map((id) => read(snap, id, 'bearingTemp'))))
  assert.equal(read(snap, 'HSM-FM-01', 'exitSpeed'), read(snap, 'HSM-FM-F5', 'rollSpeed'))
})

test('threshold levels', () => {
  assert.equal(healthFor(89.9, BEARING_LIMITS), 'normal')
  assert.equal(healthFor(90, BEARING_LIMITS), 'warning')
  assert.equal(healthFor(100, BEARING_LIMITS), 'critical')
})

test('history stays at 60 seconds and matches the engine', () => {
  const store = createSimStore()
  assert.equal(store.getState().history.length, SIM.historySeconds)
  store.advance(500)
  const { history, tick } = store.getState()
  assert.equal(history.length, SIM.historySeconds)
  assert.deepEqual(history.map((s) => s.tick), Array.from({ length: 60 }, (_, i) => tick - 59 + i))
  assert.deepEqual(history.at(-1), snapshot('normal', 500, SIM.seed))
})

test('pause freezes time and resume continues', () => {
  const store = createSimStore()
  store.advance(7)
  store.pause()
  const frozen = store.getState().current
  store.advance(30)
  assert.equal(store.getState().tick, 7)
  assert.equal(store.getState().current, frozen)
  store.resume()
  store.advance(1)
  assert.equal(store.getState().tick, 8)
})

test('replay reproduces every scenario; reset restores the initial state', () => {
  for (const scenario of SCENARIO_IDS) {
    const store = createSimStore()
    const initial = store.getState()
    store.selectScenario(scenario)
    store.advance(45)
    const first = store.getState().history
    store.pause()
    store.replay()
    assert.equal(store.getState().scenario, scenario)
    assert.equal(store.getState().tick, 0)
    assert.equal(store.getState().paused, false)
    store.advance(45)
    assert.deepEqual(store.getState().history, first, scenario)
    store.reset()
    assert.deepEqual(store.getState(), initial)
  }
})

test('subscribers are told of changes and can leave', () => {
  const store = createSimStore()
  let calls = 0
  const leave = store.subscribe(() => calls++)
  store.advance(1)
  leave()
  store.advance(1)
  assert.equal(calls, 1)
})

test('R1: backup rolls touch, work rolls leave a 70 mm exit and the incoming taper clears both', () => {
  const [a, b, c, d] = roughRolls
  const gap = (lo, hi) => hi.y - lo.y - lo.radius - hi.radius
  assert.ok(Math.abs(gap(a, b)) < 1e-9 && Math.abs(gap(c, d)) < 1e-9)
  assert.ok(a.y > a.radius && Math.abs(gap(b, c) - 0.07) < 1e-9)
  for (let i = 1; i < bite.length; i++) {
    for (let step = 0; step <= 100; step++) {
      const [x, low, high] = bite[i].map((v, k) => v + (bite[i - 1][k] - v) * step / 100)
      assert.ok(Math.hypot(x, PASS_LINE + low - b.y) >= b.radius - 1e-9)
      assert.ok(Math.hypot(x, c.y - PASS_LINE - high) >= c.radius - 1e-9)
    }
  }
  assert.ok(layout().filter((m) => m.kind === 'table').every((m) => Math.abs(m.x - ROUGH_X) > 1.04))
})

test('DSC-01: two rows of six jets reach the slab clear of the pinch rolls', () => {
  assert.equal(jets.length, 12)
  assert.equal(new Set(jets.map(({ x, z }) => [x, z].join())).size, 12)
  assert.ok(tipY > slabTop)
  for (const { x, hitX, z } of jets) {
    assert.ok(Math.abs(z) < 0.75)
    for (const roll of pinchX) {
      assert.ok(Math.min(Math.abs(roll - x), Math.abs(roll - hitX)) > pinchRadius + 0.075)
    }
  }
})

test('DSC-01: spray tracks both readings and cuts out on stop or missing water', () => {
  const s = snapshot('normal', 5, SIM.seed)
  const d = s.equipment['HSM-DSC-01']
  const initial = sprayLevel(s)
  assert.ok(initial > 0 && initial <= 1.2)
  for (const key of ['waterFlow', 'waterPressure']) {
    const metric = d.readings.find((r) => r.key === key)
    const v = metric.value
    metric.value = v / 2
    assert.ok(sprayLevel(s) > 0 && sprayLevel(s) < initial)
    for (const unavailable of [0, null]) {
      metric.value = unavailable
      assert.equal(sprayLevel(s), 0)
    }
    metric.value = v
  }
  assert.equal(sprayLevel(snapshot('offline', 20, SIM.seed)), 0)
  assert.ok(sprayLevel(snapshot('f4Bearing', 45, SIM.seed)) > 0)
})

test('FUR-01: the slab sits on the skids and clears the discharge opening', () => {
  assert.equal(skidTop, PASS_LINE - .07)
  assert.ok(door.bottom < skidTop && door.top > slabTop && door.halfWidth > .75)
  assert.ok(hearthStart < -19 && hearthStart >= -22.42)
})

test('FUR-01: temperature and valve drive firing, never a stopped line', () => {
  const s = snapshot('normal', 5, SIM.seed)
  const furnace = s.equipment['HSM-FUR-01']
  const normal = firing(s)
  assert.ok(normal > 0 && normal <= 1)
  for (const key of ['zoneTemp', 'fuelValve']) {
    const r = furnace.readings.find(v => v.key === key)
    const old = r.value
    r.value = old / 2
    assert.ok(firing(s) > 0 && firing(s) < normal)
    r.value = null
    assert.equal(firing(s), 0)
    r.value = old
  }
  assert.equal(firing(snapshot('offline', 20, SIM.seed)), 0)
  furnace.operating = 'stopped'
  assert.equal(firing(s), 0)
})

test('COL-01: six banks of nine separate streams land within the strip', () => {
  assert.equal(headers.length, 6)
  assert.equal(new Set(outlets.map(o => [o.x, o.z].join())).size, 54)
  assert.ok(nozzleY > stripTop)
  for (const x of headers) {
    assert.equal(outlets.filter(o => o.x === x).length, 9)
    assert.ok(Math.abs(x) + 0.24 < table.length / 2)
  }
  for (const { z } of outlets) assert.ok(Math.abs(z) + 0.036 < 0.75)
})

test('COL-01: run-out roller tops meet the underside of the reduced strip', () => {
  const marks = layout().filter(m => m.kind === 'table' && m.x >= runoutStart)
  assert.ok(marks.length >= 18)
  for (const m of marks) assert.ok(Math.abs(m.y + m.radius - (PASS_LINE - 0.035)) < 1e-9)
})

test('COL-01: water requires running equipment, flow and valve opening', () => {
  const s = snapshot('normal', 5, SIM.seed)
  const col = s.equipment['HSM-COL-01']
  const initial = coolingLevel(s)
  assert.ok(initial > 0 && initial <= 1.2)
  for (const key of ['coolingFlow', 'valvesOpen']) {
    const metric = col.readings.find(r => r.key === key)
    const v = metric.value
    metric.value = v / 2
    assert.ok(coolingLevel(s) > 0 && coolingLevel(s) < initial)
    for (const value of [0, -1, null]) {
      metric.value = value
      assert.equal(coolingLevel(s), 0)
    }
    metric.value = v
  }
  assert.equal(coolingLevel(snapshot('offline', 20, SIM.seed)), 0)
  col.operating = 'stopped'
  assert.equal(coolingLevel(s), 0)
})

test('COL-01: the heat tint changes only between the first and last headers', () => {
  assert.equal(coolingProgress(runoutStart), 0)
  assert.equal(coolingProgress(table.x), 0.5)
  assert.equal(coolingProgress(table.x + table.length / 2), 1)
})

test('DC-01: entry pinch gap and coil crown meet the finished strip', () => {
  const [, lower, upper] = rotors
  const bottom = PASS_LINE - 0.035
  assert.ok(Math.abs(lower.y + lower.r - bottom) < 1e-9)
  assert.ok(Math.abs(upper.y - upper.r - PASS_LINE - 0.035) < 1e-9)
  assert.ok(Math.abs(coilY + radius - bottom) < 1e-9)
  assert.equal(wrap[0].x, 0)
  assert.equal(wrap.at(-1).x, 1)
  for (const p of wrap) assert.ok(Math.abs(Math.hypot(p.x, p.y) - 1) < 1e-9)
})

test('DC-01: wrapper rolls touch the coil and clear its incoming outer layer', () => {
  for (const roller of rotors.slice(3)) {
    const { x, y, r } = roller
    assert.ok(Math.abs(Math.hypot(x, y - coilY) - radius - r) < 1e-9)
    assert.ok(y - r > 0.09 && y + r < PASS_LINE - 0.035)
    for (const p of wrap) {
      const outer = radius + 0.07
      assert.ok(Math.hypot(x - p.x * outer, y - coilY - p.y * outer) > r)
    }
  }
})

test('DC-01: all six shafts share rim speed and respond to mandrel telemetry', () => {
  const s = snapshot('normal', 5, SIM.seed)
  const rate = windingRate(s)
  assert.ok(rate < 0)
  assert.deepEqual(rotors.map(m => Math.sign(rate * m.ratio)), [-1,-1,1,1,1,1])
  for (const m of rotors) assert.ok(Math.abs(Math.abs(m.ratio) * m.r - radius) < 1e-9)
  const speed = s.equipment['HSM-COIL-01'].readings.find(r => r.key === 'mandrelSpeed')
  speed.value /= 2
  assert.equal(windingRate(s), rate / 2)
  for (const v of [null, 0, -1]) {
    speed.value = v
    assert.equal(windingRate(s), 0)
  }
  assert.equal(windingRate(snapshot('offline', 20, SIM.seed)), 0)
})

test('R1: rollers and their marks clear the vertical rolls and both chocks', () => {
  const marks = layout().filter(m => m.kind === 'table')
  assert.deepEqual(marks.map(({ x, y }) => ({ x, y })), tableRollers)
  assert.equal(marks.length, 57)
  for (const [i, m] of marks.entries()) {
    const gap = Math.abs(m.x - edgerX) - m.radius
    assert.ok(gap > Math.max(edgerRadius, chockWidth / 2))
    if (i) assert.ok(m.x - marks[i - 1].x > 2 * tableRadius)
  }
  assert.equal(1 - edgerRadius, 0.75)
})

test('R1: each interrupted beam is supported and the footing clears the table legs', () => {
  for (const x of tableLegs) assert.ok(Math.abs(x - edgerX) > edgerFootWidth / 2 + 0.08)
  for (const [start, end] of feedSpans) {
    assert.ok(start < end && (end < edgerX - chockWidth / 2 || start > edgerX + chockWidth / 2))
    assert.ok(tableLegs.some(x => x - 0.08 >= start && x + 0.08 <= end))
  }
  for (const { x } of tableRollers.filter(r => r.x < ROUGH_X)) {
    assert.ok(feedSpans.some(([a, b]) => x >= a && x <= b))
  }
})

test('DC-01: visible wrap meets the drum without a raised end face', () => {
  assert.equal(wrap[0].relief, 1)
  assert.equal(wrap.at(-1).relief, 0)
  for (const [i, arc] of wrap.entries()) {
    assert.ok(arc.relief >= 0 && arc.relief <= 1)
    if (i) assert.ok(arc.relief <= wrap[i - 1].relief)
  }
})

test('M3I: the thermal tint retains the bank entry and exit colours', () => {
  const start = stripTint(table.x + headers[0])
  const end = stripTint(table.x + headers.at(-1))
  const close = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-9)
  assert.ok(close(start, [1, 1, 1]))
  assert.ok(close(end, [0.42, 0.065, 0.12]))
  assert.ok(close(end, stripTint(19.6, wrap[0].relief)))
})

test('M3I: coil seam blends continuously toward dark steel', () => {
  const red = wrap.map(({ relief }) => stripTint(19.6, relief)[0])
  assert.ok(red.at(-1) < red[0] * 0.15)
  for (let i = 1; i < red.length; i++) {
    assert.ok(red[i] <= red[i - 1] && red[i - 1] - red[i] < 0.11)
  }
})
