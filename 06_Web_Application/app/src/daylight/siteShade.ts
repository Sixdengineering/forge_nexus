import { CanvasTexture, LinearFilter } from 'three'
import { district } from '../campus/district'
import { chimneys, coolingTowers, warehouses, tanks } from '../campus/layout'

// Static ground shadows outside the live directional shadow's frustum.
// Rasterise projected footprints once. No offscreen WebGL render loop.
export function siteShade() {
  const canvas = document.createElement('canvas')
  canvas.width = 2048
  canvas.height = 1536
  const g = canvas.getContext('2d')!
  g.fillStyle = 'white'
  g.fillRect(0, 0, 2048, 1536)
  g.setTransform(4, 0, 0, 4, 1024, 1024)
  function block(x: number, z: number, w: number, d: number, h: number) {
    const u = x - w / 2,
      v = z - d / 2,
      dx = (h * 73) / 88,
      dz = (-h * 32) / 88
    g.fillStyle = '#656565'
    g.beginPath()
    g.moveTo(u, v)
    g.lineTo(u + dx, v + dz)
    g.lineTo(u + w + dx, v + dz)
    g.lineTo(u + w + dx, v + d + dz)
    g.lineTo(u + w, v + d)
    g.lineTo(u, v + d)
    g.closePath()
    g.fill()
    g.fillStyle = 'rgba(12,15,18,.46)'
    for (const margin of [0.75, 0.3]) g.fillRect(u - margin, v - margin, w + 2 * margin, d + 2 * margin)
  }
  const estate = district()
  for (const {
    p: [x, , z],
    s: [w, h, d],
  } of estate.siding)
    block(x, z, w, d, h)
  for (const {
    p: [x, , z],
    s: [r, h],
  } of estate.drums)
    if (h > 3) block(x, z, r * 1.65, r * 1.65, h)
  for (const { x, z, w, h, d } of warehouses) block(x, z, w, d, h)
  for (const { x, z, r, h } of [...coolingTowers, ...chimneys, ...tanks]) block(x, z, r * 1.56, r * 1.56, h)
  for (let x = -82; x <= 82; x += 8) for (const z of [46, 50, 54]) block(x, z, 6.5, 2.3, 1)
  for (const side of [-1, 1]) block(side * 117, 32, 82, 1.9, 1.6)
  block(-8.8, 27.5, 56, 1.98, 1.4)
  const map = new CanvasTexture(canvas)
  map.flipY = false
  map.magFilter = LinearFilter
  return map
}
