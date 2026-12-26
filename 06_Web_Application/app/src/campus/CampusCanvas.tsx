import { CanvasResources } from '../daylight/Bake'
import { MILL_SCALE } from '../mill/hall.ts'
// One canvas and one camera for the whole journey: campus, approach, roof and wall opening, and
// the production line inside the hall. Without `progress` it is the free campus view.
import { OrbitControls } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type ComponentRef, type RefObject } from 'react'
import { CatmullRomCurve3, MathUtils, Vector3, type Group, type PerspectiveCamera } from 'three'
import { assets } from '../mill/assets.ts'
import { journeyPose } from '../mill/camera.ts'
import { requestF4 } from '../mill/f4.ts'
import { LineLights, LineModel } from '../mill/Scene'
import CampusScene from './CampusScene'
import { HSM } from './layout.ts'
import Airspace from './Airspace'
import { LINE_LIFT, ramp, timeline, type Shot } from './timeline.ts'

// Orbit reference for the free campus view.
const FOCUS = new Vector3(HSM.x, 9, HSM.z)
// The campus is framed on the middle of its plate.
const SITE = new Vector3(-6, 3, -5)
const CAMPUS_FOV = 40
const LINE_FOV = 30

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
  const line = journeyPose(width, height)
  const lift = new Vector3(0, LINE_LIFT, 0)
  const end = { position: line.position.clone().multiplyScalar(MILL_SCALE).add(lift), target: line.target.clone().multiplyScalar(MILL_SCALE).add(lift) }
  const near = pose(narrow ? -64 : -35, 19, 108 * stretch, SITE)
  // Closer and higher, so the roof clears the view and the floor of the hall opens up.
  const approach = pose(narrow ? -64 : -31, 28, 92 * stretch, new Vector3(0, 3, HSM.z))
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
  /** Filled with a function returning the current frame as an image, for the hand-over. */
  snapshot?: RefObject<(() => string) | null>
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
        const s = p < 0.62 ? ramp(0.45, 0.62, p) / 2 : (1 + ramp(0.66, 0.96, p)) / 2
        camera.position.copy(path.positions.getPoint(s, path.point))
        path.look.lerpVectors(SITE, path.end.target, ramp(0.46, 0.92, p))
        lens.fov = MathUtils.lerp(CAMPUS_FOV, LINE_FOV, ramp(0.5, 0.95, p))
      }
      camera.lookAt(path.look)
      lens.aspect = size.width / size.height
      lens.updateProjectionMatrix()
    } else if (entering && !reducedMotion) {
      const k = 1 - Math.exp(-Math.min(delta, 0.05) * 3.2)
      camera.position.lerp(new Vector3(HSM.x - 8, 16, 30), k)
      camera.lookAt(FOCUS)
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

/** The reveal itself: the line inside the hall, and the values everything else follows. */
function Reveal({ progress, shot, reducedMotion }: { progress: RefObject<number>; shot: RefObject<Shot>; reducedMotion: boolean }) {
  const line = useRef<Group>(null)
  const studio = useRef(0)
  const frames = useRef(0)
  // Runs before the other frame callbacks, so they all read the same shot.
  useFrame(() => {
    shot.current = timeline(progress.current)
    studio.current = shot.current.studio
    if (progress.current > 0.2) requestF4()
    // Drawn for the first frames so shaders and contact shadows are built before they are needed.
    frames.current += 1
    line.current!.visible = frames.current < 3 || progress.current > 0.52
  }, -1)
  return (
    <>
      <group position={[0, LINE_LIFT, 0]} scale={MILL_SCALE}>
        <LineLights level={studio} />
      </group>
      <group ref={line} position={[0, LINE_LIFT, 0]} scale={MILL_SCALE}>
        <LineModel studio={studio} animate={!reducedMotion} />
      </group>
    </>
  )
}

/** Keeps the HTML label over the mill roof, turns the minimap marker and offers snapshots. */
function Anchors({ label, heading, snapshot, onReady, redraw }: CampusProps) {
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
    if (snapshot)
      snapshot.current = () => {
        const { scene, camera } = get()
        gl.render(scene, camera)
        return gl.domElement.toDataURL('image/png')
      }
    if (!import.meta.env.DEV) return
    const target = window as unknown as { __campus?: object }
    target.__campus = {
      info: () => ({ calls: gl.info.render.calls, triangles: gl.info.render.triangles, textures: gl.info.memory.textures, geometries: gl.info.memory.geometries }),
      // screen rectangles of the machines, so QA can check that no text covers them
      machines: () =>
        assets.map((a) => {
          const { camera, size } = get()
          camera.updateMatrixWorld()
          const points = [0, 1, 2, 3, 4, 5, 6, 7].map((i) =>
            new Vector3(a.x + (i & 1 ? a.length : -a.length) / 2, i & 2 ? a.height * 0.9 : 0, i & 4 ? 1.4 : -1.4).multiplyScalar(MILL_SCALE).setY(LINE_LIFT + (i & 2 ? a.height * .9 * MILL_SCALE : 0)).project(camera),
          )
          const xs = points.map((q) => ((q.x + 1) / 2) * size.width)
          const ys = points.map((q) => ((1 - q.y) / 2) * size.height)
          return { id: a.id, left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) }
        }),
      camera: () => [...get().camera.position.toArray(), (get().camera as PerspectiveCamera).fov],
    }
    return () => void delete target.__campus
  }, [gl, get, snapshot])
  useFrame(({ camera, size }) => {
    if (frames.current < 5) {
      if (++frames.current === 5) onReady()
      else invalidate()
    }
    camera.updateMatrixWorld()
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
      {progress && <Reveal progress={progress} shot={shot} reducedMotion={props.reducedMotion} />}
      <CampusScene animate={!props.reducedMotion} shot={progress ? shot : undefined} />
      <Rig {...props} shot={shot} />
      <Anchors {...props} />
      <CanvasResources />
    </Canvas>
  )
}
