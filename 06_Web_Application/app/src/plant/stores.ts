// Two things that must never be taken for one another: spare roll sets, bright solid barrels
// between dark square bearing blocks, and finished coils, broad dark cylinders of wound strip
// with a hollow eye, uneven edges, straps and a cradle.
import { CanvasTexture, CylinderGeometry, Mesh, MeshStandardMaterial, RingGeometry, SRGBColorSpace } from 'three'
import { random } from './noise.ts'
import { compose, Kit, type V3 } from './kit.ts'
import { STAND_X } from './layout.ts'
import { hallLight } from './materials.ts'

/** Roll sets on the floor: middle, the way the barrels point, and how many high. */
export type RollSet = { x: number; z: number; axis: 'x' | 'z'; tiers: number }
export const ROLL_SETS: RollSet[] = [
  // waiting on their rails in front of the stands they belong to
  ...[0, 1, 2].map((i): RollSet => ({ x: STAND_X[i], z: 16, axis: 'z', tiers: 2 })),
  { x: 53, z: 16, axis: 'z', tiers: 2 }, { x: 57.4, z: 16, axis: 'z', tiers: 1 },
  { x: -112, z: 14.6, axis: 'z', tiers: 2 },
  // the store by the front wall
  ...[14, 31, -108].flatMap((x) => [30.2, 32.6].map((z): RollSet => ({ x, z, axis: 'x', tiers: 2 }))),
]
const BARREL = 2.5
const ROLL = 0.41
const BLOCK: V3 = [0.94, 0.84, 1.04]
export const SET_LENGTH = BARREL + BLOCK[0] * 2 + 0.9

/** One work roll between its two bearing blocks. `spot` turns (along, up, across) into the hall. */
function roll(kit: Kit, spot: (a: number, y: number, c: number) => V3, size: (a: number, y: number, c: number) => V3, axis: 'x' | 'z', y: number) {
  kit.cyl('brushed', spot(0, y, 0), ROLL, BARREL, axis, 40)
  for (const s of [-1, 1]) {
    kit.cyl('brushed', spot(s * (BARREL / 2 + 0.07), y, 0), ROLL * 0.78, 0.16, axis, 28)
    const at = s * (BARREL / 2 + 0.12 + BLOCK[0] / 2)
    kit.box('castIron', spot(at, y, 0), size(...BLOCK))
    // keeper plates, cover and its bolts, and the lugs the block hangs by
    for (const c of [-1, 1]) {
      kit.box('steel', spot(at, y + 0.05, c * (BLOCK[2] / 2 + 0.05)), size(0.5, 0.46, 0.12))
      kit.box('yellow', spot(at, y + 0.05, c * (BLOCK[2] / 2 + 0.12)), size(0.26, 0.2, 0.02))
      kit.box('castIron', spot(at + s * 0.1, y - 0.3, c * (BLOCK[2] / 2 + 0.09)), size(0.3, 0.2, 0.2))
    }
    const end = at + s * (BLOCK[0] / 2)
    kit.cyl('castIron', spot(end + s * 0.05, y, 0), 0.36, 0.12, axis, 24)
    for (let i = 0; i < 8; i++) kit.cyl('steel', spot(end + s * 0.12, y + Math.sin((i / 8) * 6.283) * 0.29, Math.cos((i / 8) * 6.283) * 0.29), 0.034, 0.05, axis, 6)
    kit.cyl('steel', spot(end + s * 0.24, y, 0), 0.2, 0.36, axis, 20)
  }
}

export function rollSet(kit: Kit, { x, z, axis, tiers }: RollSet) {
  const spot = (a: number, y: number, c: number): V3 => (axis === 'x' ? [x + a, y, z + c] : [x + c, y, z + a])
  const size = (a: number, y: number, c: number): V3 => (axis === 'x' ? [a, y, c] : [c, y, a])
  for (let t = 0; t < tiers; t++) roll(kit, spot, size, axis, 0.68 + t * (BLOCK[1] + 0.07))
  // the sled under the blocks, on wheels, and the pair of rails it runs in on
  for (const s of [-1, 1]) {
    kit.box('oxidized', spot(s * (BARREL / 2 + 0.6), 0.18, 0), size(1.1, 0.12, 1.2))
    for (const c of [-0.5, 0.5]) kit.cyl('steel', spot(s * (BARREL / 2 + 0.95), 0.14, c), 0.13, 0.1, axis === 'x' ? 'z' : 'x', 14)
  }
  if (axis === 'z' && z < 20) for (const c of [-0.5, 0.5]) {
    kit.box('drain', [x + c, 0.012, z - 3.4], [0.34, 0.02, 11.4])
    kit.box('steel', [x + c, 0.03, z - 3.4], [0.11, 0.05, 11.4])
  }
}

let end: MeshStandardMaterial | undefined
/** The end of a coil: hundreds of wraps, here and there one that stands out or is bruised. */
function coilEnd() {
  if (end) return end
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const g = c.getContext('2d')!
  const next = random(77)
  g.fillStyle = '#34322f'
  g.fillRect(0, 0, 512, 512)
  for (let r = 100; r < 256; r += 1.35) {
    const v = 34 + next() * 46 + (next() < 0.06 ? 46 : 0)
    g.strokeStyle = `rgb(${v * 1.06},${v},${v * 0.95})`
    g.lineWidth = 0.7 + next() * 0.8
    g.beginPath()
    // slightly out of true, as wound edges are
    g.ellipse(256, 256, r + next() * 0.7, r + next() * 0.7, 0, 0, 6.3)
    g.stroke()
  }
  for (let i = 0; i < 46; i++) {
    const a = next() * 6.3
    const r = 110 + next() * 140
    g.strokeStyle = next() < 0.4 ? 'rgba(120,70,40,0.35)' : 'rgba(12,11,10,0.45)'
    g.lineWidth = 2 + next() * 9
    g.beginPath()
    g.arc(256, 256, r, a, a + 0.15 + next() * 0.7)
    g.stroke()
  }
  const map = new CanvasTexture(c)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 8
  end = new MeshStandardMaterial({ map, roughness: 0.6, metalness: 0.45 })
  hallLight(end)
  return end
}

/** A finished coil on its side, 1 m in radius, its eye along x. */
export function coil(name = 'coil') {
  const kit = new Kit()
  const lie = (r: number, l: number) => new CylinderGeometry(r, r, l, 40, 1, true).toNonIndexed().rotateZ(Math.PI / 2)
  kit.add('coilWrap', lie(1, 1.72), compose([0, 0, 0]))
  // the bore, seen from inside
  const bore = lie(0.39, 1.72)
  const position = bore.getAttribute('position')
  const normal = bore.getAttribute('normal')
  for (let i = 0; i < position.count; i += 3) {
    const [a, b] = [i + 1, i + 2]
    for (const at of [position, normal]) {
      const t = [at.getX(a), at.getY(a), at.getZ(a)]
      at.setXYZ(a, at.getX(b), at.getY(b), at.getZ(b))
      at.setXYZ(b, t[0], t[1], t[2])
    }
  }
  for (let i = 0; i < normal.count; i++) normal.setXYZ(i, -normal.getX(i), -normal.getY(i), -normal.getZ(i))
  kit.add('coilWrap', bore, compose([0, 0, 0]))
  // steel straps round the body, with their buckles, and the loose tail of the last wrap
  for (const x of [-0.46, 0.46]) {
    kit.add('galvanized', new CylinderGeometry(1.008, 1.008, 0.05, 40, 1, true).toNonIndexed().rotateZ(Math.PI / 2), compose([x, 0, 0]))
    kit.box('steel', [x, 1.012, 0.08], [0.08, 0.02, 0.12])
  }
  kit.box('coilWrap', [0, 0.93, 0.37], [1.7, 0.012, 0.3], [0.39, 0, 0])
  const group = kit.build(name)
  for (const s of [-1, 1]) {
    const face = new Mesh(new RingGeometry(0.39, 1, 40, 1).rotateY((s * Math.PI) / 2).translate(s * 0.86, 0, 0), coilEnd())
    face.name = 'coil-end'
    face.castShadow = face.receiveShadow = true
    face.raycast = () => {}
    group.add(face)
  }
  return group
}
