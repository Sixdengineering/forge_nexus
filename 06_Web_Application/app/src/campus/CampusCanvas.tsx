import { CanvasResources } from '../daylight/Bake'
// One canvas and one camera for the whole journey: campus, approach, roof and wall opening, and
// the production line inside the hall. Without `progress` it is the free campus view.
import { OrbitControls } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type ComponentRef, type RefObject } from 'react'
import { CatmullRomCurve3, MathUtils, Vector3, type PerspectiveCamera } from 'three'
import CampusScene from './CampusScene'
import { DOOR, HSM, type ScreenRect } from './layout.ts'
import Airspace from './Airspace'
import { ramp, timeline, type Shot } from './timeline.ts'

// Orbit reference for the free campus view.
const FOCUS = new Vector3(HSM.x, 9, HSM.z)
// The campus is framed on the middle of its plate.
const SITE = new Vector3(-6, 3, -5)
const CAMPUS_FOV = 40
const DOOR_FOV = 36

function pose(azimuth: number, elevation: number, distance: number, target = FOCUS) {
  const az = MathUtils.degToRad(azimuth)
  const el = MathUtils.degToRad(elevation)
  return new Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(distance).add(target)
}

/** Key camera positions for a given frame shape. */
function views(width: number, height: number) {
  const aspect = width / height
  const narrow = aspect < 0.9
  // Portrait screens look along the hall from one end, so it recedes instead of shrinking.
  const stretch = narrow ? 1.75 : Math.max(1, 1.6 / aspect)
  // straight up to the door
  const end = { position: new Vector3(DOOR.x - 1, 3.6, DOOR.z + (narrow ? 28 : 14)), target: new Vector3(DOOR.x, 3.3, DOOR.z) }
  const near = pose(narrow ? -64 : -35, 19, 108 * stretch, SITE)
  const approach = pose(narrow ? -48 : -24, 20, 74 * stretch, new Vector3(2, 3, HSM.z))
  const district = new Vector3(-33,3,-35), yard = new Vector3(-21,4,-14)
  const start = pose(-42,48,narrow ? 380 : 300,district)
  const siding = pose(narrow ? -55 : -39,32,narrow ? 251 : 191,yard)
  return { near, approach, end, start, siding, district, yard }
}

export type CampusProps = {
  /** Scroll progress of the journey; without it the visitor orbits the campus freely. */
  progress?: RefObject<number>
  redraw?: RefObject<(() => void) | null>
  active?: boolean
  reducedMotion: boolean
  resetCount?: number
  /** Set to true to fly towards the mill before leaving. */
  entering?: boolean
  label: RefObject<HTMLElement | null>
  heading?: RefObject<SVGGElement | null>
  /** Filled each frame with the doorway's rectangle on screen. */
  door?: RefObject<ScreenRect | null>
  onReady: () => void
  onContextLost: () => void
}

function Rig({ progress, reducedMotion, resetCount, entering, shot }: CampusProps & {shot: RefObject<Shot>}) {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null)
  const size = useThree((state) => state.size)
  const camera = useThree((state) => state.camera)
  const invalidate = useThree((state) => state.invalidate)
  const path = useMemo(() => {
    const v = views(size.width, size.height)
    return {
      ...v,
      positions: new CatmullRomCurve3([v.near, v.approach, v.end.position], false, 'centripetal'),
      arrival: new CatmullRomCurve3([v.start,v.siding,v.near],false,'centripetal'),
      point: new Vector3(),
      look: new Vector3(),
    }
  }, [size.width, size.height])

  useEffect(() => {
    if (progress) return
    camera.position.copy(path.near)
    controls.current?.target.copy(SITE)
    controls.current?.update()
    invalidate()
  }, [progress, path, resetCount, camera, invalidate])

  useFrame((_, delta) => {
    if (progress) {
      const p = progress.current
      const lens = camera as PerspectiveCamera
      if (p < .45) {
        const { arrival, campus } = timeline(p)
        camera.position.copy(path.arrival.getPoint((arrival + campus) / 2, path.point))
        path.look.lerpVectors(path.district, path.yard, arrival).lerp(SITE, campus)
        lens.fov = MathUtils.lerp(MathUtils.lerp(46, 41, arrival), CAMPUS_FOV, campus)
      } else {
        // rest near each story beat, never stop dead
        const s = p < 0.62 ? ramp(0.45, 0.62, p) / 2 : (1 + ramp(0.64, 0.9, p)) / 2
        camera.position.copy(path.positions.getPoint(s, path.point))
        path.look.lerpVectors(SITE, path.end.target, ramp(0.46, 0.82, p))
        lens.fov = MathUtils.lerp(CAMPUS_FOV, DOOR_FOV, ramp(0.5, 0.9, p))
      }
      camera.lookAt(path.look)
      lens.aspect = size.width / size.height
      lens.updateProjectionMatrix()
    } else if (entering && !reducedMotion) {
      const k = 1 - Math.exp(-Math.min(delta, 0.05) * 3.2)
      camera.position.lerp(new Vector3(DOOR.x - 1, 3.6, DOOR.z + 14), k)
      camera.lookAt(DOOR.x, 3.3, DOOR.z)
    }
  })

  if (progress) return <Airspace start={path.start} target={path.district} aspect={size.width / size.height} shot={shot} animate={!reducedMotion} />
  return (
    <OrbitControls
      ref={controls}
      enabled={!entering}
      enablePan={false}
      enableDamping={!reducedMotion}
      minDistance={60}
      maxDistance={300}
      minPolarAngle={0.8}
      maxPolarAngle={1.36}
      minAzimuthAngle={-1.55}
      maxAzimuthAngle={0.45}
    />
  )
}

/** Turns scroll progress into the shot everything else follows. */
function Clockwork({ progress, shot }: { progress: RefObject<number>; shot: RefObject<Shot> }) {
  // Runs before the other frame callbacks, so they all read the same shot.
  useFrame(() => void (shot.current = timeline(progress.current)), -1)
  return null
}

/** Keeps the HTML label over the mill roof, turns the minimap marker and offers snapshots. */
function Anchors({ label, heading, door, onReady, redraw }: CampusProps) {
  const invalidate = useThree(s => s.invalidate)
  useEffect(() => {
    if (redraw) redraw.current = invalidate
    return () => { if (redraw) redraw.current = null }
  }, [redraw,invalidate])
  const point = useMemo(() => new Vector3(), [])
  const frames = useRef(0)
  const gl = useThree((state) => state.gl)
  const get = useThree((state) => state.get)
  useEffect(() => {
    if (!import.meta.env.DEV) return
    const target = window as unknown as { __campus?: object }
    target.__campus = {
      info: () => ({ calls: gl.info.render.calls, triangles: gl.info.render.triangles, textures: gl.info.memory.textures, geometries: gl.info.memory.geometries }),
      camera: () => [...get().camera.position.toArray(), (get().camera as PerspectiveCamera).fov],
    }
    return () => void delete target.__campus
  }, [gl, get])
  useFrame(({ camera, size }) => {
    if (frames.current < 5) {
      if (++frames.current === 5) onReady()
      else invalidate()
    }
    camera.updateMatrixWorld()
    if (door) {
      const xs: number[] = []
      const ys: number[] = []
      for (const dx of [-0.5, 0.5]) for (const y of [0, DOOR.height]) {
        point.set(DOOR.x + dx * DOOR.width, y, DOOR.z).project(camera)
        xs.push(((point.x + 1) / 2) * size.width)
        ys.push(((1 - point.y) / 2) * size.height)
      }
      door.current = { left: Math.min(...xs), top: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) }
    }
    point.set(HSM.x + 6, HSM.h + 3, HSM.z).project(camera)
    const element = label.current
    if (element) {
      const x = ((point.x + 1) / 2) * size.width
      const y = ((1 - point.y) / 2) * size.height
      element.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
    }
    const azimuth = Math.atan2(camera.position.x - FOCUS.x, camera.position.z - FOCUS.z)
    heading?.current?.setAttribute('transform', `rotate(${(-MathUtils.radToDeg(azimuth)).toFixed(1)} ${HSM.x} ${HSM.z})`)
  })
  return null
}

export default function CampusCanvas(props: CampusProps) {
  const { active = true, progress } = props
  const shot = useRef<Shot>(timeline(0))
  return (
    <Canvas
      aria-hidden="true"
      shadows="soft"
      camera={{ fov: CAMPUS_FOV, near: 1, far: 1000 }}
      dpr={[1, 1.75]}
      frameloop={!active ? 'never' : progress && props.reducedMotion ? 'demand' : 'always'}
      // In the journey the canvas must not wait for scrolling to pause before measuring.
      resize={progress ? { scroll: false, debounce: 0 } : undefined}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener('webglcontextlost', props.onContextLost)
        gl.toneMappingExposure = 1.3
        gl.shadowMap.autoUpdate = false
        gl.shadowMap.needsUpdate = true
      }}
    >
      {progress && <Clockwork progress={progress} shot={shot} />}
      <CampusScene animate={!props.reducedMotion} shot={progress ? shot : undefined} />
      <Rig {...props} shot={shot} />
      <Anchors {...props} />
      <CanvasResources />
    </Canvas>
  )
}
