// Remakes the two stills that stand in for the 3D view while it loads or where it cannot run,
// from the site itself: chapters 01 and 02 without the interface. Needs the dev server.
// Usage: node scripts/posters.mjs
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const profile = await mkdtemp(join(tmpdir(), 'forge-poster-'))
const child = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--disable-extensions', '--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--force_high_performance_gpu', 'about:blank'])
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
ws.addEventListener('message', ({ data }) => { const m = JSON.parse(data); pending.get(m.id)?.(m) })
const send = (method, params = {}) => new Promise((res) => { const n = ++id; pending.set(n, (m) => res(m.result)); ws.send(JSON.stringify({ id: n, method, params })) })
const js = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.value
try {
  await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, mobile: false, deviceScaleFactor: 1 })
  await send('Page.navigate', { url: 'http://127.0.0.1:5173/' })
  const until = async (what) => { for (let i = 0; i < 1200 && !(await js(`document.querySelector('.journey__world')?.dataset.${what} === 'true'`)); i++) await sleep(20) }
  await until('ready')
  await js(`document.head.insertAdjacentHTML('beforeend', '<style>body *:not(canvas):not(:has(canvas)){visibility:hidden!important} ::-webkit-scrollbar{display:none}</style>')`)
  // written together at the end: the dev server reloads the page when an image changes
  const made = []
  for (const [name, at] of [['aerial', 0], ['approach', 0.236]]) {
    await js(`window.scrollTo({ top: ${at} * (document.querySelector('.journey').offsetHeight - innerHeight), behavior: 'instant' })`)
    // the first still is the very start of the opening, so that the live view takes over from it unseen
    if (at) await until('plant'), await sleep(3500)
    const png = (await send('Page.captureScreenshot', { format: 'png' })).data
    const webp = await js(`(async () => { const i = new Image(); i.src = 'data:image/png;base64,${png}'; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; c.getContext('2d').drawImage(i, 0, 0); return c.toDataURL('image/webp', 0.8).split(',')[1] })()`)
    made.push([name, Buffer.from(webp, 'base64')])
  }
  for (const [name, bytes] of made) {
    await writeFile(new URL(`../src/assets/${name}.webp`, import.meta.url), bytes)
    console.log(name, bytes.length, 'bytes')
  }
} finally {
  await send('Browser.close').catch(() => child.kill())
  ws.close()
  await sleep(800)
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }).catch(() => {})
}
