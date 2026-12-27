// M1C browser QA: stands, scenarios, clock controls, telemetry consistency and the phone sheet.
// Needs the dev server at http://127.0.0.1:5173.  Usage: npm.cmd run qa:twin -- <outputDir>
import { spawn } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const BASE = 'http://127.0.0.1:5173/'
const out = resolve(process.argv[2] ?? 'smoke-output')
const shots = join(out, 'screenshots')
const STANDS = [1, 2, 3, 4, 5].map((n) => `HSM-FM-F${n}`)
const KEYS = 'bearingTemp,motorLoad,rollSpeed,vibration,rollForce'

const profile = await mkdtemp(join(tmpdir(), 'forge-twin-'))
const child = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', [
  '--headless=new', '--remote-debugging-port=0', '--remote-debugging-address=127.0.0.1', `--user-data-dir=${profile}`,
  '--no-first-run', '--disable-extensions', '--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist',
  '--force_high_performance_gpu', 'about:blank',
])
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let failures = 0
const log = []
const say = (line) => (log.push(line), console.log(line))
const check = (ok, label) => {
  if (!ok) failures++
  say(`${ok ? 'PASS' : 'FAIL'}  ${label}`)
}

let ws
for (let i = 0; i < 100 && !ws; i++) {
  try {
    const [port] = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')
    const page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page')
    if (page) ws = new WebSocket(page.webSocketDebuggerUrl)
  } catch {}
  if (!ws) await sleep(100)
}
await new Promise((r) => ws.addEventListener('open', r, { once: true }))
let id = 0
const pending = new Map()
const problems = []
ws.addEventListener('message', ({ data }) => {
  const msg = JSON.parse(data)
  if (msg.id) return pending.get(msg.id)?.(msg)
  const p = msg.params
  if (msg.method === 'Runtime.consoleAPICalled' && ['error', 'warning', 'assert'].includes(p.type))
    problems.push(`console.${p.type}: ${p.args.map((a) => a.value ?? a.description).join(' ')}`)
  if (msg.method === 'Runtime.exceptionThrown') problems.push(`exception: ${p.exceptionDetails.exception?.description ?? p.exceptionDetails.text}`)
  if (msg.method === 'Log.entryAdded' && ['error', 'warning'].includes(p.entry.level)) problems.push(`log.${p.entry.level}: ${p.entry.text}`)
  if (msg.method === 'Network.responseReceived' && p.response.status >= 400) problems.push(`HTTP ${p.response.status}: ${p.response.url}`)
  if (msg.method === 'Network.requestWillBeSent' && !/^(http:\/\/127\.0\.0\.1:5173\/|data:|blob:)/.test(p.request.url))
    problems.push(`external request: ${p.request.url}`)
})
const send = (method, params = {}) =>
  new Promise((res, rej) => {
    const n = ++id
    pending.set(n, (m) => (m.error ? rej(new Error(`${method}: ${m.error.message}`)) : res(m.result)))
    ws.send(JSON.stringify({ id: n, method, params }))
  })
const js = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
  if (r.exceptionDetails) throw new Error(`${expression}: ${r.exceptionDetails.exception?.description}`)
  return r.result.value
}
async function until(expression, ms = 15000) {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(50)) if (await js(expression)) return true
  return false
}
async function load(wait = true) {
  await send('Page.navigate', { url: 'about:blank' })
  await send('Page.navigate', { url: BASE + '#/line' })
  await until(`!!document.querySelector('h1') && !!window.__sim`)
  if (wait) {
    await until(`document.querySelector('.stage')?.dataset.ready === 'true'`)
    await sleep(900)
  }
}
const viewport = (width, height, mobile) =>
  send('Emulation.setDeviceMetricsOverride', { width, height, mobile, deviceScaleFactor: mobile ? 2 : 1 })
const screenshot = async (name) =>
  writeFile(join(shots, name), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'))
const rect = (selector) =>
  js(`(() => { const r = document.querySelector('${selector}').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, bottom: r.bottom, top: r.top } })()`)
async function clickAt(x, y) {
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased'])
    await send('Input.dispatchMouseEvent', { type, x, y, ...(type === 'mouseMoved' ? {} : { button: 'left', clickCount: 1 }) })
}
async function click(selector) {
  await js(`document.querySelector('${selector}').scrollIntoView({ block: 'nearest' })`)
  const r = await rect(selector)
  await clickAt(r.x + r.w / 2, r.y + r.h / 2)
  await sleep(150)
}
const scenario = async (value) => {
  await js(`(() => { const s = document.querySelector('.sim select'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, '${value}'); s.dispatchEvent(new Event('change', { bubbles: true })) })()`)
  await sleep(150)
}
const advance = async (n) => {
  await js(`window.__sim.advance(${n})`)
  await sleep(400)
}
const text = (selector) => js(`document.querySelector('${selector}')?.textContent ?? ''`)
const sim = () => js(`(() => { const s = window.__sim.getState(); return { tick: s.tick, paused: s.paused, scenario: s.scenario, history: s.history.length, alerts: s.current.alerts.map((a) => a.equipmentId + ':' + a.kind), running: s.current.lineRunning } })()`)
const shownReadings = () => js(`[...document.querySelectorAll('.readings > div')].map((d) => [d.dataset.metric, d.querySelector('dd').textContent.trim()])`)
/** Compare the panel with the store in one evaluation, so a clock tick cannot fall between them. */
const panelMatches = (equipmentId) =>
  js(`(() => { const s = window.__sim.getState().current.equipment['${equipmentId}']
    return s.readings.every((r) => { const dd = document.querySelector('.readings [data-metric="' + r.key + '"] dd')?.textContent.trim()
      return dd === (r.value === null ? r.note : r.value.toFixed(r.digits) + ' ' + r.unit) }) })()`)
const chip = (kind) => text(`.panel__head [data-chip="${kind}"]`)
const chips = async () => (await chip('health')).replace('Health ', '').slice(2) + '/' + (await chip('state')).replace('State ', '').slice(2)
const pinText = (equipmentId) => text(`.pin__box[data-asset="${equipmentId}"]`)
const alertPins = () => js(`[...document.querySelectorAll('.pin[data-alert]')].map((p) => p.querySelector('.pin__box').dataset.asset + ':' + p.dataset.alert)`)
const labelState = () =>
  js(`(() => { const s = document.querySelector('.stage').getBoundingClientRect()
    const boxes = [...document.querySelectorAll('.pin')].filter((p) => getComputedStyle(p).visibility === 'visible').map((p) => p.querySelector('.pin__box').getBoundingClientRect())
    return { visible: boxes.length, overlaps: boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top)).length,
      clipped: boxes.filter((b) => b.left < s.left || b.right > s.right || b.top < s.top || b.bottom > s.bottom).length } })()`)
const toStand = async (standId) => {
  await click('.selector [data-asset="HSM-FM-01"]')
  await click(`.standlist [data-asset="${standId}"]`)
  await sleep(1600)
}

try {
  await mkdir(shots, { recursive: true })
  for (const domain of ['Page', 'Runtime', 'Log', 'Network']) await send(`${domain}.enable`)
  say((await send('Browser.getVersion')).product)

  await viewport(1920, 1080, false)
  await load()
  check((await sim()).scenario === 'normal' && (await chips()) === 'Normal/Running', 'starts in normal production: Health Normal, State Running')
  check((await text('.panel__clear')) === 'No active warnings' && (await alertPins()).length === 0, 'no warnings or health labels at start')
  check((await text('.badge')) === 'Simulated Data' && (await text('.panel__sim')) === 'Simulated data', 'simulated-data identification in header and panel')
  await screenshot('normal-overview.png')

  const t0 = await sim()
  const m0 = await js('window.__motion()')
  await sleep(2600)
  check((await sim()).tick >= t0.tick + 2 && (await sim()).tick <= t0.tick + 4, 'one clock, about one tick per second')
  check((await js('window.__motion()')) > m0 + 1, 'rollers turn during production')
  const renders = await js('window.__mill.sceneRenders()')
  const calls = await js('window.__mill.info().calls')
  await advance(10)
  check((await js('window.__mill.sceneRenders()')) === renders, `telemetry ticks do not re-render the 3D scene (renders stay ${renders})`)
  say(`      draw calls, normal overview: ${calls}`)

  const spin = async () => {
    // two frames apart: the last rollers turn more than half way round in a tenth of a second
    const [a, b] = await js('new Promise((done) => requestAnimationFrame(() => { const a = window.__marks(); requestAnimationFrame(() => requestAnimationFrame(() => done([a, window.__marks()]))) }))')
    return a.map((m, i) => ({ ...m, speed: b[i].speed, turn: Math.sign(Math.atan2(Math.sin(b[i].angle - m.angle), Math.cos(b[i].angle - m.angle))) }))
  }
  const descaler = () => js('window.__descaler()')
  const furnace = () => js('window.__furnace()')
  const hot = await furnace()
  const cooling = () => js('window.__cooling()')
  const wet = await cooling()
  const shafts = () => js('window.__coil()')
  const startShafts = await shafts()
  const sprayStart = await descaler()
  const r1 = await js('window.__rough()')
  const drawn = await spin()
  const sprayEnd = await descaler()
  check((await shafts()).map((v, i) => Math.sign(v - startShafts[i])).join() === '-1,1,-1,1,1,1', 'the winding coiler: mandrel under the strip, pinch rolls either side of it, wrappers against the coil')
  check((await furnace())[0] > hot[0], 'furnace heat varies during production')
  check(wet[1] > 0 && wet[2] > 0 && (await cooling())[0] > wet[0], 'cooling water flows onto the strip')
  check(sprayEnd[0] > 0 && sprayEnd[1] !== sprayStart[1] &&
    sprayEnd[2] > sprayStart[2] && sprayEnd[3] > sprayStart[3], 'descaler sprays and both pinch rolls turn')
  const r2 = await js('window.__rough()')
  // the second pass runs back, and every roll with it
  const way = Math.sign((await js('window.__line().rough')).speed)
  check(r2.map((v, i) => Math.sign(v - r1[i]) * way).join() === '1,-1,1,-1,1,-1',
    `R1: driven rolls, backup rolls and both edger rolls turn with the bar (${way > 0 ? 'forward' : 'reverse'} pass)`)
  const want = { table: -1, backupLower: 1, workLower: -1, workUpper: 1, backupUpper: -1, coil: -1 }
  // 39 table rollers, four rougher marks and one coiler mark remain when the bank loads
  const onModel = await js("document.querySelector('.stage').dataset.f4 === 'model'")
  // table rollers from the charging table to the coilers, four rougher marks and one coiler mark
  // (stand rolls are checked below); each roller runs with the piece on it, or idles
  const wrong = drawn.filter((m) => Math.abs(m.speed) > 0.1 && m.turn !== want[m.kind] * Math.sign(m.speed))
  check(drawn.length === 310 && drawn.filter((m) => Math.abs(m.speed) > 0.1).length > 150 && wrong.length === 0, `drawn marks turn correctly: rollers carry the steel along, work rolls counter-rotate, backups oppose them ${wrong.slice(0, 3).map((m) => m.kind + '@' + m.x.toFixed(0)).join()}`)

  if (onModel) {
    const [before, after] = await js('new Promise((done) => requestAnimationFrame(() => { const a = window.__bank(); requestAnimationFrame(() => requestAnimationFrame(() => done([a, window.__bank()]))) }))')
    const turns = after.map((row, i) => row.map((angle, j) => {
      const delta = angle - before[i][j]
      return Math.atan2(Math.sin(delta), Math.cos(delta))
    }))
    check(turns.length === 5 && turns.every((row, i) =>
      row.map(Math.sign).join() === '1,-1,1,-1,-1,1' &&
      Math.abs(row[4] - row[1]) < 1e-5 && Math.abs(row[5] - row[2]) < 1e-5 &&
      (!i || row[0] > turns[i - 1][0])),
      'F1–F5: twenty rolls counter-rotate in pairs, ten spindles follow work rolls and speeds rise downstream')
  }

  for (const standId of STANDS) {
    const before = await js('window.__mill.camera()')
    await toStand(standId)
    const after = await js('window.__mill.camera()')
    const short = standId.slice(-2)
    check((await text('.panel__id')).startsWith(standId) && (await text('.panel h2')) === `Finishing stand ${short}`, `${short}: own identity in the panel`)
    check((await shownReadings()).map((r) => r[0]).join() === KEYS && (await panelMatches(standId)), `${short}: five readings match the simulation`)
    check(Math.hypot(after[0] - before[0], after[1] - before[1], after[2] - before[2]) > 0.5, `${short}: camera focuses`)
    const labels = await labelState()
    if (standId === 'HSM-FM-F4') check(await js(`getComputedStyle(document.querySelector('.callout')).visibility === 'visible'`) && !labels.overlaps && !labels.clipped, `${short}: bearing callout shown ${JSON.stringify(labels)}`)
    else check(labels.visible >= 2 && !labels.overlaps && !labels.clipped, `${short}: labels ${JSON.stringify(labels)}`)
    // M4A: every stand has a trend, and it must be that stand's own reading
    check(await js(`(() => { const r = window.__sim.getState().current.equipment['${standId}'].readings.find((x) => x.key === 'bearingTemp')
      return document.querySelector('.panel .chart svg').getAttribute('aria-label') === 'Bearing temperature history, now ' + r.value.toFixed(r.digits) + ' °C; demo limit 90 °C' })()`), `${short}: its own temperature trend`)
  }
  await toStand('HSM-FM-F4')
  await screenshot('normal-f4-selected.png')

  // Click the machines themselves while inside the finishing mill.
  for (const standId of STANDS) {
    await click('.selector [data-asset="HSM-FM-01"]')
    await sleep(1600)
    const p = await js(`(() => { const d = document.querySelector('.pin__box[data-asset="${standId}"]').parentElement.querySelector('.pin__dot').getBoundingClientRect(); return { x: d.x + 4, y: d.y + 4 } })()`)
    await clickAt(p.x, p.y + 30)
    await sleep(200)
    check((await text('.panel__id')).startsWith(standId), `clicking the 3D stand ${standId.slice(-2)} selects it`)
  }

  await toStand('HSM-FM-F4')
  await click('.sim__pause')
  const paused = await sim()
  const frozenHeat = JSON.stringify(await furnace())
  const stillWater = JSON.stringify(await cooling())
  const stillShafts = JSON.stringify(await shafts())
  const frozenWater = JSON.stringify(await descaler())
  const frozenText = await text('.readings')
  const frozenMotion = await js('window.__motion()')
  await sleep(2600)
  check(paused.paused && (await sim()).tick === paused.tick && (await text('.readings')) === frozenText, 'Pause freezes time and readings')
  check(JSON.stringify(await descaler()) === frozenWater, 'Pause freezes the descaler')
  check(JSON.stringify(await furnace()) === frozenHeat, 'Pause freezes the furnace')
  check(JSON.stringify(await cooling()) === stillWater, 'Pause freezes the cooling streams')
  check(JSON.stringify(await shafts()) === stillShafts, 'Pause freezes the downcoiler')
  check((await js('window.__motion()')) === frozenMotion, 'Pause freezes the rollers')
  check((await text('.sim__clock')).includes('paused'), 'clock says paused')
  await click('.sim__pause')
  await sleep(1600)
  check((await sim()).tick > paused.tick, 'Resume continues from the same time')

  await click('.reset')
  await scenario('f4Bearing')
  await sleep(1500)
  check((await sim()).alerts.length === 0, 'warning scenario starts without a warning')
  await advance(40)
  let state = await sim()
  check(state.alerts.join() === 'HSM-FM-F4:warning', `only F4 warns (${state.alerts})`)
  check((await alertPins()).join() === 'HSM-FM-F4:warning', 'only F4 is highlighted and labelled')
  check((await text('.alert')).includes('F4 bearing temperature') && (await chips()) === 'Warning/Running', 'overall line shows the warning summary')
  check((await pinText('HSM-FM-01')).includes('Finishing mill · Warning') && (await js('window.__sim.getState().current.alerts.length')) === 1, 'finishing mill label summarises the warning; still one alert record')
  let labels = await labelState()
  check(!labels.overlaps && !labels.clipped, `warning overview labels ${JSON.stringify(labels)}`)
  await screenshot('warning-overview.png')
  await click('.alert button')
  await sleep(1700)
  check((await text('.panel__id')).startsWith('HSM-FM-F4') && (await chips()) === 'Warning/Running', 'View F4 opens F4 with Warning health')
  const temp = parseFloat((await shownReadings())[0][1])
  check(temp >= 93.5 && temp <= 94.5 && (await panelMatches('HSM-FM-F4')), `F4 temperature settles near 94 °C (${temp})`)
  const chart = await js(`(() => ({ points: document.querySelector('.chart__line').getAttribute('points').split(' ').length, limit: !!document.querySelector('.chart__limit') }))()`)
  check(chart.points === 60 && chart.limit, `chart holds 60 s with the 90 °C line (${chart.points} points)`)
  const fits = await js(`(() => { const p = document.querySelector('.panel').getBoundingClientRect(); return document.querySelector('.chart').getBoundingClientRect().bottom <= p.bottom })()`)
  check(fits, '1920x1080: chart visible without scrolling the panel')
  await screenshot('warning-f4-selected.png')
  await click('.standlist [data-asset="HSM-FM-F3"]')
  check((await chips()) === 'Normal/Running', 'F3 stays Normal and Running during the F4 warning')
  await click('.selector [data-asset="HSM-FM-01"]')
  check((await chips()) === 'Warning/Running' && (await text('.standlist [data-asset="HSM-FM-F4"]')).includes('Warning'), 'finishing mill shows Warning, derived from F4')
  check((await text('.alert')).includes('F4 bearing') && (await js(`document.querySelectorAll('.alert').length`)) === 1 && !!(await js(`!!document.querySelector('.alert button')`)), 'section shows F4 as the single origin, with a link to it')
  await sleep(1700)
  await screenshot('warning-finishing-mill-selected.png')

  // Deterministic replay, evaluated in one go so the clock cannot interleave.
  const same = await js(`(() => { const s = window.__sim; const run = () => { s.advance(45); return JSON.stringify(s.getState().history) }
    s.selectScenario('f4Bearing'); const first = run(); s.replay(); return first === run() })()`)
  check(same, 'replay reproduces 45 s of readings exactly')
  // M4A: replay and reset live in the simulation panel, which opens from the dock
  await click('.simdock__toggle')
  await click('.sim__replay')
  state = await sim()
  check(state.scenario === 'f4Bearing' && state.tick <= 1 && state.alerts.length === 0, 'Replay button restarts the scenario')
  await click('.sim__pause')
  await click('.sim__reset')
  state = await sim()
  check(state.scenario === 'normal' && state.tick <= 1 && !state.paused && state.alerts.length === 0, 'Reset sim restores the initial state')
  await click('.simdock__toggle')
  await advance(400)
  check((await sim()).history === 60, 'history stays at 60 samples after 400 s')

  await click('.reset')
  await scenario('offline')
  await advance(10)
  state = await sim()
  // heavy machinery is braked, not switched off
  await sleep(1500)
  check(state.alerts.join() === 'HSM-FM-F3:offline' && !state.running, `offline: only F3 flagged and line stopped (${state.alerts})`)
  const stopped = await js('window.__motion()')
  const residual = await furnace()
  const drained = await cooling()
  const heldShafts = JSON.stringify(await shafts())
  const dry = await descaler()
  const heldR1 = await js('JSON.stringify(window.__rough())')
  const held = await js('JSON.stringify(window.__bank?.())')
  await sleep(2000)
  check((await js('window.__motion()')) === stopped, 'offline: rollers and coil stand still')
  check(dry[0] === 0 && JSON.stringify(dry) === JSON.stringify(await descaler()), 'offline: no spray or pinch rotation')
  check(residual[1] < hot[1] && JSON.stringify(await furnace()) === JSON.stringify(residual), 'offline: steady residual furnace heat')
  check(drained[1] === 0 && drained[2] === 0 && JSON.stringify(await cooling()) === JSON.stringify(drained), 'offline: run-out water and impacts stop')
  check(JSON.stringify(await shafts()) === heldShafts, 'offline: all six coiler shafts stop')
  check(heldR1 === await js('JSON.stringify(window.__rough())'), 'offline: rougher and edger stop')
  if (onModel) check(held === await js('JSON.stringify(window.__bank())'), 'offline: all five detailed stands stop')
  check((await chips()) === 'Unavailable/Stopped' && (await alertPins()).join() === 'HSM-FM-F3:offline', 'offline: line stopped; only F3 raises an event')
  check((await pinText('HSM-FM-01')).includes('Finishing mill · Stopped'), 'offline: finishing mill label reads Stopped')
  await sleep(900)
  await screenshot('offline-overview.png')
  await click('.alert button')
  await sleep(1700)
  check((await chips()) === 'Unavailable/Offline' && (await shownReadings()).every((r) => r[1] === 'No data'), 'F3: health Unavailable, state Offline, No data')
  await screenshot('offline-f3-selected.png')
  for (const n of [1, 2, 4, 5]) {
    await click(`.standlist [data-asset="HSM-FM-F${n}"]`)
    check((await chips()) === 'Normal/Standby', `offline: F${n} healthy and on Standby`)
  }
  await click('.standlist [data-asset="HSM-FM-F4"]')
  await sleep(1700)
  await screenshot('offline-f4-selected.png')
  await click('.selector [data-asset="HSM-FM-01"]')
  check((await chips()) === 'Unavailable/Stopped', 'offline: finishing mill Stopped')
  for (const [equipmentId, keys, name] of [['HSM-COL-01', ['entryTemp', 'exitTemp'], 'cooling table'], ['HSM-COIL-01', ['coilingTemp'], 'downcoiler']]) {
    await click(`.selector [data-asset="${equipmentId}"]`)
    const shown = Object.fromEntries(await shownReadings())
    check(keys.every((k) => shown[k] === 'No strip measurement') && (await panelMatches(equipmentId)), `offline ${name}: temperatures read "No strip measurement", not 0`)
    check((await chips()) === 'Normal/Standby', `offline ${name}: healthy, on Standby`)
    if (equipmentId === 'HSM-COL-01') {
      await sleep(1700)
      await screenshot('offline-cooling-table.png')
    }
  }
  await click('.selector [data-asset="HSM-FM-01"]')
  await click('.standlist [data-asset="HSM-FM-F2"]')
  check((await shownReadings()).find((r) => r[0] === 'rollSpeed')[1] === '0.00 m/s', 'offline: other stands read zero speed')
  await scenario('normal')
  const restart = await js('window.__motion()')
  await sleep(1200)
  check((await sim()).running && (await js('window.__motion()')) > restart, 'returning to normal restarts movement')

  // Back and Escape step out one level at a time.
  await toStand('HSM-FM-F2')
  await click('.back')
  check((await text('.panel__id')).startsWith('HSM-FM-01'), 'Back: stand to finishing mill')
  await click('.back')
  check((await text('.panel__id')).startsWith('WHOLE LINE'), 'Back: finishing mill to whole line')
  await click('.back')
  await sleep(400)
  check((await text('h1')).startsWith('Follow'), 'Back: whole line to landing')

  await viewport(1280, 720, false)
  await load()
  await scenario('f4Bearing')
  await advance(40)
  await sleep(1200)
  await screenshot('1280-warning-overview.png')
  await click('.alert button')
  await sleep(1700)
  await screenshot('1280-warning-f4.png')
  check(await js(`document.querySelector('.chart').getBoundingClientRect().bottom <= document.querySelector('.panel').getBoundingClientRect().bottom`), '1280x720: chart visible without scrolling the panel')
  check((await js('document.documentElement.scrollHeight - innerHeight')) <= 0, '1280x720: page itself does not scroll')
  check((await js(`document.documentElement.scrollWidth - innerWidth`)) <= 0, '1280x720: no horizontal overflow')

  for (const [width, height] of [[390, 844], [320, 568]]) {
    const size = `${width}x${height}`
    await viewport(width, height, true)
    await load()
    await scenario('normal')
    await js('window.__sim.reset()')
    await sleep(300)
    const stageBefore = (await rect('.stage')).h
    await scenario('f4Bearing')
    await advance(40)
    check((await rect('.stage')).h === stageBefore, `${size} a warning does not resize the 3D view`)
    await click('.alert button')
    await sleep(1700)
    const inView = await js(`['.panel__id', '.panel h2', '.panel__head .chip', '.alert'].every((s) => { const r = document.querySelector(s).getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight })`)
    check(inView && (await js('window.scrollY')) === 0, `${size} identity, status and warning visible without scrolling`)
    if (width === 390) check((await js('document.documentElement.scrollHeight - innerHeight')) <= 0, `${size} whole view fits one screen`)
    const buttons = await js(`[...document.querySelectorAll('.selector button')].filter((b) => { const r = b.getBoundingClientRect(); return r.width > 20 && r.height > 20 && r.top >= 0 && r.bottom <= document.querySelector('.panel').getBoundingClientRect().top + 1 }).length`)
    check(buttons === 6, `${size} all six section buttons visible (${buttons})`)
    check((await text('.alert__short')).startsWith('F4 '), `${size} short warning names F4`)
    check((await js('document.documentElement.scrollWidth')) <= width, `${size} nothing wider than the screen`)
    check((await rect('.stage')).h >= 180, `${size} 3D view keeps at least 180 px`)
    for (const open of [false, true]) {
      if (open) await click('.panel__toggle')
      const hit = await js(`(() => { const b = document.querySelector('.panel__toggle').getBoundingClientRect()
        return ['.panel__id', '.panel__sim', '.panel h2', '.panel__head .chip', '.alert'].filter((s) => { const r = document.querySelector(s).getBoundingClientRect()
          const range = document.createRange(); range.selectNodeContents(document.querySelector(s)); const c = s === '.alert' || s === '.panel__head .chip' ? r : range.getBoundingClientRect()
          return c.left < b.right && c.right > b.left && c.top < b.bottom && c.bottom > b.top }).join() })()`)
      check(hit === '', `${size} Details button overlaps nothing when ${open ? 'open' : 'closed'} ${hit}`)
      if (open) await click('.panel__toggle')
    }
    say(`      ${size} 3D view height ${Math.round((await rect('.stage')).h)} px`)
    check((await js(`getComputedStyle(document.querySelector('.panel__body')).display`)) === 'none', `${size} details start collapsed`)
    await screenshot(`mobile-${size}-collapsed.png`)
    await click('.panel__toggle')
    const sheet = await rect('.panel')
    check((await js(`getComputedStyle(document.querySelector('.panel__body')).display`)) === 'block' && sheet.bottom <= height + 1 && sheet.top >= height * 0.2, `${size} details expand as a bottom sheet`)
    await screenshot(`mobile-${size}-expanded.png`)
    await js(`document.querySelector('.panel').scrollTop = 1000`)
    await click('.panel__toggle').catch(() => {})
    check((await js(`document.querySelector('.panel').dataset.open`)) === 'false', `${size} details collapse again`)
  }

  await viewport(1280, 720, false)
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  await load()
  await sleep(2000)
  check((await js('window.__motion()')) === 0 && (await sim()).tick >= 1, 'reduced motion: rollers still, simulation running')
  await scenario('f4Bearing')
  await advance(40)
  check((await alertPins()).join() === 'HSM-FM-F4:warning', 'reduced motion: warning still shown')
  await screenshot('reduced-motion-warning.png')
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] })

  check(problems.length === 0, `console and network clean (${problems.length} problems)`)
  for (const p of [...new Set(problems)]) say('      ' + p)

  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `const real = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (type, ...rest) { return String(type).includes('webgl') ? null : real.call(this, type, ...rest) }`,
  })
  await load(false)
  await sleep(600)
  await scenario('f4Bearing')
  await advance(40)
  await click('.alert button')
  check(await js(`!!document.querySelector('.stage__fallback') && !!document.querySelector('.chart')`), 'no WebGL: scenarios, F4 selection and chart still work')
  await screenshot('fallback-warning.png')
} finally {
  await send('Browser.close').catch(() => child.kill())
  ws.close()
  await sleep(1000)
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }).catch(() => say(`note: temp profile left at ${profile}`))
}
say(failures ? `${failures} FAILED` : 'ALL PASSED')
await writeFile(join(out, 'twin-qa.log'), log.join('\n'))
process.exitCode = failures ? 1 : 0
