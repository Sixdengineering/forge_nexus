// M2E browser QA: the F4 warning, approach, bearing close-up and return.
// Needs the dev server at http://127.0.0.1:5173.  Usage: node scripts/inspect.mjs <outputDir>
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
  for (const domain of ['Runtime', 'Log', 'Network', 'Page']) await send(`${domain}.enable`)
  await mkdir(shots, { recursive: true })
  const camera = () => js('window.__mill.camera()')
  const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
  const has = (selector) => js(`!!document.querySelector('${selector}')`)
  const bearingValue = () => js(`window.__sim.getState().current.equipment['HSM-FM-F4'].readings.find((r) => r.key === 'bearingTemp').value.toFixed(1)`)
  const shown = (selector) => js(`(() => { const e = document.querySelector('${selector}'); if (!e) return false; const r = e.getBoundingClientRect(); return getComputedStyle(e).visibility === 'visible' && r.width > 0 && r.left >= 0 && r.right <= innerWidth + 1 && r.top >= 0 && r.bottom <= innerHeight + 1 })()`)
  /** camera positions on every frame for a while */
  const track = (ms) => js(`new Promise((done) => { const seen = []; const t0 = performance.now(); const step = () => { seen.push(window.__mill.camera()); performance.now() - t0 < ${ms} ? requestAnimationFrame(step) : done(seen) }; requestAnimationFrame(step) })`)
  const smooth = (path) => {
    const steps = path.slice(1).map((p, i) => gap(p, path[i]))
    return Math.max(...steps) / steps.reduce((a, b) => a + b, 0)
  }

  await viewport(1440, 810, false)
  await load()
  const f4 = () => js(`document.querySelector('.stage').dataset.f4`)
  const angles = () => js('window.__f4()')
  check(await until(`document.querySelector('.stage').dataset.f4 === 'model'`), 'the F4 model loads in the line view')
  // the stand bank is built just after the model arrives
  await until('!!window.__f4')
  await sleep(600)
  const a = await angles()
  await sleep(500)
  const b = await angles()
  const turn = b.map((v, i) => Math.sign(v - a[i]))
  check(a.length === 4 && turn.join() === '1,-1,1,-1', `F4 rolls turn the right way (${turn.join()})`)
  const overview = await camera()
  check(!(await has('.f4card')), 'no floating warning in normal production')

  await scenario('f4Bearing')
  await advance(40)
  check((await text('.f4card__value')).startsWith(await bearingValue()), 'F4 warning floats with the simulated temperature')
  check((await f4()) === 'model', 'model in place under the F4 warning')
  await screenshot('1-line.png')

  await js(`document.querySelector('.f4card__go').click()`)
  const approach = await track(3200)
  check(smooth(approach) < 0.1, `approach is continuous (largest step ${(smooth(approach) * 100).toFixed(1)}% of the path)`)
  await sleep(500)
  check((await text('.panel__id')).startsWith('HSM-FM-F4') && (await has('.inspect')), 'Inspect F4 arrives at the stand with its panel')
  check((await shown('.callout__box')) && (await text('.callout__box')).includes(await bearingValue()), 'bearing callout shows the same temperature')
  check(!(await has('.f4card')), 'floating card leaves once F4 is in view')
  await screenshot('2-f4.png')

  check(await has('button.callout__box'), 'bearing label is an interactive control')
  await click('.callout__box')
  await sleep(2200)
  check((await text('.bearing__number')) === (await bearingValue()) && (await has('.chart--hero')), 'close-up shows the temperature and 60 s trend')
  check(await js(`getComputedStyle(document.querySelector('.selector')).display === 'none' && document.activeElement?.classList.contains('backline')`), 'close-up is uncluttered and focus is on Back to line')
  const height = (await camera())[1]
  // the bearing sits 4.9 m up on the plant-sized stand
  check(height > 5.2 && height < 5.7, `close-up is aimed at the model's bearing (camera y ${height.toFixed(2)})`)
  await screenshot('3-bearing.png')
  await click('.panel--bearing .control')
  const frozen = (await sim()).tick
  const held = await angles()
  await sleep(1300)
  check((await sim()).paused && (await sim()).tick === frozen, 'Pause in the close-up holds the simulation')
  check((await angles()).join() === held.join(), 'paused: the F4 rolls stand still')

  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
  await sleep(2000)
  check(!(await has('.panel--bearing')) && (await text('.panel__id')).startsWith('HSM-FM-F4'), 'Escape steps back to the stand')

  await click('.panel .inspect')
  await sleep(2000)
  await js(`document.querySelector('.backline').click()`)
  const retreat = await track(3200)
  check(smooth(retreat) < 0.1 && gap(await camera(), overview) < 0.5, 'Back to line returns smoothly to the overview')
  check((await text('.panel__id')).startsWith('WHOLE LINE') && (await has('.f4card')), 'line view restored with its warning')
  check((await sim()).paused && (await sim()).tick === frozen && (await sim()).scenario === 'f4Bearing', 'inspection never changed the simulation')

  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  await load()
  await scenario('f4Bearing')
  await advance(40)
  await js(`document.querySelector('.f4card__go').click()`)
  await sleep(200)
  const first = await camera()
  await sleep(900)
  check(gap(first, await camera()) < 0.01, 'reduced motion: the camera cuts')
  await send('Emulation.setEmulatedMedia', { features: [] })

  await viewport(390, 844, true)
  await load()
  await scenario('f4Bearing')
  await advance(40)
  check(await shown('.f4card'), 'phone: warning card fits')
  await click('.f4card__go')
  await sleep(3200)
  check((await shown('.inspect--stage')) && (await shown('.callout__box')), 'phone: stand view shows callout and Inspect bearing')
  await click('.inspect--stage')
  await sleep(2200)
  check((await shown('.bearing__value')) && (await shown('.backline')) && (await shown('.chart--hero svg')), 'phone: close-up fits one screen')
  check(await js('document.documentElement.scrollWidth <= innerWidth'), 'phone: no horizontal overflow')
  check((await f4()) === 'model', 'phone: the model is used')

  check(problems.length === 0, `console clean, no external requests (${problems.length})`)
  for (const p of [...new Set(problems)]) say('      ' + p)

  // the model cannot be fetched: the procedural stand must carry on
  await viewport(1440, 810, false)
  // fail only the data request; the script that holds the file's address must still load
  ws.addEventListener('message', ({ data }) => {
    const msg = JSON.parse(data)
    if (msg.method === 'Fetch.requestPaused') void send('Fetch.failRequest', { requestId: msg.params.requestId, errorReason: 'Failed' })
  })
  await send('Fetch.enable', { patterns: [{ urlPattern: '*hsm-fm-f4.glb', resourceType: 'Fetch' }] })
  await load()
  await scenario('f4Bearing')
  await advance(40)
  await click('.f4card__go')
  await sleep(3200)
  check((await f4()) === 'procedural' && (await shown('.callout__box')), 'blocked model: procedural F4 with its inspection still works')
  await send('Fetch.disable')
} finally {
  await send('Browser.close').catch(() => child.kill())
  ws.close()
  await sleep(1000)
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }).catch(() => say(`note: temp profile left at ${profile}`))
}
say(failures ? `${failures} FAILED` : 'ALL PASSED')
await writeFile(join(out, 'inspect-qa.log'), log.join('\n'))
process.exitCode = failures ? 1 : 0
