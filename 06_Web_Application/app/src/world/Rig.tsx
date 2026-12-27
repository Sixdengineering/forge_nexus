// The one camera of the whole site: the guided route, the free look over the campus, and the
// mill's own views, flights, orbiting and walking. Every change of page starts from where the
// camera already is, so nothing jumps.
import { OrbitControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react'
import { MathUtils, Vector3, type PerspectiveCamera } from 'three'
import type { EquipmentId } from '../mill/assets.ts'
import { bearingPose, elevatedPose, focusPose, inspectPose, viewPose, type Pose } from '../plant/camera.ts'
import { clampInside, step, WALK, walkable } from '../plant/layout.ts'
import { drive } from '../plant/stage.ts'
import type { Rect } from '../ui/useFrameInsets'
import { doorAt, HOLD, journeyPose, type V } from './journey.ts'
import { canWalk, type SceneProps } from './props.ts'
import { underRoof, world } from './shared.ts'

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

/** The guided route at a scroll position, for this shape of screen. */
export function routePose(s: number, width: number, height: number): Pose {
  const end = viewPose('overview', width, height)
  if (s >= 1) return end
  const shot = journeyPose(s, width / height, { position: end.position.toArray() as V, target: end.target.toArray() as V, fov: end.fov })
  return { position: new Vector3(...shot.position), target: new Vector3(...shot.target), fov: shot.fov }
}

/** The free look over the works: the hall in the middle, districts all round. */
export function campusPose(width: number, height: number): Pose {
  const tall = width / height < 0.9
  return { position: new Vector3(430, 205, 480).multiplyScalar(tall ? 1.35 : 1), target: new Vector3(38, 4, 0), fov: tall ? 50 : 40 }
}
const CAMPUS = { near: 190, far: 960, low: 1.32 }

type Flight = { path: Pose[]; t: number; duration: number }

export function CameraRig(props: SceneProps) {
  const { view, shot, selected, bearing, inspecting, frame, resetCount, reducedMotion, pad, mode, campus, open } = props
  const journey = mode === 'journey'
  const inMill = mode === 'line'
  const entering = mode === 'campus' && !!campus?.entering
  // flying in through the entrance: how long it has run, and from where on the route
  const arrival = useRef<{ from: Pose; s: number; t: number } | null>(null)
  const entered = useRef(false)
  const [landed, setLanded] = useState(0)
  const lastMode = useRef(mode)
  // the free area eases to its new place just after the journey hands over
  const shown = useRef(frame)
  const easing = useRef<{ from: Rect; t: number } | null>(null)
  const handedAt = useRef(0)
  const back = useRef<{ from: Pose; t: number } | null>(null)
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
    const was = lastMode.current
    if (was !== mode) {
      lastMode.current = mode
      flight.current = null
      entered.current = false
      const here: Pose = { position: camera.position.clone(), target: controls.current!.target.clone(), fov: camera.fov }
      const outside = !underRoof(camera.position)
      if (inMill) {
        handedAt.current = performance.now()
        // called in from outside: come through the door rather than appear inside
        if (started.current && outside && open && !reducedMotion) arrival.current = { from: here, s: Math.max(0.42, was === 'journey' ? drive.journey : 0), t: 0 }
      } else {
        arrival.current = null
        if (journey && started.current && !reducedMotion && outside === drive.journey < 0.72) back.current = { from: here, t: 0 }
      }
    }
    const fresh = inMill && !reducedMotion && performance.now() - handedAt.current < 2500
    if (fresh) {
      // hold the journey's framing for a moment, then make room for the panels
      easing.current = { from: { ...shown.current }, t: -0.8 }
    } else {
      easing.current = null
      shown.current = frame
    }
    frameCamera(camera, shown.current, size.width, size.height)
    invalidate()
  }, [frame, mode, inMill, journey, open, reducedMotion, size.width, size.height, camera, invalidate])

  useEffect(() => {
    const orbit = controls.current
    if (!orbit) return
    const free = space.current
    if (journey) {
      lastKey.current = ''
      return
    }
    if (mode === 'campus') {
      lastKey.current = ''
      const to = campusPose(size.width, size.height)
      const near = started.current && !reducedMotion && !underRoof(camera.position)
      started.current = true
      if (near) flight.current = { path: [{ position: camera.position.clone(), target: orbit.target.clone(), fov: camera.fov }, to], t: 0, duration: 1.5 }
      else {
        flight.current = null
        lens(to.fov)
        camera.position.copy(to.position)
        orbit.target.copy(to.target)
        camera.lookAt(to.target)
        orbit.update()
      }
      invalidate()
      return
    }
    if (arrival.current) return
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
    // a move that would pass through the walls is a cut
    const through = started.current && underRoof(camera.position) !== underRoof(to.position) && view !== 'line' && before.view !== 'line'
    if (reducedMotion || !started.current || through) {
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
  }, [mode, landed, journey, campus?.resetCount, view, shot, selected, bearing, inspecting, resetCount, size.width, size.height, frame.width, frame.height, reducedMotion, camera, invalidate])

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
    // ---- the entrance doors ----
    const wantDoor = !open ? 0 : journey ? doorAt(drive.journey) : inMill || entering ? 1 : 0
    if (reducedMotion) world.doors = wantDoor
    else {
      const most = Math.min(delta, 0.05) / 1.2
      world.doors += MathUtils.clamp(wantDoor - world.doors, -most, most)
    }
    if (entering && open && !arrival.current && !entered.current) {
      arrival.current = { from: { position: camera.position.clone(), target: orbit.target.clone(), fov: camera.fov }, s: 0.42, t: 0 }
      flight.current = null
    }
    const come = arrival.current
    if (come && !journey) {
      // along the guided route, joined smoothly from wherever the camera was
      come.t = reducedMotion ? 1 : Math.min(1, come.t + Math.min(delta, 0.05) / 3.6)
      const e = come.t * come.t * (3 - 2 * come.t)
      const pose = routePose(MathUtils.lerp(come.s, 1, e), size.width, size.height)
      const j = MathUtils.smootherstep(come.t, 0, 0.42)
      camera.position.copy(come.from.position).lerp(pose.position, j)
      orbit.target.copy(come.from.target).lerp(pose.target, j)
      camera.fov = MathUtils.lerp(come.from.fov, pose.fov, j)
      camera.lookAt(orbit.target)
      frameCamera(camera, { left: 0, top: 0, width: size.width, height: size.height }, size.width, size.height)
      shown.current = { left: 0, top: 0, width: size.width, height: size.height }
      if (come.t === 1) {
        arrival.current = null
        if (inMill) {
          // the panels' free area is taken up from here
          easing.current = { from: { ...shown.current }, t: -0.2 }
          touched.current = false
          setLanded((n) => n + 1)
        } else {
          entered.current = true
          campus!.onEntered()
        }
      }
      invalidate()
      return
    }
    if (journey) {
      const pose = routePose(open ? drive.journey : Math.min(drive.journey, HOLD), size.width, size.height)
      const blend = back.current
      let k = 1
      if (blend) {
        blend.t = Math.min(1, blend.t + Math.min(delta, 0.05) / 1.1)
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
  }, -0.9)

  // the close views go nearer than free orbiting; the cut-away stands far outside the hall
  useFrame(() => {
    const orbit = controls.current
    if (orbit && inMill && !walking && !flight.current && !arrival.current && view !== 'line' && !bearing) {
      // never through a wall, the floor or the roof
      clampInside(camera.position)
      camera.lookAt(orbit.target)
    }
  }, -0.8)

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enabled={!journey && !bearing && !walking && !entering}
      enablePan={false}
      enableDamping={!reducedMotion}
      dampingFactor={0.09}
      minDistance={mode === 'campus' ? CAMPUS.near : 5}
      maxDistance={mode === 'campus' ? CAMPUS.far : view === 'line' ? 1800 : 190}
      minPolarAngle={mode === 'campus' ? 0.5 : 0.2}
      maxPolarAngle={mode === 'campus' ? CAMPUS.low : 1.62}
      onStart={() => {
        flight.current = null
        touched.current = true
      }}
    />
  )
}

