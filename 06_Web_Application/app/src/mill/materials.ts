import { BoxGeometry, CylinderGeometry, MeshBasicMaterial, MeshStandardMaterial } from 'three'
import { brushed, turned, wornPaint } from './surfaces.ts'

const standard = (color: string, metalness: number, roughness: number, extra = {}) =>
  new MeshStandardMaterial({ color, metalness, roughness, fog: false, ...extra })

const paint = wornPaint()
const grain = brushed()
const satin = brushed(true)
const rings = turned()

export const mat = {
  olive: standard('#6f8a45', 0.26, 0.59, { map: paint, roughnessMap: paint }),
  oliveDark: standard('#536a35', 0.28, 0.65, { map: paint, roughnessMap: paint }),
  steel: standard('#e6ebf2', 1, 0.3, { roughnessMap: grain }),
  steelDull: standard('#b7c2cd', 0.85, 0.49, { roughnessMap: satin }),
  dark: standard('#485562', 0.65, 0.5, { map: paint }),
  chock: standard('#9da7af', 0.88, 0.46, { roughnessMap: satin }),
  cap: standard('#cfd5dc', 1, 0.48, { map: rings, roughnessMap: rings }),
  black: standard('#23272e', 0.4, 0.65),
  cladding: standard('#8d8478', 0.55, 0.55, { map: paint }),
  wall: standard('#2b384a', 0.3, 0.8),
  floor: standard('#3a3b3f', 0.15, 0.82),
  plinth: standard('#4b4d52', 0.15, 0.85),
  yellow: standard('#d29b26', 0.22, 0.57, { map: paint }),
  coil: standard('#818891', 0.89, 0.54, { roughnessMap: satin }),
  glow: new MeshBasicMaterial({ color: '#ffb257', toneMapped: false, fog: false }),
  ember: new MeshBasicMaterial({ color: '#e8611a', toneMapped: false, fog: false }),
  lamp: new MeshBasicMaterial({ color: '#ffd7a0', toneMapped: false, fog: false }),
}

export const unitBox = new BoxGeometry(1, 1, 1)
export const unitCylinder = new CylinderGeometry(1, 1, 1, 28)
