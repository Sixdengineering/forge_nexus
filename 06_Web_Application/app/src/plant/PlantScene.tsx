// The inside of the mill, added to the shared world when it is needed: the plant, its people and
// effects, equipment picking, labels, event markers and the F4 bearing inspection.
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { use, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  AdditiveBlending, BoxGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, SpriteMaterial, Vector3, type Light,
} from 'three'
import { assets, equipment, isStand, stands, type EquipmentId } from '../mill/assets.ts'
import { F4_ROLLS, requestF4, useF4Model } from '../mill/f4.ts'
import { Film } from '../mill/Film'
import { blocked, useOccluders } from '../mill/occlusion.ts'
import { Outline } from '../mill/Outline'
import { softDot } from '../mill/surfaces.ts'
import spec from '../assets/hsm-fm-f4.json'
import type { Alert } from '../sim/engine.ts'
import { simStore } from '../sim/store.ts'
import { alertKey, useSim } from '../sim/useSim.ts'
import type { SceneProps } from '../world/props.ts'
import { world } from '../world/shared.ts'
import { useCompiled } from '../world/useCompiled.ts'
import { bearingFace } from './camera.ts'
import { buildEffects } from './effects.ts'
import { coolingLevel } from '../mill/cooling.ts'
import { buildFinishing, type Bank } from './finishing.ts'
import { buildCranes } from './cranes.ts'
import { buildHall } from './hall.ts'
import { PLACES } from './layout.ts'
import { lighting, materials } from './materials.ts'
import { occlusionMap } from './occlusionMap.ts'
import { plantClock } from './clock.ts'
import { ROUNDS } from './rounds.ts'
import { fillSolids } from './solids.ts'
import { floorAt, solid } from './walk.ts'
import { useCrew, type Crew } from './useCrew.ts'
import { buildProcess } from './process.ts'
import { QUALITY, type Quality } from './quality.ts'
import { buildYard } from './yard.ts'

const F4 = 'HSM-FM-F4'

// ---- the plant itself: built once, kept for later visits ----
type Fixed = { hall: ReturnType<typeof buildHall>; yard: Group; process: ReturnType<typeof buildProcess>; cranes: ReturnType<typeof buildCranes> }
let fixed: Promise<Fixed> | undefined
const breath = () => new Promise<void>((resolve) => setTimeout(resolve, 24))
/** In stages, with frames in between: the page outside keeps moving meanwhile. */
async function build(): Promise<Fixed> {
  await breath()
  const hall = buildHall()
  await breath()
  const yard = buildYard()
  await breath()
  const process = buildProcess()
  await breath()
  const cranes = buildCranes()
  await breath()
  return { hall, yard, process, cranes }
}
const plant = () => (fixed ??= build())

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

function Plant({ animate, quality, cutaway, crew, onReady }: { animate: boolean; quality: Quality; cutaway: boolean; crew: Crew | null | undefined; onReady: () => void }) {
  const { hall, yard, process, cranes } = use(plant())
  const model = useF4Model()
  // the plant can do without the stand's model or its people if they do not arrive
  const [late, setLate] = useState(false)
  useEffect(() => {
    if (model) return
    const timer = window.setTimeout(() => setLate(true), 9000)
    return () => window.clearTimeout(timer)
  }, [model])
  const invalidate = useThree((state) => state.invalidate)
  const [bank, setBank] = useState<Bank>()
  const effects = useMemo(() => buildEffects(QUALITY[quality].particles), [quality])
  useEffect(() => () => effects.dispose(), [effects])
  useEffect(() => {
    if (!model && !late) return
    const next = buildFinishing(model ?? simpleStand())
    setBank(next)
    const shade = occlusionMap([process.root, yard, next.root])
    lighting.occlusion.value = shade
    return () => {
      shade.dispose()
      next.dispose()
    }
  }, [model, late, process, yard])
  const ready = useCompiled(!!bank && (late || crew !== undefined), QUALITY[quality].post)
  useEffect(() => {
    if (ready) onReady()
  }, [ready, onReady])
  // the cut-away view takes off what would hide the line
  useLayoutEffect(() => {
    for (const part of [hall.roof, hall.front, cranes.root]) part.visible = !cutaway
    invalidate()
  }, [cutaway, hall, cranes, invalidate])

  // what stands still is left out when it cannot be seen from where the camera is
  useLayoutEffect(() => {
    const drop = [hall.shell, hall.front, hall.roof, yard, process.root].map((root) => world.sight.add(root, true))
    drop.push(world.sight.group(cranes.root, true), world.sight.group(effects.root, true))
    world.stale.near = true
    return () => drop.forEach((f) => f())
  }, [hall, yard, process, cranes, effects])
  useLayoutEffect(() => (crew ? world.sight.group(crew.root, true) : undefined), [crew])
  useEffect(() => {
    if (!crew) return
    world.people = crew.places
    return () => void (world.people = null)
  }, [crew])
  // what a visitor on foot cannot walk through
  useEffect(() => (bank && ready ? fillSolids([hall.shell, hall.front, yard, process.root, bank.root, cranes.root.getObjectByName('crane-cradles')!]) : undefined), [bank, ready, hall, yard, process, cranes])
  useLayoutEffect(() => {
    if (!bank) return
    const drop = world.sight.add(bank.root, true)
    world.stale.near = true
    invalidate()
    return drop
  }, [bank, invalidate])

  useEffect(() => {
    if (!import.meta.env.DEV) return
    const qa = window as unknown as Record<string, unknown>
    const hooks: Record<string, unknown> = { ...process.hooks, __workers: () => crew?.report() ?? [], __clock: () => plantClock.time, __walk: { solid, floorAt }, __cranes: cranes.report }
    if (bank) Object.assign(hooks, { __bank: bank.angles, __f4: () => bank.angles()[3].slice(0, 4) })
    Object.assign(qa, hooks)
    return () => {
      for (const key of Object.keys(hooks)) delete qa[key]
    }
  }, [process, bank, crew, cranes])

  useFrame(({ camera }, delta) => {
    const { paused, current, tick } = simStore.getState()
    const before = plantClock.line
    const time = plantClock.advance(delta, tick, paused, animate, current.lineRunning)
    const step = Math.max(0, plantClock.line - before)
    const line = plantClock.state
    crew?.update(time, camera, QUALITY[quality].reach)
    world.moving = cranes.update(time, camera)
    lighting.heat.value = 0.3 + 0.7 * plantClock.rate
    process.update(current, line, step)
    effects.update(delta, current, line, paused, animate)
    if (bank && step) bank.advance(step)
    // vapour stands over the cooling table while there is hot strip under the water
    const wet = line.pieces.some((p) => p.to > 90 && p.from < 140) ? coolingLevel(current) : 0.12 * coolingLevel(current)
    world.vapour += (wet - world.vapour) * Math.min(1, delta * 0.8)
  })

  return (
    <group visible={ready}>
      <primitive object={hall.shell} dispose={null} />
      <primitive object={hall.front} dispose={null} />
      <primitive object={hall.roof} dispose={null} />
      <primitive object={cranes.root} dispose={null} />
      <primitive object={yard} dispose={null} />
      <primitive object={process.root} dispose={null} />
      {bank && <primitive object={bank.root} dispose={null} />}
      <primitive object={effects.root} dispose={null} />
      {crew && <primitive object={crew.root} dispose={null} />}
    </group>
  )
}

// ---- picking ----
const [geometry, material] = [new BoxGeometry(1, 1, 1), new MeshBasicMaterial({ visible: false })]
function HitBoxes({ selected, onSelect }: Pick<SceneProps, 'selected' | 'onSelect'>) {
  // Inside the finishing mill, a click picks the individual stand.
  const inFinishing = selected === 'HSM-FM-01' || isStand(selected)
  const gl = useThree((state) => state.gl)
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
function Inspection({ selected, bearing, animate, callout, frame }: Pick<SceneProps, 'selected' | 'bearing' | 'callout' | 'frame'> & { animate: boolean }) {
  const occluders = useOccluders()
  const alert = useSim((s) => s.current.alerts.find((a) => a.equipmentId === F4)?.kind ?? '')
  const focus = selected === F4
  const model = useF4Model()
  const face = useMemo(bearingFace, [])
  const scene = useThree((state) => state.scene)
  const invalidate = useThree((state) => state.invalidate)
  const group = useRef<Group>(null)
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
  useEffect(() => () => [look.dot, look.ring, look.halo].forEach((item) => item.dispose()), [look])
  useEffect(() => {
    world.focus.point = new Vector3(face.x, face.y, face.z)
    world.bearing!.position.set(face.x + 3.4, face.y + 2.6, face.z + 3.6)
    return () => {
      world.focus.level = 0
      world.bearing!.intensity = 0
    }
  }, [face])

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
    world.bearing!.intensity = 70 * level.current
    // softening around the bearing in the close-up, and lightly around F4 when it is selected
    Object.assign(world.focus, { level: level.current, strength: level.current * (bearing ? 0.9 : 0.6), radius: bearing ? 0.36 : 0.3 })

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

  return (
    <>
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

/** Tells the world, once the plant has been drawn, that it is in place. */
function Arrival({ onBuilt }: { onBuilt: () => void }) {
  const drawn = useRef(0)
  const invalidate = useThree((state) => state.invalidate)
  useFrame(() => {
    if (++drawn.current === 3) onBuilt()
    else if (drawn.current < 3) invalidate()
  })
  return null
}

export default function PlantScene(props: SceneProps & { onBuilt: () => void }) {
  useEffect(requestF4, [])
  const crew = useCrew(ROUNDS, false)
  const [ready, setReady] = useState(false)
  const markReady = useCallback(() => {
    world.stale.near = true
    setReady(true)
  }, [])
  const cutaway = props.mode === 'line' && props.view === 'line' && !props.selected && !props.shot
  useLayoutEffect(() => {
    world.cut = cutaway
    world.stale.near = true
    return () => void (world.cut = false)
  }, [cutaway])
  const line = props.mode === 'line'
  return (
    <>
      <Plant animate={!props.reducedMotion} quality={props.quality} cutaway={cutaway} crew={crew} onReady={markReady} />
      {line && <HitBoxes selected={props.selected} onSelect={props.onSelect} />}
      {props.layers.warnings && <EventMarkers />}
      <Inspection selected={props.selected} bearing={props.bearing} animate={!props.reducedMotion} callout={props.callout} frame={props.frame} />
      {props.selected && props.layers.outline && !props.bearing && !props.shot && <Outline target={props.selected} />}
      {props.shot > 0 && <Film />}
      {line && <LabelAnchors {...props} />}
      {ready && <Arrival onBuilt={props.onBuilt} />}
    </>
  )
}
