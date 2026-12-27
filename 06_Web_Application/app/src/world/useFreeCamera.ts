// Hold the right mouse button to fly: mouse looks, WASD moves, release stops at once and gives
// the cursor back. The mouse is captured where the browser allows it; where it does not, the same
// right-drag still looks round.
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef, useState, type RefObject } from 'react'
import { MathUtils, Vector3 } from 'three'
import { FLY, fly, viewDirection } from '../plant/freeFlight.ts'
import { drive } from '../plant/stage.ts'

type Orbit = { target: Vector3; enabled: boolean; minPolarAngle: number; maxPolarAngle: number; minDistance: number }

const KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD']
const typing = (target: EventTarget | null) => target instanceof HTMLElement && !!target.closest('input, select, textarea, [contenteditable="true"]')

export function useFreeCamera(enabled: boolean, controls: RefObject<Orbit | null>, onStart: () => void) {
  const camera = useThree((state) => state.camera)
  const gl = useThree((state) => state.gl)
  const invalidate = useThree((state) => state.invalidate)
  const [flying, setFlying] = useState(false)
  // the view was taken by hand: orbit limits stay open until a named view is asked for
  const [flown, setFlown] = useState(false)
  const state = useRef({ on: false, yaw: 0, pitch: 0, keys: new Set<string>() })
  const start = useRef(onStart)
  start.current = onStart
  const way = useRef(new Vector3())

  useEffect(() => {
    if (!enabled) return
    const s = state.current
    const canvas = gl.domElement
    const end = () => {
      if (!s.on) return
      s.on = false
      drive.flying = false
      s.keys.clear()
      if (document.pointerLockElement === canvas) document.exitPointerLock()
      const orbit = controls.current
      if (orbit) {
        const d = viewDirection(s.yaw, s.pitch)
        orbit.target.set(d.x, d.y, d.z).multiplyScalar(12).add(camera.position)
        Object.assign(orbit, { enabled: true, minPolarAngle: 0.01, maxPolarAngle: Math.PI - 0.01, minDistance: 1 })
      }
      setFlying(false)
      setFlown(true)
      invalidate()
    }
    const press = (event: PointerEvent) => {
      if (event.button !== 2 || event.pointerType === 'touch') return
      // the canvas or one of the labels laid over it
      const stage = canvas.closest('.stage')
      if (!(event.target instanceof Node) || !stage?.contains(event.target) || typing(event.target)) return
      // orbiting and picking never see the right button
      event.stopPropagation()
      camera.getWorldDirection(way.current)
      s.yaw = Math.atan2(-way.current.x, -way.current.z)
      s.pitch = MathUtils.clamp(Math.asin(MathUtils.clamp(way.current.y, -1, 1)), -FLY.pitch, FLY.pitch)
      s.on = true
      drive.flying = true
      if (controls.current) controls.current.enabled = false
      start.current()
      setFlying(true)
      try {
        // it can take a moment: a button already let go gives the mouse straight back
        void Promise.resolve(canvas.requestPointerLock?.()).then(() => !s.on && document.pointerLockElement === canvas && document.exitPointerLock(), () => {})
      } catch {
        // right-drag looks round instead
      }
      invalidate()
    }
    const turn = (event: MouseEvent) => {
      if (!s.on) return
      // the button was let go somewhere this page could not hear it
      if (!document.pointerLockElement && !(event.buttons & 2)) return end()
      const [dx, dy] = [event.movementX, event.movementY].map((d) => MathUtils.clamp(d, -160, 160))
      s.yaw -= dx * FLY.look
      s.pitch = MathUtils.clamp(s.pitch - dy * FLY.look, -FLY.pitch, FLY.pitch)
      invalidate()
    }
    const release = (event: MouseEvent) => event.button === 2 && end()
    const down = (event: KeyboardEvent) => {
      if (!s.on) return
      if (event.code === 'Escape') {
        event.preventDefault()
        window.setTimeout(end)
        return
      }
      if (!KEYS.includes(event.code) || event.ctrlKey || event.metaKey || event.altKey) return
      event.preventDefault()
      s.keys.add(event.code)
      invalidate()
    }
    const up = (event: KeyboardEvent) => void s.keys.delete(event.code)
    const hidden = () => document.hidden && end()
    let held = false
    const lock = () => {
      const now = document.pointerLockElement === canvas
      if (held && !now) end()
      held = now
    }
    const menu = (event: Event) => {
      if (event.target instanceof Node && canvas.closest('.stage')?.contains(event.target)) event.preventDefault()
    }
    window.addEventListener('pointerdown', press, true)
    window.addEventListener('pointerup', release, true)
    window.addEventListener('mouseup', release, true)
    document.addEventListener('mousemove', turn)
    window.addEventListener('keydown', down, true)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', end)
    document.addEventListener('visibilitychange', hidden)
    document.addEventListener('pointerlockchange', lock)
    window.addEventListener('contextmenu', menu)
    return () => {
      end()
      window.removeEventListener('pointerdown', press, true)
      window.removeEventListener('pointerup', release, true)
      window.removeEventListener('mouseup', release, true)
      document.removeEventListener('mousemove', turn)
      window.removeEventListener('keydown', down, true)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', end)
      document.removeEventListener('visibilitychange', hidden)
      document.removeEventListener('pointerlockchange', lock)
      window.removeEventListener('contextmenu', menu)
    }
  }, [enabled, camera, gl, controls, invalidate])

  useFrame((_, delta) => {
    const s = state.current
    const orbit = controls.current
    if (!s.on || !orbit) return
    const has = (code: string) => (s.keys.has(code) ? 1 : 0)
    fly(camera.position, s.yaw, s.pitch, has('KeyW') - has('KeyS'), has('KeyD') - has('KeyA'), Math.min(delta, 0.1))
    const d = viewDirection(s.yaw, s.pitch)
    orbit.target.set(d.x, d.y, d.z).multiplyScalar(12).add(camera.position)
    camera.lookAt(orbit.target)
    invalidate()
  }, -0.85)

  return { flying, flown, setFlown }
}
