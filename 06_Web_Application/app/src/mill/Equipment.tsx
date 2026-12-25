// Original procedural geometry. Each model is drawn around its own origin: x along the line,
// y up from the floor, z across the line. Replace an entry in `models` with a GLB loader later.
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, type FC } from 'react'
import { CircleGeometry, CylinderGeometry, ExtrudeGeometry, InstancedMesh, Object3D, Path, Shape, type BufferGeometry, type Material } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { simStore } from '../sim/store.ts'
import { useReducedMotion } from '../ui/webgl'
import { PASS_LINE, type AssetId } from './assets'
import { F4_ROLLS, useF4Model } from './f4.ts'
import { mat, unitBox, unitCylinder } from './materials'
import { rolls } from './rollMarks.ts'

type V3 = [number, number, number]

export function Box({ p, s, m, r }: { p: V3; s: V3; m: Material; r?: V3 }) {
  return <mesh geometry={unitBox} material={m} position={p} scale={s} rotation={r} />
}

/** Cylinder of radius `radius` and length `length`, lying along the given axis. */
export function Cyl({ p, radius, length, m, axis = 'y' }: { p: V3; radius: number; length: number; m: Material; axis?: 'x' | 'y' | 'z' }) {
  const rotation: V3 = axis === 'x' ? [0, 0, Math.PI / 2] : axis === 'z' ? [Math.PI / 2, 0, 0] : [0, 0, 0]
  return <mesh geometry={unitCylinder} material={m} position={p} rotation={rotation} scale={[radius, length, radius]} />
}

export function Repeated({ positions, scale, material, geometry = unitBox, rotation = [0, 0, 0] }: {
  positions: V3[]
  scale: V3
  material: Material
  geometry?: typeof unitBox | typeof unitCylinder
  rotation?: V3
}) {
  const ref = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    const dummy = new Object3D()
    positions.forEach((position, i) => {
      dummy.position.set(...position)
      dummy.rotation.set(...rotation)
      dummy.scale.set(...scale)
      dummy.updateMatrix()
      ref.current!.setMatrixAt(i, dummy.matrix)
    })
    ref.current!.instanceMatrix.needsUpdate = true
    ref.current!.computeBoundingSphere()
  })
  return <instancedMesh ref={ref} args={[geometry, material, positions.length]} />
}

/** Stand side housing: a tall plate with a window for the roll chocks. */
function housingGeometry() {
  const outline = new Shape()
  outline.moveTo(-0.72, 0)
  outline.lineTo(0.72, 0)
  outline.lineTo(0.72, 3.25)
  outline.lineTo(0.5, 3.6)
  outline.lineTo(-0.5, 3.6)
  outline.lineTo(-0.72, 3.25)
  outline.closePath()
  const opening = new Path()
  opening.moveTo(-0.4, 0.35)
  opening.lineTo(-0.4, 3.1)
  opening.lineTo(0.4, 3.1)
  opening.lineTo(0.4, 0.35)
  opening.closePath()
  outline.holes.push(opening)
  return new ExtrudeGeometry(outline, { depth: 0.34, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelOffset: -0.04, bevelSegments: 2 })
}
const housing = housingGeometry()

/** Roll bearing block: a chamfered steel plate with four bolts on washers, as one geometry. */
function chockGeometry(radius: number) {
  const w = 0.39
  const h = radius * 0.75
  const c = Math.min(w, h) * 0.3
  const outline = new Shape()
  outline.moveTo(-w + c, -h)
  for (const [px, py] of [[w - c, -h], [w, -h + c], [w, h - c], [w - c, h], [-w + c, h], [-w, h - c], [-w, -h + c]]) outline.lineTo(px, py)
  outline.closePath()
  const plate = new ExtrudeGeometry(outline, { depth: 0.25, bevelEnabled: true, bevelSize: 0.022, bevelThickness: 0.022, bevelOffset: -0.022, bevelSegments: 2 })
  const size = Math.min(1, h / 0.3)
  const bolts = [-1, 1].flatMap((sx) =>
    [-1, 1].flatMap((sy) => {
      const at = (g: BufferGeometry, z: number) => g.rotateX(Math.PI / 2).translate(sx * (w - 0.096), sy * (h - 0.092 * size), z).toNonIndexed()
      return [
        at(new CylinderGeometry(0.05 * size, 0.05 * size, 0.02, 20), 0.28),
        at(new CylinderGeometry(0.029 * size, 0.034 * size, 0.05, 6), 0.31),
      ]
    }),
  )
  return mergeGeometries([plate, ...bolts])
}
const chocks = rolls.map(([, radius]) => chockGeometry(radius))

/** End cap of unit radius and depth along +z: side, chamfer and machined face. */
function capGeometry() {
  return mergeGeometries([
    new CylinderGeometry(1, 1, 0.7, 64, 1, true).translate(0, 0.35, 0).rotateX(Math.PI / 2),
    new CylinderGeometry(0.87, 1, 0.3, 64, 1, true).translate(0, 0.85, 0).rotateX(Math.PI / 2),
    new CircleGeometry(0.87, 64).translate(0, 0, 1),
  ])
}
const cap = capGeometry()

const anchors: V3[] = [-0.57, 0.57].flatMap((x) => [0.55, 1.95, 3.2].map((y) => [x, y, 1.52] as V3))

function Stand({ x = 0, name }: { x?: number; name?: string }) {
  return (
    <group position={[x, 0, 0]} name={name}>
      <Box p={[0, 0.09, 0]} s={[1.7, 0.18, 3.5]} m={mat.dark} />
      {[-1.45, 1.11].map((z) => (
        <mesh key={z} geometry={housing} material={mat.olive} position={[0, 0.16, z]} />
      ))}
      <Box p={[0, 3.55, 0]} s={[0.75, 0.34, 2.6]} m={mat.oliveDark} />
      <Cyl p={[0, 3.98, 0.65]} radius={0.2} length={0.55} m={mat.steelDull} />
      <Cyl p={[0, 3.98, -0.65]} radius={0.2} length={0.55} m={mat.steelDull} />
      {rolls.map(([y, radius], i) => (
        <group key={y}>
          <Cyl p={[0, y, 0]} radius={radius} length={2.2} m={mat.steel} axis="z" />
          {/* chock and end cap, seen through the front window */}
          <mesh geometry={chocks[i]} material={mat.chock} position={[0, y, 1.255]} />
          <mesh geometry={cap} material={mat.cap} position={[0, y, 1.5]} scale={[radius * 0.52, radius * 0.52, 0.12]} />
        </group>
      ))}
      {/* drive side: spindles, gear housing and motor */}
      {[rolls[1][0], rolls[2][0]].map((y) => (
        <Cyl key={y} p={[0, y, -2.05]} radius={0.11} length={1.2} m={mat.steelDull} axis="z" />
      ))}
      <Box p={[0, 0.95, -2.85]} s={[0.95, 1.55, 0.6]} m={mat.oliveDark} />
      <Cyl p={[0, 1.05, -3.45]} radius={0.5} length={0.65} m={mat.dark} axis="z" />
      {/* anchor bolts on the housing and the painted trim above the window */}
      <Repeated positions={anchors} scale={[0.045, 0.07, 0.045]} rotation={[Math.PI / 2, 0, 0]} material={mat.steelDull} geometry={unitCylinder} />
      <Box p={[0, 3.36, 1.515]} s={[1.46, 0.085, 0.05]} m={mat.yellow} />
    </group>
  )
}

function Furnace() {
  const ribs: V3[] = Array.from({ length: 9 }, (_, i) => [-3.6 + i * 0.9, 1.6, 2.04])
  return (
    <group>
      <Box p={[0, 0.2, 0]} s={[7.7, 0.4, 4.3]} m={mat.dark} />
      <Box p={[0, 1.75, -0.05]} s={[7.4, 2.7, 4]} m={mat.cladding} />
      <Box p={[0, 3.18, -0.05]} s={[7.6, 0.18, 4.15]} m={mat.dark} />
      <Repeated positions={ribs} scale={[0.12, 2.9, 0.14]} material={mat.dark} />
      {/* side viewing slot */}
      <Box p={[0.1, 1.6, 2.08]} s={[5.6, 0.95, 0.12]} m={mat.black} />
      {[-1.98, -0.94, 0.1, 1.14, 2.18].map((x) => (
        <group key={x}>
          <Box p={[x, 1.55, 2.15]} s={[0.9, 0.62, 0.04]} m={mat.glow} />
          <Box p={[x, 1.3, 2.18]} s={[0.74, 0.1, 0.02]} m={mat.ember} />
        </group>
      ))}
      <Box p={[0.1, 0.95, 2.3]} s={[5.9, 0.08, 0.45]} m={mat.steelDull} />
      <Repeated positions={[-2.7, -1.3, 0.1, 1.5, 2.9].map((x) => [x, 0.68, 2.3] as V3)} scale={[0.14, 0.5, 0.35]} material={mat.dark} />
      <Box p={[0, 2.75, 2.05]} s={[7.4, 0.12, 0.1]} m={mat.steelDull} />
      <Box p={[0, 3.0, 2.06]} s={[7.4, 0.05, 0.05]} m={mat.yellow} />
      <Box p={[0.1, 2.14, 2.2]} s={[5.8, 0.14, 0.16]} m={mat.steelDull} />
      {/* discharge door */}
      <Box p={[3.72, 1.45, 0]} s={[0.08, 1.05, 2.3]} m={mat.black} />
      <Box p={[3.77, 1.38, 0]} s={[0.04, 0.6, 1.9]} m={mat.glow} />
      <Box p={[3.75, 2.35, 0]} s={[0.25, 0.55, 2.5]} m={mat.oliveDark} />
      {[-2.4, 0, 2.4].map((x) => (
        <group key={x}>
          <Box p={[x, 3.45, -0.7]} s={[1.1, 0.4, 1.5]} m={mat.dark} />
          <Cyl p={[x, 3.95, -0.9]} radius={0.3} length={0.8} m={mat.steelDull} />
        </group>
      ))}
    </group>
  )
}

function Descaler() {
  return (
    <group>
      {[-1.1, 1.1].flatMap((x) =>
        [-1.35, 1.35].map((z) => <Box key={`${x}${z}`} p={[x, 1.1, z]} s={[0.22, 2.2, 0.22]} m={mat.oliveDark} />),
      )}
      <Box p={[0, 2.3, 0]} s={[2.5, 0.4, 3]} m={mat.olive} />
      <Box p={[0, 1.6, -1.35]} s={[2.2, 1, 0.12]} m={mat.oliveDark} />
      {[-0.65, 0.65].map((x) => (
        <group key={x}>
          <Cyl p={[x, 1.85, 0]} radius={0.1} length={2.5} m={mat.steel} axis="z" />
          <Repeated
            positions={[-0.6, -0.2, 0.2, 0.6].map((z) => [x, 1.7, z] as V3)}
            scale={[0.04, 0.14, 0.04]}
            material={mat.steelDull}
            geometry={unitCylinder}
          />
          <Cyl p={[x, PASS_LINE + 0.34, 0]} radius={0.17} length={1.9} m={mat.steelDull} axis="z" />
        </group>
      ))}
      <Cyl p={[0, 2.75, 0.6]} radius={0.14} length={2.4} m={mat.steelDull} axis="x" />
    </group>
  )
}

function Rougher() {
  return (
    <group>
      <group scale={[1.15, 1.15, 1.08]} position={[0.35, -0.15, 0]}>
        <Stand />
      </group>
      {/* vertical edger ahead of the stand */}
      {[-1.05, 1.05].map((z) => (
        <group key={z}>
          <Cyl p={[-1.3, PASS_LINE, z]} radius={0.3} length={0.6} m={mat.steel} />
          <Box p={[-1.3, 1.85, z]} s={[0.6, 0.5, 0.6]} m={mat.olive} />
          <Box p={[-1.3, 0.45, z * 1.25]} s={[0.55, 0.9, 0.5]} m={mat.oliveDark} />
        </group>
      ))}
      <Box p={[-1.3, 2.2, 0]} s={[0.4, 0.22, 2.7]} m={mat.oliveDark} />
    </group>
  )
}

/** Finishing stand F4: the textured model once loaded, turning with the line. */
function F4({ x }: { x: number }) {
  const model = useF4Model()
  const animate = !useReducedMotion()
  const gl = useThree((state) => state.gl)
  const invalidate = useThree((state) => state.invalidate)
  // each canvas draws its own copy; geometry and textures are shared
  const copy = useMemo(() => model?.clone(true), [model])
  const turning = useMemo(() => (copy ? F4_ROLLS.map((roll) => ({ node: copy.getObjectByName(roll.node)!, speed: roll.speed })) : []), [copy])
  const turned = useRef(0)
  useEffect(() => {
    if (!copy) return
    gl.shadowMap.needsUpdate = true
    invalidate()
    if (import.meta.env.DEV) (window as unknown as { __f4?: () => number[] }).__f4 = () => turning.map((t) => t.node.rotation.z)
  }, [copy, turning, gl, invalidate])
  useFrame((_, delta) => {
    const { paused, current } = simStore.getState()
    if (!animate || paused || !current.lineRunning) return
    turned.current += Math.min(delta, 0.05)
    for (const { node, speed } of turning) node.rotation.z = turned.current * speed
  })
  return (
    <group position={[x, 0, 0]} name="stand-HSM-FM-F4">
      {copy ? <primitive object={copy} dispose={null} /> : <Stand />}
    </group>
  )
}

function Finishing() {
  return (
    <group>
      {[-4, -2, 0, 2, 4].map((x, i) => (i === 3 ? <F4 key={x} x={x} /> : <Stand key={x} x={x} name={`stand-HSM-FM-F${i + 1}`} />))}
      {/* loopers between stands */}
      {[-3, -1, 1, 3].map((x) => (
        <Cyl key={x} p={[x, PASS_LINE - 0.2, 0]} radius={0.12} length={1.9} m={mat.yellow} axis="z" />
      ))}
    </group>
  )
}

function CoolingTable() {
  const banks = [-4.2, -2.52, -0.84, 0.84, 2.52, 4.2]
  return (
    <group>
      {banks.map((x) => (
        <group key={x}>
          {[-1.35, 1.35].map((z) => (
            <Box key={z} p={[x, 1.25, z]} s={[0.14, 2.5, 0.14]} m={mat.dark} />
          ))}
          <Cyl p={[x, 2.45, 0]} radius={0.16} length={2.9} m={mat.steelDull} axis="z" />
          <Repeated
            positions={[-0.6, -0.3, 0, 0.3, 0.6].map((z) => [x, 2.22, z] as V3)}
            scale={[0.035, 0.22, 0.035]}
            material={mat.steel}
            geometry={unitCylinder}
          />
        </group>
      ))}
      <Cyl p={[0, 2.7, -1.35]} radius={0.2} length={9.4} m={mat.oliveDark} axis="x" />
    </group>
  )
}

function Downcoiler() {
  return (
    <group>
      <Box p={[0.2, 0.12, 0]} s={[3.8, 0.24, 3.6]} m={mat.dark} />
      <Box p={[0.3, 1.15, -1.45]} s={[2.6, 2.1, 0.75]} m={mat.olive} />
      <Box p={[1.75, 1.2, -0.2]} s={[0.4, 2, 2]} m={mat.oliveDark} />
      {/* coil on its mandrel */}
      <Cyl p={[0, 1, 0]} radius={0.88} length={1.7} m={mat.coil} axis="z" />
      {[0.7, 0.55, 0.4].map((r, i) => (
        <mesh key={r} position={[0, 1, 0.856 + i * 0.002]} material={mat.black}>
          <ringGeometry args={[r - 0.025, r, 40]} />
        </mesh>
      ))}
      <Cyl p={[0, 1, 0.9]} radius={0.3} length={0.14} m={mat.black} axis="z" />
      <Cyl p={[0, 1, 1.05]} radius={0.17} length={0.35} m={mat.steel} axis="z" />
      <Box p={[0, 2.25, -0.55]} s={[1.5, 0.22, 1.3]} m={mat.oliveDark} />
      <Box p={[0.2, 0.75, 1.75]} s={[3.6, 0.07, 0.07]} m={mat.yellow} />
      <Repeated positions={[-1.5, -0.35, 0.8, 1.95].map((x) => [x, 0.45, 1.75] as V3)} scale={[0.07, 0.62, 0.07]} material={mat.yellow} />
    </group>
  )
}

export const models: Record<AssetId, FC> = {
  'HSM-FUR-01': Furnace,
  'HSM-DSC-01': Descaler,
  'HSM-RGH-01': Rougher,
  'HSM-FM-01': Finishing,
  'HSM-COL-01': CoolingTable,
  'HSM-COIL-01': Downcoiler,
}
