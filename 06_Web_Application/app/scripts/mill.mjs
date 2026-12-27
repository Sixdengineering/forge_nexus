// M1B browser QA for the 3D line, driven over the DevTools protocol in headless Edge.
// Needs the dev server at http://127.0.0.1:5173.  Usage: npm.cmd run qa:mill -- <outputDir>
import { spawn } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const BASE = 'http://127.0.0.1:5173/'
const out = resolve(process.argv[2] ?? 'smoke-output')
const shots = join(out, 'screenshots')
const IDS = ['HSM-FUR-01', 'HSM-DSC-01', 'HSM-RGH-01', 'HSM-FM-01', 'HSM-COL-01', 'HSM-COIL-01']
const NAMES = ['Reheating furnace', 'Descaler', 'Roughing mill', 'Finishing mill', 'Run-out cooling table', 'Downcoiler']

const profile = await mkdtemp(join(tmpdir(), 'forge-mill-'))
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
const ready = () => until(`document.querySelector('.stage')?.dataset.ready === 'true'`)
async function load(hash = '#/line', wait = true) {
  await send('Page.navigate', { url: 'about:blank' })
  await send('Page.navigate', { url: BASE + hash })
  await until(`!!document.querySelector('h1')`)
  if (wait) {
    await ready()
    await sleep(900)
  }
}
const viewport = (width, height, mobile) =>
  send('Emulation.setDeviceMetricsOverride', { width, height, mobile, deviceScaleFactor: mobile ? 2 : 1 })
const screenshot = async (name) =>
  writeFile(join(shots, name), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'))
const rect = (selector) =>
  js(`(() => { const r = document.querySelector('${selector}').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } })()`)
const mouse = (type, x, y, extra = {}) => send('Input.dispatchMouseEvent', { type, x, y, ...extra })
async function clickAt(x, y) {
  await mouse('mouseMoved', x, y)
  await mouse('mousePressed', x, y, { button: 'left', clickCount: 1 })
  await mouse('mouseReleased', x, y, { button: 'left', clickCount: 1 })
}
async function click(selector) {
  await js(`document.querySelector('${selector}').scrollIntoView({ block: 'nearest' })`)
  const r = await rect(selector)
  await clickAt(r.x + r.w / 2, r.y + r.h / 2)
}
const camera = () => js('window.__mill.camera()')
const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const heading = () => js(`document.querySelector('.panel h2').textContent`)
const labelState = () =>
  js(`(() => { const s = document.querySelector('.stage').getBoundingClientRect()
    const boxes = [...document.querySelectorAll('.pin')].filter((p) => getComputedStyle(p).visibility === 'visible')
      .map((p) => p.querySelector('.pin__box').getBoundingClientRect())
    const overlaps = boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top)).length
    const clipped = boxes.filter((b) => b.left < s.left || b.right > s.right || b.top < s.top || b.bottom > s.bottom).length
    return { visible: boxes.length, overlaps, clipped } })()`)
const overflowX = () => js(`document.documentElement.scrollWidth - document.documentElement.clientWidth`)
async function frameTimes(ms) {
  return js(`new Promise((done) => { const t = []; let last; const end = performance.now() + ${ms}
    const tick = (now) => { if (last) t.push(now - last); last = now; if (now < end) requestAnimationFrame(tick)
      else { t.sort((a, b) => a - b); done({ frames: t.length, median: t[t.length >> 1], p95: t[Math.floor(t.length * 0.95)] }) } }
    requestAnimationFrame(tick) })`)
}

try {
  await mkdir(shots, { recursive: true })
  for (const domain of ['Page', 'Runtime', 'Log', 'Network', 'Performance']) await send(`${domain}.enable`)
  say((await send('Browser.getVersion')).product)

  for (const [width, height, mobile] of [[1920, 1080, false], [1280, 720, false], [390, 844, true]]) {
    const size = `${width}x${height}`
    await viewport(width, height, mobile)
    await load()
    check(await js(`document.querySelectorAll('.stage canvas').length === 1`), `${size} one WebGL canvas, ready`)
    check((await overflowX()) <= 0, `${size} no horizontal overflow`)
    const labels = await labelState()
    // M4A.5: the 600 m hall does not fit one eye-level frame; all six are checked in the full-line view
    check(labels.visible >= 4 && !labels.overlaps && !labels.clipped, `${size} overview labels ${JSON.stringify(labels)}`)
    await screenshot(`${size}-0-overview.png`)
    const home = await camera()
    say(`      ${size} renderer info ${JSON.stringify(await js('window.__mill.info()'))}`)

    for (let i = 0; i < 6; i++) {
      const before = await camera()
      await click(`.selector [data-asset="${IDS[i]}"]`)
      await sleep(1700)
      const moved = gap(before, await camera())
      const state = await labelState()
      check((await heading()) === NAMES[i] && moved > 0.5, `${size} select ${NAMES[i]}: panel and camera follow`)
      check(!state.overlaps && !state.clipped && (await js(`getComputedStyle(document.querySelector('.pin--selected')).visibility === 'visible'`)),
        `${size} ${NAMES[i]} labels ${JSON.stringify(state)}`)
      if (mobile) await js('window.scrollTo(0, 0)')
      await screenshot(`${size}-${i + 1}-${IDS[i]}.png`)
    }
    await click('.reset')
    await sleep(1700)
    check(gap(await camera(), home) < 0.3 && (await heading()) === 'Hot strip mill', `${size} Reset camera restores overview`)
  }

  await viewport(1280, 720, false)
  await load()
  const home = await camera()
  const stage = await rect('.stage')
  const cx = stage.x + stage.w / 2
  const cy = stage.y + stage.h * 0.8

  await mouse('mousePressed', cx, cy, { button: 'left', clickCount: 1 })
  for (let i = 1; i <= 12; i++) await mouse('mouseMoved', cx + i * 25, cy - i * 4, { button: 'left', buttons: 1 })
  await mouse('mouseReleased', cx + 300, cy - 48, { button: 'left', clickCount: 1 })
  await sleep(900)
  check(gap(await camera(), home) > 3, 'mouse drag orbits')
  check((await heading()) === 'Hot strip mill', 'orbit drag does not select equipment')
  await screenshot('interaction-orbit.png')
  for (const direction of [1, -1]) {
    for (let n = 0; n < 3; n++) {
      const from = cx - direction * 250
      await mouse('mousePressed', from, cy, { button: 'left', clickCount: 1 })
      for (let i = 1; i <= 10; i++) await mouse('mouseMoved', from + direction * i * 50, cy, { button: 'left', buttons: 1 })
      await mouse('mouseReleased', from + direction * 500, cy, { button: 'left', clickCount: 1 })
    }
    await sleep(900)
    const [x, , z] = await camera()
    check(z > -12, `orbit stops before the back of the building (${direction > 0 ? 'right' : 'left'} drag, camera x ${x.toFixed(0)}, z ${z.toFixed(0)})`)
    await screenshot(`interaction-orbit-limit-${direction > 0 ? 'a' : 'b'}.png`)
  }

  const distance = async () => Math.hypot(...(await camera()))
  const beforeZoom = await distance()
  for (let i = 0; i < 5; i++) await mouse('mouseWheel', cx, cy - 100, { deltaX: 0, deltaY: -240 })
  await sleep(900)
  check((await distance()) < beforeZoom - 3, 'scroll wheel zooms in')
  await screenshot('interaction-zoom.png')

  // Click the machine itself (just under its anchor dot), not the label or a button. Done from the
  // full-line camera, the one view that holds all six.
  await load()
  await click('.tool--cameras')
  await click('.popover [data-view="line"]')
  await sleep(2200)
  const all = await labelState()
  check(all.visible === 6 && !all.overlaps && !all.clipped, `full-line view labels all six ${JSON.stringify(all)}`)
  for (const [i, assetId] of IDS.entries()) {
    await click('.reset')
    await sleep(1500)
    const p = await js(`(() => { const d = document.querySelector('.pin__box[data-asset="${assetId}"]').parentElement.querySelector('.pin__dot').getBoundingClientRect(); return { x: d.x + 4, y: d.y + 4 } })()`)
    // machines are small from here: just under the dot
    await clickAt(p.x, p.y + 6)
    await sleep(200)
    check((await heading()) === NAMES[i], `clicking the 3D ${NAMES[i]} selects it`)
  }
  await click('.reset')
  await sleep(1500)
  await click('.pin__box[data-asset="HSM-COL-01"]')
  await sleep(200)
  check((await heading()) === 'Run-out cooling table', 'clicking a label selects it')

  await click('.reset')
  await sleep(1500)
  const start = await camera()
  await click('.selector [data-asset="HSM-FUR-01"]')
  await sleep(500)
  const mid = await camera()
  await screenshot('interaction-transition-mid.png')
  await sleep(1500)
  const end = await camera()
  check(gap(start, mid) > 0.5 && gap(mid, end) > 0.5, 'camera focus is a smooth flight, not a jump')

  await click('.back')
  await sleep(300)
  check((await heading()) === 'Hot strip mill' && (await js('location.hash')) === '#/line', 'Back from a selection returns to the whole line')
  await click('.back')
  await sleep(500)
  check((await js(`document.querySelector('h1').textContent`)).startsWith('Follow'), 'second Back returns to landing')
  await load()
  await click('.mill__bar a[href="#/"]')
  await sleep(500)
  check((await js(`document.querySelector('h1').textContent`)).startsWith('Follow'), 'Home returns to landing')

  // Repeated entry and exit inside one page session.
  await load('#/')
  const counts = []
  let heapStart
  for (let i = 0; i < 12; i++) {
    await click('.button--explore')
    await ready()
    await until(`document.querySelector('.stage').dataset.f4 === 'model'`)
    await sleep(350)
    // the first visit may also have drawn the stand that stood in while the model arrived
    if (i > 0) counts.push(await js('window.__mill.info().geometries'))
    await click('.mill__bar a[href="#/"]')
    await until(`!document.querySelector('.stage')`)
    await sleep(250)
    if (i === 1 || i === 11) {
      await send('HeapProfiler.collectGarbage')
      const used = (await send('Performance.getMetrics')).metrics.find((m) => m.name === 'JSHeapUsedSize').value / 1048576
      if (i === 1) heapStart = used
      else say(`      JS heap after 2 and 12 visits: ${heapStart.toFixed(1)} MB, ${used.toFixed(1)} MB`)
    }
  }
  check(new Set(counts).size === 1, `12 entries and exits, geometry count steady after the first (${[...new Set(counts)]})`)
  // the one world shows its outside on the home page; the mill behind its closed doors costs nothing
  await until(`window.__mill.world().doors === 0`)
  await sleep(300)
  const away = await js('window.__mill.world()')
  check(!(await js('!!document.querySelector(".stage canvas")')) && away.inner === 0 && away.outer > 0, `off the line view nothing of the plant is drawn (${away.inner} inside, ${away.outer} outside)`)

  // Touch: one finger orbits, two fingers pinch.
  await viewport(390, 844, true)
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
  await load()
  // the canvas now runs behind the floating panels: touch the open part of it, under the tools
  // and above the section buttons
  const ty = ((await rect('.toolbar')).y + (await rect('.toolbar')).h + (await rect('.selector')).y) / 2
  const touch = (type, points) => send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], i) => ({ x, y, id: i })) })
  const t0 = await camera()
  await touch('touchStart', [[120, ty]])
  for (let i = 1; i <= 10; i++) await touch('touchMove', [[120 + i * 16, ty]])
  await touch('touchEnd', [])
  await sleep(900)
  check(gap(await camera(), t0) > 2, 'touch drag orbits')
  const d0 = await distance()
  await touch('touchStart', [[170, ty], [220, ty]])
  for (let i = 1; i <= 10; i++) await touch('touchMove', [[170 - i * 12, ty], [220 + i * 12, ty]])
  await touch('touchEnd', [])
  await sleep(900)
  check((await distance()) < d0 - 3, 'two-finger pinch zooms')
  check((await js('window.scrollY')) === 0, 'touch gestures on the 3D view do not scroll the page')
  await screenshot('interaction-touch.png')
  await js('window.scrollTo(0, document.body.scrollHeight)')
  await screenshot('390x844-panel.png')
  await send('Emulation.setTouchEmulationEnabled', { enabled: false })

  await viewport(1280, 720, false)
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  await load()
  await click('.selector [data-asset="HSM-RGH-01"]')
  await sleep(150)
  const r1 = await camera()
  await sleep(900)
  check(gap(r1, await camera()) < 0.01, 'reduced motion: camera jumps with no flight')
  await screenshot('reduced-motion-rougher.png')
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] })

  // Performance on this machine.
  await viewport(1920, 1080, false)
  const t = Date.now()
  await load('#/line', false)
  await ready()
  say(`      time to first 3D frames after navigation (dev server): ${Date.now() - t} ms`)
  await sleep(1500)
  say(`      renderer: ${await js(`(() => { const g = document.createElement('canvas').getContext('webgl2'); const e = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER) })()`)}`)
  say(`      1920x1080 overview frame interval ms: ${JSON.stringify(await frameTimes(5000))}`)

  check(problems.length === 0, `console and network clean (${problems.length} problems)`)
  for (const p of [...new Set(problems)]) say('      ' + p)

  // Failure handling, last because it provokes errors on purpose.
  await viewport(1280, 720, false)
  await load()
  await js(`document.querySelector('.stage canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()`)
  check(await until(`!!document.querySelector('.stage__fallback')`, 4000), 'lost WebGL context shows the fallback')
  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `const real = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (type, ...rest) { return String(type).includes('webgl') ? null : real.call(this, type, ...rest) }`,
  })
  await load('#/line', false)
  await sleep(600)
  check(await js(`!!document.querySelector('.stage__fallback') && !document.querySelector('.stage canvas')`), 'no WebGL: fallback message, no canvas')
  await click('.selector [data-asset="HSM-FM-01"]')
  check((await heading()) === 'Finishing mill', 'no WebGL: sections still selectable')
  await screenshot('fallback-no-webgl.png')
} finally {
  await send('Browser.close').catch(() => child.kill())
  ws.close()
  await sleep(1000)
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }).catch(() => say(`note: temp profile left at ${profile}`))
}
say(failures ? `${failures} FAILED` : 'ALL PASSED')
await writeFile(join(out, 'mill-qa.log'), log.join('\n'))
process.exitCode = failures ? 1 : 0
