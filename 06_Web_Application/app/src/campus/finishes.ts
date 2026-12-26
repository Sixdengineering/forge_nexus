import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'
import { random } from './textures'

function surface(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c.getContext('2d')!
}
function finish(g: CanvasRenderingContext2D) {
  const map = new CanvasTexture(g.canvas)
  map.wrapS = map.wrapT = RepeatWrapping
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  return map
}
// Continuous scenery behind the individual panes. Upper lights reflect the sky,
// lower panes reveal warm service bays, crane girders and backlit roof braces.
export function clerestory(interior = false) {
  const g = surface(2048, 512),
    rand = random(127)
  const grad = g.createLinearGradient(0, 0, 0, 512)
  grad.addColorStop(0, interior ? '#829cae' : '#6d92ac')
  grad.addColorStop(0.45, interior ? '#d5eeff' : '#7993a4')
  grad.addColorStop(1, interior ? '#879191' : '#272f35')
  g.fillStyle = grad
  g.fillRect(0, 0, 2048, 512)
  for (let k = 0; k < 8; k++) {
    const x = k * 256
    if (!interior) {
      const heat = g.createRadialGradient(x + 128, 356, 12, x + 128, 356, 210)
      heat.addColorStop(0, '#ffdfa2')
      heat.addColorStop(0.55, '#b8773eb0')
      heat.addColorStop(1, '#91563200')
      g.fillStyle = heat
      g.fillRect(x, 0, 256, 512)
    }
    for (let i = 0; i < 15; i++) {
      g.fillStyle = interior ? '#44556033' : '#1d283492'
      g.fillRect(x + rand() * 256, 510 - rand() * 155, rand() * 40, 190)
    }
    g.strokeStyle = '#26313a98'
    g.lineWidth = 7
    g.beginPath()
    g.moveTo(x, 347)
    g.lineTo(x + 128, 221)
    g.lineTo(x + 256, 347)
    g.stroke()
    g.fillStyle = '#23303bb0'
    g.fillRect(x, 342, 256, 13)
    g.fillRect(x, 212, 256, 11)
    if (!interior) {
      g.shadowColor = '#ffb953'
      g.shadowBlur = 22
      g.fillStyle = '#fff4cc'
      g.fillRect(x + 34, 243, 82, 7)
      g.fillRect(x + 146, 243, 82, 7)
      g.shadowBlur = 0
    }
  }
  for (let i = 0; i < 32; i++)
    for (let j = 0; j < 6; j++) {
      const x = i * 64,
        y = (j * 512) / 6
      g.fillStyle = rand() < 0.7 ? '#0e1e2a' : '#def0ff'
      g.globalAlpha = rand() * 0.29
      g.fillRect(x, y, 64, 86)
      g.globalAlpha = 1
      g.fillStyle = '#15212a'
      g.fillRect(x, y, i % 4 ? 4 : 10, 87)
      g.fillRect(x, y, 65, 6)
      g.fillStyle = '#aebfc984'
      g.fillRect(x, y + 6, 64, 1.6)
    }
  return finish(g)
}

export function sheetRoof() {
  const g = surface(1024, 512),
    rand = random(726)
  for (let i = 0; i < 64; i++) {
    const x = i * 16,
      v = 116 + rand() * 28
    g.fillStyle = 'rgb(' + v + ',' + (v + 12) + ',' + (v + 20) + ')'
    g.fillRect(x, 0, 16, 512)
    g.fillStyle = '#405261'
    g.fillRect(x, 0, 3, 512)
    g.fillStyle = '#c5d1d6'
    g.fillRect(x + 3, 0, 2, 512)
    for (let j = 0; j < 9; j++) {
      g.fillStyle = rand() < 0.75 ? '#29302018' : '#aca59826'
      g.fillRect(x + rand() * 16, rand() * 470, rand() * 6, rand() * 148)
    }
  }
  for (const y of [0, 255, 508]) {
    g.fillStyle = '#202c3599'
    g.fillRect(0, y, 1024, 3)
    for (let x = 8; x < 1024; x += 32) {
      g.fillStyle = '#e2d9b2'
      g.fillRect(x, y + 3, 3, 3)
    }
  }
  return finish(g)
}

export function foliage() {
  const g = surface(256, 256),
    rand = random(37)
  g.fillStyle = '#312923'
  g.fillRect(123, 100, 10, 156)
  for (let i = 0; i < 112; i++) {
    const a = i * 2.4,
      r = Math.sqrt(rand()),
      x = 128 + Math.cos(a) * r * 94,
      y = 115 + Math.sin(a) * r * 87
    const l = 17 + rand() * 23 + (0.5 - y / 230) * 24
    for (let j = 0; j < 85; j++) {
      const dx = rand() * 40 - 20,
        dy = rand() * 36 - 18
      g.fillStyle = 'hsl(' + (74 + rand() * 34) + ' 31% ' + (l - dy * 0.64 + rand() * 10) + '%)'
      g.beginPath()
      g.arc(x + dx, y + dy, 1 + rand() * 5, 0, 7)
      g.fill()
    }
  }
  return finish(g)
}
