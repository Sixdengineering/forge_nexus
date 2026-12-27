// M4A browser QA: full-screen line interface, three modes, six sections, inspector, F4 and F3
// scenarios, simulation dock, toolbar, fullscreen, screen sizes and repeated mode switching.
// Needs the dev server at http://127.0.0.1:5173.  Usage: node scripts/ui.mjs <outputDir> [part,part]
// Parts: panels, views, people, cycles, sizes. They do not depend on one another, so several can run side by side.
import { spawn } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const BASE = 'http://127.0.0.1:5173/'
const out = resolve(process.argv[2] ?? 'smoke-output')
const shots = join(out, 'screenshots')
const only = process.argv[3]
const part = (name) => !only || only.split(',').includes(name)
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
  for (const domain of ['Runtime', 'Log', 'Network', 'Page']) await send(`${domain}.enable`)
  await mkdir(shots, { recursive: true })
  const camera = () => js('window.__mill.camera()')
  const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
  const has = (selector) => js(`!!document.querySelector('${selector}')`)
  const shown = (selector) => js(`(() => { const e = document.querySelector('${selector}'); if (!e) return false; const r = e.getBoundingClientRect()
    return getComputedStyle(e).visibility === 'visible' && r.width > 0 && r.height > 0 && r.left >= 0 && r.right <= innerWidth + 1 && r.top >= 0 && r.bottom <= innerHeight + 1 })()`)
  const mode = () => js(`document.querySelector('.modes [aria-pressed="true"]').dataset.mode`)
  const reading = (id, key) => js(`(() => { const r = window.__sim.getState().current.equipment['${id}'].readings.find((x) => x.key === '${key}'); return r.value === null ? r.note : r.value.toFixed(r.digits) + ' ' + r.unit })()`)
  const gauge = () => js(`(() => ({ label: document.querySelector('.gauge__label').textContent, value: document.querySelector('.gauge__value').textContent.replace(/\\s+/g, ' ').trim(), zone: document.querySelector('.gauge').dataset.zone, lit: document.querySelectorAll('.gauge__seg[data-lit="true"]').length }))()`)
  const choose = async (id) => {
    await click(`.selector [data-asset="${id}"]`)
    await sleep(1600)
  }
  const calls = async () => {
    await sleep(250)
    // the leanest of thirty frames: some frames also redraw the moving shadows
    return js('new Promise((done) => { let n = 0, least = Infinity; const next = () => { least = Math.min(least, window.__mill.info().calls); ++n < 30 ? requestAnimationFrame(next) : done(least) }; requestAnimationFrame(next) })')
  }
  const escape = async () => {
    for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
    await sleep(200)
  }
  const press = async (key, code) => {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key, windowsVirtualKeyCode: code, text: key === 'Enter' ? '\r' : undefined })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode: code })
    await sleep(150)
  }
  const drag = async (x, y, dx, dy) => {
    const mouse = (type, px, py) => send('Input.dispatchMouseEvent', { type, x: px, y: py, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 })
    await mouse('mousePressed', x, y)
    for (let i = 1; i <= 10; i++) await mouse('mouseMoved', x + (dx * i) / 10, y + (dy * i) / 10)
    await mouse('mouseReleased', x + dx, y + dy)
    await sleep(900)
  }
  /** visible labels that run into a floating panel */
  const covered = () => js(`(() => { const panels = [...document.querySelectorAll('[data-inset], [data-keepout]')].map((e) => e.getBoundingClientRect()).filter((r) => r.width && r.height)
    return [...document.querySelectorAll('.pin')].filter((p) => getComputedStyle(p).visibility === 'visible').map((p) => p.querySelector('.pin__box'))
      .filter((b) => { const a = b.getBoundingClientRect(); return panels.some((r) => a.left < r.right && a.right > r.left && a.top < r.bottom && a.bottom > r.top) }).map((b) => b.textContent) })()`)

  // every part starts from the same window
  await viewport(1672, 941, false)
  if (part('panels')) {
  // ---- full-screen view and top bar ----
  await viewport(1672, 941, false)
  await load()
  const stage = await rect('.stage')
  const canvas = await rect('.stage canvas')
  check(stage.w === 1672 && stage.h === 941 && canvas.w === 1672 && canvas.h === 941, 'the 3D view fills the whole screen, behind the panels')
  check(!(await has('.topbar')) && (await shown('.mill__bar .badge')) && /simulated data/i.test(await text('.mill__bar .badge')), 'one compact bar with a persistent simulated-data badge')
  check((await js(`document.querySelector('.mill__bar a').getAttribute('href')`)) === '#/' && (await text('.brand__name')) === 'FORGE NEXUS', 'branding links back to the site')
  check(await js(`[...document.querySelectorAll('.mill button')].filter((b) => b.getClientRects().length).every((b) => (b.getAttribute('aria-label') || b.textContent).trim())`), 'every button has an accessible name')
  check(await js(`[...document.querySelectorAll('.toolbar .tool, .fullscreen, .back')].every((b) => b.title && b.getAttribute('aria-label'))`), 'every icon button has a tooltip')

  // ---- the three modes ----
  check((await mode()) === 'monitor' && (await shown('.panel')), 'the line opens in Monitor with the line summary')
  check(await js(`document.querySelector('[data-mode="inspect"]').disabled`), 'Inspect is unavailable with nothing selected')
  await screenshot('2-monitor-line.png')
  const overview = await camera()
  await click('[data-mode="explore"]')
  await sleep(1200)
  check((await mode()) === 'explore' && !(await shown('.panel')) && (await shown('.selector')) && (await shown('.mill__bar .badge')), 'Explore removes the inspector and keeps the badge')
  check(await shown('.stage__hint'), 'Explore says how to move the camera')
  await screenshot('1-explore.png')
  const exploreView = await camera()
  await drag(700, 450, 260, 30)
  check(gap(await camera(), overview) > 2, 'free camera: drag orbits in Explore')
  await click('.reset')
  await sleep(1700)
  check(gap(await camera(), exploreView) < 0.4, `Reset camera returns to the overview (${gap(await camera(), exploreView).toFixed(2)} m)`)
  await click('[data-mode="monitor"]')
  await sleep(1500)
  check((await shown('.panel')) && gap(await camera(), overview) < 0.4, 'Monitor brings the inspector back and re-frames beside it')

  // ---- all six sections ----
  const SECTIONS = [
    ['HSM-FUR-01', 'Reheating furnace', 'zoneTemp'],
    ['HSM-DSC-01', 'Descaler', 'waterPressure'],
    ['HSM-RGH-01', 'Roughing mill', 'bearingTemp'],
    ['HSM-FM-01', 'Finishing mill', 'maxBearing'],
    ['HSM-COL-01', 'Run-out cooling table', 'exitTemp'],
    ['HSM-COIL-01', 'Downcoiler', 'coilingTemp'],
  ]
  for (const [assetId, name, key] of SECTIONS) {
    await choose(assetId)
    const g = await gauge()
    check((await text('.panel__id')).startsWith(assetId) && (await text('.panel h2')) === name && (await js(`document.querySelector('.selector [data-asset="${assetId}"]').getAttribute('aria-pressed') === 'true'`)), `${name}: inspector and process bar agree`)
    check(g.value === (await reading(assetId, key)) && g.lit > 0 && (await has('.panel .chart')), `${name}: gauge and trend show its own ${key} (${g.value})`)
    check((await panelMatches(assetId)), `${name}: readings match the simulation`)
    if (!['HSM-RGH-01', 'HSM-FM-01'].includes(assetId)) check(!/bearing/i.test((await text('.gauge')) + (await text('.readings'))) && !(await has('.panel > .inspect')), `${name}: no bearing content`)
    const on = await calls()
    await click('.tool--layers')
    await click('[data-layer="outline"]')
    const off = await calls()
    await click('[data-layer="outline"]')
    await click('.tool--layers')
    check(on > off, `${name}: selection outline drawn (${on - off} draws)`)
    check((await covered()).length === 0, `${name}: no label under a panel ${(await covered()).join()}`)
    await screenshot(`section-${assetId}.png`)
  }

  // ---- inspector: close, collapse ----
  await click('.panel__collapse')
  check((await js(`getComputedStyle(document.querySelector('.panel__body')).display`)) === 'none' && (await shown('.panel h2')), 'collapse keeps identity and status')
  await click('.panel__collapse')
  check(await shown('.gauge'), 'expand brings the readings back')
  await click('.panel__close')
  await sleep(800)
  check(!(await shown('.panel')), 'close removes the inspector')
  await choose('HSM-RGH-01')
  check(await shown('.panel'), 'choosing equipment opens it again')

  // ---- inspect another machine and return ----
  await drag(600, 450, 120, 0)
  const own = await camera()
  await click('.inspect-view')
  await sleep(1800)
  const near = await camera()
  check((await mode()) === 'inspect' && gap(near, own) > 1, 'Inspect equipment moves closer')
  check((await js(`document.querySelectorAll('.panel__parts li').length`)) === 4 && (await text('.panel__parts')).includes('no internal inspection'), 'it lists the components and claims no internal inspection')
  await click('.panel__return')
  await sleep(1800)
  check((await mode()) === 'monitor' && gap(await camera(), own) < 0.3, `return restores the view it started from (${gap(await camera(), own).toFixed(2)} m)`)

  // ---- F4 bearing warning ----
  await click('.selector [data-asset="HSM-FM-01"]')
  await sleep(300)
  await scenario('f4Bearing')
  await advance(45)
  await js('window.__sim.pause()')
  await click('.standlist [data-asset="HSM-FM-F4"]')
  await sleep(2400)
  const hot = await gauge()
  check(hot.zone === 'warning' && hot.value === (await reading('HSM-FM-F4', 'bearingTemp')), `F4 gauge shows the simulated warning (${hot.value})`)
  check((await chip('health')).includes('Warning') && (await text('.chart__threshold')).includes('90'), 'warning chip and fictional 90 °C limit')
  check((await shown('.callout__box')) && (await text('.callout__box')).includes(hot.value.split(' ')[0]), 'marker on the bearing carries the same temperature')
  const dot = await rect('.callout__dot')
  const panel = await rect('.panel')
  check(dot.x > 0 && dot.x < panel.x && dot.y > 60 && dot.y < (await rect('.selector')).y, 'bearing marker sits in the open view')
  await screenshot('3-monitor-f4-warning.png')
  await drag(600, 450, 90, 0)
  const moved = await rect('.callout__dot')
  check(Math.abs(moved.x - dot.x) > 5, 'leader line follows the component as the camera moves')
  await click('.reset')
  await sleep(1700)
  await click('.selector [data-asset="HSM-FM-01"]')
  await click('.standlist [data-asset="HSM-FM-F4"]')
  await sleep(2400)
  const atStand = await camera()
  await click('.panel > .inspect')
  await sleep(2600)
  check((await mode()) === 'inspect' && (await shown('.panel--bearing')) && !(await shown('.selector')), 'bearing close-up')
  await screenshot('4-inspect-bearing.png')
  await click('[data-mode="monitor"]')
  await sleep(2400)
  check((await text('.panel__id')).startsWith('HSM-FM-F4') && gap(await camera(), atStand) < 0.3, `Monitor returns from the close-up to the previous view (${gap(await camera(), atStand).toFixed(2)} m)`)

  // ---- F3 offline ----
  await scenario('offline')
  await advance(10)
  await click('.standlist [data-asset="HSM-FM-F3"]')
  await sleep(1600)
  const off = await gauge()
  check((await chip('state')).includes('Offline') && off.zone === 'none' && off.lit === 0, `F3 offline: no reading is shown (${off.value})`)

  // ---- simulation controls ----
  const state = () => js('(({ scenario, tick, paused }) => ({ scenario, tick, paused }))(window.__sim.getState())')
  check(!(await shown('.sim select')), 'simulation controls are tucked into the dock')
  await click('.simdock__toggle')
  check((await shown('.sim select')) && (await shown('.sim__replay')) && (await shown('.sim__reset')), 'the dock opens scenario, pause, replay and reset')
  await click('.sim__reset')
  const t0 = (await state()).tick
  await sleep(1600)
  check((await state()).scenario === 'normal' && (await state()).tick > t0, 'reset returns to normal production and the clock runs')
  await click('.simdock__bar .sim__pause')
  const frozen = (await state()).tick
  await sleep(1400)
  check((await state()).paused && (await state()).tick === frozen && /paused/.test(await text('.simdock__summary')), 'pause holds the clock')
  await click('.simdock__bar .sim__pause')
  await sleep(1400)
  check((await state()).tick > frozen, 'resume continues')
  await click('.sim__replay')
  check((await state()).tick <= 1, 'replay restarts the clock')
  const before = await text('.panel__id')
  await escape()
  check(!(await shown('.sim select')) && (await text('.panel__id')) === before, 'Escape closes the dock and keeps the selection')

  // ---- toolbar: overview, presets, layers, hide ----
  await click('.tool--overview')
  await sleep(1800)
  check((await mode()) === 'explore' && gap(await camera(), exploreView) < 0.4, `Factory overview shows the whole line (${gap(await camera(), exploreView).toFixed(2)} m)`)
  await click('.tool--cameras')
  check((await js(`document.querySelectorAll('.popover [data-preset]').length + ':' + document.querySelectorAll('.popover [data-view]').length`)) === '3:4', 'four cameras and three presentation views')
  await click('.popover [data-preset="2"]')
  await sleep(1800)
  check((await shown('.showcase')) && gap(await camera(), overview) > 2, 'a preset opens its presentation view')
  await escape()
  await sleep(1500)
  check(!(await has('.showcase')) && (await shown('.toolbar')), 'Escape leaves it')
  await click('[data-mode="monitor"]')
  await click('.tool--layers')
  await click('[data-layer="labels"]')
  check(!(await has('.pins')), 'labels can be switched off')
  await click('[data-layer="labels"]')
  await escape()
  check((await has('.pins')) && !(await has('.popover')), 'and on again; Escape closes the menu')
  await click('.tool--hide')
  await sleep(500)
  check(!(await shown('.panel')) && !(await shown('.selector')) && !(await shown('.simdock')) && !(await has('.pins')) && (await shown('.mill__bar .badge')) && (await js(`document.querySelectorAll('.toolbar button').length`)) === 1, 'hide interface leaves the plant, the badge and the way back')
  await click('.tool--hide')
  await sleep(500)
  check((await shown('.panel')) && (await shown('.selector')), 'show brings it back')

  // ---- fullscreen ----
  // Headless Edge refuses real fullscreen ("not granted"), so the request is stood in for: this
  // checks the button, its states and its way out, not the browser's own fullscreen.
  await js(`(() => { let on = null
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => on })
    const set = (value) => () => (on = value, document.dispatchEvent(new Event('fullscreenchange')), Promise.resolve())
    document.documentElement.requestFullscreen = set(document.documentElement)
    document.exitFullscreen = set(null) })()`)
  await click('.fullscreen')
  check(await js(`document.fullscreenElement === document.documentElement && document.querySelector('.fullscreen').getAttribute('aria-label') === 'Leave fullscreen'`), 'fullscreen button asks for the whole page and offers the way out')
  await click('.fullscreen')
  check(await js(`document.fullscreenElement === null && document.querySelector('.fullscreen').getAttribute('aria-label') === 'Enter fullscreen'`), 'and leaves it')

  // ---- keyboard ----
  await js(`document.querySelector('.selector [data-asset="HSM-FUR-01"]').focus()`)
  await press('ArrowRight', 39)
  check(await js(`document.activeElement.dataset.asset === 'HSM-DSC-01'`), 'arrow keys walk the process bar')
  await press('Enter', 13)
  await sleep(1500)
  check((await text('.panel__id')).startsWith('HSM-DSC-01'), 'Enter selects and focuses the section')

  // ---- labels behind machinery ----
  await click('.tool--overview')
  await sleep(1800)
  // M4A.5 plant: from beyond the coiler, back down the line
  await js(`window.__mill.look([240, 6, 0], [0, 3, 0], 30)`)
  await sleep(600)
  const behind = await js(`[...document.querySelectorAll('.pin')].filter((p) => getComputedStyle(p).visibility === 'visible').map((p) => p.querySelector('.pin__box').dataset.asset)`)
  check(behind.includes('HSM-COIL-01') && !behind.includes('HSM-FUR-01'), `looking down the line, hidden machines lose their labels (${behind.join()})`)

  }
  if (part('views')) {
  // ---- M4A.5: camera presets, clearance, walking and graphics presets ----
  await load()
  const hall = { x: 300, zBack: -30, zFront: 42, roof: 26 }
  const toView = async (id) => {
    await click('.tool--cameras')
    await click(`.popover [data-view="${id}"]`)
    await sleep(2400)
  }
  const inside = (p) => Math.abs(p[0]) < hall.x && p[2] > hall.zBack && p[2] < hall.zFront && p[1] > 1 && p[1] < hall.roof
  const seen = {}
  for (const id of ['floor', 'crane', 'line', 'overview']) {
    await toView(id)
    seen[id] = await camera()
    if (id !== 'line') check(inside(seen[id]), `${id} view stands inside the hall (${seen[id].map((v) => v.toFixed(1))})`)
    if (id === 'line') {
      check(!inside(seen[id]) && (await js(`[...document.querySelectorAll('.pin')].filter((p) => getComputedStyle(p).visibility === 'visible').length`)) === 6, 'full line: cut-away from outside with all six labelled')
      await screenshot('view-full-line.png')
    }
  }
  check(seen.crane[1] > 20 && seen.overview[1] > 12 && Math.abs(seen.floor[1] - 1.7) < 0.01, 'crane, elevated and 1.7 m eye heights')
  await toView('floor')
  check((await shown('.walkpad')) && /W A S D/.test(await text('.stage__hint')), 'factory floor offers walking')
  const hold = async (key, ms) => {
    const code = `Key${key.toUpperCase()}`
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: key.toUpperCase().charCodeAt(0) })
    await sleep(ms)
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: key.toUpperCase().charCodeAt(0) })
    await sleep(250)
  }
  const start = await camera()
  await hold('w', 900)
  const ahead = await camera()
  check(gap(start, ahead) > 3 && Math.abs(ahead[1] - 1.7) < 0.01, `W walks forward at eye height (${gap(start, ahead).toFixed(1)} m)`)
  await drag(700, 450, 200, 0)
  check(gap(ahead, await camera()) < 0.01, 'dragging looks around without moving')
  // walk at the finishing mill for long enough to reach it: the guarding stops the visitor
  await click('.reset')
  await sleep(2200)
  await hold('w', 5000)
  const pressed = await camera()
  check(pressed[2] > 3.3 && pressed[1] < 1.8, `machines block the way (stopped at x ${pressed[0].toFixed(1)}, z ${pressed[2].toFixed(1)})`)
  // from open floor: that walk ends behind the F4 desk, which is solid too
  await click('.reset')
  await sleep(1200)
  const open = await camera()
  const stepAt = await rect('[data-walk="KeyS"]')
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: stepAt.x + 20, y: stepAt.y + 20, button: 'left', clickCount: 1 })
  await sleep(700)
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: stepAt.x + 20, y: stepAt.y + 20, button: 'left', clickCount: 1 })
  await sleep(200)
  const padded = gap(open, await camera())
  check(padded > 2, `the on-screen pad walks too (${padded.toFixed(2)} m)`)
  await click('.reset')
  await sleep(2200)
  check(gap(await camera(), seen.floor) < 0.1, 'Reset restores the floor viewpoint')
  await escape()
  await sleep(2200)
  check(gap(await camera(), seen.overview) < 0.3 && !(await has('.walkpad')), 'Escape leaves the walk for the overview')
  await toView('crane')
  await click('.selector [data-asset="HSM-FM-01"]')
  await click('.standlist [data-asset="HSM-FM-F4"]')
  await sleep(2400)
  const high = await camera()
  check(high[1] > 17 && inside(high), `selecting from the crane view stays elevated (y ${high[1].toFixed(1)})`)
  await click('.tool--layers')
  for (const id of ['performance', 'ultra', 'balanced']) {
    await click(`[data-quality="${id}"]`)
    await sleep(900)
    const ratio = await js(`document.querySelector('.stage canvas').width / document.querySelector('.stage canvas').clientWidth`)
    check((await js(`document.querySelector('[data-quality="${id}"]').checked`)) && ratio >= 1 && ratio <= 2 && (await js(`window.__mill.info().calls`)) > 0, `graphics preset ${id} renders (pixel ratio ${ratio})`)
  }
  await escape()

  }
  // ---- M4A.6: the people ----
  if (part('people')) {
  await load()
  await js(`window.__mill.look([44, 4, 18], [34, 1, 10], 40)`)
  const crew = () => js('JSON.stringify(window.__workers())').then(JSON.parse)
  const first = await crew()
  await sleep(1500)
  const next = await crew()
  check(first.length >= 10, `${first.length} rigged workers`)
  const walkers = next.filter((w, i) => Math.hypot(w.x - first[i].x, w.z - first[i].z) > 0.8).length
  const bent = next.filter((w, i) => w.joints.some((a, k) => Math.abs(a - first[i].joints[k]) > 0.05)).length
  check(walkers >= 4 && bent >= 8, `they walk and change posture (${walkers} moved, ${bent} changed joints)`)
  let lowest = 9
  let highest = 0
  for (let i = 0; i < 12; i++) {
    for (const w of await crew()) {
      lowest = Math.min(lowest, ...w.ankles)
      // one foot at least is always down
      highest = Math.max(highest, Math.min(...w.ankles))
    }
    await sleep(170)
  }
  check(lowest > 0.07 && highest < 0.12, `feet stay on the ground (ankle ${lowest.toFixed(3)} to ${highest.toFixed(3)} m)`)
  await click('.simdock__bar .sim__pause')
  const held = JSON.stringify(await crew())
  await sleep(1200)
  check(JSON.stringify(await crew()) === held, 'pause stops them mid-step')
  await click('.simdock__bar .sim__pause')
  await sleep(1200)
  check(JSON.stringify(await crew()) !== held, 'resume carries on')
  await click('.simdock__toggle')
  await click('.sim__replay')
  await sleep(300)
  check((await js('window.__clock()')) < 2, 'replay starts their rounds again')
  await click('.simdock__toggle')

  }

  if (part('cycles')) {
  // ---- repeated mode switching ----
  await load()
  await choose('HSM-RGH-01')
  const measure = async () => {
    await send('HeapProfiler.collectGarbage')
    await sleep(600)
    await send('HeapProfiler.collectGarbage')
    const { usedSize } = await send('Runtime.getHeapUsage')
    const dom = await send('Memory.getDOMCounters')
    const gl = await js('window.__mill.info()')
    return { heap: usedSize / 1048576, listeners: dom.jsEventListeners, nodes: dom.nodes, geometries: gl.geometries, textures: gl.textures }
  }
  const cycle = async () => {
    for (const to of ['inspect', 'explore', 'monitor']) {
      await js(`document.querySelector('[data-mode="${to}"]').click()`)
      await sleep(220)
    }
  }
  for (let i = 0; i < 3; i++) await cycle()
  const first = await measure()
  for (let i = 0; i < 30; i++) await cycle()
  const last = await measure()
  say(`      after 3 cycles ${JSON.stringify(first)}`)
  say(`      after 33 cycles ${JSON.stringify(last)}`)
  check(last.geometries === first.geometries && last.textures === first.textures, '30 more mode cycles: no new geometry or textures')
  check(last.listeners - first.listeners < 20 && last.heap - first.heap < 6, `listeners and heap stay level (${(last.heap - first.heap).toFixed(2)} MB)`)

  // ---- reduced motion ----
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  await load()
  await choose('HSM-RGH-01')
  await click('.inspect-view')
  await sleep(150)
  const cut = await camera()
  await sleep(700)
  check(gap(cut, await camera()) < 0.01, 'reduced motion: inspection cuts instead of flying')
  await send('Emulation.setEmulatedMedia', { features: [] })

  }
  if (part('sizes')) {
  // ---- screen sizes ----
  for (const [width, height] of [[1920, 1080], [1280, 720], [1024, 768], [390, 844], [320, 568]]) {
    const size = `${width}x${height}`
    const phone = width < 760
    await viewport(width, height, phone)
    await load()
    await choose('HSM-RGH-01')
    check(await js('document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight'), `${size} nothing scrolls or overflows`)
    const boxes = await js(`Object.fromEntries(['.mill__bar', '.toolbar', '.simdock', '.panel', '.selector'].map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [s, [r.left, r.top, r.right, r.bottom]] }))`)
    const names = Object.keys(boxes)
    const clashes = names.flatMap((a, i) => names.slice(i + 1).filter((b) => { const [p, q] = [boxes[a], boxes[b]]; return p[0] < q[2] - 1 && p[2] > q[0] + 1 && p[1] < q[3] - 1 && p[3] > q[1] + 1 }).map((b) => a + b))
    check(clashes.length === 0, `${size} panels do not overlap ${clashes.join()}`)
    const six = await js(`[...document.querySelectorAll('.selector button')].filter((b) => { const r = b.getBoundingClientRect(); return r.width > 30 && r.height > 30 && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight }).length`)
    const seen = [six, await shown('.mill__bar .badge'), await shown('.fullscreen'), await shown('.panel h2')]
    check(seen.join() === '6,true,true,true', `${size} six sections, badge, fullscreen and identity visible (${seen.join()})`)
    check((await covered()).length === 0, `${size} no label under a panel`)
    await screenshot(`size-${size}.png`)
    if (phone) {
      await click('.panel__toggle')
      await sleep(500)
      check((await shown('.gauge')) && (await js(`(() => { const s = document.querySelector('.selector button').getBoundingClientRect(); return !!document.elementFromPoint(s.x + s.width / 2, s.y + s.height / 2)?.closest('.panel') })()`)), `${size} details open as a sheet over the section buttons`)
      await screenshot(`size-${size}-sheet.png`)
    }
  }

  }
  check(problems.length === 0, `console clean, no external requests (${problems.length})`)
  for (const p of [...new Set(problems)]) say('      ' + p)
} finally {
  await send('Browser.close').catch(() => child.kill())
  ws.close()
  await sleep(1000)
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }).catch(() => say(`note: temp profile left at ${profile}`))
}
say(failures ? `${failures} FAILED` : 'ALL PASSED')
await writeFile(join(out, 'ui-qa.log'), log.join('\n'))
process.exitCode = failures ? 1 : 0
