// Browser smoke test: drives headless Edge over the DevTools protocol. No extra dependencies.
// Needs the dev server at http://127.0.0.1:5173.  Usage: npm.cmd run smoke -- [screenshotDir]
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const BASE = 'http://127.0.0.1:5173/'
const shots = resolve(process.argv[2] ?? 'smoke-output')
const browser = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].find(existsSync)
if (!browser) throw new Error('No Edge or Chrome found')

const profile = await mkdtemp(join(tmpdir(), 'forge-smoke-'))
const child = spawn(browser, [
  '--headless=new',
  '--remote-debugging-port=0',
  '--remote-debugging-address=127.0.0.1',
  `--user-data-dir=${profile}`,
  '--no-first-run',
  '--disable-extensions',
  'about:blank',
])

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let failures = 0
const check = (ok, label) => {
  if (!ok) failures++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`)
}

async function connect() {
  for (let i = 0; i < 100; i++) {
    try {
      const [port] = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')
      const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
      const page = targets.find((t) => t.type === 'page')
      if (page) return new WebSocket(page.webSocketDebuggerUrl)
    } catch {
      // browser still starting
    }
    await sleep(100)
  }
  throw new Error('Browser did not start')
}

const ws = await connect()
await new Promise((r) => ws.addEventListener('open', r, { once: true }))
let id = 0
const pending = new Map()
const problems = []
ws.addEventListener('message', ({ data }) => {
  const msg = JSON.parse(data)
  if (msg.id) return pending.get(msg.id)?.(msg)
  const p = msg.params
  if (msg.method === 'Fetch.requestPaused')
    return void send('Fetch.failRequest', { requestId: p.requestId, errorReason: 'BlockedByClient' })
  if (msg.method === 'Runtime.consoleAPICalled' && ['error', 'warning', 'assert'].includes(p.type))
    problems.push(`console.${p.type}: ${p.args.map((a) => a.value ?? a.description).join(' ')}`)
  if (msg.method === 'Runtime.exceptionThrown') problems.push(`exception: ${p.exceptionDetails.text}`)
  if (msg.method === 'Log.entryAdded' && ['error', 'warning'].includes(p.entry.level))
    problems.push(`log.${p.entry.level}: ${p.entry.text}`)
  if (msg.method === 'Network.loadingFailed') problems.push(`request failed: ${p.errorText}`)
  if (msg.method === 'Network.responseReceived' && p.response.status >= 400)
    problems.push(`HTTP ${p.response.status}: ${p.response.url}`)
  if (msg.method === 'Network.requestWillBeSent' && !/^(http:\/\/127\.0\.0\.1:5173\/|data:|blob:http:\/\/127\.0\.0\.1:5173\/)/.test(p.request.url))
    problems.push(`external request: ${p.request.url}`)
})
const send = (method, params = {}) =>
  new Promise((res, rej) => {
    const n = ++id
    pending.set(n, (m) => (m.error ? rej(new Error(`${method}: ${m.error.message}`)) : res(m.result)))
    ws.send(JSON.stringify({ id: n, method, params }))
  })
const js = async (expression) =>
  (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.value

const view = () => js(`({ hash: location.hash, h1: document.querySelector('h1')?.textContent })`)
const onHome = async () => (await view()).h1 === 'Follow the steel'
const onLine = async () => {
  const v = await view()
  return v.h1 === 'HSM production line' && v.hash === '#/line'
}
const settle = () => sleep(350)
async function load(hash = '') {
  await send('Page.navigate', { url: 'about:blank' })
  await send('Page.navigate', { url: BASE + hash })
  for (let i = 0; i < 100 && !(await js(`!!document.querySelector('h1')`)); i++) await sleep(100)
  await js(`Promise.all([...document.images].map((i) => i.decode().catch(() => {})))`)
  await settle()
}
async function click(selector) {
  const { x, y } = await js(
    `(() => { const e = document.querySelector('${selector}'); e.scrollIntoView({block:'nearest'});
      const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })()`,
  )
  for (const type of ['mousePressed', 'mouseReleased'])
    await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 })
  await settle()
}
async function press(key, code, keyCode, text) {
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: keyCode, text })
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: keyCode })
  await settle()
}
async function screenshot(name) {
  const { data } = await send('Page.captureScreenshot', { format: 'png' })
  await writeFile(join(shots, name), Buffer.from(data, 'base64'))
}
const overflowX = () => js(`document.documentElement.scrollWidth - document.documentElement.clientWidth`)

try {
  await mkdir(shots, { recursive: true })
  for (const domain of ['Page', 'Runtime', 'Log', 'Network']) await send(`${domain}.enable`)
  console.log((await send('Browser.getVersion')).product)
  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `window.__shift = 0
      new PerformanceObserver((list) => { for (const e of list.getEntries()) window.__shift += e.value })
        .observe({ type: 'layout-shift', buffered: true })`,
  })

  for (const [width, height, mobile] of [
    [1920, 1080, false],
    [1280, 720, false],
    [390, 844, true],
    [320, 568, true],
  ]) {
    const size = `${width}x${height}`
    await send('Emulation.setDeviceMetricsOverride', { width, height, mobile, deviceScaleFactor: mobile ? 2 : 1 })
    await load()
    check(await onHome(), `${size} landing renders`)
    check((await overflowX()) <= 0, `${size} landing has no horizontal overflow`)
    check(
      await js(`document.querySelector('.button--explore').getBoundingClientRect().bottom <= innerHeight`),
      `${size} Explore freely visible without scrolling`,
    )
    const hero = await js(`(() => { const i = document.querySelector('.hero__image'); const h = document.querySelector('.hero')
      return { loaded: i.complete && i.naturalWidth === 1920 && i.naturalHeight === 1080 && !i.hidden, fit: getComputedStyle(i).objectFit,
        covers: h.offsetWidth >= document.documentElement.clientWidth && h.offsetHeight >= innerHeight,
        clear: document.querySelector('h1').getBoundingClientRect().top >= document.querySelector('.topbar').getBoundingClientRect().bottom } })()`)
    check(hero.loaded, `${size} hero image loaded`)
    check(hero.covers && hero.fit === 'cover', `${size} image fills the viewport without distortion`)
    check(hero.clear, `${size} headline clears the header`)
    check((await js('window.__shift')) < 0.01, `${size} layout is stable`)
    await screenshot(`landing-${size}.png`)
    await click('.button--explore')
    check(await onLine(), `${size} Explore freely opens HSM placeholder`)
    check((await overflowX()) <= 0, `${size} HSM view has no horizontal overflow`)
    await screenshot(`hsm-${size}.png`)
    await click('.back')
    check(await onHome(), `${size} Back returns to landing`)
  }

  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, mobile: false, deviceScaleFactor: 1 })
  await load()
  for (let i = 0; i < 8 && !(await js(`document.activeElement.classList.contains('button--explore')`)); i++)
    await press('Tab', 'Tab', 9)
  await press('Enter', 'Enter', 13, '\r')
  check(await onLine(), 'keyboard: Tab to Explore freely, then Enter')
  check(await js(`document.activeElement.tagName === 'H1'`), 'focus moves to the new heading')
  await press('Escape', 'Escape', 27)
  check(await onHome(), 'Escape returns to landing')

  await click('.button--explore')
  await js('history.back()')
  await settle()
  check(await onHome(), 'browser Back returns to landing')
  await js('history.forward()')
  await settle()
  check(await onLine(), 'browser Forward returns to HSM view')

  await load('#/line')
  check(await onLine(), 'direct load of #/line')
  await click('.back')
  check(await onHome(), 'Back after direct load goes to landing')

  check(
    await js(`document.getAnimations().every((a) => a.effect.getTiming().iterations !== Infinity)`),
    'no looping CSS animation on the landing page',
  )
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  await load()
  check((await js('document.getAnimations().length')) === 0, 'reduced motion stops all animation')

  check(problems.length === 0, `console and network clean (${problems.length} problems)`)
  for (const p of problems) console.log('      ' + p)

  // Last, because blocking the image deliberately produces a failed request.
  await send('Network.setCacheDisabled', { cacheDisabled: true })
  // Fail image requests only; a URL pattern would also block Vite's JS module for the same file.
  await send('Fetch.enable', { patterns: [{ resourceType: 'Image' }] })
  await load()
  check(
    (await onHome()) && (await js(`document.querySelector('.hero__image').hidden`)),
    'blocked image falls back to plain background with content intact',
  )
} finally {
  await send('Browser.close').catch(() => child.kill())
  ws.close()
  await sleep(1000)
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }).catch(() =>
    console.log(`note: temp profile left at ${profile}`),
  )
}
console.log(failures ? `${failures} FAILED` : 'ALL PASSED')
process.exitCode = failures ? 1 : 0
