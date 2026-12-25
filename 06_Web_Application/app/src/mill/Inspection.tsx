// F4 inspection: bearing hotspot, warning beacon, key light, the callout anchor and the
// background dimming. Presentation only; it reads the simulation and never changes it.
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import {
  AdditiveBlending, Mesh, MeshBasicMaterial, OrthographicCamera, PlaneGeometry, Scene, SpriteMaterial, Vector3,
  type Group, type Light, type PointLight,
} from 'three'
import { simStore } from '../sim/store.ts'
import { useSim } from '../sim/useSim.ts'
import type { EquipmentId } from './assets.ts'
import { BEARING } from './camera'
import { unitCylinder } from './materials'
import { softDot } from './surfaces.ts'

const F4 = 'HSM-FM-F4'
const TINT: Record<string, string> = { warning: '#ffa61f', critical: '#e34d57', '': '#42d4ff' }

type Props = {
  selected: EquipmentId | null
  bearing: boolean
  animate: boolean
  callout: RefObject<HTMLDivElement | null>
}

export function Inspection({ selected, bearing, animate, callout }: Props) {
  const alert = useSim((s) => s.current.alerts.find((a) => a.equipmentId === F4)?.kind ?? '')
  const focus = selected === F4
  const scene = useThree((state) => state.scene)
  const invalidate = useThree((state) => state.invalidate)
  const group = useRef<Group>(null)
  const light = useRef<PointLight>(null)
  const level = useRef(0)
  const time = useRef(0)
  const point = useMemo(() => new Vector3(), [])

  const { ring, halo, lamp, glow, dot, veil, veilScene, veilCamera } = useMemo(() => {
    const dot = softDot()
    const additive = { map: dot, blending: AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false }
    const veil = new MeshBasicMaterial({ color: '#04070c', transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false, fog: false })
    const veilScene = new Scene()
    veilScene.add(new Mesh(new PlaneGeometry(2, 2), veil))
    return {
      dot,
      ring: new MeshBasicMaterial({ toneMapped: false, fog: false }),
      halo: new SpriteMaterial({ ...additive, opacity: 0.2 }),
      lamp: new MeshBasicMaterial({ toneMapped: false, fog: false }),
      glow: new SpriteMaterial({ ...additive, opacity: 0.8 }),
      veil,
      veilScene,
      veilCamera: new OrthographicCamera(-1, 1, 1, -1, -1, 1),
    }
  }, [])
  useEffect(
    () => () => {
      for (const item of [dot, ring, halo, lamp, glow, veil]) item.dispose()
    },
    [dot, ring, halo, lamp, glow, veil],
  )

  useEffect(() => {
    for (const material of [ring, halo, lamp, glow]) material.color.set(TINT[alert])
    invalidate()
  }, [alert, ring, halo, lamp, glow, invalidate])

  // Layer 1 holds what stays bright: the F4 stand, its hotspot and every light.
  useEffect(() => {
    scene.getObjectByName(`stand-${F4}`)?.traverse((object) => object.layers.enable(1))
    group.current!.traverse((object) => object.layers.enable(1))
    scene.traverse((object) => (object as Light).isLight && object.layers.enable(1))
    invalidate()
  }, [scene, focus, invalidate])

  useFrame(({ camera, size }, delta) => {
    const target = focus ? (bearing ? 1 : 0.85) : 0
    if (level.current !== target) {
      level.current = animate ? level.current + (target - level.current) * Math.min(1, delta * 3.5) : target
      if (Math.abs(target - level.current) < 0.005) level.current = target
      invalidate()
    }
    if (animate && !simStore.getState().paused) time.current += Math.min(delta, 0.05)
    const beat = 0.5 + 0.5 * Math.sin(time.current * 3)
    halo.opacity = alert ? 0.14 + 0.2 * beat : 0.1
    glow.opacity = 0.55 + 0.4 * beat
    light.current!.intensity = 9 * level.current

    const element = callout.current
    if (!element) return
    camera.updateMatrixWorld()
    point.set(BEARING.x + 0.12, BEARING.y + 0.08, BEARING.z).project(camera)
    const x = ((point.x + 1) / 2) * size.width
    const y = ((1 - point.y) / 2) * size.height
    const visible = focus && !bearing && point.z < 1 && x > 0 && x < size.width && y > 70 && y < size.height
    element.style.visibility = visible ? 'visible' : 'hidden'
    element.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
    element.dataset.flip = String(x + 230 > size.width)
  })

  // Draw the hall, lay a veil over it, then draw F4 again at the same depth so it stays bright.
  useFrame(({ gl, scene, camera }) => {
    gl.render(scene, camera)
    if (level.current === 0) return
    veil.opacity = 0.68 * level.current
    gl.autoClear = false
    gl.render(veilScene, veilCamera)
    camera.layers.set(1)
    gl.render(scene, camera)
    camera.layers.set(0)
    gl.autoClear = true
  }, 1)

  const shown = focus || !!alert
  return (
    <>
      <pointLight ref={light} position={[BEARING.x + 1.5, BEARING.y + 0.9, BEARING.z + 1.9]} color="#ffd7a8" intensity={0} distance={9} />
      <group ref={group}>
        <group visible={shown} position={[BEARING.x, BEARING.y, BEARING.z + 0.035]}>
          <mesh material={ring}>
            <torusGeometry args={[0.268, 0.009, 10, 72]} />
          </mesh>
          <sprite material={halo} scale={[0.95, 0.95, 1]} position={[0, 0, 0.02]} />
        </group>
        <group visible={!!alert} position={[BEARING.x, 4.36, 0.65]}>
          <mesh geometry={unitCylinder} material={lamp} scale={[0.1, 0.18, 0.1]} />
          <sprite material={glow} scale={[0.9, 0.9, 1]} />
        </group>
      </group>
    </>
  )
}
