// Rough grass where the route comes down to eye level: tufts of a few bent blades, thick near
// the camera's path and thinning out from it. One instanced draw, gone beyond a short distance.
import { BufferAttribute, BufferGeometry, InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three'
import { random } from '../plant/noise.ts'
import { siteMaterials, tone } from './surfaces.ts'

/** Along the last stretch of the approach. */
const PATH: [number, number][] = [[252, 178], [222, 152], [196, 130], [176, 113], [156, 98]]
const COUNT = 15000

function tuft() {
  const next = random(77)
  const [position, normal, color, index]: number[][] = [[], [], [], []]
  for (let i = 0; i < 7; i++) {
    const a = next() * Math.PI * 2
    const [cx, cz] = [Math.cos(a) * 0.14 * next(), Math.sin(a) * 0.14 * next()]
    const [dx, dz] = [Math.cos(a), Math.sin(a)]
    const h = 0.55 + next() * 0.45
    const lean = 0.18 + next() * 0.3
    const w = 0.018 + next() * 0.014
    const at = position.length / 3
    for (const [k, half] of [[0, 1], [0.55, 0.8], [1, 0]]) {
      for (const s of half ? [-1, 1] : [0]) {
        position.push(cx + dx * lean * k * k + -dz * w * half * s, h * k, cz + dz * lean * k * k + dx * w * half * s)
        normal.push(dx * 0.3, 0.95, dz * 0.3)
        const v = 0.35 + 0.75 * k
        color.push(v, v, v)
      }
    }
    index.push(at, at + 1, at + 3, at, at + 3, at + 2, at + 2, at + 3, at + 4)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
  g.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3))
  g.setAttribute('color', new BufferAttribute(new Float32Array(color), 3))
  g.setIndex(index)
  return g
}

export function buildGrass() {
  const next = random(4242)
  const mesh = new InstancedMesh(tuft(), siteMaterials().leaf, COUNT)
  mesh.name = 'grass'
  const tints = ['#747c48', '#8a8652', '#636f42', '#9c9462'].map((c) => tone(c))
  const colors = new Float32Array(COUNT * 3)
  const [m, q, up] = [new Matrix4(), new Quaternion(), new Vector3(0, 1, 0)]
  for (let i = 0; i < COUNT;) {
    const k = next() * (PATH.length - 1)
    const j = Math.floor(k)
    const spread = 44 * next() ** 1.25
    const a = next() * Math.PI * 2
    const x = PATH[j][0] + (PATH[j + 1][0] - PATH[j][0]) * (k - j) + Math.cos(a) * spread
    const z = PATH[j][1] + (PATH[j + 1][1] - PATH[j][1]) * (k - j) + Math.sin(a) * spread
    // clear of the road, its drain and the paved apron
    if (z < 91.5 || (x < 139 && z < 95)) continue
    const s = 0.2 + next() ** 2 * 0.4
    q.setFromAxisAngle(up, next() * 6.3)
    mesh.setMatrixAt(i, m.compose(new Vector3(x, -0.08, z), q, new Vector3(s * 2.1, s, s * 2.1)))
    const t = tints[Math.floor(next() ** 1.6 * 4)]
    const v = 0.7 + next() * 0.6
    colors.set([t[0] * v, t[1] * v, t[2] * v], i * 3)
    i++
  }
  mesh.instanceColor = new InstancedBufferAttribute(colors, 3)
  mesh.computeBoundingSphere()
  mesh.receiveShadow = true
  mesh.raycast = () => {}
  mesh.userData.far = 110
  return mesh
}
