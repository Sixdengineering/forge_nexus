// The line view's 3D scene: the expanded plant, its light and air, the cameras (flights,
// orbiting and walking), equipment picking, labels, event markers and the F4 bearing inspection.
import { Environment, Lightformer, OrbitControls } from '@react-three/drei'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type RefObject } from 'react'
import {
  AdditiveBlending, BoxGeometry, CylinderGeometry, Group, InstancedMesh, MathUtils, Mesh, MeshBasicMaterial,
  Points, SpriteMaterial, Texture, Vector3, type Material, type Object3D, type DirectionalLight, type Light, type PerspectiveCamera, type PointLight,
} from 'three'
import { assets, equipment, isStand, stands, type EquipmentId } from '../mill/assets.ts'
import { F4_ROLLS, requestF4, useF4Model } from '../mill/f4.ts'
import { Film } from '../mill/Film'
import { createFocusPass } from '../mill/focusPass'
import { blocked, useOccluders } from '../mill/occlusion.ts'
import { Outline } from '../mill/Outline'
import { softDot } from '../mill/surfaces.ts'
import spec from '../assets/hsm-fm-f4.json'
import type { Alert } from '../sim/engine.ts'
import { simStore } from '../sim/store.ts'
import { alertKey, useSim } from '../sim/useSim.ts'
import type { Layers } from '../ui/Toolbar'
import type { Rect } from '../ui/useFrameInsets'
import { bearingFace, bearingPose, elevatedPose, focusPose, inspectPose, journeyShot, viewPose, type Pose } from './camera.ts'
import { drive } from './stage.ts'
import type { View } from './views.ts'
import { buildEffects } from './effects.ts'
import { buildFinishing, type Bank } from './finishing.ts'
import { buildHall } from './hall.ts'
import { clampInside, PLACES, step, WALK, walkable } from './layout.ts'
import { lighting, materials } from './materials.ts'
import { occlusionMap } from './occlusionMap.ts'
import { createPost } from './post.ts'
import { plantClock } from './clock.ts'
import { buildCrew } from './workers.ts'
import { buildProcess } from './process.ts'
import { QUALITY, type Quality } from './quality.ts'
import { buildYard } from './yard.ts'

const F4 = 'HSM-FM-F4'

export type SceneProps = {
  /** shown in the journey: scroll drives the camera, nothing is interactive */
  journey: boolean
  /** presentation view, 0 when off */
  shot: number
  view: View
  quality: Quality
  /** keys held on the on-screen walk pad, by KeyboardEvent.code */
  pad: RefObject<Set<string>>
  /** the part of the canvas that no panel covers, in CSS pixels */
  frame: Rect
  /** panel rectangles the labels keep clear of */
  keepOut: RefObject<Rect[]>
  layers: Layers
  inspecting: boolean
  selected: EquipmentId | null
  onSelect: (id: EquipmentId) => void
  /** Changes whenever the camera should return to the pose for the current selection. */
  resetCount: number
  reducedMotion: boolean
  labels: RefObject<Map<EquipmentId, HTMLElement>>
  onReady: () => void
  /** close-up of the F4 bearing */
  bearing: boolean
  callout: RefObject<HTMLDivElement | null>
}

/** Walking is offered on the factory floor when nothing else holds the camera. */
export const canWalk = (p: Pick<SceneProps, 'view' | 'shot' | 'selected' | 'bearing' | 'inspecting'>) =>
  p.view === 'floor' && !p.shot && !p.selected && !p.bearing && !p.inspecting

// ---- the plant itself: built once, kept for later visits ----
let fixed: { hall: ReturnType<typeof buildHall>; yard: Group; process: ReturnType<typeof buildProcess> } | undefined
const plant = () => (fixed ??= { hall: buildHall(), yard: buildYard(), process: buildProcess() })

/** Frees a renderer's GPU copies of a subtree that outlives it. Without this every visit leaves
 * its renderer referenced by the kept objects. The data stays, and is uploaded again next time. */
function release(root: Object3D) {
  root.traverse((node) => {
    if (!(node instanceof Mesh || node instanceof Points)) return
    if (node instanceof InstancedMesh) node.dispose()
    node.geometry.dispose()
    for (const material of [node.material].flat() as Material[]) {
      material.dispose()
      for (const value of Object.values(material)) if (value instanceof Texture && !value.isRenderTargetTexture) value.dispose()
    }
  })
}

/** Stand-in for the F4 model, in the model's own units, for when it has not loaded. */
function simpleStand() {
  const paint = materials().green
  const steel = materials().brushed
  const group = new Group()
  for (const x of [-0.82, 0.82]) for (const z of [-1.3, 1.3]) {
    const post = new Mesh(new BoxGeometry(0.28, 3.75, 0.3), paint)
    post.position.set(x, 1.9, z)
    post.name = `F4_Static_Post_${x}_${z}`
    group.add(post)
  }
  for (const { node, radius } of F4_ROLLS) {
    const roll = new Group()
    roll.name = node
    roll.position.y = spec.rollAxisHeights[node.replace('F4_Roll_', '') as keyof typeof spec.rollAxisHeights]
    const barrel = new Mesh(new CylinderGeometry(radius, radius, 2.84, 28).rotateX(Math.PI / 2), steel)
    barrel.name = node + '_Barrel'
    const tick = new Mesh(new BoxGeometry(radius * 1.6, radius * 0.12, 0.02), materials().castIron)
    tick.name = node + '_Tick'
    tick.position.z = 1.43
    roll.add(barrel, tick)
    group.add(roll)
  }
  return group
}

function Plant({ animate, quality, cutaway }: { animate: boolean; quality: Quality; cutaway: boolean }) {
  const { hall, yard, process } = useMemo(plant, [])
  const model = useF4Model()
  const gl = useThree((state) => state.gl)
  const invalidate = useThree((state) => state.invalidate)
  const [bank, setBank] = useState<Bank>()
  const crew = useMemo(buildCrew, [])
  useEffect(() => () => crew.dispose(), [crew])
  const effects = useMemo(() => buildEffects(QUALITY[quality].particles, QUALITY[quality].shafts), [quality])
  useEffect(() => () => effects.dispose(), [effects])
  useEffect(() => {
    const next = buildFinishing(model ?? simpleStand())
    setBank(next)
    const shade = occlusionMap([process.root, yard, next.root])
    lighting.occlusion.value = shade
    return () => {
      shade.dispose()
      release(next.root)
      next.dispose()
    }
  }, [model, process, yard])
  useEffect(
    () => () => {
      for (const root of [hall.shell, hall.front, hall.roof, hall.cranes, yard, process.root]) release(root)
      // sampled through shader uniforms, so no material lists it
      materials().noise.dispose()
    },
    [hall, yard, process],
  )

  // the cut-away view takes off what would hide the line
  useLayoutEffect(() => {
    for (const part of [hall.roof, hall.front, hall.cranes]) part.visible = !cutaway
    hall.ground.visible = cutaway
    gl.shadowMap.needsUpdate = true
    invalidate()
  }, [cutaway, hall, gl, invalidate])

  useEffect(() => {
    gl.shadowMap.needsUpdate = true
    invalidate()
  }, [bank, gl, invalidate])

  useEffect(() => {
    if (!import.meta.env.DEV) return
    const qa = window as unknown as Record<string, unknown>
    const hooks: Record<string, unknown> = { ...process.hooks, __workers: crew.report, __clock: () => plantClock.time }
    if (bank) Object.assign(hooks, { __bank: bank.angles, __f4: () => bank.angles()[3].slice(0, 4) })
    Object.assign(qa, hooks)
    return () => {
      for (const key of Object.keys(hooks)) delete qa[key]
    }
  }, [process, bank, crew])

  useFrame(({ camera }, delta) => {
    const { paused, current, tick } = simStore.getState()
    crew.update(plantClock.advance(delta, tick, paused, animate), camera)
    lighting.heat.value = current.lineRunning ? 1 : 0.24
    process.update(delta, current, paused, animate)
    effects.update(delta, current, paused, animate)
    if (bank && animate && !paused && current.lineRunning) bank.advance(delta)
  })

  return (
    <>
      <primitive object={hall.shell} dispose={null} />
      <primitive object={hall.front} dispose={null} />
      <primitive object={hall.roof} dispose={null} />
      <primitive object={hall.cranes} dispose={null} />
      <primitive object={yard} dispose={null} />
      <primitive object={process.root} dispose={null} />
      {bank && <primitive object={bank.root} dispose={null} />}
      <primitive object={effects.root} dispose={null} />
      <primitive object={crew.root} dispose={null} />
    </>
  )
}

// ---- light and air ----
const SUN = new Vector3(-38, 88, 62)

function Lighting({ quality, cutaway }: { quality: Quality; cutaway: boolean }) {
  const sun = useRef<DirectionalLight>(null)
  const gl = useThree((state) => state.gl)
  const controls = useThree((state) => state.controls) as unknown as { target: Vector3 } | null
  const anchor = useRef(new Vector3(1e9, 0, 0))
  const size = QUALITY[quality].shadow

  useLayoutEffect(() => {
    const shadow = sun.current!.shadow
    shadow.map?.dispose()
    shadow.map = null
    shadow.mapSize.set(size, size)
    anchor.current.x = 1e9
  }, [size])

  // the shadow map covers the area being looked at and is redrawn only when that moves
  useFrame(() => {
    const light = sun.current!
    const look = controls?.target
    if (!look) return
    const reach = cutaway ? 320 : 72
    if (Math.abs(look.x - anchor.current.x) < 14 && light.shadow.camera.right === reach) return
    anchor.current.set(look.x, 0, 4)
    light.position.copy(anchor.current).add(SUN)
    light.target.position.copy(anchor.current)
    light.target.updateMatrixWorld()
    const camera = light.shadow.camera
    Object.assign(camera, { left: -reach, right: reach, top: 62, bottom: -62, near: 20, far: 260 })
    camera.updateProjectionMatrix()
    gl.shadowMap.needsUpdate = true
  })

  return (
    <>
      <hemisphereLight args={['#9ab8de', '#3a332c', 0.72]} />
      <directionalLight ref={sun} intensity={3.3} color="#ffeccd" castShadow shadow-bias={-0.0004} shadow-normalBias={0.09} />
      {/* cool daylight from the back windows, without shadows: it draws the steel's highlights */}
      <directionalLight intensity={1.35} color="#9cc2f5" position={[20, 34, -60]} />
      {/* warm spill of the hot material and local work lights */}
      {[[-190, 5, 2, '#ff7a1c', 420], [-115, 4.5, 4, '#ff8424', 260], [-2, 4, 3, '#ff8424', 240], [48, 4, 3.5, '#ff7a1c', 300], [30, 13, 14, '#ffe2bc', 340], [196, 8, 10, '#ffe2bc', 200]].map(([x, y, z, color, intensity]) => (
        <pointLight key={`${x}`} position={[x as number, y as number, z as number]} color={color as string} intensity={intensity as number} distance={52} decay={2} />
      ))}
      <Environment resolution={128} frames={1}>
        <color attach="background" args={['#151c27']} />
        <Lightformer intensity={2.6} color="#d3e6ff" position={[0, 9, 0]} rotation-x={Math.PI / 2} scale={[40, 5, 1]} />
        <Lightformer intensity={2.6} color="#d8e8fb" position={[0, 4, -12]} scale={[40, 5, 1]} />
        <Lightformer intensity={1.8} color="#dbe9ff" position={[1, 4, 12]} scale={[30, 3, 1]} />
        <Lightformer intensity={1.5} color="#ffb06a" position={[0, -3, 4]} rotation-x={-Math.PI / 2} scale={[30, 3, 1]} />
        <Lightformer intensity={1.2} color="#ffd2a0" position={[-12, 3, 3]} rotation-y={Math.PI / 2} scale={[10, 4, 1]} />
      </Environment>
      <color attach="background" args={['#44566b']} />
      {/* thinned to nothing for the cut-away: taking the fog out would recompile every material */}
      <fogExp2 attach="fog" args={['#465a72', 0]} density={cutaway ? 0 : 0.0031} />
    </>
  )
}

// ---- picking ----
function HitBoxes({ selected, onSelect }: Pick<SceneProps, 'selected' | 'onSelect'>) {
  // Inside the finishing mill, a click picks the individual stand.
  const inFinishing = selected === 'HSM-FM-01' || isStand(selected)
  const gl = useThree((state) => state.gl)
  const [geometry, material] = useMemo(() => [new BoxGeometry(1, 1, 1), new MeshBasicMaterial({ visible: false })], [])
  const box = (id: EquipmentId, data: object) => {
    const p = PLACES[id]
    // a stand is clickable up to the cylinders on its crown, below the label
    const height = isStand(id) ? 12.4 : p.height
    return <mesh key={id} userData={data} geometry={geometry} material={material} position={[p.x, height / 2, p.z]} scale={[p.length, height, p.width * 0.82]} />
  }
  return (
    <group
      onClick={(event: ThreeEvent<MouseEvent>) => {
        event.stopPropagation()
        // A drag that looks around must not count as a selection.
        if (event.delta > 8) return
        const hit = (key: 'stand' | 'section') => event.intersections.find((i) => i.object.userData[key])?.object.userData[key] as EquipmentId | undefined
        const id = (inFinishing ? hit('stand') : undefined) ?? hit('section') ?? (hit('stand') && 'HSM-FM-01')
        if (id) onSelect(id)
      }}
      onPointerOver={() => (gl.domElement.style.cursor = 'pointer')}
      onPointerOut={() => (gl.domElement.style.cursor = '')}
    >
      {assets.map((a) => box(a.id, { section: a.id, occluder: a.id }))}
      {stands.map((s) => box(s.id, { stand: s.id, occluder: s.id }))}
    </group>
  )
}

// ---- cameras ----
const SHOTS: Pose[] = [
  { position: new Vector3(56, 2.6, 17), target: new Vector3(24, 6.2, -2), fov: 46 },
  { position: new Vector3(118, 23.5, 37), target: new Vector3(8, 2, -6), fov: 46 },
  { position: new Vector3(214, 5.4, 19), target: new Vector3(194, 2.6, -1), fov: 38 },
]

/** Draw the fitted view into the free part of the canvas; the factory continues around it. */
function frameCamera(camera: PerspectiveCamera, frame: Rect, width: number, height: number) {
  camera.aspect = frame.width / frame.height
  camera.setViewOffset(frame.width, frame.height, -frame.left, -frame.top, width, height)
  camera.updateProjectionMatrix()
}

const WALK_KEYS: Record<string, [number, number]> = {
  KeyW: [1, 0], KeyS: [-1, 0], KeyA: [0, -1], KeyD: [0, 1],
}

type Flight = { path: Pose[]; t: number; duration: number }

function CameraRig(props: SceneProps) {
  const { view, shot, selected, bearing, inspecting, frame, resetCount, reducedMotion, pad, journey } = props
  // the free area eases to its new place just after the journey hands over
  const shown = useRef(frame)
  const easing = useRef<{ from: Rect; t: number } | null>(null)
  const handedAt = useRef(0)
  const back = useRef<{ from: Pose; t: number } | null>(null)
  const wasJourney = useRef(journey)
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null)
  const camera = useThree((state) => state.camera) as PerspectiveCamera
  const gl = useThree((state) => state.gl)
  const size = useThree((state) => state.size)
  const invalidate = useThree((state) => state.invalidate)
  const flight = useRef<Flight | null>(null)
  const started = useRef(false)
  const last = useRef({ selected, bearing, inspecting, resetCount, view, shot })
  const space = useRef(frame)
  space.current = frame
  // set once the visitor moves: a panel change then keeps their view and only re-centres it
  const touched = useRef(false)
  const lastKey = useRef('')
  const saved = useRef<{ id: EquipmentId; pose: Pose } | null>(null)
  const walking = canWalk(props)
  const keys = useRef(new Set<string>())
  const heading = useRef({ yaw: 0, pitch: 0 })
  const way = useMemo(() => new Vector3(), [])

  const readHeading = () => {
    camera.getWorldDirection(way)
    heading.current = { yaw: Math.atan2(-way.x, -way.z), pitch: Math.asin(MathUtils.clamp(way.y, -1, 1)) }
  }
  const lens = (fov: number) => {
    camera.fov = fov
    camera.updateProjectionMatrix()
  }

  useEffect(() => {
    if (wasJourney.current !== journey) {
      wasJourney.current = journey
      if (journey && started.current && !reducedMotion) back.current = { from: { position: camera.position.clone(), target: controls.current!.target.clone(), fov: camera.fov }, t: 0 }
      else if (!journey) handedAt.current = performance.now()
      flight.current = null
    }
    const fresh = !journey && !reducedMotion && performance.now() - handedAt.current < 2500
    if (fresh) {
      // hold the journey's framing for a moment, then make room for the panels
      easing.current = { from: { ...shown.current }, t: -0.8 }
    } else {
      easing.current = null
      shown.current = frame
    }
    frameCamera(camera, shown.current, size.width, size.height)
    invalidate()
  }, [frame, journey, reducedMotion, size.width, size.height, camera, invalidate])

  useEffect(() => {
    const orbit = controls.current
    if (!orbit) return
    const free = space.current
    if (journey) {
      lastKey.current = ''
      return
    }
    if (!easing.current) frameCamera(camera, free, size.width, size.height)
    const key = [view, shot, selected, bearing, inspecting, resetCount, size.width, size.height].join()
    if (key === lastKey.current && touched.current) return
    lastKey.current = key
    let to: Pose = shot ? SHOTS[shot - 1]
      : bearing ? bearingPose(free.width, free.height)
      : selected && inspecting ? inspectPose(selected, free.width, free.height)
      : selected ? (view === 'crane' ? elevatedPose : focusPose)(selected, free.width, free.height)
      // the lens goes by the shape of the whole canvas, so it matches the journey's at the
      // hand-over; only the cut-away has to fit the part the panels leave free
      : view === 'line' ? viewPose(view, free.width, free.height) : viewPose(view, size.width, size.height)
    const before = last.current
    last.current = { selected, bearing, inspecting, resetCount, view, shot }
    const moved = before.selected !== selected || before.bearing !== bearing || before.inspecting !== inspecting || before.resetCount !== resetCount || before.view !== view || before.shot !== shot
    // Remember the view an inspection starts from, and go back to it afterwards.
    if (inspecting && !before.inspecting && before.selected === selected && selected) {
      const end = flight.current?.path.at(-1) ?? { position: camera.position, target: orbit.target, fov: camera.fov }
      saved.current = { id: selected, pose: { position: end.position.clone(), target: end.target.clone(), fov: end.fov } }
    } else if (!inspecting && before.inspecting && saved.current?.id === selected) {
      to = saved.current.pose
      saved.current = null
    }
    if (moved) touched.current = false
    if (!started.current && drive.fromDoor && !reducedMotion) {
      // coming in from the campus: start at the door and fly to the view
      drive.fromDoor = false
      started.current = true
      const door = journeyShot(0, free.width, free.height)
      lens(door.fov)
      camera.position.copy(door.position)
      orbit.target.copy(door.target)
      camera.lookAt(door.target)
      flight.current = { path: [door, to], t: 0, duration: 2.2 }
    } else if (reducedMotion || !started.current) {
      started.current = true
      flight.current = null
      lens(to.fov)
      camera.position.copy(to.position)
      orbit.target.copy(to.target)
      camera.lookAt(to.target)
      if (!walking) orbit.update()
      readHeading()
    } else if (!moved && flight.current) {
      // the free area changed on the way: keep flying, to the re-framed destination
      flight.current.path[flight.current.path.length - 1] = to
    } else {
      const from: Pose = { position: camera.position.clone(), target: orbit.target.clone(), fov: camera.fov }
      const distance = from.position.distanceTo(to.position)
      const path = [from, to]
      // long moves rise over the machines rather than cut through them
      if (distance > 45 && view !== 'line' && before.view !== 'line') {
        const mid: Pose = {
          position: from.position.clone().lerp(to.position, 0.5),
          target: from.target.clone().lerp(to.target, 0.5),
          fov: (from.fov + to.fov) / 2,
        }
        mid.position.y = Math.max(mid.position.y, 21)
        mid.position.z = Math.max(mid.position.z, 24)
        clampInside(mid.position)
        path.splice(1, 0, mid)
      }
      flight.current = { path, t: 0, duration: Math.min(1.35, 1 + distance / 600) }
    }
    invalidate()
  }, [journey, view, shot, selected, bearing, inspecting, resetCount, size.width, size.height, frame.width, frame.height, reducedMotion, camera, invalidate])

  // walking: keys move, dragging looks round
  useEffect(() => {
    if (!walking) return
    readHeading()
    const held = keys.current
    const down = (event: KeyboardEvent) => {
      if (!WALK_KEYS[event.code] || event.ctrlKey || event.metaKey || event.altKey) return
      if (event.target instanceof HTMLSelectElement || event.target instanceof HTMLInputElement) return
      event.preventDefault()
      held.add(event.code)
      invalidate()
    }
    const up = (event: KeyboardEvent) => void held.delete(event.code)
    const drop = () => held.clear()
    const element = gl.domElement
    let grip: { x: number; y: number; id: number } | null = null
    const press = (event: PointerEvent) => {
      grip = { x: event.clientX, y: event.clientY, id: event.pointerId }
    }
    const drag = (event: PointerEvent) => {
      if (!grip || event.pointerId !== grip.id || !event.buttons) return
      heading.current.yaw += (event.clientX - grip.x) * 0.0035
      heading.current.pitch = MathUtils.clamp(heading.current.pitch + (event.clientY - grip.y) * 0.003, -0.5, 1)
      grip = { x: event.clientX, y: event.clientY, id: event.pointerId }
      flight.current = null
      touched.current = true
      invalidate()
    }
    const release = () => (grip = null)
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', drop)
    element.addEventListener('pointerdown', press)
    element.addEventListener('pointermove', drag)
    window.addEventListener('pointerup', release)
    return () => {
      held.clear()
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', drop)
      element.removeEventListener('pointerdown', press)
      element.removeEventListener('pointermove', drag)
      window.removeEventListener('pointerup', release)
    }
  }, [walking, gl, invalidate])

  useFrame((_, delta) => {
    const orbit = controls.current
    if (!orbit) return
    if (journey) {
      const pose = journeyShot(reducedMotion ? 1 : drive.journey, size.width, size.height)
      const blend = back.current
      let k = 1
      if (blend) {
        blend.t = Math.min(1, blend.t + Math.min(delta, 0.05) / 0.8)
        k = blend.t * blend.t * (3 - 2 * blend.t)
        if (blend.t === 1) back.current = null
      }
      camera.position.copy(blend ? blend.from.position : pose.position).lerp(pose.position, k)
      orbit.target.copy(blend ? blend.from.target : pose.target).lerp(pose.target, k)
      camera.fov = blend ? MathUtils.lerp(blend.from.fov, pose.fov, k) : pose.fov
      camera.lookAt(orbit.target)
      frameCamera(camera, { left: 0, top: 0, width: size.width, height: size.height }, size.width, size.height)
      shown.current = { left: 0, top: 0, width: size.width, height: size.height }
      started.current = true
      return
    }
    const ease = easing.current
    if (ease) {
      ease.t = Math.min(1, ease.t + Math.min(delta, 0.05) / 0.9)
      if (ease.t > 0) {
        const s = ease.t * ease.t * (3 - 2 * ease.t)
        const to = space.current
        shown.current = {
          left: MathUtils.lerp(ease.from.left, to.left, s), top: MathUtils.lerp(ease.from.top, to.top, s),
          width: MathUtils.lerp(ease.from.width, to.width, s), height: MathUtils.lerp(ease.from.height, to.height, s),
        }
        frameCamera(camera, shown.current, size.width, size.height)
        if (ease.t === 1) easing.current = null
      }
      invalidate()
    }
    const move = flight.current
    if (move) {
      move.t = Math.min(1, move.t + Math.min(delta, 0.05) / move.duration)
      const k = move.t * move.t * (3 - 2 * move.t)
      const [a, b, c] = move.path
      for (const key of ['position', 'target'] as const) {
        const out = key === 'position' ? camera.position : orbit.target
        if (!c) out.lerpVectors(a[key], b[key], k)
        else {
          // a smooth curve through the raised midpoint
          out.copy(a[key]).multiplyScalar((1 - k) ** 2)
          out.addScaledVector(b[key].clone().multiplyScalar(2).addScaledVector(a[key], -0.5).addScaledVector(c[key], -0.5), 2 * (1 - k) * k)
          out.addScaledVector(c[key], k * k)
        }
      }
      lens(MathUtils.lerp(a.fov, move.path[move.path.length - 1].fov, k))
      camera.lookAt(orbit.target)
      if (move.t === 1) {
        flight.current = null
        if (walking) readHeading()
        else orbit.update()
      }
      invalidate()
      return
    }
    if (walking) {
      let [ahead, side] = [0, 0]
      for (const code of [...keys.current, ...pad.current]) {
        ahead += WALK_KEYS[code]?.[0] ?? 0
        side += WALK_KEYS[code]?.[1] ?? 0
      }
      const { yaw, pitch } = heading.current
      if (ahead || side) {
        const pace = (WALK.speed * Math.min(delta, 0.05)) / Math.hypot(ahead, side)
        const dx = (-Math.sin(yaw) * ahead + Math.cos(yaw) * side) * pace
        const dz = (-Math.cos(yaw) * ahead - Math.sin(yaw) * side) * pace
        // someone arriving from a raised view first comes down to standing height
        if (walkable(camera.position.x, camera.position.z)) {
          const [x, z] = step(camera.position.x, camera.position.z, dx, dz)
          camera.position.set(x, WALK.eye, z)
        }
        touched.current = true
        invalidate()
      }
      way.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch))
      orbit.target.copy(camera.position).addScaledVector(way, 20)
      camera.lookAt(orbit.target)
      return
    }
  })

  // the close views go nearer than free orbiting; the cut-away stands far outside the hall
  useFrame(() => {
    const orbit = controls.current
    if (orbit && !journey && !walking && !flight.current && view !== 'line' && !bearing) {
      // never through a wall, the floor or the roof
      clampInside(camera.position)
      camera.lookAt(orbit.target)
    }
  })

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enabled={!journey && !bearing && !walking}
      enablePan={false}
      enableDamping={!reducedMotion}
      dampingFactor={0.09}
      minDistance={5}
      maxDistance={view === 'line' ? 1800 : 190}
      minPolarAngle={0.2}
      maxPolarAngle={1.62}
      onStart={() => {
        flight.current = null
        touched.current = true
      }}
    />
  )
}

// ---- labels, events, inspection ----
/** Moves the HTML labels to their 3D anchors and stacks any that would overlap. */
function LabelAnchors({ selected, labels, keepOut }: Pick<SceneProps, 'selected' | 'labels' | 'keepOut'>) {
  const point = useMemo(() => new Vector3(), [])
  const occluders = useOccluders()
  useFrame(({ camera, size }) => {
    camera.updateMatrixWorld()
    const placed = keepOut.current.map((r) => ({ left: r.left, right: r.left + r.width, top: r.top, bottom: r.top + r.height }))
    const solid = occluders()
    const priority = (id: EquipmentId) => (id === selected ? 2 : labels.current.get(id)?.dataset.alert ? 1 : 0)
    const order = [...equipment].sort((a, b) => priority(b.id) - priority(a.id))
    for (const asset of order) {
      const element = labels.current.get(asset.id)
      if (!element) continue
      if (element.dataset.show === 'false') {
        element.style.visibility = 'hidden'
        continue
      }
      const spot = PLACES[asset.id]
      point.set(spot.x, spot.height + 0.4, spot.z)
      const own = asset.id === selected
      // the selected machine is framed and outlined, so its own label always shows
      if (!own && blocked(solid, camera, point, asset.id)) {
        element.style.visibility = 'hidden'
        continue
      }
      point.project(camera)
      const x = ((point.x + 1) / 2) * size.width
      let y = ((1 - point.y) / 2) * size.height
      const box = element.lastElementChild as HTMLElement
      const w = box.offsetWidth
      const h = box.offsetHeight
      // the selected machine's anchor may sit above a close framing: hold its label in view
      if (own && point.z < 1 && x > 0 && x < size.width && y <= h + 12) y = Math.min(size.height - 4, h + 12)
      if (point.z > 1 || x < 0 || x > size.width || y < h + 12 || y > size.height) {
        element.style.visibility = 'hidden'
        continue
      }
      const centred = size.width < 560 ? x - w + 14 : x - w / 2
      const left = Math.min(Math.max(centred, 4), size.width - w - 4)
      const hits = (top: number) => placed.some((p) => left < p.right + 6 && left + w > p.left - 6 && top < p.bottom + 4 && top + h > p.top - 4)
      let lift = Math.min(34, y - h - 4)
      while (hits(y - lift - h) && y - lift - h * 2 - 8 > 0) lift += h + 8
      let top = y - lift - h
      // the selected label moves down, clear of a panel above it, rather than disappear
      if (own) while ((top < 4 || hits(top)) && top < size.height - h * 2) top += 6
      lift = y - h - top
      if (hits(top)) {
        element.style.visibility = 'hidden'
        continue
      }
      placed.push({ left, right: left + w, top, bottom: top + h })
      element.style.visibility = 'visible'
      element.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
      element.style.setProperty('--lift', `${lift.toFixed(1)}px`)
      element.style.setProperty('--shift', `${(left - x).toFixed(1)}px`)
    }
  })
  return null
}

const EVENT: Record<Alert['kind'], string> = { warning: '#ffb020', critical: '#e34d57', offline: '#8792a3' }

/** A painted floor frame and a beacon on the equipment that raised an event. */
function EventMarker({ id, kind }: { id: EquipmentId; kind: Alert['kind'] }) {
  const p = PLACES[id]
  const [plane, lamp, pad, bar] = useMemo(() => [
    new BoxGeometry(1, 0.03, 1), new CylinderGeometry(0.28, 0.28, 0.6, 16),
    new MeshBasicMaterial({ color: EVENT[kind], transparent: true, opacity: 0.28, depthWrite: false, toneMapped: false }),
    new MeshBasicMaterial({ color: EVENT[kind], toneMapped: false }),
  ], [kind])
  useEffect(() => () => [plane, lamp, pad, bar].forEach((item) => item.dispose()), [plane, lamp, pad, bar])
  const [length, width] = isStand(id) ? [6.6, 12] : [p.length, p.width]
  return (
    <group position={[p.x, 0, p.z]}>
      <mesh geometry={plane} material={pad} position={[0, 0.05, 0]} scale={[length, 1, width]} />
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh geometry={plane} material={bar} position={[0, 0.08, (s * width) / 2]} scale={[length, 2, 0.22]} />
          <mesh geometry={plane} material={bar} position={[(s * length) / 2, 0.08, 0]} scale={[0.22, 2, width]} />
        </group>
      ))}
      <mesh geometry={lamp} material={bar} position={[0, isStand(id) ? 14.2 : p.height + 1, isStand(id) ? 1.4 : 0]} />
    </group>
  )
}

function EventMarkers() {
  const key = useSim(alertKey)
  const invalidate = useThree((state) => state.invalidate)
  useEffect(() => invalidate(), [key, invalidate])
  return (
    <>
      {key.split(',').filter(Boolean).map((entry) => {
        const [id, kind] = entry.split(':') as [EquipmentId, Alert['kind']]
        return <EventMarker key={entry} id={id} kind={kind} />
      })}
    </>
  )
}

const TINT: Record<string, string> = { warning: '#ffa61f', critical: '#e34d57', '': '#42d4ff' }

/** F4 bearing hotspot, key light, callout anchor and background dimming. Presentation only. */
function Inspection({ selected, bearing, animate, callout, frame, quality }: Pick<SceneProps, 'selected' | 'bearing' | 'callout' | 'frame' | 'quality'> & { animate: boolean }) {
  const post = useMemo(createPost, [])
  useEffect(() => () => post.dispose(), [post])
  const occluders = useOccluders()
  const alert = useSim((s) => s.current.alerts.find((a) => a.equipmentId === F4)?.kind ?? '')
  const focus = selected === F4
  const model = useF4Model()
  const face = useMemo(bearingFace, [])
  const scene = useThree((state) => state.scene)
  const invalidate = useThree((state) => state.invalidate)
  const group = useRef<Group>(null)
  const light = useRef<PointLight>(null)
  const pass = useMemo(createFocusPass, [])
  const level = useRef(0)
  const time = useRef(0)
  const point = useMemo(() => new Vector3(), [])
  const look = useMemo(() => {
    const dot = softDot()
    return {
      dot,
      ring: new MeshBasicMaterial({ toneMapped: false, fog: false }),
      halo: new SpriteMaterial({ map: dot, blending: AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false, opacity: 0.1 }),
    }
  }, [])
  useEffect(() => () => [look.dot, look.ring, look.halo, pass].forEach((item) => item.dispose()), [look, pass])

  useEffect(() => {
    look.ring.color.set(TINT[alert])
    look.halo.color.set(TINT[alert])
    invalidate()
  }, [alert, look, invalidate])

  // Without the post pass, layer 1 holds what stays bright: the F4 stand, its hotspot and lights.
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      scene.getObjectByName(`stand-${F4}`)?.traverse((object) => object.layers.enable(1))
      group.current?.traverse((object) => object.layers.enable(1))
      scene.traverse((object) => (object as Light).isLight && object.layers.enable(1))
      invalidate()
    })
    return () => cancelAnimationFrame(id)
  }, [scene, focus, model, invalidate])

  useFrame(({ camera, size }, delta) => {
    const target = focus ? (bearing ? 1 : 0.6) : 0
    if (level.current !== target) {
      level.current = animate ? level.current + (target - level.current) * Math.min(1, delta * 3.5) : target
      if (Math.abs(target - level.current) < 0.005) level.current = target
      invalidate()
    }
    if (animate && !simStore.getState().paused) time.current += Math.min(delta, 0.05)
    look.halo.opacity = alert ? 0.08 + 0.1 * (0.5 + 0.5 * Math.sin(time.current * 3)) : 0.05
    light.current!.intensity = 70 * level.current

    const element = callout.current
    if (!element) return
    camera.updateMatrixWorld()
    point.set(face.x + 0.55, face.y + 0.55, face.z)
    // hidden when another machine stands between the camera and the bearing
    const hidden = focus && blocked(occluders(), camera, point, F4)
    point.project(camera)
    const x = ((point.x + 1) / 2) * size.width
    const y = ((1 - point.y) / 2) * size.height
    const visible = focus && !hidden && !bearing && point.z < 1 && x > 0 && x < size.width && y > 70 && y < size.height
    element.style.visibility = visible ? 'visible' : 'hidden'
    element.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
    element.dataset.flip = String(x > frame.left + frame.width / 2 && x + 245 > frame.left + frame.width)
  })

  // Keep the original depth test so foreground structures still occlude F4.
  useFrame(({ gl, scene, camera }) => {
    // one frame's figures cover every pass drawn for it
    gl.info.autoReset = false
    gl.info.reset()
    const look = QUALITY[quality]
    if (look.post) {
      // soften around the bearing in the close-up, and lightly around F4 when it is selected
      point.set(face.x, face.y, face.z).project(camera)
      const strength = level.current === 0 ? 0 : bearing ? level.current * 0.9 : level.current * 0.6
      post.render(gl, scene, camera, time.current, look.shimmer && animate, [(point.x + 1) / 2, (point.y + 1) / 2, strength, bearing ? 0.36 : 0.3])
      pass.release()
      return
    }
    post.release()
    gl.setRenderTarget(null)
    gl.render(scene, camera)
    if (level.current === 0) return pass.release()
    const mask = camera.layers.mask
    const autoClear = gl.autoClear
    const background = scene.background
    try {
      gl.autoClear = false
      pass.render(gl, level.current * 0.7, gl.domElement.clientWidth >= 720 && window.innerWidth > 900)
      camera.layers.set(1)
      scene.background = null
      gl.render(scene, camera)
    } finally {
      scene.background = background
      camera.layers.mask = mask
      gl.autoClear = autoClear
    }
  }, 1)

  return (
    <>
      <pointLight ref={light} position={[face.x + 3.4, face.y + 2.6, face.z + 3.6]} color="#e4efff" intensity={0} distance={22} />
      <group ref={group}>
        <group visible={focus || !!alert} position={[face.x, face.y, face.z + 0.06]}>
          <mesh material={look.ring}>
            <torusGeometry args={[0.8, bearing ? 0.012 : 0.035, 8, 96]} />
          </mesh>
          <sprite material={look.halo} scale={[2.8, 2.8, 1]} position={[0, 0, 0.06]} />
        </group>
      </group>
    </>
  )
}

/** Signals the first drawn frames and exposes read-only figures for local QA. */
function Probe({ onReady, renders }: Pick<SceneProps, 'onReady'> & { renders: RefObject<number> }) {
  const gl = useThree((state) => state.gl)
  const camera = useThree((state) => state.camera) as PerspectiveCamera
  const invalidate = useThree((state) => state.invalidate)
  const get = useThree((state) => state.get)
  const frames = useRef(0)
  const model = useF4Model()
  const scene = useThree((state) => state.scene)
  useEffect(() => {
    const target = window as unknown as { __mill?: unknown }
    target.__mill = {
      info: () => ({ frame: gl.info.render.frame, calls: gl.info.render.calls, triangles: gl.info.render.triangles, geometries: gl.info.memory.geometries, textures: gl.info.memory.textures }),
      camera: () => camera.position.toArray(),
      fov: () => camera.fov,
      // where a world point lands on the page, for the continuity checks
      project: (p: [number, number, number]) => {
        const at = new Vector3(...p).project(camera)
        const box = gl.domElement.getBoundingClientRect()
        return [box.left + ((at.x + 1) / 2) * box.width, box.top + ((1 - at.y) / 2) * box.height]
      },
      sceneRenders: () => renders.current,
      // local tooling only: proportion check and a free camera for making stills
      ...(import.meta.env.DEV && {
        scale: async () => {
          const { scaleReference } = await import('./scaleReference.ts')
          const shown = scene.getObjectByName('scale-reference')
          if (shown) scene.remove(shown)
          else scene.add(scaleReference())
          invalidate()
          return { cameraHeight: +camera.position.y.toFixed(2), floorDistanceToF4: +Math.hypot(camera.position.x - PLACES[F4].x, camera.position.z - PLACES[F4].z).toFixed(1) }
        },
        look: (position: [number, number, number], at: [number, number, number], fov: number) => {
          const orbit = get().controls as unknown as { target: Vector3; minDistance: number; maxDistance: number; maxPolarAngle: number; update: () => void }
          Object.assign(orbit, { minDistance: 0, maxDistance: Infinity, maxPolarAngle: Math.PI })
          camera.fov = fov
          camera.updateProjectionMatrix()
          camera.position.set(...position)
          orbit.target.set(...at)
          orbit.update()
          invalidate()
        },
      }),
    }
    return () => {
      delete target.__mill
    }
  }, [gl, camera, scene, renders, get, invalidate])
  useFrame(() => {
    // ready once the first frames are drawn, and the F4 model has had a moment to arrive
    if (frames.current > 200) return
    frames.current += 1
    if (frames.current > 3 && (model || frames.current > 200)) {
      frames.current = 201
      onReady()
    } else invalidate()
  })
  return null
}

export default function PlantScene(props: SceneProps) {
  useEffect(requestF4, [])
  // Counted so QA can show that telemetry ticks do not re-render the scene.
  const renders = useRef(0)
  renders.current += 1
  const cutaway = props.view === 'line' && !props.selected && !props.shot
  return (
    <>
      <Lighting quality={props.quality} cutaway={cutaway} />
      <Plant animate={!props.reducedMotion} quality={props.quality} cutaway={cutaway} />
      <HitBoxes selected={props.selected} onSelect={props.onSelect} />
      {props.layers.warnings && <EventMarkers />}
      <Inspection selected={props.selected} bearing={props.bearing} animate={!props.reducedMotion} callout={props.callout} frame={props.frame} quality={props.quality} />
      {props.selected && props.layers.outline && !props.bearing && !props.shot && <Outline target={props.selected} />}
      {props.shot > 0 && <Film />}
      <CameraRig {...props} />
      <LabelAnchors {...props} />
      <Probe onReady={props.onReady} renders={renders} />
    </>
  )
}

