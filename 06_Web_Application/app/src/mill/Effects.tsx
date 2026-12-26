import { sprayLevel } from './descaling'
import { coolingLevel, coolingProgress, headers, table } from './cooling.ts'
// Heat glow and steam. On hold, heat dims and steam clears. Both stop
// moving when paused or under reduced motion.
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { AdditiveBlending, BufferAttribute, BufferGeometry, Float32BufferAttribute, MeshBasicMaterial, PlaneGeometry, PointsMaterial, SpriteMaterial } from 'three'
import { random } from '../campus/textures.ts'
import { simStore } from '../sim/store.ts'
import { PASS_LINE } from './assets.ts'
import { glowBand, softDot } from './surfaces.ts'

export function HeatGlow() {
  const { band, dot, sheet, halo, core } = useMemo(() => {
    const band = glowBand()
    const dot = softDot()
    const additive = { blending: AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false }
    // the halo along the strip fades across the cooling banks, or it would hide the cooled colour,
    // and reaches zero over its last 1.5 m so it has no hard end inside the downcoiler's pinch frame
    const sheet = new PlaneGeometry(1, 1, 124)
    const at = sheet.attributes.position
    const shade = new Float32BufferAttribute(new Float32Array(at.count * 3), 3)
    for (let i = 0; i < at.count; i++) {
      const end = Math.min(1, ((0.5 - at.getX(i)) * 31) / 1.5)
      shade.array.fill(end * (1 - 0.85 * coolingProgress(3.2 + 31 * at.getX(i))), i * 3, i * 3 + 3)
    }
    sheet.setAttribute('color', shade)
    return {
      band,
      dot,
      sheet,
      halo: new MeshBasicMaterial({ map: band, color: '#ff6a12', opacity: 0.55, vertexColors: true, ...additive }),
      core: new SpriteMaterial({ map: dot, color: '#ff8c2a', opacity: 0.75, ...additive }),
    }
  }, [])
  useEffect(
    () => () => {
      for (const item of [band, dot, sheet, halo, core]) item.dispose()
    },
    [band, dot, sheet, halo, core],
  )
  useFrame(() => {
    const level = simStore.getState().current.lineRunning ? 1 : 0.3
    halo.opacity = 0.55 * level
    core.opacity = 0.75 * (0.5 + level / 2)
  })
  return (
    <group>
      {/* along the strip: one band seen from above, one from the side */}
      <mesh geometry={sheet} material={halo} position={[3.2, PASS_LINE + 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[31, 3, 1]} />
      <mesh geometry={sheet} material={halo} position={[3.2, PASS_LINE, 0.77]} scale={[31, 0.85, 1]} />
      <sprite material={core} position={[-18.9, 1.55, 2.5]} scale={[6.1, 1.6, 1]} />
      <sprite material={core} position={[-15, 1.6, 0.4]} scale={[3.6, 2.8, 1]} />
    </group>
  )
}

const SOURCES = [{ x: -12.6, spread: .82, rise: 1.6, count: 14 }, ...headers.map(x => ({ x: table.x + x, spread: 0.32, rise: 1.55, count: 8 }))]

/** All steam is one draw call: points with their own opacity. */
export function Steam({ animate }: { animate: boolean }) {
  const { geometry, material, puffs, dot } = useMemo(() => {
    const next = random(77)
    const puffs = SOURCES.flatMap((s) =>
      Array.from({ length: s.count }, () => ({ x: s.x + (next() - 0.5) * s.spread, z: (next() - 0.5) * 1.8, rise: s.rise * (0.6 + next() * 0.6), phase: next() })),
    )
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(puffs.length * 3), 3))
    const colors = new Float32Array(puffs.length * 4)
    for (let i = 0; i < puffs.length; i++) colors.set([0.82, 0.8, 0.8, 0], i * 4)
    geometry.setAttribute('color', new BufferAttribute(colors, 4))
    const dot = softDot()
    const material = new PointsMaterial({ map: dot, size: 4.15, vertexColors: true, transparent: true, depthWrite: false, fog: false })
    return { geometry, material, puffs, dot }
  }, [])
  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
      dot.dispose()
    },
    [geometry, material, dot],
  )
  const time = useRef(0.4)
  useFrame((_, delta) => {
    const { paused, current } = simStore.getState()
    const cooling = coolingLevel(current), descaling = sprayLevel(current)
    material.visible = cooling > 0 || descaling > 0
    if (!material.visible) return
    if (animate && !paused) time.current += Math.min(delta, 0.05) * 0.28
    const position = geometry.attributes.position as BufferAttribute
    const color = geometry.attributes.color as BufferAttribute
    puffs.forEach((p, i) => {
      const t = (p.phase + time.current) % 1
      position.setXYZ(i, p.x + t * .69 + .14 * Math.sin(5*t+p.phase*16), PASS_LINE + 0.07 + t * p.rise * 1.68, p.z - t * 0.5)
      color.setW(i, 0.62 * (p.x < 0 ? descaling : cooling) * Math.min(1, t * 5) * (1 - t))
    })
    position.needsUpdate = color.needsUpdate = true
  })
  return <points geometry={geometry} material={material} frustumCulled={false} />
}
