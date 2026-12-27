// The outside: land, sheds, plant, trees, sky, moving air and the entrance doors. Built once.
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { MathUtils, Vector3, type PerspectiveCamera } from 'three'
import { QUALITY, type Quality } from '../plant/quality.ts'
import { drive } from '../plant/stage.ts'
import { simStore } from '../sim/store.ts'
import { OUTSIDE } from '../plant/rounds.ts'
import { useCrew } from '../plant/useCrew.ts'
import { buildMotion, buildPlumes, buildSky } from './air.ts'
import { buildBirds } from './birds.ts'
import { buildClouds, buildWisps } from './clouds.ts'
import { buildTraffic } from './traffic.ts'
import { buildBuildings } from './buildings.ts'
import { buildGround, shadeMap } from './ground.ts'
import type { SceneProps } from './props.ts'
import { world } from './shared.ts'
import { ENTRANCE } from './site.ts'
import { buildSkin } from './skin.ts'
import { ground } from './surfaces.ts'
import { buildTrees } from './trees.ts'
import { useCompiled } from './useCompiled.ts'
import { buildWorks } from './works.ts'

let made: ReturnType<typeof make> | undefined
function make() {
  const land = buildGround()
  ground.shade.value = shadeMap()
  return { land, buildings: buildBuildings(), works: buildWorks(), trees: buildTrees(), sky: buildSky(), motion: buildMotion(), birds: buildBirds(), clouds: buildClouds(), wisps: buildWisps(), traffic: buildTraffic(world.skyLight) }
}
export const site = () => (made ??= make())
let shell: ReturnType<typeof buildSkin> | undefined
const skin = () => (shell ??= buildSkin())

/** The outer skin of the mill hall with its doors. It comes with whichever side is loaded first:
 * it is what shades the inside from the sun. */
export function Skin({ quality }: { quality: Quality }) {
  const s = useMemo(skin, [])
  const ready = useCompiled(true, QUALITY[quality].post)
  useLayoutEffect(() => void (world.stale.near = world.stale.far = true), [ready])
  useLayoutEffect(() => {
    // the doors slide
    s.root.getObjectByName('entrance-doors')!.userData.free = true
    world.stale.near = world.stale.far = true
    return world.sight.add(s.root, false)
  }, [s])
  useFrame(() => {
    if (s.open(MathUtils.smoothstep(world.doors, 0, 1))) world.stale.near = true
    // roof and front wall come off for the full-line view
    s.roof.visible = s.front.visible = !world.cut
  })
  return (
    <group visible={ready}>
      <primitive object={s.root} dispose={null} />
    </group>
  )
}

export function Site({ quality, animate, onSiteReady }: { quality: Quality; animate: boolean; onSiteReady: () => void }) {
  const s = useMemo(site, [])
  const invalidate = useThree((state) => state.invalidate)
  const plumes = useMemo(() => buildPlumes(QUALITY[quality].particles), [quality])
  useEffect(() => () => (plumes.mesh.geometry.dispose(), plumes.material.dispose()), [plumes])
  const frames = useRef(0)
  const ready = useCompiled(true, QUALITY[quality].post)
  useLayoutEffect(() => void (world.stale.near = world.stale.far = true), [ready])

  useLayoutEffect(() => {
    const { sight } = world
    // the air and the fans never stop
    const drop = [s.land.land, s.land.roads, s.land.marks, s.buildings, s.works].map((root) => sight.add(root, false))
    s.trees.root.userData.still = true
    drop.push(sight.group(s.trees.root, false), sight.group(s.motion.root, false), sight.group(s.sky.mesh, false), sight.group(s.birds.mesh, false), sight.group(s.clouds.mesh, false), sight.group(s.wisps.mesh, false), sight.group(s.traffic.root, false))
    s.trees.leaves.envMap = s.traffic.paint.envMap = world.skyLight
    world.stale.near = world.stale.far = true
    invalidate()
    return () => drop.forEach((f) => f())
  }, [s, invalidate])
  useLayoutEffect(() => world.sight.group(plumes.mesh, false), [plumes])
  const crew = useCrew(OUTSIDE, true, () => world.skyLight)
  useLayoutEffect(() => (crew ? world.sight.group(crew.root, false) : undefined), [crew])
  const peopled = useCompiled(!!crew, QUALITY[quality].post)

  useFrame(({ camera }, delta) => {
    if (animate && !simStore.getState().paused) world.time += Math.min(delta, 0.05)
    const t = world.time
    // the weather and everything alive or on the move has its own time, which nothing holds up
    if (animate) world.air += Math.min(delta, 0.05)
    const air = world.air
    ground.time.value = air
    s.sky.material.uniforms.drift.value = air
    s.birds.material.uniforms.time.value = air
    s.clouds.material.uniforms.time.value = air
    s.wisps.material.uniforms.time.value = air
    const down = drive.journey
    s.wisps.material.uniforms.veil.value = MathUtils.smoothstep(down, 0.02, 0.09) * (1 - MathUtils.smoothstep(down, 0.17, 0.235))
    plumes.material.uniforms.time.value = 40 + air
    if (world.inside < 1 || world.cut) s.traffic.update(air)
    if (world.inside < 1 || world.cut) s.motion.update(t)
    if (world.inside < 1) crew?.update(t, camera, QUALITY[quality].reach)
    s.trees.detail(camera.position, 780 * QUALITY[quality].reach)
    if (ready && frames.current < 4) {
      if (++frames.current === 4) onSiteReady()
      else invalidate()
    }
  })

  return (
    <group visible={ready}>
      <primitive object={s.sky.mesh} dispose={null} />
      <primitive object={s.land.land} dispose={null} />
      <primitive object={s.land.roads} dispose={null} />
      <primitive object={s.land.marks} dispose={null} />
      <primitive object={s.buildings} dispose={null} />
      <primitive object={s.works} dispose={null} />
      <primitive object={s.trees.root} dispose={null} />
      <primitive object={s.motion.root} dispose={null} />
      <primitive object={s.traffic.root} dispose={null} />
      <primitive object={s.clouds.mesh} dispose={null} />
      <primitive object={s.wisps.mesh} dispose={null} />
      <primitive object={s.birds.mesh} dispose={null} />
      <primitive object={plumes.mesh} dispose={null} />
      {crew && <group visible={peopled}><primitive object={crew.root} dispose={null} /></group>}
    </group>
  )
}

/** Keeps the HTML label over the mill and turns the site plan's view marker. */
export function Anchors({ campus, label }: { campus: SceneProps['campus']; label: { current: HTMLElement | null } | null }) {
  const point = useMemo(() => new Vector3(), [])
  const get = useThree((state) => state.get)
  useEffect(() => {
    if (!import.meta.env.DEV) return
    const target = window as unknown as { __campus?: object }
    target.__campus = { camera: () => [...get().camera.position.toArray(), (get().camera as PerspectiveCamera).fov] }
    return () => void delete target.__campus
  }, [get])
  useFrame(({ camera, size }) => {
    const element = (campus?.label ?? label)?.current
    if (element) {
      camera.updateMatrixWorld()
      // over the roof beside the way in; on a phone nearer the door, clear of the title
      if (campus) point.set(40, 36, 6)
      else if (size.width < size.height) point.set(ENTRANCE.x + 11, 15, ENTRANCE.z)
      else point.set(ENTRANCE.x - 34, 30, ENTRANCE.z)
      point.project(camera)
      element.style.transform = `translate(${(((point.x + 1) / 2) * size.width).toFixed(1)}px, ${(((1 - point.y) / 2) * size.height).toFixed(1)}px)`
    }
    const azimuth = Math.atan2(camera.position.x - 38, camera.position.z)
    campus?.heading.current?.setAttribute('transform', `rotate(${(-MathUtils.radToDeg(azimuth)).toFixed(1)} 38 0)`)
  })
  return null
}
