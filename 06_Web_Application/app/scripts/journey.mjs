// M2F browser QA: the four-chapter homepage journey, desktop, reduced motion and phone.
// Needs the dev server at http://127.0.0.1:5173.  Usage: npm.cmd run qa:journey -- <outputDir>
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
  const at = (shot) => 0.2 + shot * 0.8
  const open = async () => {
    await send('Page.navigate', { url: 'about:blank' })
    await send('Page.navigate', { url: BASE })
    await until(`!!document.querySelector('.hero')?.dataset.progress`)
    await until(`document.querySelector('.journey__campus').dataset.ready === 'true'`, 20000)
    await sleep(1600)
  }
  const scroll = async (q, wait = 1400) => {
    await js(`window.scrollTo(0, ${q} * (document.querySelector('.journey').offsetHeight - innerHeight))`)
    await sleep(wait)
  }
  const name = () => text('.journey__name')
  const visible = (selector) => js(`(() => { const e = document.querySelector('${selector}'); if (!e) return false; for (let n = e; n && n !== document.body; n = n.parentElement) { const s = getComputedStyle(n); if (s.visibility === 'hidden' || +s.opacity < 0.5) return false } const r = e.getBoundingClientRect(); return r.width > 0 && r.left >= -1 && r.right <= innerWidth + 1 && r.top >= 0 && r.bottom <= innerHeight + 1 })()`)
  const overlap = (a, b) => js(`(() => { const a = document.querySelector('${a}').getBoundingClientRect(), b = document.querySelector('${b}').getBoundingClientRect(); return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top })()`)
  const camera = () => js('window.__campus.camera().map((v) => v.toFixed(2)).join()')

  await viewport(1440, 810, false)
  await open()
  check((await name()) === 'Heat' && (await text('.journey__number')).includes('01 / 04'), 'opens on chapter 01 / 04 Heat')
  check((await visible('h1')) && (await visible('.begin')) && (await visible('.explore')) && !(await js(`!!document.querySelector('.topbar nav')`)), 'headline, Begin journey and Explore freely; no extra navigation')
  check(await js(`(() => { const c = document.querySelector('.heat__fx'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 400) if (d[i]) return true; return false })()`), 'sparks and steam are drawn over the opening picture')
  await screenshot('1-heat.png')
  const before = await js(`getComputedStyle(document.querySelector('.layer--heat')).translate`)
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1300, y: 700 })
  await sleep(200)
  check(before !== (await js(`getComputedStyle(document.querySelector('.layer--heat')).translate`)), 'the picture shifts a little with the mouse')

  await click('.begin')
  await sleep(2600)
  check((await name()) === 'Site' && (await visible('.chapter--site h2')) && (await visible('.roofmark span')), 'Begin journey reaches the site with its HSM 01 marker')
  check(!(await visible('.heat')), 'the opening picture has gone')
  await screenshot('2-site.png')

  await scroll(at(0.16))
  await screenshot('transition.png')
  check((await js(`+getComputedStyle(document.querySelector('.layer--site')).opacity > 0.2 && +getComputedStyle(document.querySelector('.journey__campus')).opacity > 0.5`)), 'site picture and matched campus dissolve together')
  await scroll(at(0.045))
  await click('.roofmark')
  await sleep(2800)
  check((await name()) === 'Campus' && (await visible('.map-label__box')) && (await visible('.chapter--mill h2')), 'the marker leads to the campus with its mill label')
  check(!(await visible('.layer--site')), 'site picture and campus are not on screen together')
  check(!(await overlap('.chapter--mill h2', '.map-label__box')), 'campus title clears the mill label')
  await screenshot('3-campus.png')
  const pose = await camera()

  await click('.map-label__box')
  await sleep(3200)
  check((await name()) === 'Mill reveal' && (await visible('.button--control')), 'the mill label opens the hall and offers Take control')
  const machines = await js(`(() => { const texts = [...document.querySelectorAll('.button--control, .journey__count, .journey__nav')].map((e) => e.getBoundingClientRect())
    return window.__campus.machines().filter((m) => texts.some((r) => r.left < m.right && r.right > m.left && r.top < m.bottom && r.bottom > m.top)).map((m) => m.id) })()`)
  check(machines.length === 0, `no control covers a machine ${machines.join()}`)
  await screenshot('5-final.png')

  await scroll(at(0.66))
  check((await name()) === 'Mill reveal', 'the roof opening belongs to chapter 04')
  await screenshot('4-roof.png')
  await scroll(at(0.42), 1800)
  check((await camera()) === pose, 'scrolling back restores the same campus view')
  await click('.journey__back')
  await sleep(2600)
  check((await name()) === 'Site', 'Back steps one chapter')

  await scroll(1, 2500)
  await click('.button--control')
  await sleep(2500)
  check((await js('location.hash')) === '#/line' && (await js(`!!document.querySelector('.selector') && !!document.querySelector('.topbar nav')`)), 'Take control arrives in the line view')

  await send('Page.navigate', { url: BASE + '#/campus' })
  await until(`!!document.querySelector('.campus canvas')`)
  await sleep(2500)
  check((await visible('.campus .minimap')) && (await visible('.campus .map-label__box')), 'free campus view still shows its map and mill label')

  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  await open()
  check((await js('document.getAnimations().length')) === 0, 'reduced motion: no animation')
  await scroll(0.3, 500)
  const still = await js(`document.querySelector('.hero').dataset.progress`)
  check(still === at(0.045).toFixed(3), `reduced motion: the journey cuts between four stills (${still})`)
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
  await scroll(at(0.045))
  await phone('site', ['.chapter--site h2', '.roofmark span', '.journey__count'])
  await scroll(at(0.16))
  await screenshot('phone-transition.png')
  await scroll(at(0.42))
  await phone('campus', ['.chapter--mill h2', '.map-label__box', '.button--look', '.journey__count'])
  await scroll(1, 2200)
  await phone('final', ['.button--control', '.journey__count', '.journey__skip, .journey__back'])
  check(!(await overlap('.button--control', '.journey__count')), 'phone: Take control clears the chapter counter')

  check(problems.length === 0, `console clean, no external requests (${problems.length})`)
  for (const p of [...new Set(problems)]) say('      ' + p)
} finally {
  await send('Browser.close').catch(() => child.kill())
  ws.close()
  await sleep(1000)
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }).catch(() => say(`note: temp profile left at ${profile}`))
}
say(failures ? `${failures} FAILED` : 'ALL PASSED')
await writeFile(join(out, 'home-qa.log'), log.join('\n'))
process.exitCode = failures ? 1 : 0
