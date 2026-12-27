// A soft round dot for halos, drawn once in code.
import { CanvasTexture, SRGBColorSpace } from 'three'

export function softDot() {
  const element = document.createElement('canvas')
  element.width = element.height = 128
  const g = element.getContext('2d')!
  const fade = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  fade.addColorStop(0, 'rgba(255,255,255,1)')
  fade.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = fade
  g.fillRect(0, 0, 128, 128)
  const texture = new CanvasTexture(element)
  texture.colorSpace = SRGBColorSpace
  return texture
}
