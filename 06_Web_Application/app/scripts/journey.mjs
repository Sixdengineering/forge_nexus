// Browser QA of the guided journey through the one world: chapters, the way in through the door,
// taking control, production at rest, reduced motion and phone. The parts are independent and can
// run side by side: route, control, entry, small. Without a name all four run.
// Needs the dev server at http://127.0.0.1:5173.  Usage: npm.cmd run qa:journey -- <outputDir> [part]
import { spawn } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const BASE = 'http://127.0.0.1:5173/'
const out = resolve(process.argv[2] ?? 'smoke-output')
const shots = join(out, 'screenshots')
const only = process.argv[3]
const part = (name) => !only || only === name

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
const text = (selector) => js(`document.querySelector('${selector}')?.textContent ?? ''`)
const sim = () => js(`(() => { const s = window.__sim.getState(); return { tick: s.tick, paused: s.paused } })()`)

// scroll positions of the chapters, as in src/world/journey.ts
const CHAPTER_AT = [0, 0.236, 0.536, 1]
const DOOR = { x: [106.5, 118.5], z: 42, top: 11.4 }

try {
  for (const domain of ['Runtime', 'Log', 'Network', 'Page']) await send(`${domain}.enable`)
  await mkdir(shots, { recursive: true })
  const open = async (plant = true) => {
    await send('Page.navigate', { url: 'about:blank' })
    await send('Page.navigate', { url: BASE })
    await until(`!!document.querySelector('.hero')?.dataset.progress`)
    check(await until(`document.querySelector('.journey__world').dataset.ready === 'true'`, 25000), 'the works are up')
    if (plant) await until(`document.querySelector('.journey__world').dataset.plant === 'true'`, 25000)
    await sleep(600)
  }
  const progress = () => js(`+document.querySelector('.hero').dataset.progress`)
  /** Scrolls to a share of the way and waits until the camera has flown there. */
  const scroll = async (q, wait = 250) => {
    await js(`window.scrollTo({ top: ${q} * (document.querySelector('.journey').offsetHeight - innerHeight), behavior: 'instant' })`)
    await until(`Math.abs(document.querySelector('.hero').dataset.progress - ${q}) < 0.0015`, 8000)
    await sleep(wait)
  }
  /** Waits until the journey has come to rest. */
  const settle = async () => {
    for (let last = -1, same = 0, i = 0; i < 120 && same < 4; i++) { const p = await progress(); same = p === last ? same + 1 : 0; last = p; await sleep(100) }
  }
  const name = () => text('.journey__name')
  const visible = (selector) => js(`(() => { const e = document.querySelector('${selector}'); if (!e) return false; for (let n = e; n && n !== document.body; n = n.parentElement) { const s = getComputedStyle(n); if (s.visibility === 'hidden' || +s.opacity < 0.5) return false } const r = e.getBoundingClientRect(); return r.width > 0 && r.left >= -1 && r.right <= innerWidth + 1 && r.top >= 0 && r.bottom <= innerHeight + 1 })()`)
  const overlap = (a, b) => js(`(() => { const a = document.querySelector('${a}').getBoundingClientRect(), b = document.querySelector('${b}').getBoundingClientRect(); return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top })()`)
  const camera = () => js('window.__mill.camera()')
  const place = async () => (await camera()).map((v) => v.toFixed(2)).join()
  const world = () => js('window.__mill.world()')
  const canvases = () => js(`document.querySelectorAll('canvas').length`)
  const pose = () => js('JSON.stringify([window.__mill.camera().map((v) => +v.toFixed(3)), window.__mill.fov()])')
  // records the camera on every frame while something plays
  const record = (ms) => js(`new Promise((done) => { const t = [], end = performance.now() + ${ms}
    const tick = (now) => { const [x, y, z] = window.__mill.camera(), w = window.__mill.world(); t.push([now, x, y, z, window.__mill.fov(), w.doors, w.inside, w.outer, +document.querySelector('.hero').dataset.progress]); now < end ? requestAnimationFrame(tick) : done(t) }
    requestAnimationFrame(tick) })`)
  const LANDMARKS = { F4: [34, 4.9, 3.4], crane: [22, 20.9, 6], floor: [30, 0, 13.2] }
  const marks = () => js(`JSON.stringify(Object.values(${JSON.stringify(LANDMARKS)}).map((p) => window.__mill.project(p)))`).then(JSON.parse)
  // only the 3D picture: every piece of interface is taken out of both frames alike
  const bare = async () => {
    await js(`(() => { const s = document.createElement('style'); s.id = 'bare'; s.textContent = 'body * { visibility: hidden !important } .plant-host, .plant-host * { visibility: visible !important } body { overflow: hidden }'; document.head.append(s) })()`)
    await sleep(60)
    const data = (await send('Page.captureScreenshot', { format: 'png' })).data
    await js(`document.querySelector('#bare').remove()`)
    return data
  }
  const changed = (a, b) => js(`(async () => { const load = (d) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = 'data:image/png;base64,' + d })
    const [p, q] = await Promise.all([load('${a}'), load('${b}')])
    const c = document.createElement('canvas'); c.width = p.width; c.height = p.height
    const g = c.getContext('2d'); g.drawImage(p, 0, 0); g.globalCompositeOperation = 'difference'; g.drawImage(q, 0, 0)
    const data = g.getImageData(0, 0, c.width, c.height).data; let n = 0
    for (let k = 0; k < data.length; k += 4) if (Math.max(data[k], data[k + 1], data[k + 2]) > 24) n++
    return (100 * n) / (c.width * c.height) })()`)


  // ---- chapters, and the way in ----
  if (part('route')) {
    await viewport(1440, 810, false)
    await open()
    check((await name()) === 'Steelworks' && (await text('.journey__number')).includes('01 / 04'), 'opens on chapter 01 / 04 Steelworks')
    check((await visible('h1')) && (await visible('.begin')) && (await visible('.explore')) && !(await js(`!!document.querySelector('.topbar nav')`)), 'headline, Begin journey and Explore freely; no extra navigation')
    check((await canvases()) === 1 && (await world()).inner === 0, 'one canvas, and nothing of the closed mill is drawn from the air')
    const aerial = await camera()
    await screenshot('1-steelworks.png')
    await click('.begin')
    await sleep(300)
    await settle()
    check((await name()) === 'Approach' && (await visible('.chapter--site h2')) && (await visible('.yard__next')), 'Begin journey reaches the approach with its campus link')
    const yard = await camera()
    check(yard[1] < aerial[1] - 100, 'the camera has come down beside the conveyor')
    await screenshot('2-site.png')
    await click('.yard__next')
    await sleep(300)
    await settle()
    check((await name()) === 'Campus' && (await visible('.map-label__box')) && (await visible('.chapter--mill h2')), 'the link leads to the campus with its mill label')
    check(!(await overlap('.chapter--mill h2', '.map-label__box')), 'campus title clears the mill label')
    const outside = await world()
    check(outside.doors > 0.99 && outside.inside === 0 && outside.inner > 0 && outside.inner < 90, `the open door shows a part of the mill (${outside.inner} pieces, door ${outside.doors})`)
    await screenshot('3-campus.png')
    const campus = await place()

    // into the mill in one take
    const flight = record(6500)
    await js(`document.querySelector('.button--enter').click()`)
    const take = await flight
    await settle()
    const cross = take.findIndex((f, i) => i && f[3] <= DOOR.z && take[i - 1][3] > DOOR.z)
    check(cross > 0 && take[cross][1] > DOOR.x[0] + 1 && take[cross][1] < DOOR.x[1] - 1 && take[cross][2] > 1.5 && take[cross][2] < DOOR.top - 1.5 && take[cross][5] === 1, `the camera passes through the open door at x ${take[cross]?.[1].toFixed(1)}, y ${take[cross]?.[2].toFixed(1)}`)
    const moving = take.slice(1).map((f, i) => ({ d: Math.hypot(f[1] - take[i][1], f[2] - take[i][2], f[3] - take[i][3]), lens: Math.abs(f[4] - take[i][4]) })).filter((m) => m.d > 0)
    // speed over a sixth of a second, so that one late frame is not taken for a jump
    let fastest = 0
    for (let i = 0, j = 0; i < take.length; i++) { while (take[i][0] - take[j][0] > 170) j++; if (take[i][0] - take[j][0] > 100) fastest = Math.max(fastest, Math.hypot(take[i][1] - take[j][1], take[i][2] - take[j][2], take[i][3] - take[j][3]) / (take[i][0] - take[j][0]) * 1000) }
    check(moving.length > 60 && fastest < 90 && Math.max(...moving.map((m) => m.lens)) < 0.6, `one continuous take: ${moving.length} moving frames, no cut (top speed ${fastest.toFixed(0)} m/s)`)
    const lit = take.map((f) => f[6])
    check(lit.every((v, i) => !i || (v >= lit[i - 1] - 1e-6 && v - lit[i - 1] < 0.35)) && lit.at(-1) > 0.95, 'the eye adapts to the hall gradually')
    check((await name()) === 'Mill reveal' && (await visible('.button--control')), 'Enter the mill ends inside and offers Take control')
    check((await world()).outer === 0, 'behind chapter 04 nothing of the outside is drawn')
    const machines = await js(`(() => { const texts = [...document.querySelectorAll('.button--control, .journey__count, .journey__nav')].map((e) => e.getBoundingClientRect())
      return [7, 16, 25, 34, 43].filter((x) => [1, 6, 12].some((y) => { const [px, py] = window.__mill.project([x, y, 0]); return texts.some((r) => px > r.left && px < r.right && py > r.top && py < r.bottom) })) })()`)
    check(machines.length === 0, `no control covers a finishing stand ${machines.join()}`)
    await screenshot('5-final.png')

    // back out the same way
    await scroll(0.7)
    const door = await place()
    await screenshot('4-door.png')
    await scroll(0.86)
    await scroll(0.7)
    check((await place()) === door, 'scrolling in and out again passes through the same place')
    await scroll(CHAPTER_AT[2])
    const again = [await place(), (await world()).inside]
    check(again[0] === campus && again[1] === 0, `scrolling back restores the same campus view and daylight (${campus} to ${again.join()})`)
    await click('.journey__back')
    await sleep(300)
    await settle()
    check((await name()) === 'Approach', 'Back steps one chapter')

    // the works run whether or not anyone scrolls
    const clock = () => js('window.__clock()')
    const t0 = await clock()
    await sleep(1200)
    const t1 = await clock()
    await scroll(1, 100)
    await scroll(CHAPTER_AT[2], 100)
    const t2 = await clock()
    check(t1 > t0 + 0.8 && t2 > t1, `production time runs on at rest and across chapters (${t0.toFixed(1)}, ${t1.toFixed(1)}, ${t2.toFixed(1)} s)`)
    await js('window.__sim.pause()')
    await sleep(200)
    const held = await clock()
    await scroll(0.8, 100)
    check((await clock()) === held, 'pause holds production while the camera still follows the scroll')
    await js('window.__sim.resume()')
  }

  // ---- chapter 04 into control ----
  if (part('control')) {
    await viewport(1920, 1080, false)
    await open()
    await scroll(1, 2500)
    await js('window.__sim.pause()')
    await sleep(900)
    await js(`void (window.__kept = document.querySelector('.journey__world canvas'))`)
    const before = { pose: await pose(), marks: await marks(), tick: (await sim()).tick, clock: await js('window.__clock()') }
    const lastFrame = await bare()
    await js(`document.querySelector('.button--control').click()`)
    await until(`!!document.querySelector('.stage canvas') && document.querySelector('.stage').dataset.ready === 'true'`)
    const after = { pose: await pose(), marks: await marks(), tick: (await sim()).tick, clock: await js('window.__clock()') }
    const firstFrame = await bare()
    check(await js(`window.__kept === document.querySelector('.stage canvas') && document.querySelectorAll('canvas').length === 1`), 'take control keeps the same canvas, and only one')
    check(before.pose === after.pose, `same camera position and lens (${before.pose} to ${after.pose})`)
    const drift = Math.max(...before.marks.map((p, i) => Math.hypot(p[0] - after.marks[i][0], p[1] - after.marks[i][1])))
    check(drift <= 2, `F4, the crane and a floor mark stay put (${drift.toFixed(2)} px)`)
    const differs = await changed(lastFrame, firstFrame)
    check(differs < 0.5, `last journey frame and first line frame match (${differs.toFixed(3)} % of pixels differ)`)
    check(before.tick === after.tick && before.clock === after.clock, 'simulation and production clocks carry over')
    await writeFile(join(shots, 'handover-before.png'), Buffer.from(lastFrame, 'base64'))
    await writeFile(join(shots, 'handover-after.png'), Buffer.from(firstFrame, 'base64'))
    await js('window.__sim.resume()')
    await sleep(2600)
    const settled = await marks()
    check(Math.abs(settled[0][0] - after.marks[0][0]) > 40 && (await pose()) === after.pose, 'the framing then eases aside for the panels without moving the camera')
    await js('history.back()')
    await sleep(2500)
    check((await name()) === 'Mill reveal' && (await js(`window.__kept === document.querySelector('.journey__world canvas')`)) && (await pose()) === before.pose, 'Back returns to chapter 04 with the same plant')
    await click('.button--explore')
    await sleep(2500)
    check((await js('location.hash')) === '#/line' && (await js(`document.querySelector('.modes [aria-pressed="true"]').dataset.mode`)) === 'explore' && (await pose()) === before.pose, 'Explore freely in chapter 04 explores that same view')
    await js(`window.__before = '${before.pose}'`)
  }

  // ---- other ways in ----
  if (part('entry')) {
    await viewport(1600, 900, false)
    await open(false)
    // straight to the end while the mill may still be loading
    await js(`window.scrollTo({ top: document.querySelector('.journey').offsetHeight, behavior: 'instant' })`)
    const wait = await record(1500)
    const early = await js(`document.querySelector('.journey__world').dataset.plant !== 'true'`)
    const drifting = wait.every((f) => f[3] > DOOR.z || f[5] === 1)
    check(drifting, `an early jump never passes a closed door${early ? ' (held outside while loading)' : ''}`)
    check(await until(`+document.querySelector('.hero').dataset.progress === 1`, 25000), 'and goes on in by itself once the mill is ready')
    await sleep(1500)
    const end = await pose()
    check((await world()).inside > 0.95, 'arriving inside, adapted to the hall')

    await open()
    await click('.journey__skip')
    await until(`document.querySelector('.stage')?.dataset.ready === 'true'`, 25000)
    await until(`window.__mill.camera()[2] < 40`, 9000)
    await sleep(3500)
    check((await js('location.hash')) === '#/line' && (await pose()) === end, 'Skip opens the same plant at the same view')

    await open(false)
    await js(`window.scrollTo({ top: document.querySelector('.journey').offsetHeight, behavior: 'instant' })`)
    await sleep(60)
    await js(`document.querySelector('.button--control').click()`)
    check(await until(`document.querySelector('.stage')?.dataset.ready === 'true' && !!document.querySelector('.stage canvas')`, 25000), 'taking control before the plant has arrived still works')

    await send('Page.navigate', { url: BASE + '#/campus' })
    await until(`!!document.querySelector('.campus canvas') && document.querySelector('.campus').dataset.ready === 'true'`, 25000)
    await sleep(1500)
    check((await visible('.campus .minimap')) && (await visible('.campus .map-label__box')), 'free campus view shows its map and mill label')
    await screenshot('campus.png')
    await click('.campus__enter')
    check(await until(`location.hash === '#/line' && document.querySelector('.stage')?.dataset.ready === 'true'`, 25000), 'Enter Mill from the campus reaches the plant')
    await sleep(4000)
    check((await pose()) === end && (await canvases()) === 1, 'it comes in by the door to the same view')
    await send('Page.navigate', { url: 'about:blank' })
    await send('Page.navigate', { url: BASE + '#/line' })
    await until(`document.querySelector('.stage')?.dataset.ready === 'true'`, 25000)
    await sleep(1200)
    check((await pose()) === end && (await world()).inside === 1, 'opening the line directly gives that view, lit as inside')
  }

  // ---- reduced motion and phone ----
  if (part('small')) {
    await viewport(1440, 810, false)
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
    await open()
    check((await js('document.getAnimations().length')) === 0, 'reduced motion: no animation')
    await js(`window.scrollTo(0, 0.3 * (document.querySelector('.journey').offsetHeight - innerHeight))`)
    await sleep(500)
    check((await progress()) === CHAPTER_AT[1], `reduced motion: the journey cuts between four stills (${await progress()})`)
    const jump = js(`new Promise((done) => { let worst = 0, last = performance.now(), end = last + 1600
      const tick = (now) => { worst = Math.max(worst, now - last); last = now; now < end ? requestAnimationFrame(tick) : done(worst) }
      requestAnimationFrame(tick); window.scrollTo(0, document.querySelector('.journey').offsetHeight) })`)
    say(`      longest frame on that cut: ${(await jump).toFixed(0)} ms`)
    await until(`document.querySelector('.hero').dataset.progress === '1.000'`, 9000)
    await sleep(600)
    const still = await pose()
    check((await progress()) === 1 && (await world()).inside === 1, 'reduced motion: chapter 04 is a still inside the mill')
    await js(`document.querySelector('.button--control').click()`)
    await sleep(1500)
    const taken = await pose()
    check(taken === still, `reduced motion: control is taken without a move (${still} to ${taken})`)
    await send('Emulation.setEmulatedMedia', { features: [] })

    await viewport(390, 844, true)
    await open()
    const phone = async (label, selectors) => {
      const bad = []
      for (const s of selectors) if (!(await visible(s))) bad.push(s)
      check(bad.length === 0 && (await js('document.documentElement.scrollWidth <= innerWidth')), `phone: ${label} fits ${bad.join()}`)
      await screenshot(`phone-${label}.png`)
    }
    await phone('heat', ['h1', '.begin', '.explore', '.journey__count'])
    await scroll(CHAPTER_AT[1])
    await phone('site', ['.chapter--site h2', '.yard__next', '.journey__count'])
    await scroll(CHAPTER_AT[2])
    await phone('campus', ['.chapter--mill h2', '.map-label__box', '.button--look', '.journey__count'])
    await scroll(0.7)
    await screenshot('phone-door.png')
    await scroll(1, 1200)
    await phone('final', ['.button--control', '.journey__count', '.journey__back'])
    check(!(await overlap('.button--control', '.journey__count')), 'phone: Take control clears the chapter counter')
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
await writeFile(join(out, `journey-${only ?? 'all'}.log`), log.join('\n'))
process.exitCode = failures ? 1 : 0
