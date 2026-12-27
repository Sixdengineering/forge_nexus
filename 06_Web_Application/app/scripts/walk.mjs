// Browser QA for walking the factory floor: mouse look and its release, keys, collision, stairs,
// inspection and the way back, reset, loss of the window, touch and reduced motion.
// Needs the dev server at http://127.0.0.1:5173.  Usage: node scripts/walk.mjs [outputDir] [part]
import { spawn } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const BASE = 'http://127.0.0.1:5173/'
const out = resolve(process.argv[2] ?? 'smoke-output')
const only = process.argv[3]
const part = (name) => !only || only.split(',').includes(name)
const profile = await mkdtemp(join(tmpdir(), 'forge-walk-'))
const child = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', [
  '--headless=new', '--remote-debugging-port=0', '--remote-debugging-address=127.0.0.1', `--user-data-dir=${profile}`,
  '--no-first-run', '--disable-extensions', '--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--force_high_performance_gpu', 'about:blank',
])
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let failures = 0
const check = (ok, label) => {
  if (!ok) failures++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`)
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
  const m = JSON.parse(data)
  if (m.id) return pending.get(m.id)?.(m)
  if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) problems.push(m.params.args.map((a) => a.value ?? a.description).join(' '))
  if (m.method === 'Runtime.exceptionThrown') problems.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text)
})
const send = (method, params = {}) => new Promise((res, rej) => { const n = ++id; pending.set(n, (m) => (m.error ? rej(new Error(`${method}: ${m.error.message}`)) : res(m.result))); ws.send(JSON.stringify({ id: n, method, params })) })
const js = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
  if (r.exceptionDetails) throw new Error(`${expression}: ${r.exceptionDetails.exception?.description}`)
  return r.result.value
}
const until = async (expression, ms = 20000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(50)) if (await js(expression).catch(() => false)) return true; return false }
const camera = () => js('window.__mill.camera()')
const gap = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2])
const has = (selector) => js(`!!document.querySelector('${selector}')`)
const seen = (selector) => js(`(() => { const e = document.querySelector('${selector}'); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility === 'visible' && r.left >= 0 && r.right <= innerWidth + 1 && r.top >= 0 && r.bottom <= innerHeight + 1 })()`)
const click = async (selector) => {
  const [x, y] = await js(`(() => { const r = document.querySelector('${selector}').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] })()`)
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, ...(type === 'mouseMoved' ? {} : { button: 'left', clickCount: 1 }) })
  await sleep(150)
}
const CODES = { Escape: 27, ShiftLeft: 16 }
const key = (code, type) => send('Input.dispatchKeyEvent', { type, code, key: code === 'Escape' ? 'Escape' : code === 'ShiftLeft' ? 'Shift' : code.slice(3).toLowerCase(), windowsVirtualKeyCode: CODES[code] ?? code.charCodeAt(3) })
const tap = async (code) => { await key(code, 'keyDown'); await key(code, 'keyUp'); await sleep(120) }
const hold = async (codes, ms) => { for (const c of codes) await key(c, 'keyDown'); await sleep(ms); for (const c of codes) await key(c, 'keyUp'); await sleep(350) }
const locked = () => js(`!!document.pointerLockElement`)
/** Turns the head as the locked mouse would. */
const turn = (dx, dy = 0) => js(`document.dispatchEvent(new MouseEvent('mousemove', { movementX: ${dx}, movementY: ${dy}, bubbles: true }))`)
const shot = async (name) => writeFile(join(out, name), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'))
const floor = async () => {
  await send('Page.navigate', { url: 'about:blank' })
  await send('Page.navigate', { url: BASE + '#/line' })
  await until(`document.querySelector('.stage')?.dataset.ready === 'true'`, 40000)
  await sleep(500)
  await click('.tool--cameras')
  await click('.popover [data-view="floor"]')
  await until(`Math.abs(window.__mill.camera()[1] - 1.7) < 0.01`, 6000)
  await sleep(400)
}
/** Puts the visitor somewhere through the page's own movement code. */
const reach = (from) => js(`(() => { const { floorAt } = window.__walk
  // every place that can be walked to from the start, on a half-metre grid, stairs included
  const seen = new Map(), list = [${JSON.stringify(from)}], K = (p) => Math.round(p[0] * 4) + ',' + Math.round(p[1] * 4) + ',' + Math.round(p[2] * 2)
  seen.set(K(list[0]), 1)
  for (let i = 0; i < list.length && i < 900000; i++) { const [x, z, y] = list[i]
    for (const [dx, dz] of [[.25, 0], [-.25, 0], [0, .25], [0, -.25]]) { const h = floorAt(x + dx, z + dz, y); if (h === null) continue; const p = [x + dx, z + dz, h], k = K(p); if (!seen.has(k)) { seen.set(k, 1); list.push(p) } } }
  const near = (x, z, y) => list.some((p) => Math.abs(p[0] - x) < 1 && Math.abs(p[1] - z) < 1 && Math.abs(p[2] - y) < .6)
  return { cells: list.length, outside: list.filter((p) => Math.abs(p[0]) > 297.01 || p[1] > 40.01 || p[1] < -28.01).length,
    drive: near(-38, -16, 0), bridge: near(-38, 0, 5.4), gallery: near(0, 39, 6.45), cooling: near(120, 3.5, 6.9), stand: near(11.5, 4.4, 5.2), cabin: near(-1.5, 25, 4.2), east: near(285, 21.4, 0), west: near(-238, 21.4, 0) } })()`)

try {
  await mkdir(out, { recursive: true })
  for (const d of ['Runtime', 'Page']) await send(`${d}.enable`)
  // Headless Edge refuses pointer lock for every page (WrongDocumentError), so the suite puts a
  // stand-in for that one browser call in place: same events, same order. The real thing has to
  // be tried in a window.
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { let held = null
    const tell = () => document.dispatchEvent(new Event('pointerlockchange'))
    Object.defineProperty(Document.prototype, 'pointerLockElement', { configurable: true, get: () => held })
    Element.prototype.requestPointerLock = function () { held = this; setTimeout(tell); return Promise.resolve() }
    Document.prototype.exitPointerLock = () => { if (held) { held = null; setTimeout(tell) } } })()` })
  await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, mobile: false, deviceScaleFactor: 1 })
  await send('Emulation.setFocusEmulationEnabled', { enabled: true })

  if (part('look')) {
    await floor()
    const start = await camera()
    check((await seen('.walkhud__start')) && !(await locked()), 'the floor view offers the walk and does not take the mouse by itself')
    await click('.walkhud__start')
    check(await until(`!!document.pointerLockElement`, 3000), 'a click takes the mouse')
    check((await seen('.walkhud__bar button')) && !(await seen('.toolbar')) && !(await seen('.selector')) && !(await seen('.mill__bar')) && (await seen('.walkhud__bar .badge')), 'panels are put away; Exit walk and the simulated-data label stay')
    await sleep(500)
    await shot('walk-start.png')
    // forward is where the visitor looks
    await hold(['KeyW'], 700)
    const one = await camera()
    const first = Math.atan2(one[0] - start[0], one[2] - start[2])
    await hold(['KeyS'], 700)
    await turn(-374)
    for (let i = 0; i < 5; i++) await turn(-125)
    await sleep(120)
    const from = await camera()
    await hold(['KeyW'], 700)
    const two = await camera()
    const bend = Math.abs(Math.atan2(Math.sin(Math.atan2(two[0] - from[0], two[2] - from[2]) - first), Math.cos(Math.atan2(two[0] - from[0], two[2] - from[2]) - first)))
    check(gap(start, one) > 1.8 && gap(from, two) > 1.5 && Math.abs(bend - (140 + 625) * 0.0021) < 0.12, `W goes where the view points (turned ${bend.toFixed(2)} rad)`)
    for (let i = 0; i < 40; i++) await turn(0, -130)
    await hold(['KeyW'], 300)
    check(Math.abs((await camera())[1] - 1.7) < 0.01, 'looking straight up does not lift the visitor off the floor')
    for (let i = 0; i < 9; i++) await turn(0, 90)
    // speeds
    await tap('KeyR')
    await sleep(300)
    check(gap(await camera(), start) < 0.05, 'R returns to the clear starting place')
    const pace = async (codes) => { const a = await camera(); for (const c of codes) await key(c, 'keyDown'); await sleep(450); const b = await camera(); const t0 = await js('performance.now()'); await sleep(350); const c = await camera(); const t1 = await js('performance.now()'); for (const k of codes) await key(k, 'keyUp'); await sleep(350); await tap('KeyR'); await sleep(200); return [gap(b, c) / ((t1 - t0) / 1000), a] }
    const [walk] = await pace(['KeyD'])
    const [diagonal] = await pace(['KeyS', 'KeyD'])
    // hurrying covers more ground, so it goes away from the line fence
    const [run] = await pace(['ShiftLeft', 'KeyA'])
    check(walk > 3 && walk < 5 && Math.abs(diagonal - walk) < 0.8 && run > walk * 1.7, `walk ${walk.toFixed(1)}, diagonal ${diagonal.toFixed(1)}, hurry ${run.toFixed(1)} m/s`)
    await key('KeyD', 'keyDown')
    await sleep(250)
    await js(`window.dispatchEvent(new Event('blur'))`)
    await sleep(500)
    const rest = await camera()
    await sleep(300)
    check(gap(rest, await camera()) < 0.01, 'losing the window stops the walk: no key sticks')
    await key('KeyD', 'keyUp')
    const clock = await js('window.__clock()')
    await sleep(300)
    check((await js('window.__clock()')) > clock, 'production keeps running')
    await js(`document.exitPointerLock()`)
    check(await until(`document.querySelector('.toolbar')?.getBoundingClientRect().width > 0 && !document.querySelector('.walkhud__start')`, 3000), 'Escape gives the mouse back and leaves for the overview, panels restored')
  }

  if (part('places')) {
    await floor()
    check(await until('window.__walk.solid.ready', 30000), 'the plant has been taken in as solid')
    const r = await reach([43.5, 15.5, 0])
    check(r.outside === 0, 'no way through the outer walls')
    check(r.east && r.west, `the floor is open from the furnace to the dispatch end (${r.cells} places)`)
    for (const place of ['bridge', 'drive', 'gallery', 'cooling', 'stand', 'cabin']) check(r[place], `on foot to the ${place}`)
    const inside = await js(`[[7, 0], [25, 3], [-115, 0], [-212, 0], [115, 0], [198, 0], [7, 16], [4, 31], [14, 30.2]].filter(([x, z]) => window.__walk.floorAt(x, z, 0) !== null)`)
    // a place in the coil rows is empty now and then
    const rows = await js(`(() => { let n = 0, shut = 0; for (let x = 226; x < 290; x += .5) { n++; if (window.__walk.floorAt(x, 29.6, 0) === null) shut++ } return shut / n })()`)
    check(inside.length === 0 && rows > 0.6, `machines, roll sets, pumps and coils are solid ${JSON.stringify(inside)} (${(rows * 100).toFixed(0)} % of a coil row)`)
  }

  if (part('inspect')) {
    await floor()
    check(await until(`/F4/.test(document.querySelector('.walkhud__near')?.textContent ?? '')`, 4000) || (await has('.walkhud__near')), `a machine close by is offered (${await js(`document.querySelector('.walkhud__near')?.textContent`)})`)
    await click('.walkhud__start')
    await until(`!!document.pointerLockElement`, 3000)
    await hold(['KeyW'], 500)
    for (let i = 0; i < 2; i++) await turn(60)
    await sleep(250)
    const name = await js(`document.querySelector('.walkhud__near')?.textContent`)
    const pose = async () => js(`JSON.stringify([window.__mill.camera(), window.__mill.project([34, 5, 3])].flat().map((v) => +v.toFixed(1)))`)
    const before = await pose()
    await tap('KeyE')
    await sleep(1700)
    check(!(await locked()) && (await seen('.inspector')) && (await seen('.backline--walk')), `E inspects (${name}), gives the mouse back and shows its readings`)
    await shot('walk-inspect.png')
    await tap('Escape')
    await sleep(1900)
    check((await pose()) === before, `Escape returns to the same spot and view (${before} to ${await pose()})`)
    await tap('KeyE')
    await sleep(1500)
    await click('.backline--walk')
    await sleep(1900)
    check((await pose()) === before && (await locked()), 'so does Back to the walk, which takes the mouse again')
    await js(`location.hash = '#/campus'`)
    await sleep(900)
    check(!(await locked()), 'changing page gives the mouse back')
  }

  if (part('touch')) {
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, mobile: true, deviceScaleFactor: 2 })
    await send('Emulation.setTouchEmulationEnabled', { enabled: true })
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }, { name: 'pointer', value: 'coarse' }] })
    await floor()
    await js(`document.querySelector('.walkhud__start').click()`)
    await sleep(500)
    check(!(await locked()) && (await seen('.walkpad')) && (await seen('.walkhud__bar button')), 'touch: the pad and Exit are on screen, the mouse is not asked for')
    await shot('walk-phone.png')
    const a = await camera()
    await js(`(() => { const b = document.querySelector('[data-walk="KeyS"]'); b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); setTimeout(() => b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })), 800) })()`)
    await sleep(1200)
    check(gap(a, await camera()) > 1.5, 'reduced motion: the pad still walks')
    await js(`document.querySelector('.walkhud__bar button').click()`)
    await sleep(500)
    check(!(await has('.walkpad')), 'Exit walk leaves')
  }
  check(problems.length === 0, `no console problems ${problems.slice(0, 3).join(' | ').slice(0, 500)}`)
} catch (error) {
  failures++
  console.log('ERROR', error.message)
} finally {
  await send('Browser.close').catch(() => child.kill())
  ws.close()
  await sleep(500)
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {})
}
console.log(failures ? `${failures} failed` : 'all passed')
process.exit(failures ? 1 : 0)
