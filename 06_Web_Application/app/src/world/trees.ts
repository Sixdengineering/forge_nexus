// Trees: belts and copses round the works, woods on the hills. Close ones are clumps of leaf
// cards in four habits, broad, spreading, tall and conifer; distant ones switch to a light, uneven
// crown. Leaves are drawn in code from a seeded pattern.
import {
  BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, Group, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshStandardMaterial,
  Quaternion, SRGBColorSpace, Vector3,
} from 'three'
import { random } from '../plant/noise.ts'
import { landHeight, riverAt, RIVER, woods } from './ground.ts'
import { ground } from './surfaces.ts'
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

type Habit = 'broad' | 'wide' | 'tall' | 'cone'
/** Height of a leaf clump (0 at the foot of the crown, 1 at its top) to how far out it may stand. */
const OUTLINE: Record<Habit, { from: number; reach: number; at: (k: number) => number }> = {
  broad: { from: 0.26, reach: 0.33, at: (k) => Math.sqrt(Math.max(0, 1 - ((k - 0.42) / 0.62) ** 2)) },
  wide: { from: 0.36, reach: 0.46, at: (k) => Math.sqrt(Math.max(0, 1 - ((k - 0.35) / 0.68) ** 2)) },
  tall: { from: 0.14, reach: 0.17, at: (k) => Math.sqrt(Math.max(0, 1 - ((k - 0.45) / 0.58) ** 2)) },
  cone: { from: 0.1, reach: 0.24, at: (k) => (1 - k) * 0.95 + 0.06 },
}

/** One tree about 1 unit tall, in leaf cards. */
function crown(seed: number, habit: Habit) {
  const shape = OUTLINE[habit]
  const next = random(seed)
  const [position, normal, uv, index]: number[][] = [[], [], [], []]
  const cards = 44
  for (let i = 0; i < cards; i++) {
    const a = next() * Math.PI * 2
    const k0 = next() ** (habit === 'cone' ? 1.35 : 1)
    const y = shape.from + k0 * (0.96 - shape.from)
    // a few boughs reach out further than the rest
    const spread = shape.reach * shape.at(k0) * (0.45 + next() * 0.6) * (next() < 0.14 ? 1.25 : 1)
    const centre = new Vector3(Math.cos(a) * spread, y, Math.sin(a) * spread)
    const turn = new Quaternion().setFromAxisAngle(new Vector3(next() - 0.5, next() * 2, next() - 0.5).normalize(), next() * 6.3)
    const size = (0.1 + next() * 0.09) * (habit === 'tall' || habit === 'cone' ? 0.78 : 1)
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

/** The distant crown: a few lobes pushed about unevenly, dark beneath and light on top. */
function mass(seed: number, habit: Habit, lobesOf: number, fine: number) {
  const next = random(seed)
  const shape = OUTLINE[habit]
  const position: number[] = []
  const normal: number[] = []
  const color: number[] = []
  for (let i = 0; i < lobesOf; i++) {
    const k0 = lobesOf === 1 ? 0.45 : (i + 0.4) / lobesOf
    const reach = shape.reach * shape.at(k0)
    const a = i * 2.4 + next()
    const out = lobesOf === 1 ? 0 : reach * (0.35 + next() * 0.4)
    const y0 = shape.from + k0 * (0.96 - shape.from)
    const r = lobesOf === 1 ? shape.reach : Math.max(0.07, reach * (0.62 + next() * 0.3))
    const g = new IcosahedronGeometry(1, fine)
    const p = g.getAttribute('position')
    const [sx, sy, sz] = [r * (0.85 + next() * 0.4), r * (lobesOf === 1 ? 1.15 : 0.8 + next() * 0.4), r * (0.85 + next() * 0.4)]
    for (let v = 0; v < p.count; v++) {
      const [px, py, pz] = [p.getX(v), p.getY(v), p.getZ(v)]
      const bump = 1 + 0.2 * Math.sin(px * 5.1 + seed + i) * Math.cos(pz * 4.7 - py * 3.9 + i * 2)
      const [x, y, z] = [Math.cos(a) * out + px * sx * bump, y0 + py * sy * bump, Math.sin(a) * out + pz * sz * bump]
      position.push(x, y, z)
      const l = Math.hypot(x * 1.2 + px * 0.4, y - 0.42 + py * 0.3, z * 1.2 + pz * 0.4) || 1
      normal.push((x * 1.2 + px * 0.4) / l, (y - 0.42 + py * 0.3) / l, (z * 1.2 + pz * 0.4) / l)
      const shade = 0.5 + 0.62 * Math.min(1, Math.max(0, (y - 0.15) / 0.75)) + 0.12 * py
      color.push(shade, shade, shade)
    }
    g.dispose()
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
  g.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3))
  g.setAttribute('color', new BufferAttribute(new Float32Array(color), 3))
  return g
}

/** Where the camera comes down to the entrance: nothing may grow into its way or stand in its view. */
const DESCENT: [number, number][] = [[428, 343], [286, 207], [222, 152], [181, 117], [131, 70]]
const inTheWay = (x: number, z: number) => DESCENT.slice(1).some(([bx, bz], i) => {
  const [ax, az] = DESCENT[i]
  const [dx, dz] = [bx - ax, bz - az]
  const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)))
  // wider on the side the camera looks to, which is to the left of its way
  const side = (x - ax) * dz - (z - az) * dx
  return Math.hypot(x - ax - dx * t, z - az - dz * t) < (side > 0 ? 34 : 17)
})

export function buildTrees() {
  const root = new Group()
  root.name = 'trees'
  const leaves = new MeshStandardMaterial({ color: '#c0c3ba', map: leafCard(), alphaTest: 0.42, side: DoubleSide, roughness: 0.95, metalness: 0 })
  leaves.name = 'site-leaves'
  outdoors(leaves)
  // lit as one rounded crown from either side of a card, with some light coming through
  leaves.onBeforeCompile = (shader) => {
    // a light wind moves each clump in its own time, more the higher it hangs
    shader.uniforms.windTime = ground.time
    shader.vertexShader = 'uniform float windTime;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      {
        vec3 root = instanceMatrix[3].xyz;
        float phase = dot(root.xz, vec2(.071, .113)) + position.x * 9. + position.z * 7. + position.y * 5.;
        float reach = smoothstep(.15, .9, position.y);
        transformed.x += reach * (.012 * sin(windTime * 1.5 + phase) + .006 * sin(windTime * 3.7 + phase * 2.));
        transformed.z += reach * .009 * sin(windTime * 1.9 + phase * 1.3);
      }`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <normal_fragment_maps>', 'normal = normalize(vNormal);')
      // small in the picture, a card would thin out to nothing: its leaves fill in instead
      .replace('#include <alphatest_fragment>', `{ vec2 t = vMapUv * 512.; float small = .5 * log2(max(max(dot(dFdx(t), dFdx(t)), dot(dFdy(t), dFdy(t))), 1.)); diffuseColor.a *= 1. + small * .3; }
        #include <alphatest_fragment>`)
      .replace('#include <aomap_fragment>', 'reflectedLight.directDiffuse += diffuseColor.rgb * vec3(.08, .085, .035);')
  }
  const HABITS: Habit[] = ['broad', 'wide', 'tall', 'cone', 'broad']
  const near = HABITS.map((h, i) => crown(7 + i * 16, h))
  const far = HABITS.map((h, i) => mass(5 + i * 9, h, h === 'cone' ? 4 : 6, i % 2 ? 0 : 1))
  const next = random(2024)
  const spot = new Matrix4()
  const turn = new Quaternion()
  const up = new Vector3(0, 1, 0)
  const tints = ['#676f4a', '#566341', '#74754b', '#4d5c40', '#7d7a48', '#455638'].map((c) => tone(c))
  const paint = (mesh: InstancedMesh, k: number, t: readonly number[], v: number, lift: number) => {
    mesh.instanceColor ??= new InstancedBufferAttribute(new Float32Array(mesh.count * 3), 3)
    mesh.instanceColor.setXYZ(k, t[0] * v * lift, t[1] * v * lift, t[2] * v * lift)
  }
  const clusters = TREES.map(([x, z, w, d, n], c) => {
    // long belts are split so that only the stretch in view is drawn
    const parts = Math.max(1, Math.round(w / 420))
    return Array.from({ length: parts }, (_, i) => {
      const [cx, wide] = [x - w / 2 + ((i + 0.5) * w) / parts, w / parts]
      // groups of trees with gaps between them, and lower growth along the edges
      const groups = Array.from({ length: Math.max(2, Math.round((wide * d) / 1500)) }, () => [cx + (next() - 0.5) * wide, z + (next() - 0.5) * d * 0.8, 9 + next() * 16])
      const total = Math.max(5, Math.round(n / parts))
      // two kinds to a stretch, a common one and a rarer one
      return [[HABITS[(c + i) % 2], 0.68, (c + i) % 2], [HABITS[2 + ((c * 2 + i) % 3)], 0.32, 2 + ((c * 2 + i) % 3)]].map(([habit, share, which]) => {
        const count = Math.max(2, Math.round(total * (share as number)))
        const close = new InstancedMesh(near[which as number], leaves, count)
        const plain = new InstancedMesh(far[which as number], siteMaterials().leaf, count)
        for (let k = 0; k < count; k++) {
          let [px, pz] = [cx + (next() - 0.5) * wide, z + (next() - 0.5) * d]
          if (next() < 0.72) {
            const [gx, gz, gr] = groups[Math.floor(next() * groups.length)]
            const [a, r] = [next() * 6.3, gr * Math.sqrt(-Math.log(1 - next() * 0.92)) * 0.7]
            px = Math.min(cx + wide / 2, Math.max(cx - wide / 2, gx + Math.cos(a) * r))
            pz = Math.min(z + d / 2, Math.max(z - d / 2, gz + Math.sin(a) * r))
          }
          // moved along its belt until it stands clear
          for (let tries = 0; tries < 12 && inTheWay(px, pz); tries++) px = cx + (next() - 0.5) * wide
          const rim = Math.min(1, (d / 2 - Math.abs(pz - z)) / Math.min(12, d * 0.3))
          const h = (inTheWay(px, pz) ? 0.22 : 1) * (6.5 + next() * 7 + next() ** 3 * 7) * (0.62 + 0.38 * Math.max(0, rim)) * (habit === 'tall' || habit === 'cone' ? 1.18 : 1)
          turn.setFromAxisAngle(up, next() * 6.3)
          const girth = h * (0.85 + next() * 0.4)
          spot.compose(new Vector3(px, landHeight(px, pz) - 0.05, pz), turn, new Vector3(girth, h, h * (0.85 + next() * 0.4)))
          close.setMatrixAt(k, spot)
          plain.setMatrixAt(k, spot)
          const t = tints[habit === 'cone' ? 3 + (k % 2) * 2 : Math.floor(next() * tints.length)]
          const v = 0.75 + next() * 0.5
          paint(plain, k, t, v, 1)
          // the leaf picture has its own green: only its shade is varied
          paint(close, k, [t[0] / 0.142, t[1] / 0.16, t[2] / 0.058], v, 0.86)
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
  }).flat()

  // woods on the hills: a crown for every few trees, thickest where the land is coloured for them
  const hill = [mass(61, 'broad', 3, 0), mass(73, 'wide', 3, 0), mass(88, 'cone', 3, 0)]
  const quarters = [[-1, -1], [1, -1], [-1, 1], [1, 1]]
  for (const [qx, qz] of quarters) for (const [kind, shape] of hill.entries()) {
    const places: number[] = []
    const most = (qz < 0 ? 1000 : 260) * 3
    for (let tries = 0; tries < 14000 && places.length < most; tries++) {
      const px = qx * next() ** 1.25 * 4200
      const pz = qz < 0 ? -1060 - next() ** 1.4 * 3600 : 1150 + next() ** 1.4 * 2300
      if (Math.abs(pz) < 1060 && Math.abs(px) < 1120 && qz < 0) continue
      if (Math.abs(pz - riverAt(px)) < RIVER.width || Math.abs(pz - 277) < 60 || woods(px, pz) < 0.55 + next() * 0.14) continue
      places.push(px, landHeight(px, pz), pz)
    }
    const mesh = new InstancedMesh(shape, siteMaterials().leaf, places.length / 3)
    for (let k = 0; k < mesh.count; k++) {
      const h = 9 + next() * 9
      turn.setFromAxisAngle(up, next() * 6.3)
      mesh.setMatrixAt(k, spot.compose(new Vector3(places[k * 3], places[k * 3 + 1] - 1.2, places[k * 3 + 2]), turn, new Vector3(h * (1 + next() * 0.6), h, h * (1 + next() * 0.6))))
      paint(mesh, k, tints[kind === 2 ? 5 : Math.floor(next() * tints.length)], 0.62 + next() * 0.4, 1)
    }
    mesh.computeBoundingSphere()
    mesh.raycast = () => {}
    root.add(mesh)
  }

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
