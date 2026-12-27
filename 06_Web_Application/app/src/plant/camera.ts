// Camera presets of the expanded plant: how each is framed and what lens it uses.
import { MathUtils, Vector3 } from 'three'
import spec from '../assets/hsm-fm-f4.json' with { type: 'json' }
import { isStand, type EquipmentId } from '../mill/assets.ts'
import { bearingAnchor, clampInside, PLACES } from './layout.ts'
import type { View } from './views.ts'

export type Pose = { position: Vector3; target: Vector3; fov: number }

const pose = (position: [number, number, number], target: [number, number, number], fov: number): Pose => ({
  position: new Vector3(...position), target: new Vector3(...target), fov,
})

export function viewPose(view: View, width: number, height: number): Pose {
  const aspect = width / height
  if (view === 'floor') return pose([43.6, 1.75, 15.6], [27, 6.1, -1], aspect < 1 ? 70 : 58)
  if (view === 'crane') return pose([70, 23.5, 37], [18, 2.5, -4], aspect < 1 ? 58 : 42)
  if (view === 'line') {
    // the whole 600 m from outside, with roof and front wall taken away
    const fov = 30
    const distance = 306 / (Math.tan(MathUtils.degToRad(fov / 2)) * aspect)
    const way = new Vector3(0.05, 0.78, 0.62).normalize()
    const target = new Vector3(0, 0, 8)
    return { target, position: way.multiplyScalar(distance).add(target), fov }
  }
  // portrait screens stay at the same place and look along the line with a wider lens
  return pose([80, 15.5, 31], [2, 6.4, -1], aspect < 0.8 ? 60 : aspect < 1.25 ? 52 : 43)
}

/** The journey's way in: just inside a side door, rising to the hand-over view (k = 1 is
 * exactly the line view's opening overview). */
export function journeyShot(k: number, width: number, height: number): Pose {
  const end = viewPose('overview', width, height)
  if (k >= 1) return end
  const s = k * k * (3 - 2 * k)
  return {
    // beyond the end of the foreground gallery and above the floor services
    position: new Vector3(121, 5.4, 27).lerp(end.position, s),
    target: new Vector3(56, 5.6, -2).lerp(end.target, s),
    fov: MathUtils.lerp(end.fov + 8, end.fov, s),
  }
}

/** Camera pose that fits a box in the frustum from a given azimuth and elevation. */
function fit(min: Vector3, max: Vector3, azimuth: number, elevation: number, aspect: number, headroom: number, fov: number): Pose {
  const az = MathUtils.degToRad(azimuth)
  const el = MathUtils.degToRad(elevation)
  const back = new Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el))
  const forward = back.clone().negate()
  const right = forward.clone().cross(new Vector3(0, 1, 0)).normalize()
  const up = right.clone().cross(forward)
  const tanV = Math.tan(MathUtils.degToRad(fov / 2))
  const tanH = tanV * aspect
  const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => new Vector3(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z))
  const target = min.clone().add(max).multiplyScalar(0.5)
  let distance = 0
  for (let pass = 0; pass < 6; pass++) {
    distance = 0
    for (const corner of corners) {
      const p = corner.clone().sub(target)
      const depth = p.dot(forward)
      distance = Math.max(distance, Math.abs(p.dot(right)) / tanH - depth, Math.abs(p.dot(up)) / (tanV * (1 - headroom)) - depth)
    }
    let [left, rightmost, bottom, top] = [Infinity, -Infinity, Infinity, -Infinity]
    for (const corner of corners) {
      const p = corner.clone().sub(target)
      const z = distance + p.dot(forward)
      const x = p.dot(right) / (z * tanH)
      const y = p.dot(up) / (z * tanV)
      left = Math.min(left, x)
      rightmost = Math.max(rightmost, x)
      bottom = Math.min(bottom, y)
      top = Math.max(top, y)
    }
    target.addScaledVector(right, ((left + rightmost) / 2) * distance * tanH)
    target.addScaledVector(up, ((bottom + top + headroom) / 2) * distance * tanV)
  }
  return { target, position: target.clone().addScaledVector(back, distance * 1.03), fov }
}

/** [azimuth, elevation] each machine is seen from. */
const ANGLES: Partial<Record<EquipmentId, [number, number]>> = {
  'HSM-FUR-01': [38, 15], 'HSM-DSC-01': [24, 17], 'HSM-RGH-01': [-32, 13], 'HSM-FM-01': [-31, 19],
  'HSM-COL-01': [-68, 17], 'HSM-COIL-01': [34, 18], 'HSM-FM-F4': [-27, 9],
}

export function focusPose(id: EquipmentId, width: number, height: number): Pose {
  const aspect = width / height
  const p = PLACES[id]
  const [az, el] = ANGLES[id] ?? [-30, 12]
  const half = new Vector3(p.length / 2, 0, p.width / 2)
  const stand = isStand(id)
  const result = fit(
    new Vector3(p.x - half.x, 0, stand ? -4 : -half.z), new Vector3(p.x + half.x, p.height, stand ? 5 : half.z),
    aspect < 1 && !stand ? az * 1.25 : az, el, aspect, stand ? 0.16 : 0.14, aspect < 0.8 ? 46 : 34,
  )
  clampInside(result.position)
  return result
}

/** Selecting from the crane view keeps the height: the machine seen in its surroundings. */
export function elevatedPose(id: EquipmentId, width: number, height: number): Pose {
  const p = PLACES[id]
  const az = MathUtils.degToRad(isStand(id) ? 17 : 40)
  const el = MathUtils.degToRad(27)
  const reach = Math.max(42, p.length * 1.15) * (width / height < 1 ? 1.5 : 1)
  const target = new Vector3(p.x - (isStand(id) ? 2 : 4), 4.6, p.z)
  const position = new Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(reach).add(target)
  clampInside(position)
  return { position, target, fov: width / height < 1 ? 52 : 40 }
}

/** A closer look at one machine: the selection view, moved part of the way in. */
export function inspectPose(id: EquipmentId, width: number, height: number): Pose {
  const result = focusPose(id, width, height)
  result.position.lerp(result.target, 0.24)
  clampInside(result.position)
  return result
}

export const bearingFace = () => bearingAnchor(spec.bearingFace)

/** Close-up on the F4 upper backup bearing, slightly from the left so the housing shows depth. */
export function bearingPose(width: number, height: number): Pose {
  const face = bearingFace()
  const fov = 30
  const tan = Math.tan(MathUtils.degToRad(fov / 2))
  const distance = Math.max(2.1 / tan, 1.8 / (tan * (width / height)))
  const az = MathUtils.degToRad(-19)
  const el = MathUtils.degToRad(4)
  const target = new Vector3(face.x, face.y, face.z)
  const back = new Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el))
  return { target, position: target.clone().addScaledVector(back, distance), fov }
}
