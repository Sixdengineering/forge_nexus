// Repeatable performance sample of the 3D line (1920x1080, headless Edge, dev server).
// Two passes: display-capped, and with the frame-rate limit off to compare the cost of a frame.
// Usage: npm.cmd run perf -- <output.json>
import { spawn } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

const out = resolve(process.argv[2] ?? 'smoke-output/perf.json')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const median = (values) => [...values].sort((a, b) => a - b)[values.length >> 1]

async function pass(uncapped) {
  const profile = await mkdtemp(join(tmpdir(), 'forge-perf-'))
  const child = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--disable-extensions',
    '--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--force_high_performance_gpu',
    ...(uncapped ? ['--disable-frame-rate-limit', '--disable-gpu-vsync'] : []), 'about:blank',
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
  const js = async (expression) =>
    (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.value
  const metrics = async () => Object.fromEntries((await send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]))

  try {
    await send('Performance.enable')
    await send('Page.enable')
    await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, mobile: false, deviceScaleFactor: 1 })
    await send('Page.navigate', { url: 'http://127.0.0.1:5173/#/line' })
    for (let i = 0; i < 200 && !(await js(`document.querySelector('.stage')?.dataset.ready === 'true'`)); i++) await sleep(100)
    await sleep(3000)
    const samples = []
    for (let n = 0; n < 3; n++) {
      const before = await metrics()
      const frames = await js(`new Promise((done) => { const t = []; let last; const end = performance.now() + 6000
        const tick = (now) => { if (last) t.push(now - last); last = now; if (now < end) requestAnimationFrame(tick)
          else { t.sort((a, b) => a - b); done({ frames: t.length, mean: t.reduce((s, v) => s + v, 0) / t.length, median: t[t.length >> 1], p95: t[Math.floor(t.length * 0.95)] }) } }
        requestAnimationFrame(tick) })`)
      const after = await metrics()
      samples.push({
        ...frames,
        scriptMsPerFrame: ((after.ScriptDuration - before.ScriptDuration) * 1000) / frames.frames,
        taskMsPerFrame: ((after.TaskDuration - before.TaskDuration) * 1000) / frames.frames,
      })
    }
    await send('HeapProfiler.collectGarbage')
    const result = Object.fromEntries(Object.keys(samples[0]).map((key) => [key, +median(samples.map((s) => s[key])).toFixed(3)]))
    result.heapMB = +((await metrics()).JSHeapUsedSize / 1048576).toFixed(1)
    result.renderer = await js('JSON.stringify(window.__mill.info())')
    return result
  } finally {
    await send('Browser.close').catch(() => child.kill())
    ws.close()
    await sleep(800)
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }).catch(() => {})
  }
}

const report = { capped: await pass(false), uncapped: await pass(true) }
await mkdir(dirname(out), { recursive: true })
await writeFile(out, JSON.stringify(report, null, 2))
console.log(JSON.stringify(report, null, 2))
