// The people of the works. One original figure, modelled and rigged by scripts/worker.py, in two
// levels of detail; the look, build and height of each person come from their own colours and
// proportions. gait.ts plans their footsteps, and this file bends the skeleton to them: hips
// carried over the planted foot, legs reaching for it, arms and shoulders answering.
import {
  Color, Group, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, CanvasTexture,
  Quaternion, Euler, Skeleton, SkinnedMesh, Sphere, Vector3, BoxGeometry, type Bone, type Camera, type Texture,
} from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import url from '../assets/worker.glb?url'
import { outdoors } from '../world/surfaces.ts'
import { hipHeight, LEG, moment, reach, schedule, type Moment } from './gait.ts'
import { hallLight } from './materials.ts'
import { surfaceDetail } from './noise.ts'
import type { Round } from './rounds.ts'

// ---- the figure ----
type Model = { near: SkinnedMesh; far: SkinnedMesh; bones: Bone[] }
let loading: Promise<Model> | undefined
/** Fetched once, on demand, from this site. */
export const loadWorker = () =>
  (loading ??= new GLTFLoader().loadAsync(url).then(({ scene }) => {
    scene.updateMatrixWorld(true)
    const near = scene.getObjectByName('Worker_Near') as SkinnedMesh
    const far = scene.getObjectByName('Worker_Far') as SkinnedMesh
    return { near, far, bones: near.skeleton.bones }
  }))

/** Colours by painted part: clothing, vest, reflective tape, skin, gloves, boots, helmet, hair,
 * straps and soles, lenses, ear defenders, badge. */
type Outfit = { cloth: string; vest: string; helmet: string; skin: string; glove: string; hair: string; beard?: boolean; height: number; girth: number }
const OUTFITS: Outfit[] = [
  { cloth: '#22304c', vest: '#e8641a', helmet: '#e8e6dd', skin: '#b17c5f', glove: '#8a7a58', hair: '#1c1613', height: 1, girth: 0 },
  { cloth: '#37414c', vest: '#c9d61c', helmet: '#e3ab17', skin: '#d0a184', glove: '#3a3d40', hair: '#4a3626', beard: true, height: 1.03, girth: 0.12 },
  { cloth: '#2b4460', vest: '#c9d61c', helmet: '#e8e6dd', skin: '#74492f', glove: '#8a7a58', hair: '#120e0c', height: 0.97, girth: -0.04 },
  { cloth: '#46443f', vest: '#e8641a', helmet: '#2c6bab', skin: '#c08b6c', glove: '#2b2d30', hair: '#2a1d15', beard: true, height: 1.015, girth: 0.05 },
  { cloth: '#1f2b45', vest: '#c9d61c', helmet: '#b8332a', skin: '#8d5d41', glove: '#8a7a58', hair: '#17110e', height: 0.945, girth: -0.06 },
  { cloth: '#5a5f63', vest: '#e8641a', helmet: '#e8e6dd', skin: '#dcb196', glove: '#54463a', hair: '#7a5a3c', height: 0.985, girth: 0.09 },
]

function look(outfit: Outfit, open: boolean) {
  const palette = [outfit.cloth, outfit.vest, '#b4bab8', outfit.skin, outfit.glove, '#2a221c', outfit.helmet, outfit.hair, '#17181a', '#20262b', '#a3261d', '#e6e4dc'].map((c) => new Color(c))
  const material = new MeshStandardMaterial({ roughness: 0.8, metalness: 0 })
  material.name = 'worker'
  if (open) outdoors(material)
  const { detail, relief } = surfaceDetail()
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      palette: { value: palette }, detail: { value: detail }, relief: { value: relief }, girth: { value: outfit.girth }, bearded: { value: outfit.beard ? 1 : 0 },
    })
    shader.vertexShader = `attribute float _paint; attribute float _shade; varying float vPaint; varying float vShade; varying vec3 vRest; varying vec3 vRestNormal; uniform float girth;\n` + shader.vertexShader
      .replace('#include <begin_vertex>', `
        vec3 transformed = position;
        vPaint = _paint; vShade = _shade; vRest = position; vRestNormal = normal;
        // a heavier or slighter trunk, thighs and seat; hands and head keep their size
        float trunk = smoothstep(.62, .95, position.y) * (1. - smoothstep(1.32, 1.46, position.y));
        transformed.xz *= 1. + girth * trunk;
        transformed.z += max(girth, 0.) * .16 * trunk * smoothstep(-.02, .1, position.z);`)
    shader.fragmentShader = `varying float vPaint; varying float vShade; varying vec3 vRest; varying vec3 vRestNormal; uniform vec3 palette[12]; uniform sampler2D detail; uniform sampler2D relief; uniform float bearded;\n` + shader.fragmentShader
      .replace('#include <color_fragment>', `
        int part = int(vPaint + .5);
        vec3 paint = palette[part];
        vec3 w = pow(abs(vRestNormal), vec3(4.)); w /= w.x + w.y + w.z;
        #define WRAP(t, s) (texture2D(t, vRest.zy * s) * w.x + texture2D(t, vRest.xz * s) * w.y + texture2D(t, vRest.xy * s) * w.z)
        vec4 broad = WRAP(detail, 1.3);
        vec4 weave = WRAP(detail, 9.);
        bool woven = part == 0 || part == 1 || part == 4;
        if (woven) {
          // washed, creased and oiled: worn pale on the folds, dark where dirt gathers
          paint *= .74 + broad.r * .34 + weave.b * .22;
          paint = mix(paint, vec3(.03, .026, .022), smoothstep(.52, .74, broad.a) * (part == 1 ? .35 : .5) * (.4 + .6 * smoothstep(1.1, .2, vRest.y)));
          if (part == 0) paint = mix(paint, paint * 1.5 + .012, smoothstep(.55, .95, vShade) * .22);
        } else if (part == 3) {
          // blood near the surface of the nose, cheeks and lips
          float flush = exp(-dot((vRest - vec3(0., 1.603, .1)) * vec3(18., 30., 24.), (vRest - vec3(0., 1.603, .1)) * vec3(18., 30., 24.))) + .8 * exp(-pow((vRest.y - 1.573) * 130., 2.)) * step(.07, vRest.z) * step(abs(vRest.x), .022);
          paint = mix(paint, paint * vec3(1.12, .72, .66), clamp(flush, 0., 1.) * .7);
          paint *= .9 + weave.r * .2;
          // stubble or a cropped beard over the jaw and upper lip, clear of the mouth
          float jaw = smoothstep(1.604, 1.588, vRest.y - abs(vRest.x) * .45) * smoothstep(1.5, 1.532, vRest.y) * smoothstep(-.01, .03, vRest.z);
          jaw *= smoothstep(.75, 1.35, length(vec2(vRest.x / .021, (vRest.y - 1.576) / .0085)));
          paint = mix(paint, palette[7] * (.7 + weave.b * .9), jaw * mix(.16, .72, bearded) * (.7 + weave.r * .5));
        } else if (part == 5) paint *= .6 + broad.r * .7;
        else if (part == 6) paint = mix(paint * (.86 + broad.r * .22), vec3(.12, .1, .08), smoothstep(.6, .78, broad.a) * .35);
        diffuseColor.rgb = paint;`)
      .replace('#include <roughnessmap_fragment>', `
        float roughnessFactor = part == 0 || part == 1 || part == 7 ? .92 : part == 2 ? .34 : part == 3 ? .52 : part == 4 ? .78 : part == 6 || part == 10 ? .38 : part == 9 ? .08 : part == 11 ? .3 : .62;
        roughnessFactor = clamp(roughnessFactor + (weave.g - .5) * .2, .06, 1.);`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = part == 2 ? .35 : part == 9 ? .5 : 0.;')
      .replace('#include <normal_fragment_maps>', `
        if (woven) {
          vec4 r = WRAP(relief, 7.);
          normal = normalize(normal + (viewMatrix * vec4(r.r - .5, r.g - .5, r.r - .5, 0.)).xyz * .22);
        }`)
      .replace('#include <aomap_fragment>', `
        float near = vShade * vShade * .75 + .25;
        reflectedLight.indirectDiffuse *= near;
        reflectedLight.indirectSpecular *= near * vShade;
        reflectedLight.directDiffuse *= mix(1., vShade, .35);
        // light passes a little way into skin
        if (part == 3) reflectedLight.directDiffuse += diffuseColor.rgb * vec3(.10, .03, .015);
        // tape answers any light with its own brightness
        if (part == 2) totalEmissiveRadiance += vec3(.05);`)
  }
  material.customProgramCacheKey = () => 'worker'
  if (!open) hallLight(material)
  return material
}

function shadowDisc() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  const fade = g.createRadialGradient(32, 32, 2, 32, 32, 31)
  fade.addColorStop(0, 'rgba(0,0,0,0.6)')
  fade.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = fade
  g.fillRect(0, 0, 64, 64)
  return new CanvasTexture(c)
}

type Rig = {
  root: Group; bones: Record<string, Bone>; near: SkinnedMesh; far: SkinnedMesh; skeleton: Skeleton; held?: Mesh
  plan: ReturnType<typeof schedule>; round: Round; now: Moment
}
const SIDES = ['l', 'r'] as const

/** `sky` is given for people out of doors. */
export function buildCrew(model: Model, rounds: Round[], open: boolean, sky: Texture | null = null) {
  const root = new Group()
  root.name = open ? 'crew-outside' : 'crew'
  const materials = OUTFITS.map((outfit) => look(outfit, open))
  if (sky) for (const m of materials) m.envMap = sky
  const tablet = new BoxGeometry(0.25, 0.013, 0.18)
  const glass = [new MeshStandardMaterial({ color: '#15181b', roughness: 0.4 }), new MeshBasicMaterial({ color: '#7fc4d8', toneMapped: false })]
  const rigs: Rig[] = rounds.map((round) => {
    const outfit = OUTFITS[round.outfit]
    // a skeleton of one's own, with the model's rest pose
    const top = model.bones[0].clone(true)
    const byName: Record<string, Bone> = {}
    top.traverse((node) => void (byName[node.name] = node as Bone))
    const skeleton = new Skeleton(model.bones.map((b) => byName[b.name]), model.near.skeleton.boneInverses)
    for (const s of SIDES) {
      byName[s + 'Thigh'].rotation.order = 'ZXY'
      byName[s + 'Arm'].rotation.order = 'ZYX'
    }
    const person = new Group()
    person.scale.setScalar(outfit.height)
    person.add(top)
    const [near, far] = [model.near, model.far].map((source) => {
      const mesh = new SkinnedMesh(source.geometry, materials[round.outfit])
      mesh.bind(skeleton, source.bindMatrix)
      // limbs move outside the rest pose's bounds, so give each figure a roomy fixed sphere
      mesh.boundingSphere = new Sphere(new Vector3(0, 0.95, 0), 1.4)
      mesh.castShadow = mesh.receiveShadow = true
      mesh.raycast = () => {}
      person.add(mesh)
      return mesh
    })
    let held: Mesh | undefined
    if (round.tablet) {
      held = new Mesh(tablet, [glass[0], glass[0], glass[1], glass[0], glass[0], glass[0]])
      held.position.set(-0.1, -0.075, 0.1)
      held.rotation.set(1.32, 0.1, -0.15)
      byName.lHand.add(held)
    }
    root.add(person)
    const plan = schedule(round.start, round.steps, round.speed)
    return { root: person, bones: byName, near, far, skeleton, held, plan, round, now: moment(plan, round.offset) }
  })
  const disc = new PlaneGeometry(0.95, 0.95).rotateX(-Math.PI / 2)
  const shade = new MeshBasicMaterial({ map: shadowDisc(), transparent: true, opacity: open ? 0.55 : 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })
  const shadows = new InstancedMesh(disc, shade, rigs.length)
  shadows.frustumCulled = false
  shadows.raycast = () => {}
  root.add(shadows)

  const dummy = new Object3D()
  const eye = new Vector3()
  const v = new Vector3()
  const [q, q2, q3] = [new Quaternion(), new Quaternion(), new Quaternion()]
  const e = new Euler()

  function pose(rig: Rig, m: Moment, time: number) {
    const { bones, round } = rig
    const w = m.walking
    const own = round.offset
    const k = m.acting
    const breathe = Math.sin(time * 1.6 + own)
    const [sin, cos] = [Math.sin(m.heading), Math.cos(m.heading)]
    // the feet as the body sees them, in the figure's own size
    const size = rig.root.scale.x
    const feet = m.feet.map((f) => {
      const [dx, dz] = [f.x - m.x, f.z - m.z]
      return { x: (dx * cos - dz * sin) / size, z: (dx * sin + dz * cos) / size, y: f.y, yaw: f.yaw - m.heading, pitch: f.pitch, planted: f.planted }
    })
    const apart = feet[0].z - feet[1].z
    // ---- hips: over the standing foot, turned by the stride, dipping on the free side ----
    const idle = Math.sin(time * 0.31 + own * 1.7)
    const rest = 1 - w
    // weight settles on one leg, stays a while and moves to the other
    const lean = Math.tanh(idle * 2.6) * 0.03 * rest * (1 - m.turning)
    const side = -Math.sin(Math.PI * m.phase) * (Math.round(m.phase) % 2 ? 1 : 1)
    const lifted = feet[0].planted === feet[1].planted ? 0 : feet[0].planted ? 1 : -1
    const over = w * 0.02 * Math.cos(Math.PI * (m.phase % 1) * 2 - Math.PI * 2) * lifted + lean + m.turning * 0.018 * lifted
    const drop = Math.abs(lean) * 0.32
    const hipY = hipHeight(w, m.phase, m.turning) - drop
    bones.hips.position.set(over, hipY, w * 0.012)
    const twist = -apart * 0.22
    e.set(0.03 * w, twist, -lean * 1.5 + 0 * side, 'YXZ')
    bones.hips.quaternion.setFromEuler(e)
    // ---- legs ----
    q.copy(bones.hips.quaternion).invert()
    SIDES.forEach((s, i) => {
      const f = feet[i]
      v.set(f.x - over, f.y - hipY, f.z - w * 0.012).applyQuaternion(q)
      v.x -= i ? -LEG.hip : LEG.hip
      const across = Math.atan2(v.x, -v.y)
      const leg = reach(v.z, -Math.hypot(v.x, v.y))
      const [thigh, shin, foot, toe] = [bones[s + 'Thigh'], bones[s + 'Shin'], bones[s + 'Foot'], bones[s + 'Toe']]
      thigh.rotation.set(leg.hip, 0, across)
      shin.rotation.set(leg.knee, 0, 0)
      // the sole is where the plan put it, whatever the leg above is doing
      q2.copy(bones.hips.quaternion).multiply(thigh.quaternion).multiply(shin.quaternion).invert()
      q3.setFromEuler(e.set(f.pitch, f.yaw, 0, 'YXZ'))
      foot.quaternion.copy(q2.multiply(q3))
      toe.rotation.x = f.pitch > 0 ? -f.pitch * (f.planted ? 1 : 0.4) : 0
    })
    // ---- trunk: shoulders turn against the hips, and stay level over them ----
    const counter = apart * 0.36 * w
    bones.spine.rotation.set(0.045 * w + 0.01 * breathe * rest, counter * 0.5, lean * 1.1)
    bones.chest.rotation.set(0.01 * breathe + 0.01, counter * 0.6, lean * 0.8)
    // ---- arms ----
    const pump = 0.4 + 0.26 * round.speed
    SIDES.forEach((s, i) => {
      const out = i ? -1 : 1
      // each arm goes with the opposite leg; the elbow folds as it comes forward
      const swing = (i ? -1 : 1) * apart * pump * w
      bones[s + 'Arm'].rotation.set(swing + 0.03 * w + 0.012 * breathe * rest, 0, out * (0.06 + 0.012 * breathe))
      bones[s + 'Fore'].rotation.set(-0.17 - 0.2 * w - Math.max(0, -swing) * 0.75, 0, 0)
      bones[s + 'Hand'].rotation.set(-0.06 + swing * 0.18, 0, out * 0.05)
    })
    // ---- what they are doing ----
    let turnHead = rest * Math.sin(time * 0.37 + own * 2) * 0.22 * (1 - m.turning) + w * 0.16 * Math.sin(time * 0.23 + own)
    let nod = 0.03
    const mix = (bone: string, x: number, y: number, z: number) => {
      const r = bones[bone].rotation
      r.set(r.x + (x - r.x) * k, r.y + (y - r.y) * k, r.z + (z - r.z) * k)
    }
    const t = m.since
    if (m.act === 'look') turnHead = Math.sin(t * 0.9) * 0.8 * k
    else if (m.act === 'panel') {
      // one hand on the controls, the other resting at the edge; eyes from display to hand
      const press = Math.max(0, Math.sin(t * 1.9)) ** 6
      mix('rArm', -0.98 + 0.07 * Math.sin(t * 0.8) - press * 0.08, 0, -0.1 + 0.08 * Math.sin(t * 0.53))
      mix('rFore', -0.72 + press * 0.12, 0, 0.12 * Math.sin(t * 0.53))
      mix('rHand', 0.35 - press * 0.3, 0, 0)
      mix('lArm', -0.7, 0, 0.16)
      mix('lFore', -0.95, 0, 0)
      mix('spine', 0.13, 0, 0)
      nod = (0.32 - 0.16 * Math.max(0, Math.sin(t * 0.5))) * k
      turnHead = Math.sin(t * 0.53) * 0.2 * k
    } else if (m.act === 'tablet') {
      const tap = Math.max(0, Math.sin(t * 2.4)) ** 4 * (Math.sin(t * 0.4) > -0.2 ? 1 : 0)
      mix('lArm', -0.42, 0, 0.1)
      mix('lFore', -1.32, 0, -0.42)
      mix('lHand', 0, 0, 0)
      mix('rArm', -0.5 + tap * 0.03, 0, -0.08)
      mix('rFore', -1.36 + tap * 0.09, 0, 0.5 + 0.06 * Math.sin(t * 0.9))
      mix('rHand', 0.25 - tap * 0.25, 0, 0)
      const up = Math.max(0, Math.sin(t * 0.45)) ** 2
      nod = (0.5 - 0.5 * up) * k
      turnHead = 0.35 * up * Math.sin(t * 0.21 + own) * k
    } else if (m.act === 'point') {
      const up = clampSmooth(Math.sin(t * 1.1) * 1.8)
      mix('rArm', -1.42 * up, 0, -0.16)
      mix('rFore', -0.14, 0, 0)
      mix('chest', 0, 0.16 * up, 0)
      turnHead = -0.25 * up * k
      nod = -0.08 * up * k
    } else if (m.act === 'talk') {
      const g = Math.sin(t * 1.7 + own) * 0.5 + 0.5
      const h = Math.sin(t * 1.1 + own * 3) * 0.5 + 0.5
      mix('rArm', -0.28 - g * 0.3, 0, -0.1 - 0.08 * h)
      mix('rFore', -0.9 - g * 0.6, 0, 0.25 * h)
      mix('rHand', -0.1, 0, 0.3 * g)
      mix('lArm', -0.12 - h * 0.12, 0, 0.12)
      mix('lFore', -0.55 - h * 0.45, 0, 0)
      nod = (0.05 + 0.06 * Math.sin(t * 2.3)) * k
      turnHead = 0.12 * Math.sin(t * 0.6) * k
    } else if (m.act === 'signal') {
      // directing the crane: forearm up, hand circling to hoist
      mix('rArm', -0.75, 0, -0.95)
      mix('rFore', -1.75 + 0.1 * Math.sin(t * 5), 0, 0.12 * Math.cos(t * 5))
      mix('lArm', 0.02, 0, 0.12)
      nod = -0.34 * k
      turnHead = 0.1 * Math.sin(t * 0.5) * k
    }
    // the head stays steady while the shoulders turn below it
    const undo = bones.spine.rotation.y + bones.chest.rotation.y + twist
    bones.neck.rotation.set(nod * 0.4, (turnHead - undo) * 0.42, -lean * 0.4)
    bones.head.rotation.set(nod * 0.6 - 0.05 * w, (turnHead - undo) * 0.58, 0)
    if (rig.held) rig.held.visible = m.act === 'tablet' && k > 0.35
  }

  /** `time` is the plant clock in seconds; distant figures are posed less often than near ones. */
  function update(time: number, camera: Camera, detail = 1) {
    camera.getWorldPosition(eye)
    rigs.forEach((rig, i) => {
      const y = rig.round.y ?? 0
      const distance = Math.hypot(eye.x - rig.now.x, eye.y - y, eye.z - rig.now.z)
      rig.root.visible = distance < 340
      const close = distance < 26 * detail
      rig.near.visible = close
      rig.far.visible = !close
      dummy.scale.setScalar(distance < 340 ? 1 : 0)
      if (distance < 60 || Math.floor(time * 30) % (distance < 140 ? 2 : 4) === i % (distance < 140 ? 2 : 4) || !update.ran) {
        const t = time + rig.round.offset
        rig.now = moment(rig.plan, t)
        rig.root.position.set(rig.now.x, y, rig.now.z)
        rig.root.rotation.y = rig.now.heading
        pose(rig, rig.now, t)
      }
      dummy.position.set(rig.now.x, y + 0.02, rig.now.z)
      dummy.updateMatrix()
      shadows.setMatrixAt(i, dummy.matrix)
    })
    update.ran = true
    shadows.instanceMatrix.needsUpdate = true
  }
  update.ran = false

  /** For local QA: where each person is, the joint angles that place them there and their feet. */
  function report() {
    const at = new Vector3()
    return rigs.map(({ root: person, bones, round, now }) => {
      person.updateMatrixWorld(true)
      const spot = (bone: string) => bones[bone].getWorldPosition(at).toArray().map((n) => +n.toFixed(4))
      return {
        x: +person.position.x.toFixed(3), z: +person.position.z.toFixed(3), heading: +person.rotation.y.toFixed(3), act: now.act,
        joints: ['lThigh', 'lShin', 'rShin', 'lArm', 'rArm', 'rFore', 'head'].map((b) => +(b === 'head' ? bones[b].rotation.y : bones[b].rotation.x).toFixed(3)),
        ankles: [spot('lFoot')[1], spot('rFoot')[1]].map((n) => +(n - (round.y ?? 0)).toFixed(3)),
        feet: [spot('lToe'), spot('rToe')], planted: now.feet.map((f) => f.planted),
      }
    })
  }

  /** Where everyone stands, for a visitor to walk round. */
  const people = rigs.map(() => ({ x: 0, z: 0, y: 0 }))
  const places = () => {
    rigs.forEach((rig, i) => Object.assign(people[i], { x: rig.now.x, z: rig.now.z, y: rig.round.y ?? 0 }))
    return people
  }

  return {
    root,
    update,
    report,
    places,
    dispose() {
      for (const rig of rigs) rig.skeleton.dispose()
      for (const item of [...materials, tablet, ...glass, disc, shade, shade.map!, shadows]) item.dispose()
    },
  }
}

function clampSmooth(x: number) {
  const t = Math.min(1, Math.max(0, x))
  return t * t * (3 - 2 * t)
}
