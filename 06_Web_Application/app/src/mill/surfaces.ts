// Surface textures for the hall and machinery, drawn in code. Deterministic, no image files.
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'
import { random } from '../campus/textures.ts'

function canvasTexture(size: number, seed: number, colour: boolean, draw: (g: CanvasRenderingContext2D, next: () => number) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  draw(canvas.getContext('2d')!, random(seed))
  const map = new CanvasTexture(canvas)
  if (colour) map.colorSpace = SRGBColorSpace
  map.wrapS = map.wrapT = RepeatWrapping
  map.anisotropy = 4
  return map
}

const blot = (g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) => {
  const fill = g.createRadialGradient(x, y, 0, x, y, r)
  fill.addColorStop(0, color)
  fill.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = fill
  g.fillRect(x - r, y - r, r * 2, r * 2)
}

/** Dark slab floor; the roughness map leaves smooth wet patches that catch reflections. */
export function wetConcrete() {
  const map = canvasTexture(512, 41, true, (g, next) => {
    g.fillStyle = '#303943'
    g.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = next() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.12)'
      g.fillRect(next() * 512, next() * 512, 1 + next() * 3, 1 + next() * 3)
    }
    for (let i = 0; i < 40; i++) blot(g, next() * 512, next() * 512, 12 + next() * 50, 'rgba(12,8,6,0.45)')
    g.strokeStyle = 'rgba(0,0,0,0.35)'
    for (let x = 0; x < 512; x += 128) {
      for (let y = 0; y < 512; y += 128) g.strokeRect(x, y, 128, 128)
    }
  })
  const roughness = canvasTexture(512, 43, false, (g, next) => {
    g.fillStyle = '#c8c8c8'
    g.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 60; i++) blot(g, next() * 512, next() * 512, 14 + next() * 56, 'rgba(103,103,103,0.72)')
  })
  // Match the 58.6 × 16.8 floor instead of stretching one square across it.
  map.repeat.set(3.5, 1)
  roughness.repeat.copy(map.repeat)
  return { map, roughness }
}

/** Open steel grating. */
export function grating() {
  const map = canvasTexture(64, 2, true, (g) => {
    g.fillStyle = '#20252c'
    g.fillRect(0, 0, 64, 64)
    g.fillStyle = '#69727e'
    for (let x = 0; x < 64; x += 8) g.fillRect(x, 0, 2, 64)
    for (let y = 0; y < 64; y += 16) g.fillRect(0, y, 64, 2)
  })
  map.repeat.set(40, 1)
  return map
}

/** Worn machine paint: near white, so the material colour tints it; dark streaks and chips. */
export function wornPaint() {
  return canvasTexture(256, 17, true, (g, next) => {
    g.fillStyle = '#f6f6f2'
    g.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 34; i++) {
      const x = next() * 256
      const top = next() * 256
      const fall = g.createLinearGradient(0, top, 0, top + 30 + next() * 90)
      fall.addColorStop(0, `rgba(70,48,30,${0.06 + next() * 0.12})`)
      fall.addColorStop(1, 'rgba(60,40,24,0)')
      g.fillStyle = fall
      g.fillRect(x, top, 1 + next() * 4, 130)
    }
    for (let i = 0; i < 12; i++) blot(g, next() * 256, next() * 256, 10 + next() * 30, 'rgba(50,38,26,0.14)')
    for (let i = 0; i < 110; i++) {
      g.fillStyle = next() > 0.6 ? 'rgba(255,255,255,0.7)' : 'rgba(45,28,16,0.55)'
      g.fillRect(next() * 256, next() * 256, 1 + next() * 2, 1 + next() * 2)
    }
  })
}

/** Ground and polished steel: fine circumferential banding in the roughness. */
/** Soft keeps the variation low: on small flat faces the full grain reads as ribbing. */
export function brushed(soft = false) {
  const map = canvasTexture(256, 23, false, (g, next) => {
    g.fillStyle = soft ? '#d4d4d4' : '#b4b4b4'
    g.fillRect(0, 0, 256, 256)
    for (let y = 0; y < 256; y++) {
      const v = Math.round(soft ? 195 + next() * 45 : 110 + next() * 130)
      g.fillStyle = `rgba(${v},${v},${v},0.75)`
      g.fillRect(0, y, 256, 1)
    }
  })
  return map
}

/** Soft round falloff for glows and steam. */
export function softDot() {
  return canvasTexture(128, 5, true, (g) => blot(g, 64, 64, 64, 'rgba(255,255,255,1)'))
}

/** Bright centre line fading to the edges, for the glow along the hot strip. */
export function glowBand() {
  return canvasTexture(64, 6, true, (g) => {
    const fill = g.createLinearGradient(0, 0, 0, 64)
    fill.addColorStop(0, '#000000')
    fill.addColorStop(0.5, '#ffffff')
    fill.addColorStop(1, '#000000')
    g.fillStyle = fill
    g.fillRect(0, 0, 64, 64)
  })
}

/** Face of a turned steel cap: fine concentric machining marks. */
export function turned() {
  return canvasTexture(256, 61, true, (g, next) => {
    g.fillStyle = '#d2d2d2'
    g.fillRect(0, 0, 256, 256)
    for (let r = 2; r < 182; r += 1.5) {
      const v = Math.round(130 + next() * 125)
      g.strokeStyle = `rgba(${v},${v},${v},0.3)`
      g.lineWidth = 1.2
      g.beginPath()
      g.arc(128, 128, r, 0, Math.PI * 2)
      g.stroke()
    }
  })
}
