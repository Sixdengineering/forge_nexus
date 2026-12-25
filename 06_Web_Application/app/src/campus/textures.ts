// Surface textures drawn in code, so no image files are needed. Deterministic.
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'

export function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type Draw = (g: CanvasRenderingContext2D, w: number, h: number, next: () => number) => void

function texture(width: number, height: number, seed: number, draw: Draw) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d')!, width, height, random(seed))
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.wrapS = map.wrapT = RepeatWrapping
  map.anisotropy = 4
  return map
}

const speckle: (g: CanvasRenderingContext2D, w: number, h: number, next: () => number, n: number, size: number, alpha: number) => void = (
  g, w, h, next, n, size, alpha,
) => {
  for (let i = 0; i < n; i++) {
    g.fillStyle = next() > 0.5 ? `rgba(255,255,255,${alpha * next()})` : `rgba(0,0,0,${alpha * 2 * next()})`
    g.fillRect(next() * w, next() * h, 1 + next() * size, 1 + next() * size)
  }
}

/** Painted corrugated sheet with streaks of grime. */
export const corrugated = (base: string, seed: number) =>
  texture(128, 128, seed, (g, w, h, next) => {
    g.fillStyle = base
    g.fillRect(0, 0, w, h)
    for (let x = 0; x < w; x += 8) {
      g.fillStyle = 'rgba(255,255,255,0.10)'
      g.fillRect(x, 0, 3, h)
      g.fillStyle = 'rgba(0,0,0,0.22)'
      g.fillRect(x + 5, 0, 2, h)
    }
    for (let i = 0; i < 22; i++) {
      const x = next() * w
      const fall = g.createLinearGradient(0, 0, 0, h)
      fall.addColorStop(0, 'rgba(40,26,18,0.35)')
      fall.addColorStop(next(), 'rgba(40,26,18,0)')
      g.fillStyle = fall
      g.fillRect(x, 0, 1 + next() * 3, h)
    }
    speckle(g, w, h, next, 500, 2, 0.08)
  })

/** Lit industrial glazing: mostly warm panes, a few dark. Used as colour and emissive map. */
export const glazing = () =>
  texture(128, 64, 7, (g, w, h, next) => {
    g.fillStyle = '#171310'
    g.fillRect(0, 0, w, h)
    for (let x = 0; x < 8; x++)
      for (let y = 0; y < 2; y++) {
        const warm = next()
        g.fillStyle = warm < 0.12 ? '#3a2c22' : warm < 0.5 ? '#ffb45e' : '#ffd08a'
        g.fillRect(x * 16 + 2, y * 32 + 3, 12, 26)
        g.fillStyle = 'rgba(23,19,16,0.85)'
        g.fillRect(x * 16 + 7, y * 32 + 3, 1, 26)
        g.fillRect(x * 16 + 2, y * 32 + 15, 12, 1)
      }
  })

export const concrete = () =>
  texture(256, 256, 11, (g, w, h, next) => {
    g.fillStyle = '#6a625f'
    g.fillRect(0, 0, w, h)
    speckle(g, w, h, next, 5000, 3, 0.07)
    g.strokeStyle = 'rgba(0,0,0,0.25)'
    g.strokeRect(0.5, 0.5, w, h)
    for (let i = 0; i < 14; i++) {
      g.fillStyle = 'rgba(15,10,10,0.12)'
      g.beginPath()
      g.ellipse(next() * w, next() * h, 6 + next() * 30, 4 + next() * 18, next() * 3, 0, 7)
      g.fill()
    }
  })

export const asphalt = () =>
  texture(128, 64, 13, (g, w, h, next) => {
    g.fillStyle = '#37353a'
    g.fillRect(0, 0, w, h)
    speckle(g, w, h, next, 900, 2, 0.08)
    g.fillStyle = 'rgba(225,200,150,0.55)'
    g.fillRect(8, h / 2 - 1, 56, 2)
    g.fillStyle = 'rgba(200,200,200,0.3)'
    g.fillRect(0, 4, w, 1)
    g.fillRect(0, h - 5, w, 1)
  })

/** Sunset gradient for the sky dome, zenith at the top. */
export const sky = () =>
  texture(4, 256, 1, (g, w, h) => {
    const fill = g.createLinearGradient(0, 0, 0, h)
    for (const [stop, color] of [
      [0, '#070b18'], [0.3, '#1b2348'], [0.41, '#4a3f6e'], [0.465, '#b0566a'], [0.495, '#ff8a3c'], [0.52, '#6a3b48'], [1, '#171420'],
    ] as const)
      fill.addColorStop(stop, color)
    g.fillStyle = fill
    g.fillRect(0, 0, w, h)
  })

/** Soft round puff for chimney smoke and tower vapour. */
export const puff = () =>
  texture(128, 128, 3, (g, w, h, next) => {
    for (let i = 0; i < 16; i++) {
      const x = w / 2 + (next() - 0.5) * 56
      const y = h / 2 + (next() - 0.5) * 56
      const r = 16 + next() * 20
      const fill = g.createRadialGradient(x, y, 0, x, y, r)
      fill.addColorStop(0, 'rgba(255,255,255,0.28)')
      fill.addColorStop(1, 'rgba(255,255,255,0)')
      g.fillStyle = fill
      g.fillRect(0, 0, w, h)
    }
  })
