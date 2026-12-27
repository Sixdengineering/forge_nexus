// Steelworkers in PPE: original skinned figures on a 17-bone rig, about 1.75 m, moved by the
// gait in gait.ts along set rounds on walkways and galleries, clear of machinery and vehicles.
import {
  Bone, BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, Group, InstancedMesh, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, Skeleton, SkinnedMesh, SphereGeometry,
  Uint16BufferAttribute, Vector3, BoxGeometry, Sphere, type Camera,
} from 'three'
import { LEG, footfall, moment, reach, schedule, STRIDE, type Moment } from './gait.ts'
import { ROUNDS, type Round } from './rounds.ts'
import { hallLight } from './materials.ts'

// ---- the figure ----
const BONES = [
  // name, parent, position in the standing figure
  ['hips', -1, [0, 0.975, 0]], ['spine', 0, [0, 1.1, 0]], ['chest', 1, [0, 1.3, 0]], ['neck', 2, [0, 1.485, 0]], ['head', 3, [0, 1.56, 0]],
  ['lArm', 2, [0.2, 1.42, 0]], ['lFore', 5, [0.235, 1.13, 0]], ['lHand', 6, [0.255, 0.87, 0.01]],
  ['rArm', 2, [-0.2, 1.42, 0]], ['rFore', 8, [-0.235, 1.13, 0]], ['rHand', 9, [-0.255, 0.87, 0.01]],
  ['lThigh', 0, [0.1, 0.975, 0]], ['lShin', 11, [0.1, 0.515, 0]], ['lFoot', 12, [0.1, 0.075, 0]],
  ['rThigh', 0, [-0.1, 0.975, 0]], ['rShin', 14, [-0.1, 0.515, 0]], ['rFoot', 15, [-0.1, 0.075, 0]],
] as const
const B = Object.fromEntries(BONES.map(([name], i) => [name, i])) as Record<(typeof BONES)[number][0], number>

type Ring = { at: [number, number, number]; rx: number; rz: number; color: string; a: number; b?: number; w?: number }

class Skin {
  private position: number[] = []
  private color: number[] = []
  private index: number[] = []
  private weight: number[] = []

  private vertex(p: [number, number, number], color: Color, a: number, b: number, w: number) {
    this.position.push(...p)
    this.color.push(color.r, color.g, color.b)
    this.index.push(a, b, 0, 0)
    this.weight.push(1 - w, w, 0, 0)
  }

  /** A smooth tube through elliptical rings; each ring is bound to one or two bones. */
  tube(rings: Ring[], sides = 14) {
    const c = new Color()
    for (let i = 0; i + 1 < rings.length; i++) {
      for (let s = 0; s < sides; s++) {
        const corner = (ring: Ring, k: number) => {
          const angle = (k / sides) * Math.PI * 2
          const p: [number, number, number] = [ring.at[0] + Math.cos(angle) * ring.rx, ring.at[1], ring.at[2] + Math.sin(angle) * ring.rz]
          return { p, ring }
        }
        const [q0, q1, q2, q3] = [corner(rings[i], s), corner(rings[i + 1], s), corner(rings[i + 1], s + 1), corner(rings[i], s + 1)]
        // the band takes the colour of its lower ring, so stripes keep hard edges
        c.set(rings[i].color)
        const tri = rings[i + 1].at[1] > rings[i].at[1] ? [q0, q1, q2, q0, q2, q3] : [q0, q2, q1, q0, q3, q2]
        for (const { p, ring } of tri) this.vertex(p, c, ring.a, ring.b ?? ring.a, ring.w ?? 0)
      }
    }
  }

  /** A solid bound rigidly to one bone. */
  solid(shape: BufferGeometry, at: [number, number, number], scale: [number, number, number], color: string, bone: number) {
    const g = shape.index ? shape.toNonIndexed() : shape
    const p = g.getAttribute('position')
    const c = new Color(color)
    for (let i = 0; i < p.count; i++) this.vertex([at[0] + p.getX(i) * scale[0], at[1] + p.getY(i) * scale[1], at[2] + p.getZ(i) * scale[2]], c, bone, bone, 0)
    g.dispose()
  }

  build() {
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(this.position, 3))
    g.setAttribute('color', new Float32BufferAttribute(this.color, 3))
    g.setAttribute('skinIndex', new Uint16BufferAttribute(this.index, 4))
    g.setAttribute('skinWeight', new Float32BufferAttribute(this.weight, 4))
    g.computeVertexNormals()
    return g
  }
}

type Outfit = { overall: string; vest: string; helmet: string; skin: string }
const OUTFITS: Outfit[] = [
  { overall: '#1c2842', vest: '#e06a12', helmet: '#e9e7de', skin: '#a9745a' },
  { overall: '#26303b', vest: '#c8d418', helmet: '#e6b21a', skin: '#c99276' },
  { overall: '#1f3552', vest: '#c8d418', helmet: '#e9e7de', skin: '#7b5139' },
  { overall: '#2e2f33', vest: '#e06a12', helmet: '#2f6fb0', skin: '#b98468' },
]
const REFLECT = '#cfd6da'
const BOOT = '#17181a'

function figure(look: Outfit) {
  const skin = new Skin()
  const ball = () => new SphereGeometry(1, 16, 12)
  const ring = (x: number, y: number, z: number, rx: number, rz: number, color: string, a: number, b?: number, w?: number): Ring => ({ at: [x, y, z], rx, rz, color, a, b, w })
  // trunk: seat, waist, ribs, vest with two reflective bands, sloped shoulders
  const o = look.overall
  const v = look.vest
  skin.tube([
    ring(0, 0.86, 0, 0.11, 0.09, o, B.hips), ring(0, 0.93, -0.008, 0.172, 0.122, o, B.hips), ring(0, 1.02, 0, 0.146, 0.104, '#14161b', B.hips, B.spine, 0.5),
    ring(0, 1.06, 0, 0.15, 0.108, v, B.spine), ring(0, 1.1, 0, 0.156, 0.114, REFLECT, B.spine), ring(0, 1.14, 0.002, 0.162, 0.118, v, B.spine),
    ring(0, 1.19, 0.004, 0.17, 0.124, REFLECT, B.spine, B.chest, 0.5), ring(0, 1.23, 0.005, 0.176, 0.128, v, B.chest), ring(0, 1.32, 0.006, 0.19, 0.132, v, B.chest),
    ring(0, 1.39, 0, 0.212, 0.122, v, B.chest), ring(0, 1.44, -0.004, 0.19, 0.104, v, B.chest), ring(0, 1.475, -0.004, 0.11, 0.082, o, B.chest), ring(0, 1.5, 0, 0.055, 0.056, look.skin, B.neck),
    ring(0, 1.56, 0.004, 0.054, 0.056, look.skin, B.neck, B.head, 0.7),
  ], 18)
  for (const [side, arm, fore, hand, thigh, shin, foot] of [[1, B.lArm, B.lFore, B.lHand, B.lThigh, B.lShin, B.lFoot], [-1, B.rArm, B.rFore, B.rHand, B.rThigh, B.rShin, B.rFoot]]) {
    const x = (d: number) => side * d
    skin.solid(ball(), [x(0.19), 1.41, 0], [0.072, 0.07, 0.072], o, arm)
    skin.tube([
      ring(x(0.262), 0.89, 0.012, 0.031, 0.031, o, fore, hand, 0.6), ring(x(0.256), 0.94, 0.008, 0.04, 0.04, REFLECT, fore), ring(x(0.25), 0.98, 0.006, 0.043, 0.043, o, fore),
      ring(x(0.24), 1.09, 0, 0.047, 0.048, o, fore), ring(x(0.236), 1.135, 0, 0.049, 0.051, o, arm, fore, 0.5), ring(x(0.228), 1.19, 0, 0.053, 0.055, o, arm),
      ring(x(0.21), 1.33, 0, 0.062, 0.064, o, arm), ring(x(0.196), 1.42, 0, 0.066, 0.068, o, arm, B.chest, 0.5),
    ], 12)
    // glove with a thumb
    skin.solid(ball(), [x(0.264), 0.825, 0.016], [0.033, 0.064, 0.044], '#2b2d31', hand)
    skin.solid(ball(), [x(0.244), 0.845, 0.048], [0.016, 0.034, 0.018], '#2b2d31', hand)
    skin.tube([
      ring(x(0.1), 0.12, 0, 0.056, 0.06, o, shin, foot, 0.4), ring(x(0.1), 0.27, -0.006, 0.062, 0.067, REFLECT, shin), ring(x(0.1), 0.32, -0.008, 0.064, 0.07, o, shin),
      ring(x(0.1), 0.42, -0.004, 0.064, 0.069, o, shin), ring(x(0.1), 0.515, 0.004, 0.069, 0.073, o, thigh, shin, 0.5), ring(x(0.101), 0.6, 0, 0.075, 0.08, o, thigh),
      ring(x(0.102), 0.78, 0, 0.09, 0.097, o, thigh), ring(x(0.098), 0.91, 0, 0.096, 0.104, o, thigh, B.hips, 0.5), ring(x(0.088), 0.97, 0, 0.082, 0.094, o, B.hips),
    ], 14)
    skin.solid(ball(), [x(0.1), 0.075, -0.012], [0.07, 0.085, 0.082], BOOT, foot)
    skin.solid(ball(), [x(0.1), 0.052, 0.056], [0.066, 0.054, 0.098], BOOT, foot)
    skin.solid(new BoxGeometry(1, 1, 1), [x(0.1), 0.012, 0.028], [0.128, 0.024, 0.245], '#0c0c0d', foot)
    skin.solid(ball(), [x(0.108), 1.61, -0.008], [0.03, 0.052, 0.044], '#8e2b22', B.head)
  }
  // head: face, jaw, nose, eyes, hair, then the helmet with its peak
  skin.solid(ball(), [0, 1.615, 0.006], [0.094, 0.112, 0.102], look.skin, B.head)
  skin.solid(ball(), [0, 1.565, 0.03], [0.07, 0.052, 0.066], look.skin, B.head)
  skin.solid(ball(), [0, 1.61, 0.105], [0.016, 0.026, 0.022], look.skin, B.head)
  for (const s of [-1, 1]) skin.solid(ball(), [s * 0.034, 1.632, 0.096], [0.012, 0.007, 0.008], '#231a14', B.head)
  skin.solid(ball(), [0, 1.628, -0.022], [0.096, 0.094, 0.096], '#241b15', B.head)
  skin.solid(new SphereGeometry(1, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2), [0, 1.652, 0], [0.122, 0.104, 0.132], look.helmet, B.head)
  skin.solid(ball(), [0, 1.652, 0.02], [0.134, 0.012, 0.15], look.helmet, B.head)
  skin.solid(new BoxGeometry(1, 1, 1), [0, 1.752, 0], [0.028, 0.012, 0.19], look.helmet, B.head)
  return skin.build()
}

type Rig = { root: Group; bones: Bone[]; mesh: SkinnedMesh; plan: ReturnType<typeof schedule>; round: Round }

function shadowDisc() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  const fade = g.createRadialGradient(32, 32, 2, 32, 32, 31)
  fade.addColorStop(0, 'rgba(0,0,0,0.62)')
  fade.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = fade
  g.fillRect(0, 0, 64, 64)
  return new CanvasTexture(c)
}

export function buildCrew() {
  const root = new Group()
  root.name = 'crew'
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.02 })
  hallLight(material)
  const shapes = OUTFITS.map(figure)
  const tablet = new BoxGeometry(0.2, 0.012, 0.15)
  const glass = new MeshBasicMaterial({ color: '#4fb9d6', toneMapped: false })
  const rigs: Rig[] = ROUNDS.map((round) => {
    const bones = BONES.map(([name]) => Object.assign(new Bone(), { name }))
    BONES.forEach(([, parent, at], i) => {
      const from: readonly number[] = parent < 0 ? [0, 0, 0] : BONES[parent as number][2]
      bones[i].position.set(at[0] - from[0], at[1] - from[1], at[2] - from[2])
      if (parent >= 0) bones[parent].add(bones[i])
    })
    const mesh = new SkinnedMesh(shapes[round.outfit], material)
    mesh.add(bones[0])
    mesh.bind(new Skeleton(bones))
    // limbs move outside the rest pose's bounds, so give each figure a roomy fixed sphere
    mesh.boundingSphere = new Sphere(new Vector3(0, 0.95, 0), 1.4)
    mesh.raycast = () => {}
    const person = new Group()
    person.add(mesh)
    if (round.tablet) {
      const held = new Mesh(tablet, glass)
      held.position.set(-0.11, -0.06, 0.08)
      held.rotation.set(-0.3, 0, 0)
      held.visible = false
      held.name = 'tablet'
      bones[B.lHand].add(held)
    }
    root.add(person)
    return { root: person, bones, mesh, plan: schedule(round.start, round.steps, round.speed), round }
  })
  const disc = new PlaneGeometry(1.1, 1.1).rotateX(-Math.PI / 2)
  const shade = new MeshBasicMaterial({ map: shadowDisc(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })
  const shadows = new InstancedMesh(disc, shade, rigs.length)
  shadows.frustumCulled = false
  shadows.raycast = () => {}
  root.add(shadows)

  const dummy = new Object3D()
  const eye = new Vector3()

  function pose(rig: Rig, m: Moment, time: number) {
    const { bones } = rig
    const w = m.walking
    const phase = m.walked / STRIDE
    const stride = (phase % 1) * Math.PI * 2
    const breathe = Math.sin(time * 1.7 + rig.round.offset)
    // weight shifts from foot to foot while standing, and bobs with each step
    const sway = (1 - w) * Math.sin(time * 0.55 + rig.round.offset) * 0.028 + w * Math.sin(stride) * 0.022
    const hipY = LEG.standing + (LEG.walking - LEG.standing) * Math.max(w, m.turning * 0.6) - w * 0.012 * Math.cos(stride * 2)
    bones[B.hips].position.set(sway, hipY, 0)
    bones[B.hips].rotation.set(0, w * 0.07 * Math.sin(stride), -sway * 0.6)
    for (const [side, thigh, shin, foot] of [[0, B.lThigh, B.lShin, B.lFoot], [1, B.rThigh, B.rShin, B.rFoot]]) {
      const step = footfall((phase + side * 0.5) % 1)
      // small alternate lifts while turning on the spot
      const lift = m.turning * 0.07 * Math.max(0, Math.sin(time * 9 + side * Math.PI))
      const rest = side ? -0.035 : 0.045
      const z = step.z * w + rest * (1 - w)
      const y = LEG.ankle + (step.y - LEG.ankle) * w + lift
      const leg = reach(z, y - hipY)
      bones[thigh].rotation.set(leg.hip, 0, (side ? -1 : 1) * 0.015 * (1 - w) - sway * 0.4)
      bones[shin].rotation.x = leg.knee
      // keep the sole level on the ground, with a little toe roll while it swings
      bones[foot].rotation.x = -leg.hip - leg.knee + step.toe * w
    }
    bones[B.spine].rotation.set(0.04 * w + breathe * 0.008, -w * 0.09 * Math.sin(stride), 0)
    bones[B.chest].rotation.set(breathe * 0.012, -w * 0.06 * Math.sin(stride), sway * 0.3)

    const arms = [[B.lArm, B.lFore, 1, 0], [B.rArm, B.rFore, -1, Math.PI]] as const
    for (const [arm, fore, side, off] of arms) {
      const swing = Math.sin(stride + off + Math.PI) * 0.46 * w
      bones[arm].rotation.set(swing + 0.02 * breathe * (1 - w), 0, side * (0.07 + 0.01 * breathe))
      bones[fore].rotation.set(-0.18 - w * 0.22 + Math.min(0, swing) * 0.5, 0, 0)
    }
    let headTurn = (1 - w) * Math.sin(time * 0.37 + rig.round.offset * 2) * 0.18
    let headNod = 0.02
    const k = m.acting
    const mix = (bone: number, x: number, y: number, z: number) => {
      const r = bones[bone].rotation
      r.set(r.x + (x - r.x) * k, r.y + (y - r.y) * k, r.z + (z - r.z) * k)
    }
    if (m.act === 'look') headTurn = Math.sin(m.since * 0.9) * 0.85 * k
    else if (m.act === 'panel') {
      // one hand working the controls, leaning in to read them
      mix(B.rArm, -0.85 + Math.sin(m.since * 3.1) * 0.06, 0, -0.06)
      mix(B.rFore, -0.75 + Math.sin(m.since * 5.3) * 0.09, 0, 0)
      mix(B.spine, 0.16, 0, 0)
      headNod = 0.3 * k
      headTurn = Math.sin(m.since * 0.8) * 0.16
    } else if (m.act === 'tablet') {
      mix(B.lArm, -0.34, 0, 0.02)
      mix(B.lFore, -1.34, -0.34, 0)
      mix(B.rArm, -0.3, 0, -0.05)
      mix(B.rFore, -1.25 + Math.max(0, Math.sin(m.since * 2.2)) * 0.14, 0.5, 0)
      headNod = 0.42 * k - Math.max(0, Math.sin(m.since * 0.5)) * 0.4 * k
      headTurn = 0
    } else if (m.act === 'point') {
      const up = Math.min(1, Math.max(0, Math.sin(m.since * 1.3) * 2))
      mix(B.rArm, -1.45 * up, 0, -0.12)
      mix(B.rFore, -0.12, 0, 0)
      headTurn = -0.3 * up
      headNod = -0.12 * up
    }
    bones[B.neck].rotation.set(headNod * 0.4, headTurn * 0.4, 0)
    bones[B.head].rotation.set(headNod * 0.6, headTurn * 0.6, 0)
    const held = bones[B.lHand].getObjectByName('tablet')
    if (held) held.visible = m.act === 'tablet' && k > 0.5
  }

  /** `time` is the plant clock in seconds; distant figures are posed less often than near ones. */
  function update(time: number, camera: Camera) {
    camera.getWorldPosition(eye)
    rigs.forEach((rig, i) => {
      const t = time + rig.round.offset
      const m = moment(rig.plan, t)
      const y = rig.round.y ?? 0
      rig.root.position.set(m.x, y, m.z)
      rig.root.rotation.y = m.heading
      const distance = eye.distanceTo(rig.root.position)
      rig.root.visible = distance < 320
      if (distance < 140 || Math.floor(t * 12) % 3 === i % 3) pose(rig, m, t)
      dummy.position.set(m.x, y + 0.02, m.z)
      dummy.updateMatrix()
      shadows.setMatrixAt(i, dummy.matrix)
    })
    shadows.instanceMatrix.needsUpdate = true
  }

  /** For local QA: where each person is and the joint angles that place them there. */
  function report() {
    const at = new Vector3()
    return rigs.map((rig) => {
      rig.root.updateMatrixWorld(true)
      const ankle = (bone: number) => +(rig.bones[bone].getWorldPosition(at).y - (rig.round.y ?? 0)).toFixed(3)
      const spot = (bone: number) => rig.bones[bone].getWorldPosition(at).toArray().map((v) => +v.toFixed(3))
      return {
        x: +rig.root.position.x.toFixed(3), z: +rig.root.position.z.toFixed(3), heading: +rig.root.rotation.y.toFixed(3),
        joints: [B.lThigh, B.lShin, B.rShin, B.lArm, B.rArm, B.rFore, B.head].map((b) => +(b === B.head ? rig.bones[b].rotation.y : rig.bones[b].rotation.x).toFixed(3)),
        ankles: [ankle(B.lFoot), ankle(B.rFoot)], feet: [spot(B.lFoot), spot(B.rFoot)],
      }
    })
  }

  return {
    root,
    update,
    report,
    dispose() {
      for (const rig of rigs) rig.mesh.skeleton.dispose()
      for (const item of [material, ...shapes, tablet, glass, disc, shade, shade.map!, shadows]) item.dispose()
    },
  }
}
