// Painted lettering for boards and bay numbers, drawn in code.
import { BufferAttribute, BufferGeometry, CanvasTexture, Mesh, MeshStandardMaterial, SRGBColorSpace } from 'three'
import { outdoors } from './surfaces.ts'

const made = new Map<string, MeshStandardMaterial>()
export function signPlate(text: string, { ink = '#efe9da', back = '#2b333a', ratio = 1 }: { ink?: string; back?: string; ratio?: number } = {}) {
  const key = [text, ink, back, ratio].join('|')
  const known = made.get(key)
  if (known) return known
  const h = 128
  const c = document.createElement('canvas')
  c.width = h * ratio
  c.height = h
  const g = c.getContext('2d')!
  if (back !== 'none') {
    g.fillStyle = back
    g.fillRect(0, 0, c.width, h)
    g.strokeStyle = ink
    g.globalAlpha = 0.5
    g.lineWidth = 4
    g.strokeRect(7, 7, c.width - 14, h - 14)
    g.globalAlpha = 1
  }
  g.fillStyle = ink
  g.font = `600 ${h * 0.66}px "Bahnschrift", "Segoe UI", sans-serif`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(text, c.width / 2, h * 0.54, c.width * 0.86)
  const map = new CanvasTexture(c)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 8
  const material = new MeshStandardMaterial({ map, roughness: 0.6, metalness: 0.1, transparent: back === 'none' })
  outdoors(material)
  made.set(key, material)
  return material
}

let atlas: MeshStandardMaterial[] = []
function numbers() {
  if (atlas.length) return atlas
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 640
  const g = c.getContext('2d')!
  g.fillStyle = '#d99a1c'
  g.fillRect(0, 0, 1024, 640)
  g.font = '600 86px "Bahnschrift", "Segoe UI", sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  for (let n = 1; n <= 40; n++) {
    const [x, y] = [((n - 1) % 8) * 128 + 64, Math.floor((n - 1) / 8) * 128 + 64]
    g.strokeStyle = g.fillStyle = '#201a10'
    g.lineWidth = 4
    g.strokeRect(x - 56, y - 56, 112, 112)
    g.fillText(String(n).padStart(2, '0'), x, y + 6)
  }
  const map = new CanvasTexture(c)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 8
  const make = () => new MeshStandardMaterial({ map, roughness: 0.55, metalness: 0.1 })
  return (atlas = [outdoors(make()), make()])
}

/** Amber boards with the bay numbers of one wall: [x, y, z, facing (+1 or -1), number, size]. */
export function numberBoards(list: [number, number, number, number, number, number][], outside: boolean) {
  const [position, normal, uv, index]: number[][] = [[], [], [], []]
  for (const [x, y, z, way, n, size] of list) {
    const k = position.length / 3
    const [u, v] = [((n - 1) % 8) / 8, 1 - (Math.floor((n - 1) / 8) + 1) * 0.2]
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      position.push(x + (i - 0.5) * size * way, y + (j - 0.5) * size, z)
      normal.push(0, 0, way)
      uv.push(u + i / 8, v + j * 0.2)
    }
    index.push(k, k + 1, k + 2, k, k + 2, k + 3)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
  g.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3))
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
  g.setIndex(index)
  const mesh = new Mesh(g, numbers()[outside ? 0 : 1])
  mesh.name = 'bay-numbers'
  mesh.raycast = () => {}
  return mesh
}
