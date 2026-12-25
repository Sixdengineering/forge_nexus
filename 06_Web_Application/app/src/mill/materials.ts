import { BoxGeometry, CylinderGeometry, MeshBasicMaterial, MeshStandardMaterial } from 'three'
import { brushed, turned, wornPaint } from './surfaces.ts'

const standard = (color: string, metalness: number, roughness: number, extra = {}) =>
  new MeshStandardMaterial({ color, metalness, roughness, fog: false, ...extra })

const paint = wornPaint()
const grain = brushed()
const rings = turned()

export const mat = {
  olive: standard('#6f8a45', 0.45, 0.46, { map: paint }),
  oliveDark: standard('#536a35', 0.45, 0.52, { map: paint }),
  steel: standard('#e6ebf2', 1, 0.3, { roughnessMap: grain }),
  steelDull: standard('#a9b4c0', 0.8, 0.4),
  dark: standard('#4d535c', 0.6, 0.5),
  chock: standard('#8b939d', 0.9, 0.36),
  cap: standard('#cfd5dc', 1, 0.48, { map: rings, roughnessMap: rings }),
  black: standard('#23272e', 0.4, 0.65),
  cladding: standard('#8d8478', 0.55, 0.55, { map: paint }),
  wall: standard('#2b384a', 0.3, 0.8),
  floor: standard('#3a3b3f', 0.15, 0.82),
  plinth: standard('#4b4d52', 0.15, 0.85),
  yellow: standard('#c79a22', 0.3, 0.55),
  coil: standard('#9aa4ae', 0.95, 0.32),
  glow: new MeshBasicMaterial({ color: '#ffb257', toneMapped: false, fog: false }),
  ember: new MeshBasicMaterial({ color: '#e8611a', toneMapped: false, fog: false }),
  lamp: new MeshBasicMaterial({ color: '#ffd7a0', toneMapped: false, fog: false }),
}

export const unitBox = new BoxGeometry(1, 1, 1)
export const unitCylinder = new CylinderGeometry(1, 1, 1, 28)
