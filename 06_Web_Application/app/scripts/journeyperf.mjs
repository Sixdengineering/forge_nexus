// Cost of a frame at each chapter of the introduction (frame limit off, 1920x1080, dev server).
// Usage: node scripts/journeyperf.mjs <output.json>
import { spawn } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

const out = resolve(process.argv[2] ?? 'smoke-output/journey-perf.json')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const profile = await mkdtemp(join(tmpdir(), 'forge-jp-'))
const child = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', [
  '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--disable-extensions',
  '--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--force_high_performance_gpu',
  '--disable-frame-rate-limit', '--disable-gpu-vsync', 'about:blank',
])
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
ws.addEventListener('message', ({ data }) => {
  const msg = JSON.parse(data)
  if (msg.id) pending.get(msg.id)?.(msg)
})
const send = (method, params = {}) =>
  new Promise((res) => {
    const n = ++id
    pending.set(n, (m) => res(m.result))
    ws.send(JSON.stringify({ id: n, method, params }))
  })
const js = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.value
try {
  await send('Page.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, mobile: false, deviceScaleFactor: 1 })
  await send('Page.navigate', { url: 'http://127.0.0.1:5173/' })
  for (let i = 0; i < 100 && !(await js(`!!document.querySelector('.hero')?.dataset.progress`)); i++) await sleep(100)
  const report = {}
  for (const [name, p] of [['exterior', 0], ['middle', 0.5], ['line', 1]]) {
    await js(`window.scrollTo(0, ${p} * (document.querySelector('.journey').offsetHeight - innerHeight))`)
    await sleep(3000)
    report[name] = await js(`new Promise((done) => { const t = []; let last; const end = performance.now() + 5000
      const tick = (now) => { if (last) t.push(now - last); last = now; if (now < end) requestAnimationFrame(tick)
        else { t.sort((a, b) => a - b); done({ meanMs: +(t.reduce((s, v) => s + v, 0) / t.length).toFixed(3), p95Ms: +t[Math.floor(t.length * 0.95)].toFixed(3) }) } }
      requestAnimationFrame(tick) })`)
    report[name].campus = await js(`window.__mill ? { ...window.__mill.info(), ...window.__mill.world() } : null`)
  }
  await mkdir(dirname(out), { recursive: true })
  await writeFile(out, JSON.stringify(report, null, 2))
  console.log(JSON.stringify(report))
} finally {
  await send('Browser.close').catch(() => child.kill())
  ws.close()
  await sleep(800)
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }).catch(() => {})
}
