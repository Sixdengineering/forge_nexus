// Tree belts. Each tree is a trunk with clumps of leaf cards; far belts switch to a plain
// low-polygon crown. Leaves are drawn in code from a seeded pattern.
import {
  BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, Group, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshStandardMaterial,
  Quaternion, SRGBColorSpace, Vector3,
} from 'three'
import { random } from '../plant/noise.ts'
import { TREES } from './site.ts'
import { outdoors, siteMaterials, tone } from './surfaces.ts'

function leafCard() {
  const next = random(311)
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const g = c.getContext('2d')!
  g.scale(2, 2)
  // twigs first, then sprays of small leaves that thin out towards the rim
  g.strokeStyle = 'rgb(70,58,40)'
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + next()
    g.lineWidth = 1.4
    g.beginPath()
    g.moveTo(128, 128)
    g.quadraticCurveTo(128 + Math.cos(a + 0.4) * 50, 128 + Math.sin(a + 0.4) * 50, 128 + Math.cos(a) * 104, 128 + Math.sin(a) * 104)
    g.stroke()
  }
  for (let i = 0; i < 2600; i++) {
    const a = next() * Math.PI * 2
    const d = Math.pow(next(), 0.62) * 118 * (0.72 + 0.28 * Math.abs(Math.sin(a * 4.5)))
    const v = 0.55 + next() * 0.6
    g.fillStyle = `rgb(${Math.round(122 * v)},${Math.round(140 * v)},${Math.round(72 * v)})`
    g.save()
    g.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d)
    g.rotate(next() * 6.3)
    g.beginPath()
    g.ellipse(0, 0, 3.4 + next() * 2.4, 1.5 + next() * 1.1, 0, 0, 6.3)
    g.fill()
    g.restore()
  }
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 4
  return t
}

/** One tree about 1 unit tall: `detail` gives leaf cards, otherwise a faceted crown. */
function crown(seed: number) {
  const next = random(seed)
  const [position, normal, uv, index]: number[][] = [[], [], [], []]
  const cards = 44
  for (let i = 0; i < cards; i++) {
    const a = next() * Math.PI * 2
    const y = 0.34 + next() * 0.58
    const spread = 0.3 * Math.sqrt(Math.max(0.05, 1 - ((y - 0.6) / 0.42) ** 2)) * (0.45 + next() * 0.6)
    const centre = new Vector3(Math.cos(a) * spread, y, Math.sin(a) * spread)
    const turn = new Quaternion().setFromAxisAngle(new Vector3(next() - 0.5, next() * 2, next() - 0.5).normalize(), next() * 6.3)
    const size = 0.11 + next() * 0.09
    const k = position.length / 3
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const p = new Vector3(u * size, v * size, 0).applyQuaternion(turn).add(centre)
      position.push(p.x, p.y, p.z)
      // lit as a rounded crown, not as flat cards
      const n = p.clone().sub(new Vector3(0, 0.5, 0)).normalize()
      normal.push(n.x, n.y * 0.8 + 0.2, n.z)
      uv.push((u + 1) / 2, (v + 1) / 2)
    }
    index.push(k, k + 1, k + 2, k, k + 2, k + 3)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
  g.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3))
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
  g.setIndex(index)
  return g
}

function blob() {
  const next = random(5)
  const lobes = Array.from({ length: 6 }, (_, i) => {
    const r = i ? 0.17 + next() * 0.08 : 0.3
    const a = i * 1.3
    const g = new IcosahedronGeometry(r, i ? 1 : 2)
    g.translate(i ? Math.cos(a) * 0.2 : 0, 0.55 + (i ? (next() - 0.4) * 0.38 : 0), i ? Math.sin(a) * 0.2 : 0)
    return g
  })
  const position: number[] = []
  const normal: number[] = []
  for (const g of lobes) {
    const p = g.getAttribute('position')
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]
      const k = 0.9 + 0.2 * Math.sin(x * 31 + y * 23) * Math.cos(z * 29 - y * 17)
      position.push(x * k, 0.55 + (y - 0.55) * k, z * k)
      const l = Math.hypot(x, (y - 0.5) * 1.1, z) || 1
      normal.push(x / l, ((y - 0.5) * 1.1) / l, z / l)
    }
    g.dispose()
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
  g.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3))
  g.setAttribute('color', new BufferAttribute(new Float32Array(position.length).fill(1), 3))
  return g
}

export function buildTrees() {
  const root = new Group()
  root.name = 'trees'
  const leaves = new MeshStandardMaterial({ map: leafCard(), alphaTest: 0.42, side: DoubleSide, roughness: 0.95, metalness: 0 })
  leaves.name = 'site-leaves'
  outdoors(leaves)
  // lit as one rounded crown from either side of a card, with some light coming through
  leaves.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <normal_fragment_maps>', 'normal = normalize(vNormal);')
      .replace('#include <aomap_fragment>', 'reflectedLight.directDiffuse += diffuseColor.rgb * vec3(.18, .18, .07); reflectedLight.indirectDiffuse *= 1.25;')
  }
  const near = [crown(7), crown(23)]
  const far = blob()
  const next = random(2024)
  const spot = new Matrix4()
  const turn = new Quaternion()
  const up = new Vector3(0, 1, 0)
  const tints = ['#6f7d45', '#5d6e3a', '#7f8347', '#54683a'].map((c) => tone(c))
  const clusters = TREES.map(([x, z, w, d, n], c) => {
    // long belts are split so that only the stretch in view is drawn
    const parts = Math.max(1, Math.round(w / 260))
    return Array.from({ length: parts }, (_, i) => {
      const count = Math.max(4, Math.round(n / parts))
      const cx = x - w / 2 + ((i + 0.5) * w) / parts
      const close = new InstancedMesh(near[(c + i) % 2], leaves, count)
      const plain = new InstancedMesh(far, siteMaterials().leaf, count)
      for (let k = 0; k < count; k++) {
        const h = 8 + next() * 9
        turn.setFromAxisAngle(up, next() * 6.3)
        spot.compose(new Vector3(cx + (next() - 0.5) * (w / parts), -0.1, z + (next() - 0.5) * d), turn, new Vector3(h * (0.85 + next() * 0.4), h, h * (0.85 + next() * 0.4)))
        close.setMatrixAt(k, spot)
        plain.setMatrixAt(k, spot)
        const t = tints[Math.floor(next() * 4)]
        const v = 0.75 + next() * 0.5
        const colour = { r: t[0] * v, g: t[1] * v, b: t[2] * v }
        plain.instanceColor ??= new InstancedBufferAttribute(new Float32Array(count * 3), 3)
        plain.instanceColor.setXYZ(k, colour.r, colour.g, colour.b)
      }
      for (const mesh of [close, plain]) {
        mesh.castShadow = mesh.receiveShadow = true
        mesh.computeBoundingSphere()
        mesh.raycast = () => {}
        root.add(mesh)
      }
      const s = plain.boundingSphere!
      return { close, plain, centre: s.center.clone(), radius: s.radius }
    })
  }).flat()
  /** Leaf cards within `reach` metres, plain crowns beyond. */
  function detail(eye: Vector3, reach: number) {
    for (const c of clusters) {
      const near = eye.distanceTo(c.centre) - c.radius < reach
      c.close.visible = near
      c.plain.visible = !near
    }
  }
  return { root, detail, leaves }
}
