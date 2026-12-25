// The cut-away mill hall: walls, windows, steelwork, crane, walkways and railings.
// Repeated parts are instanced and materials shared. Walls face inwards only, so they never
// block the view from outside.
import { useEffect, useMemo } from 'react'
import { MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry } from 'three'
import { corrugated, glazing, random } from '../campus/textures.ts'
import { assets, stands } from './assets.ts'
import { Box, Cyl, Repeated } from './Equipment'
import { F4_X, useF4Model } from './f4.ts'
import { HALL } from './hall.ts'
import { mat, unitCylinder } from './materials'
import { grating, wetConcrete } from './surfaces.ts'

type V3 = [number, number, number]
const range = (from: number, to: number, step: number) =>
  Array.from({ length: Math.floor((to - from) / step + 0.001) + 1 }, (_, i) => from + i * step)

const L = HALL.halfLength
const COLUMN_X = range(-L + 0.2, L - 0.2, (2 * L - 0.4) / 8)

function useHallMaterials() {
  const materials = useMemo(() => {
    const std = (p: ConstructorParameters<typeof MeshStandardMaterial>[0]) => new MeshStandardMaterial({ fog: false, ...p })
    const sheet = corrugated('#59616c', 31)
    sheet.repeat.set(16, 3)
    const panes = glazing()
    panes.repeat.set(3, 1)
    const floor = wetConcrete()
    return {
      wall: std({ map: sheet, roughness: 0.72, metalness: 0.4 }),
      // the dusk sky seen through industrial glazing
      window: std({ map: panes, emissiveMap: panes, color: '#20242c', emissive: '#4f79c4', emissiveIntensity: 0.95, roughness: 0.25 }),
      floor: std({ map: floor.map, roughnessMap: floor.roughness, roughness: 1, metalness: 0.18 }),
      column: std({ color: '#3b424c', roughness: 0.55, metalness: 0.65 }),
      grate: std({ map: grating(), roughness: 0.6, metalness: 0.7 }),
      crane: std({ color: '#e0a21c', roughness: 0.45, metalness: 0.4 }),
      paint: std({ color: '#b98a16', roughness: 0.8 }),
    }
  }, [])
  useEffect(
    () => () =>
      Object.values(materials).forEach((m) => {
        m.map?.dispose()
        m.dispose()
      }),
    [materials],
  )
  return materials
}

/** Posts and two rails along x. */
function Railing({ from, to, y, z, height = 0.95 }: { from: number; to: number; y: number; z: number; height?: number }) {
  const posts = useMemo(() => range(from, to, 1.3).map((x) => [x, y + height / 2, z] as V3), [from, to, y, z, height])
  const middle = (from + to) / 2
  return (
    <>
      <Repeated positions={posts} scale={[0.07, height, 0.07]} material={mat.yellow} />
      <Box p={[middle, y + height, z]} s={[to - from, 0.07, 0.07]} m={mat.yellow} />
      <Box p={[middle, y + height * 0.55, z]} s={[to - from, 0.045, 0.045]} m={mat.yellow} />
    </>
  )
}

/** Yellow guard rails round the top of every mill stand. */
function StandPlatforms() {
  const model = !!useF4Model()
  const { posts, long, short } = useMemo(() => {
    const rougher = assets.find((a) => a.id === 'HSM-RGH-01')!
    // the F4 model brings its own platform
    const tops = [{ x: rougher.x + 0.35, y: 4.13 }, ...stands.filter((s) => !model || s.x !== F4_X).map((s) => ({ x: s.x, y: 3.9 }))]
    return {
      posts: tops.flatMap(({ x, y }) => [-0.78, 0.78].flatMap((dx) => [-1.45, 1.45].map((z) => [x + dx, y + 0.28, z] as V3))),
      long: tops.flatMap(({ x, y }) => [-1.45, 1.45].map((z) => [x, y + 0.56, z] as V3)),
      short: tops.flatMap(({ x, y }) => [-0.78, 0.78].map((dx) => [x + dx, y + 0.56, 0] as V3)),
    }
  }, [model])
  return (
    <group key={String(model)}>
      <Repeated positions={posts} scale={[0.055, 0.56, 0.055]} material={mat.yellow} />
      <Repeated positions={long} scale={[1.62, 0.05, 0.05]} material={mat.yellow} />
      <Repeated positions={short} scale={[0.05, 0.05, 2.9]} material={mat.yellow} />
    </group>
  )
}

export function HallShell() {
  const m = useHallMaterials()
  const planes = useMemo(
    () => ({
      back: new PlaneGeometry(2 * L, HALL.height),
      end: new PlaneGeometry(HALL.front - HALL.back, HALL.height),
      window: new PlaneGeometry(2 * L - 2, 1.7),
    }),
    [],
  )
  const lampGlass = useMemo(() => new MeshBasicMaterial({ color: '#ffd9a0', toneMapped: false, fog: false }), [])
  const steel = useMemo(() => {
    const columns = COLUMN_X.flatMap((x) => [-0.2, 0.2].map((dz) => [x, HALL.height / 2, HALL.back + 0.35 + dz] as V3))
    const webs = COLUMN_X.map((x) => [x, HALL.height / 2, HALL.back + 0.35] as V3)
    const bay = COLUMN_X[1] - COLUMN_X[0]
    const tilt = Math.atan2(3.1, bay)
    const braced = COLUMN_X.slice(0, -1).filter((_, i) => i % 2 === 0).map((x) => x + bay / 2)
    const braces = (sign: number) => braced.map((x) => [x, 3.9, HALL.back + 0.25] as V3).map((p) => ({ p, r: sign * tilt }))
    // Roof trusses reach only over the back half, leaving the line open to view.
    const trussEnd = -2.4
    const depth = trussEnd - HALL.back
    const mid = HALL.back + depth / 2
    const chords = COLUMN_X.flatMap((x) => [HALL.height, HALL.height - 1].map((y) => [x, y, mid] as V3))
    const struts = COLUMN_X.flatMap((x) => range(HALL.back + 1.1, trussEnd, 1.4).map((z) => [x, HALL.height - 0.5, z] as V3))
    return { columns, webs, braces: [braces(1), braces(-1)], braceLength: Math.hypot(bay, 3.1), depth, chords, struts }
  }, [])
  const cabinets = useMemo(() => {
    const next = random(9)
    return range(-23, 17, 2.6).filter(() => next() > 0.3).map((x) => [x, 0.75, HALL.back + 1] as V3)
  }, [])
  const lamps = useMemo(() => COLUMN_X.map((x) => [x, HALL.height - 1.35, -3.2] as V3), [])

  return (
    <group name="hall">
      <Box p={[0, -0.25, (HALL.back + HALL.front) / 2]} s={[2 * L + 0.6, 0.5, HALL.front - HALL.back]} m={m.floor} />
      {[-3.6, 4.1].map((z) => (
        <Box key={z} p={[0, 0.006, z]} s={[2 * L - 3, 0.01, 0.12]} m={m.paint} />
      ))}

      <mesh geometry={planes.back} material={m.wall} position={[0, HALL.height / 2, HALL.back]} />
      {[-1, 1].map((side) => (
        <mesh key={side} geometry={planes.end} material={m.wall} position={[side * L, HALL.height / 2, (HALL.back + HALL.front) / 2]} rotation={[0, (-side * Math.PI) / 2, 0]} />
      ))}
      {[5.7, 8.2].map((y) => (
        <mesh key={y} geometry={planes.window} material={m.window} position={[0, y, HALL.back + 0.04]} />
      ))}

      <Repeated positions={steel.columns} scale={[0.46, HALL.height, 0.08]} material={m.column} />
      <Repeated positions={steel.webs} scale={[0.1, HALL.height, 0.34]} material={m.column} />
      {steel.braces.map((set, i) => (
        <Repeated key={i} positions={set.map((b) => b.p)} rotation={[0, 0, set[0].r]} scale={[steel.braceLength, 0.11, 0.08]} material={m.column} />
      ))}
      <Repeated positions={steel.chords} scale={[0.14, 0.14, steel.depth]} material={m.column} />
      <Repeated positions={steel.struts} rotation={[0.62, 0, 0]} scale={[0.08, 1.2, 0.08]} material={m.column} />
      <Box p={[0, HALL.height - 0.05, HALL.back + 0.4]} s={[2 * L, 0.3, 0.3]} m={m.column} />

      {/* overhead crane: runway beam, box girder, trolley, operator cab and hook */}
      <Box p={[0, 7.1, HALL.back + 0.75]} s={[2 * L - 1, 0.28, 0.35]} m={m.crane} />
      <group position={[0, 0, -5.4]}>
        <Box p={[13, 7.55, 0]} s={[25, 0.62, 0.55]} m={m.crane} />
        <Box p={[13, 8.05, 0]} s={[25, 0.08, 0.7]} m={m.crane} />
        {[0.7, 25.3].map((x) => (
          <Box key={x} p={[x, 7.3, -1.4]} s={[0.55, 0.4, 3]} m={m.crane} />
        ))}
        <Box p={[15, 7.1, 0.1]} s={[1.5, 0.4, 1]} m={m.column} />
        <Box p={[9.6, 6.6, 0.1]} s={[1.3, 1.1, 0.9]} m={m.crane} />
        <Box p={[9.6, 6.7, 0.57]} s={[1, 0.45, 0.04]} m={m.window} />
        {[-0.22, 0.22].map((dx) => (
          <Box key={dx} p={[15 + dx, 6, 0.1]} s={[0.035, 1.9, 0.035]} m={mat.dark} />
        ))}
        <Box p={[15, 4.9, 0.1]} s={[0.7, 0.45, 0.4]} m={m.crane} />
        <mesh position={[15, 4.45, 0.1]} material={mat.dark}>
          <torusGeometry args={[0.24, 0.07, 8, 16, 4.4]} />
        </mesh>
      </group>

      {/* rear walkway with its railing, supports and a stair at the furnace end */}
      <Box p={[0, 2.55, HALL.back + 1.15]} s={[2 * L - 6, 0.1, 1.2]} m={m.grate} />
      <Repeated positions={range(-L + 4, L - 4, 5).map((x) => [x, 1.25, HALL.back + 1.6] as V3)} scale={[0.14, 2.5, 0.14]} material={m.column} />
      <Railing from={-L + 3} to={L - 3} y={2.6} z={HALL.back + 1.72} />
      <group position={[-24.6, 0, HALL.back + 2.45]}>
        <Repeated positions={range(0, 9, 1).map((i) => [i * 0.34 - 1.6, 0.14 + i * 0.27, 0] as V3)} scale={[0.36, 0.07, 1]} material={m.grate} />
        <Box p={[-0.1, 1.85, 0.52]} s={[3.9, 0.07, 0.07]} r={[0, 0, 0.67]} m={mat.yellow} />
      </group>

      {/* services along the back wall */}
      {[1.35, 1.75].map((y, i) => (
        <Cyl key={y} p={[0, y, HALL.back + 0.75]} radius={0.13 - i * 0.04} length={2 * L - 2} m={mat.steelDull} axis="x" />
      ))}
      <Repeated positions={cabinets} scale={[1.4, 1.5, 0.7]} material={m.column} />
      <Repeated positions={cabinets.map((p) => [p[0] + 0.3, 1.2, p[2] + 0.37] as V3)} scale={[0.16, 0.16, 0.03]} material={mat.lamp} />

      {/* finished coils waiting at the delivery end */}
      <Repeated positions={[[24.6, 0.9, -3.4], [26.6, 0.9, -3.4], [25.6, 0.9, -5.4]]} scale={[0.9, 1.5, 0.9]} rotation={[Math.PI / 2, 0, 0]} material={mat.coil} geometry={unitCylinder} />

      {/* high-bay lamps */}
      <Repeated positions={lamps} scale={[0.42, 0.3, 0.42]} material={m.column} geometry={unitCylinder} />
      <Repeated positions={lamps.map((p) => [p[0], p[1] - 0.18, p[2]] as V3)} scale={[0.32, 0.05, 0.32]} material={lampGlass} geometry={unitCylinder} />

      <Railing from={-23.5} to={22.5} y={0} z={4.6} height={0.8} />
      <StandPlatforms />
    </group>
  )
}
