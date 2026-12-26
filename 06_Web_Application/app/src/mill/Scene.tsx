import {Works} from '../daylight/Works'
import { ShopAir } from './ShopAir'
import {Bake} from '../daylight/Bake'
import {Parts} from '../daylight/Parts'
import { MILL_SCALE } from './hall.ts'
import { Film } from './Film'
import { FactoryBays } from './FactoryBays'
import { coilX, coilY, radius, wrap } from './coiling.ts'
import { stripTint } from './heatTint.ts'
import { random } from '../campus/textures.ts'
import { headers, table } from './cooling.ts'
import { hearthStart } from './reheating.ts'
import { ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { memo, useEffect, useLayoutEffect, useMemo, useRef, type ComponentRef, type ReactNode, type RefObject } from 'react'
import { BoxGeometry, Float32BufferAttribute, CatmullRomCurve3, CanvasTexture, MathUtils, MeshBasicMaterial, RepeatWrapping, SRGBColorSpace, Vector3, type Group, type Light, type Mesh, type MeshStandardMaterial, type PerspectiveCamera } from 'three'
import { simStore } from '../sim/store.ts'
import { assets, equipment, isStand, PASS_LINE, stands, type EquipmentId } from './assets.ts'
import { bearingPose, inspectPose, journeyPose, poseFor, type Pose } from './camera'
import { Inspection } from './Inspection'
import { Box, models, Repeated } from './Equipment'
import { HeatGlow, Steam } from './Effects'
import { HallShell } from './HallShell'
import { HealthMarkers } from './Health'
import { Outline } from './Outline'
import type { Layers } from '../ui/Toolbar'
import type { Rect } from '../ui/useFrameInsets'
import { blocked, useOccluders } from './occlusion.ts'
import { mat, unitBox, unitCylinder } from './materials'
import { bite, feedSpans, ROUGH_X, tableLegs, tableRadius, tableRollers } from './rollMarks.ts'
import { Spinners } from './Motion'
import { entry, exit, outsideBank, requestF4, useF4Model } from './f4.ts'

type V3 = [number, number, number]

export type SceneProps = {
  shot: number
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
  /** Set when arriving from the journey: where this canvas sits inside the window. */
  arrive?: Arrival
  /** close-up of the F4 bearing */
  bearing: boolean
  callout: RefObject<HTMLDivElement | null>
}

export type Arrival = { width: number; height: number; left: number; top: number }

/** Roller table carrying the material. The hall around it is in HallShell. */
function Table() {
  // The loaded bank has integrated supports and work rolls.
  const model = useF4Model()
  const rollers: V3[] = tableRollers.filter(({ x }) => !model || outsideBank(x)).map(({ x, y }) => [x, y, 0])
  // side beams as [centre, length]
  const spans = [...feedSpans, [ROUGH_X + 1.04, model ? entry : 17.7]]
  if (model) spans.push([exit, 17.7])
  const beams = spans.map(([a, b]) => [(a + b) / 2, b - a])
  const legs: V3[] = tableLegs.filter((x) => !model || outsideBank(x)).flatMap((x) => [-0.92, 0.92].map((z) => [x, 0.45, z] as V3))
  return (
    <group>
      <Repeated key={rollers.length} positions={rollers} scale={[tableRadius, 1.7, tableRadius]} rotation={[Math.PI / 2, 0, 0]} material={mat.steel} geometry={unitCylinder} />
      {[-0.95, 0.95].flatMap((z) => beams.map(([x, length]) => <Box key={`${z}${x}`} p={[x, PASS_LINE - 0.33, z]} s={[length, 0.2, 0.14]} m={mat.dark} />))}
      <Repeated key={`legs-${legs.length}`} positions={legs} scale={[0.16, 0.9, 0.16]} material={mat.dark} />
    </group>
  )
}

/** Everything that does not change with selection: hall, table and atmosphere. */
// Baked once. Drei rebuilds its targets whenever it re-renders (the scale array is new each time),
// which would leak them and leave the baked shadow blank, so it is never re-rendered.
const ContactPatch = memo(function ContactPatch() {
  return <ContactShadows position={[0, 0.012, -0.4]} scale={[50, 11]} resolution={1024} far={5} blur={1.4} opacity={0.88} frames={1} />
})

function Surroundings({ animate }: { animate: boolean }) {
  return (
    <>
      <HallShell />
      <Table />
      <HeatGlow />
      <Steam animate={animate} />
    </>
  )
}

/** Turns on shadows for solid objects once, after they are built. */
function Shadows({ children }: { children: ReactNode }) {
  const group = useRef<Group>(null)
  const gl = useThree((state) => state.gl)
  useLayoutEffect(() => {
    group.current!.traverse((object) => {
      const mesh = object as Mesh
      if (!mesh.isMesh || !(mesh.material as MeshStandardMaterial).isMeshStandardMaterial) return
      mesh.castShadow = true
      mesh.receiveShadow = true
    })
    gl.shadowMap.needsUpdate = true
  }, [gl])
  return <group ref={group}>{children}</group>
}

function stripTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 96
  const g = canvas.getContext('2d')!
  const gradient = g.createLinearGradient(0, 0, 512, 0)
  for (const [stop, color] of [[0, '#ff7a14'], [0.3, '#ffa53d'], [0.5, '#ffd08a'], [0.7, '#ff9228'], [1, '#ff7a14']] as const)
    gradient.addColorStop(stop, color)
  g.fillStyle = gradient
  g.fillRect(0, 0, 512, 96)
  // Small oxide streaks travel with the steel. Wrap marks over the repeat seam.
  const next = random(381)
  for (let i = 0; i < 1450; i++) {
    const x = next() * 512
    const y = next() * 96
    const w = 1 + next() ** 3 * 17
    g.fillStyle = next() < 0.74 ? 'rgba(66,19,4,0.105)' : 'rgba(255,229,167,0.11)'
    g.fillRect(x, y, w, 1)
    if (x + w > 512) g.fillRect(x - 512, y, w, 1)
  }
  const edges = g.createLinearGradient(0, 0, 0, 96)
  edges.addColorStop(0, 'rgba(89,24,5,0.35)')
  edges.addColorStop(0.09, 'rgba(89,24,5,0)')
  edges.addColorStop(0.91, 'rgba(89,24,5,0)')
  edges.addColorStop(1, 'rgba(89,24,5,0.35)')
  g.fillStyle = edges
  g.fillRect(0, 0, 512, 96)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.wrapS = RepeatWrapping
  texture.anisotropy = 4
  texture.repeat.x = 3
  return texture
}

// One continuous mesh with unbroken texture coordinates across the reduction.
function stripProfile() {
  const sections = [
    [hearthStart, -0.07, 0.17],
    ...bite.map(([dx, bottom, top]) => [ROUGH_X + dx, bottom, top]),
    ...headers.map(x => [table.x + x, -0.035, 0.035]),
    ...wrap.map(({ x }) => [coilX + radius * x, -0.035, 0.035]),
  ]
  const g = new BoxGeometry(1, 1, 1.5, sections.length - 1)
  const { position, uv } = g.attributes
  const tint = new Float32BufferAttribute(new Float32Array(position.count * 3), 3)
  g.setAttribute('color', tint)
  for (let i = 0; i < position.count; i++) {
    const index = Math.round((position.getX(i) + 0.5) * (sections.length - 1))
    const [x, low, high] = sections[index]
    const edge = position.getY(i) > 0 ? high : low
    const arc = wrap[index - (sections.length - wrap.length)]
    if (arc) {
      const r = radius + (edge - low) * arc.relief
      position.setXY(i, coilX + r * arc.x, coilY + r * arc.y)
    } else position.setXY(i, x, PASS_LINE + edge)
    tint.setXYZ(i, ...stripTint(x, arc?.relief))
    const distance = arc ? coilX + radius * Math.atan2(arc.x, arc.y) : x
    uv.setXY(i, (distance + 15.25) / 34.1, position.getZ(i) / 1.5 + 0.5)
  }
  g.computeVertexNormals()
  return g
}
const stripGeometry = stripProfile()

/** Hot slab, then thinner strip, from inside the furnace to the coil. */
function Strip({ moving, scale = 1 }: { moving: boolean; scale?: number }) {
  const spill = useRef<Group>(null)
  const material = useMemo(() => new MeshBasicMaterial({ map: stripTexture(), vertexColors: true, toneMapped: false, fog: false }), [])
  useEffect(
    () => () => {
      material.map?.dispose()
      material.dispose()
    },
    [material],
  )
  // The strip follows the simulation: it stops when paused or held, and dims while held.
  useFrame((_, delta) => {
    const { paused, current } = simStore.getState()
    for (const light of spill.current!.children as Light[]) {
      light.intensity = light.userData.running * (current.lineRunning ? 1 : 0.24)
    }
    material.color.set(current.lineRunning ? '#ffffff' : '#8c6f66')
    if (moving && !paused && current.lineRunning) material.map!.offset.x -= Math.min(delta, 0.05) * 0.25
  })
  return (
    <group>
      <mesh geometry={stripGeometry} material={material} />
      <group ref={spill}>
        {[-10, 0, 10].map(x => (
          <pointLight key={x} position={[x, PASS_LINE + 0.38, 1]} color="#ff812b"
            userData={{ running: (x === 10 ? 10 : 19) * scale ** 2 }} distance={8 * scale} />
        ))}
      </group>
    </group>
  )
}

function Sections({ selected, onSelect }: Pick<SceneProps, 'selected' | 'onSelect'>) {
  // Inside the finishing mill, a click picks the individual stand.
  const inFinishing = selected === 'HSM-FM-01' || isStand(selected)
  const gl = useThree((state) => state.gl)
  const hitMaterial = useMemo(() => new MeshBasicMaterial({ visible: false }), [])
  return (
    <>
      {assets.map((asset) => {
        const Model = models[asset.id]
        return (
          <group
            key={asset.id}
            name={asset.id}
            position={[asset.x, 0, 0]}
            onClick={(event: ThreeEvent<MouseEvent>) => {
              event.stopPropagation()
              // A drag that orbits the camera must not count as a selection.
              if (event.delta > 8) return
              const stand = inFinishing ? event.intersections.find((hit) => hit.object.userData.stand)?.object.userData.stand : undefined
              onSelect(stand ?? asset.id)
            }}
            onPointerOver={() => (gl.domElement.style.cursor = 'pointer')}
            onPointerOut={() => (gl.domElement.style.cursor = '')}
          >
            <Model />
            {asset.id === 'HSM-FM-01' &&
              stands.map((s) => (
                <mesh key={s.id} userData={{ stand: s.id, occluder: s.id }} geometry={unitBox} material={hitMaterial} position={[s.x - asset.x, 2.05, 0]} scale={[1.6, 4.1, 2.6]} />
              ))}
            <mesh userData={{ occluder: asset.id }} geometry={unitBox} material={hitMaterial} position={[0, asset.height / 2, 0]} scale={[asset.length * 0.95, asset.height, asset.width * 0.75]} />
          </group>
        )
      })}
    </>
  )
}

/** The bearing close-up sits nearer and lower than free orbiting is allowed to go. */
function limit(orbit: ComponentRef<typeof OrbitControls>, close: boolean) {
  orbit.minDistance = close ? 1.2 : 5
  orbit.maxPolarAngle = close ? 1.55 : 1.44
}

// Room above the machinery in the overview, for the labels.
const HEADROOM = 0.22

/** Draw the fitted view into the free part of the canvas; the factory continues around it. */
function frameCamera(camera: PerspectiveCamera, frame: Rect, width: number, height: number) {
  camera.aspect = frame.width / frame.height
  camera.setViewOffset(frame.width, frame.height, -frame.left, -frame.top, width, height)
  camera.updateProjectionMatrix()
}

function CameraRig({ shot, selected, bearing, inspecting, frame, resetCount, reducedMotion, arrive }: Pick<SceneProps, 'selected' | 'bearing' | 'inspecting' | 'frame' | 'resetCount' | 'reducedMotion' | 'arrive' | 'shot'>) {
  // Arrival from the journey: start by drawing exactly the part of the journey's last frame that
  // this canvas covers, then ease to this view's own framing.
  const arrival = useRef(arrive ? { ...arrive, frames: 0, t: 0 } : null)
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null)
  const camera = useThree((state) => state.camera)
  const size = useThree((state) => state.size)
  const invalidate = useThree((state) => state.invalidate)
  const flight = useRef<{ path: Pose[]; t: number; duration: number } | null>(null)
  const started = useRef(false)
  const last = useRef({ selected, bearing, inspecting, resetCount })
  const space = useRef(frame)
  space.current = frame
  // set once the visitor orbits: a panel change then keeps their view and only re-centres it
  const touched = useRef(false)
  const lastKey = useRef('')
  const saved = useRef<{ id: typeof selected; pose: Pose } | null>(null)
  const point = useMemo(() => new Vector3(), [])
  const model = !!useF4Model()
  // only the close-up depends on which F4 is shown, so a late load never moves other views
  const closeOnModel = bearing && model

  useEffect(() => {
    if (arrival.current) return
    frameCamera(camera as PerspectiveCamera, frame, size.width, size.height)
    invalidate()
  }, [frame, size.width, size.height, camera, invalidate])

  useEffect(() => {
    const orbit = controls.current
    if (!orbit) return
    if (arrival.current && !selected && !shot) {
      limit(orbit, false)
      return
    }
    arrival.current = null
    const free = space.current
    frameCamera(camera as PerspectiveCamera, free, size.width, size.height)
    const key = [shot, selected, bearing, inspecting, closeOnModel, resetCount, size.width, size.height].join()
    if (key === lastKey.current && touched.current) return
    lastKey.current = key
    let to = shot === 1 ? { position: new Vector3(-15, 3.45, 9.55), target: new Vector3(-3.2, 2.2, 0) }
      : shot === 3 ? { position: new Vector3(25, 3.72, 8.75), target: new Vector3(18.4, 1.35, 0) }
      : bearing ? bearingPose(free.width, free.height, closeOnModel)
      : inspecting ? inspectPose(selected, free.width, free.height)
      : poseFor(selected, free.width, free.height, shot === 2 ? .12 : selected ? undefined : HEADROOM)
    orbit.maxDistance = Math.max(70, poseFor(null, free.width, free.height).position.distanceTo(to.target) * 1.35)
    const before = last.current
    last.current = { selected, bearing, inspecting, resetCount }
    const moved = before.selected !== selected || before.bearing !== bearing || before.inspecting !== inspecting || before.resetCount !== resetCount
    // Remember the view an inspection starts from, and go back to it afterwards.
    if (inspecting && !before.inspecting && before.selected === selected) {
      const heading = flight.current?.path.at(-1) ?? { position: camera.position, target: orbit.target }
      saved.current = { id: selected, pose: { position: heading.position.clone(), target: heading.target.clone() } }
    } else if (!inspecting && before.inspecting && saved.current?.id === selected) {
      to = saved.current.pose
      saved.current = null
    }
    if (moved) touched.current = false
    if (reducedMotion || !started.current) {
      started.current = true
      flight.current = null
      limit(orbit, bearing || inspecting || shot === 1)
      camera.position.copy(to.position)
      orbit.target.copy(to.target)
      orbit.update()
    } else if (!moved && flight.current) {
      // the view changed size on the way: keep flying, to the re-framed destination
      flight.current.path[flight.current.path.length - 1] = to
    } else {
      // Inspecting F4 and leaving it both travel along the finishing mill.
      const approach = selected === 'HSM-FM-F4' && !bearing && !before.bearing && before.selected !== 'HSM-FM-01' && !isStand(before.selected)
      const retreat = before.selected === 'HSM-FM-F4' && selected === null
      const from = { position: camera.position.clone(), target: orbit.target.clone() }
      const long = approach || retreat
      flight.current = {
        path: long ? [from, poseFor('HSM-FM-01', free.width, free.height), to] : [from, to],
        t: 0,
        duration: long ? 2.6 : bearing || before.bearing ? 1.6 : 1.1,
      }
      limit(orbit, true)
    }
    invalidate()
  }, [shot, selected, bearing, inspecting, closeOnModel, resetCount, size.width, size.height, frame.width, frame.height, reducedMotion, camera, invalidate])

  useFrame((_, delta) => {
    const from = arrival.current
    const orbit = controls.current
    if (from && orbit) {
      // Hold still while the first frames are drawn under the journey's last picture.
      if (++from.frames > 8) from.t = Math.min(1, from.t + Math.min(delta, 0.05) / 0.9)
      const k = from.t * from.t * (3 - 2 * from.t)
      const a = journeyPose(from.width, from.height)
      const free = space.current
      const b = poseFor(null, free.width, free.height, HEADROOM)
      const view = camera as PerspectiveCamera
      const fullWidth = MathUtils.lerp(from.width, free.width, k)
      const fullHeight = MathUtils.lerp(from.height, free.height, k)
      view.position.lerpVectors(a.position, b.position, k)
      orbit.target.lerpVectors(a.target, b.target, k)
      view.lookAt(orbit.target)
      view.aspect = fullWidth / fullHeight
      view.setViewOffset(fullWidth, fullHeight, MathUtils.lerp(from.left, -free.left, k), MathUtils.lerp(from.top, -free.top, k), size.width, size.height)
      if (from.t === 1) {
        arrival.current = null
        frameCamera(view, free, size.width, size.height)
        orbit.update()
      }
      invalidate()
      return
    }
    const move = flight.current
    if (!move || !orbit) return
    move.t = Math.min(1, move.t + Math.min(delta, 0.05) / move.duration)
    const k = move.t * move.t * (3 - 2 * move.t)
    for (const key of ['position', 'target'] as const) {
      const points = move.path.map((pose) => pose[key])
      if (points.length === 2) point.lerpVectors(points[0], points[1], k)
      else new CatmullRomCurve3(points, false, 'centripetal').getPoint(k, point)
      ;(key === 'position' ? camera.position : orbit.target).copy(point)
    }
    if (move.t === 1) {
      flight.current = null
      limit(orbit, bearing || inspecting || shot === 1)
    }
    orbit.update()
  })

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enabled={!bearing}
      enablePan={false}
      enableDamping={!reducedMotion}
      dampingFactor={0.09}
      minPolarAngle={0.2}
      // Stay on the open side of the cut-away building, so its frame never hides the line.
      minAzimuthAngle={-1.3}
      maxAzimuthAngle={0.95}
      onStart={() => {
        flight.current = null
        touched.current = true
      }}
    />
  )
}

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
      point.set(asset.x, asset.height, 0)
      // the selected machine is framed and outlined, so its own label always shows
      if (asset.id !== selected && blocked(solid, camera, point, asset.id)) {
        element.style.visibility = 'hidden'
        continue
      }
      point.project(camera)
      const x = ((point.x + 1) / 2) * size.width
      const y = ((1 - point.y) / 2) * size.height
      const box = element.lastElementChild as HTMLElement
      const w = box.offsetWidth
      const h = box.offsetHeight
      const own = asset.id === selected
      if (point.z > 1 || x < 0 || x > size.width || y < (own ? 0 : h + 12) || y > size.height) {
        element.style.visibility = 'hidden'
        continue
      }
      const centred = size.width < 560 ? x - w + 14 : x - w / 2
      const left = Math.min(Math.max(centred, 4), size.width - w - 4)
      const hits = (top: number) =>
        placed.some((p) => left < p.right + 6 && left + w > p.left - 6 && top < p.bottom + 4 && top + h > p.top - 4)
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

/** Signals the first drawn frames and exposes read-only figures for local QA. */
function Probe({ onReady, renders }: Pick<SceneProps, 'onReady'> & { renders: RefObject<number> }) {
  const gl = useThree((state) => state.gl)
  const camera = useThree((state) => state.camera)
  const invalidate = useThree((state) => state.invalidate)
  const get = useThree((state) => state.get)
  const frames = useRef(0)
  useEffect(() => {
    const target = window as unknown as { __mill?: unknown }
    target.__mill = {
      info: () => ({ calls: gl.info.render.calls, triangles: gl.info.render.triangles, geometries: gl.info.memory.geometries, textures: gl.info.memory.textures }),
      camera: () => camera.position.toArray(),
      sceneRenders: () => renders.current,
      // local tooling only: free camera for making stills
      ...(import.meta.env.DEV && {
        look: (position: [number, number, number], target: [number, number, number], fov: number) => {
          const orbit = get().controls as unknown as { target: Vector3; minDistance: number; minAzimuthAngle: number; maxAzimuthAngle: number; maxPolarAngle: number; update: () => void }
          const view = camera as PerspectiveCamera
          Object.assign(orbit, { minDistance: 0, minAzimuthAngle: -Infinity, maxAzimuthAngle: Infinity, maxPolarAngle: Math.PI })
          view.fov = fov
          view.updateProjectionMatrix()
          view.position.set(...position)
          orbit.target.set(...target)
          orbit.update()
          invalidate()
        },
      }),
    }
    return () => {
      delete target.__mill
    }
  }, [gl, camera, renders, get, invalidate])
  useFrame(() => {
    if (frames.current > 3) return
    frames.current += 1
    if (frames.current > 3) onReady()
    else invalidate()
  })
  return null
}

/** The hall's lighting. `level` lets the journey bring it up gradually. */
export function LineLights({ level }: { level?: RefObject<number> }) {
  const lights = useRef<Group>(null)
  useFrame(() => {
    if (!level) return
    for (const light of lights.current!.children as Light[]) light.intensity = light.userData.full * level.current
  })
  const scale = level ? MILL_SCALE : 1
  const at = (full: number) => ({ userData: { full }, intensity: level ? 0 : full })
  return (
    <>
      <group ref={lights}>
        <hemisphereLight args={['#d4e8ff', '#716350']} {...at(.78)} />
        <directionalLight
          {...at(1.73)}
          position={[-21, 19, 7]}
          color="#fff0da"
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-34}
          shadow-camera-right={34}
          shadow-camera-top={20}
          shadow-camera-bottom={-20}
          shadow-camera-near={4}
          shadow-camera-far={60}
          shadow-bias={-0.0005}
          shadow-normalBias={0.05}
        />
        <directionalLight {...at(3.54)} position={[8, 19, -15]} color="#c6e0ff" />
        <pointLight {...at(170 * scale ** 2)} position={[-9, 8.2, -3.4]} color="#ffcf94" distance={22 * scale} />
        <pointLight {...at(170 * scale ** 2)} position={[11, 8.2, -3.4]} color="#ffcf94" distance={22 * scale} />
        <pointLight {...at(41 * scale ** 2)} position={[-18.5, 2.2, 3.6]} color="#ff7216" distance={11 * scale} />
      </group>
      {/* Built from light panels, so no HDR file is downloaded. The narrow strips give steel its highlights. */}
      <Environment resolution={128} frames={1}>
        <color attach="background" args={['#1e2329']} />
        <Lightformer intensity={5.8} color="#e9f3ff" position={[0, 9, 0]} rotation-x={Math.PI / 2} scale={[40, 4, 1]} />
        <Lightformer intensity={3} color="#ffd2a0" position={[-6, 6, 10]} scale={[24, 0.8, 1]} />
        <Lightformer intensity={3.6} color="#d4e6ff" position={[1, 3.4, 12]} scale={[30, 2, 1]} />
        <Lightformer intensity={2.8} color="#9bcaff" position={[0, 6, -14]} scale={[40, 3, 1]} />
        <Lightformer intensity={1.4} color="#ffa45c" position={[-20, 2, 3]} rotation-y={Math.PI / 2} scale={[10, 3, 1]} />
      </Environment>
    </>
  )
}

const ignore = () => {}

/** The machinery and its live behaviour, without camera, lights or selection. */
export function LineModel({ animate, studio }: { animate: boolean; studio: RefObject<number> }) {
  return (
    <>
      <Bake landing>
        <Shadows>
          <Surroundings animate={animate} />
          <Sections selected={null} onSelect={ignore} />
        </Shadows>
        <FactoryBays studio={studio} />
        <Works name="Flues" studio={studio} />
        <Parts parts="Hydraulic Seats Combustion DescalePack MillHydraulics StandLube HeaderControls MandrelDrive" studio={studio} />
      </Bake>
      <ShopAir animate={animate} studio={studio} />
      <Strip moving={animate} scale={MILL_SCALE} />
      <Spinners animate={animate} />
      <HealthMarkers />
      <ContactPatch />
    </>
  )
}

export default function Scene(props: SceneProps) {
  useEffect(requestF4, [])
  // Counted so QA can show that telemetry ticks do not re-render the scene.
  const renders = useRef(0)
  renders.current += 1
  return (
    <>
      <LineLights />
      <Bake>
        <Shadows>
          <Surroundings animate={!props.reducedMotion} />
          <Sections selected={props.selected} onSelect={props.onSelect} />
        </Shadows>
        <FactoryBays />
        <Works name="Flues" />
        <Parts parts="Hydraulic Seats Combustion DescalePack MillHydraulics StandLube HeaderControls MandrelDrive" />
      </Bake>
      <ShopAir animate={!props.reducedMotion} />
      <Strip moving={!props.reducedMotion} />
      <Spinners animate={!props.reducedMotion} />
      {props.layers.warnings && <HealthMarkers inspected={props.selected} />}
      <Inspection selected={props.selected} bearing={props.bearing} animate={!props.reducedMotion} callout={props.callout} frame={props.frame} />
      {props.selected && props.layers.outline && !props.bearing && !props.shot && <Outline target={props.selected} />}
      <ContactPatch />
      {props.shot > 0 && <Film />}
      <CameraRig {...props} />
      <LabelAnchors {...props} />
      <Probe onReady={props.onReady} renders={renders} />
    </>
  )
}
