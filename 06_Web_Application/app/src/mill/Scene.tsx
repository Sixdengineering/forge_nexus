// The compact mill the homepage shows inside the campus building (journey chapter 04). The
// interactive line view has its own, full-size plant in ../plant.
import { Works } from '../daylight/Works'
import { ShopAir } from './ShopAir'
import { Bake } from '../daylight/Bake'
import { Parts } from '../daylight/Parts'
import { MILL_SCALE } from './hall.ts'
import { FactoryBays } from './FactoryBays'
import { coilX, coilY, radius, wrap } from './coiling.ts'
import { stripTint } from './heatTint.ts'
import { random } from '../campus/textures.ts'
import { headers, table } from './cooling.ts'
import { hearthStart } from './reheating.ts'
import { ContactShadows, Environment, Lightformer } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { memo, useEffect, useLayoutEffect, useMemo, useRef, type ReactNode, type RefObject } from 'react'
import { BoxGeometry, Float32BufferAttribute, CanvasTexture, MeshBasicMaterial, RepeatWrapping, SRGBColorSpace, type Group, type Light, type Mesh, type MeshStandardMaterial } from 'three'
import { simStore } from '../sim/store.ts'
import { assets, PASS_LINE } from './assets.ts'
import { Box, models, Repeated } from './Equipment'
import { HeatGlow, Steam } from './Effects'
import { HallShell } from './HallShell'
import { HealthMarkers } from './Health'
import { mat, unitCylinder } from './materials'
import { bite, feedSpans, ROUGH_X, tableLegs, tableRadius, tableRollers } from './rollMarks.ts'
import { Spinners } from './Motion'
import { entry, exit, outsideBank, useF4Model } from './f4.ts'

type V3 = [number, number, number]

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

function Sections() {
  return (
    <>
      {assets.map((asset) => {
        const Model = models[asset.id]
        return (
          <group key={asset.id} name={asset.id} position={[asset.x, 0, 0]}>
            <Model />
          </group>
        )
      })}
    </>
  )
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

/** The machinery and its live behaviour, without camera, lights or selection. */
export function LineModel({ animate, studio }: { animate: boolean; studio: RefObject<number> }) {
  return (
    <>
      <Bake landing>
        <Shadows>
          <Surroundings animate={animate} />
          <Sections />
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

