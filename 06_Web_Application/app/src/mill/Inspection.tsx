// F4 inspection: bearing hotspot, warning beacon, key light, the callout anchor and the
// background dimming. Presentation only; it reads the simulation and never changes it.
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import {
  AdditiveBlending, MeshBasicMaterial, SpriteMaterial, Vector3,
  type Group, type Light, type PointLight,
} from 'three'
import { simStore } from '../sim/store.ts'
import { useSim } from '../sim/useSim.ts'
import type { EquipmentId } from './assets.ts'
import { bearingFace } from './camera'
import { useF4Model } from './f4.ts'
import { unitCylinder } from './materials'
import { createFocusPass } from './focusPass'
import { blocked, useOccluders } from './occlusion.ts'
import type { Rect } from '../ui/useFrameInsets'
import { softDot } from './surfaces.ts'

const F4 = 'HSM-FM-F4'
const TINT: Record<string, string> = { warning: '#ffa61f', critical: '#e34d57', '': '#42d4ff' }

type Props = {
  selected: EquipmentId | null
  bearing: boolean
  animate: boolean
  callout: RefObject<HTMLDivElement | null>
  frame: Rect
}

export function Inspection({ selected, bearing, animate, callout, frame }: Props) {
  const occluders = useOccluders()
  const alert = useSim((s) => s.current.alerts.find((a) => a.equipmentId === F4)?.kind ?? '')
  const focus = selected === F4
  const model = useF4Model()
  const face = bearingFace(!!model)
  const scene = useThree((state) => state.scene)
  const invalidate = useThree((state) => state.invalidate)
  const group = useRef<Group>(null)
  const light = useRef<PointLight>(null)
  const warm = useRef<PointLight>(null)
  const pass = useMemo(createFocusPass, [])
  const level = useRef(0)
  const time = useRef(0)
  const point = useMemo(() => new Vector3(), [])

  const { ring, halo, lamp, glow, dot } = useMemo(() => {
    const dot = softDot()
    const additive = { map: dot, blending: AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false }
    return {
      dot,
      ring: new MeshBasicMaterial({ toneMapped: false, fog: false }),
      halo: new SpriteMaterial({ ...additive, opacity: 0.2 }),
      lamp: new MeshBasicMaterial({ toneMapped: false, fog: false }),
      glow: new SpriteMaterial({ ...additive, opacity: 0.8 }),
    }
  }, [])
  useEffect(
    () => () => {
      for (const item of [dot, ring, halo, lamp, glow, pass]) item.dispose()
    },
    [dot, ring, halo, lamp, glow, pass],
  )

  useEffect(() => {
    for (const material of [ring, halo, lamp, glow]) material.color.set(TINT[alert])
    invalidate()
  }, [alert, ring, halo, lamp, glow, invalidate])

  // Layer 1 holds what stays bright: the F4 stand, its hotspot and every light.
  // (run again when the loaded model replaces the procedural stand)
  useEffect(() => {
    scene.getObjectByName(`stand-${F4}`)?.traverse((object) => object.layers.enable(1))
    group.current!.traverse((object) => object.layers.enable(1))
    scene.traverse((object) => (object as Light).isLight && object.layers.enable(1))
    invalidate()
  }, [scene, focus, model, invalidate])

  useFrame(({ camera, size }, delta) => {
    const target = focus ? (bearing ? 1 : 0.85) : 0
    if (level.current !== target) {
      level.current = animate ? level.current + (target - level.current) * Math.min(1, delta * 3.5) : target
      if (Math.abs(target - level.current) < 0.005) level.current = target
      invalidate()
    }
    if (animate && !simStore.getState().paused) time.current += Math.min(delta, 0.05)
    const beat = 0.5 + 0.5 * Math.sin(time.current * 3)
    halo.opacity = (alert ? 0.14 + 0.2 * beat : 0.1) * (model ? 0.4 : 1) // keep the steel cover its own colour
    glow.opacity = 0.55 + 0.4 * beat
    light.current!.intensity = 12 * level.current
    warm.current!.intensity = simStore.getState().current.lineRunning ? 4.2 * level.current : 0

    const element = callout.current
    if (!element) return
    camera.updateMatrixWorld()
    point.set(face.x + 0.12, face.y + 0.08, face.z)
    // hidden when another machine stands between the camera and the bearing
    const hidden = focus && blocked(occluders(), camera, point, F4)
    point.project(camera)
    const x = ((point.x + 1) / 2) * size.width
    const y = ((1 - point.y) / 2) * size.height
    const visible = focus && !hidden && !bearing && point.z < 1 && x > 0 && x < size.width && y > 70 && y < size.height
    element.style.visibility = visible ? 'visible' : 'hidden'
    element.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
    const edge = frame.left + frame.width
    element.dataset.flip = String(x > frame.left + frame.width / 2 && x + 245 > edge)
  })

  // Keep the original depth test so foreground structures still occlude F4.
  useFrame(({ gl, scene, camera }) => {
    gl.render(scene, camera)
    if (level.current === 0) return pass.release()
    const mask = camera.layers.mask
    const autoClear = gl.autoClear
    try {
      gl.autoClear = false
      pass.render(gl, level.current, gl.domElement.clientWidth >= 720 && window.innerWidth > 900)
      camera.layers.set(1)
      gl.render(scene, camera)
    } finally {
      camera.layers.mask = mask
      gl.autoClear = autoClear
    }
  }, 1)

  const shown = focus || !!alert
  return (
    <>
      <pointLight ref={light} position={[face.x + 1.65, face.y + 1.55, face.z + 1.6]} color={model ? '#deecff' : '#ffd7a8'} intensity={0} distance={9} />
      <pointLight ref={warm} position={[face.x - 1.18, 1.38, 1.35]} color="#ff691c" intensity={0} distance={3.4} />
      <group ref={group}>
        <group visible={shown} position={[face.x, face.y, face.z + (model ? 0.004 : 0.035)]} scale={model ? 1.10 : 1}>
          <mesh material={ring}>
            <torusGeometry args={[0.268, bearing ? 0.003 : 0.007, 8, 96]} />
          </mesh>
          <sprite material={halo} scale={[0.95, 0.95, 1]} position={[0, 0, 0.02]} />
        </group>
        <group visible={!!alert} position={[face.x, model ? 4.5 : 4.36, 0.65]}>
          <mesh geometry={unitCylinder} material={lamp} scale={[0.1, 0.18, 0.1]} />
          <sprite material={glow} scale={[0.9, 0.9, 1]} />
        </group>
      </group>
    </>
  )
}
