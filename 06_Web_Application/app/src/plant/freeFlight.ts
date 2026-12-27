// Free-camera movement: pure arithmetic, so it can be unit tested. Editor style: forward is the
// whole direction of view, there is no gravity and nothing but the hall's own shell stops it.
import { HALL } from './layout.ts'

export const FLY = {
  speed: 16,
  /** just short of straight up and down, so the view can never roll over */
  pitch: 1.55,
  look: 0.0022,
  bounds: { x: [HALL.from + 1.5, HALL.to - 1.5], y: [0.6, HALL.ridge - 1], z: [HALL.back + 1.2, HALL.front - 1.2] } as const,
}

type V = { x: number; y: number; z: number }
const within = (v: number, [a, b]: readonly [number, number]) => Math.min(b, Math.max(a, v))

export const viewDirection = (yaw: number, pitch: number): V => ({
  x: -Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch),
})

export const clampFlight = <T extends V>(p: T) => {
  p.x = within(p.x, FLY.bounds.x)
  p.y = within(p.y, FLY.bounds.y)
  p.z = within(p.z, FLY.bounds.z)
  return p
}

/** `ahead` and `side` are -1, 0 or 1. Diagonals are no faster; `dt` is seconds. */
export function fly(p: V, yaw: number, pitch: number, ahead: number, side: number, dt: number) {
  const f = viewDirection(yaw, pitch)
  const r = { x: Math.cos(yaw), y: 0, z: -Math.sin(yaw) }
  const x = f.x * ahead + r.x * side
  const y = f.y * ahead
  const z = f.z * ahead + r.z * side
  const l = Math.hypot(x, y, z)
  if (!l) return false
  const k = (FLY.speed * dt) / l
  p.x += x * k
  p.y += y * k
  p.z += z * k
  clampFlight(p)
  return true
}
