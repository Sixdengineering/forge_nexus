import { MathUtils, Vector3 } from 'three'
import spec from '../assets/hsm-fm-f4.json' with { type: 'json' }
import { equipment, isStand, stands, type EquipmentId } from './assets.ts'
import { rolls } from './rollMarks.ts'

export const FOV = 30

export type Pose = { position: Vector3; target: Vector3 }

/** Camera pose that fits a box in the frustum, seen from a given azimuth and elevation. */
function fit(min: Vector3, max: Vector3, azimuth: number, elevation: number, aspect: number, headroom: number): Pose {
  const az = MathUtils.degToRad(azimuth)
  const el = MathUtils.degToRad(elevation)
  const back = new Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el))
  const forward = back.clone().negate()
  const right = forward.clone().cross(new Vector3(0, 1, 0)).normalize()
  const up = right.clone().cross(forward)
  const tanV = Math.tan(MathUtils.degToRad(FOV / 2))
  const tanH = tanV * aspect

  const corners = [0, 1, 2, 3, 4, 5, 6, 7].map(
    (i) => new Vector3(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z),
  )
  const target = min.clone().add(max).multiplyScalar(0.5)
  let distance = 0
  // Alternate between finding the distance and re-centring the projected box.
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
  return { target, position: target.clone().addScaledVector(back, distance * 1.02) }
}

/** Face of the F4 upper bearing cap, in line coordinates. */
export const bearingFace = (model: boolean) => ({ x: stands[3].x, y: model ? spec.bearingFace[1] : rolls[3][0], z: spec.bearingFace[2] })

/** Close-up on that bearing, slightly from the left so the housing shows its depth. */
export function bearingPose(width: number, height: number, model = false): Pose {
  const face = bearingFace(model)
  const tan = Math.tan(MathUtils.degToRad(FOV / 2))
  const distance = Math.max(0.6 / tan, 0.52 / (tan * (width / height))) * (model ? 1.21 : 1)
  const az = MathUtils.degToRad(model ? -17 : -15)
  const el = MathUtils.degToRad(5)
  const target = new Vector3(face.x, face.y, face.z)
  const back = new Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el))
  return { target, position: target.clone().addScaledVector(back, distance) }
}

/** A closer look at one machine: the selection view, moved a quarter of the way in. */
export function inspectPose(selected: EquipmentId | null, width: number, height: number): Pose {
  const pose = poseFor(selected, width, height)
  pose.position.lerp(pose.target, 0.24)
  return pose
}

/** Look down the aisles before moving in to the equipment controls. */
export function journeyPose(width: number, height: number): Pose {
  const aspect = width / height
  const portrait = aspect < .9
  return fit(new Vector3(-32, 0, -3), new Vector3(34, 10, 5),
    portrait ? -66 : -39, portrait ? 23 : 13, aspect, portrait ? .19 : .06)
}

export function poseFor(selected: EquipmentId | null, width: number, height: number, headroom?: number): Pose {
  const aspect = width / height
  const narrow = aspect < 1.25
  const asset = equipment.find((a) => a.id === selected)
  if (!asset) {
    // Portrait screens look further down the line so it recedes instead of shrinking.
    const [az, el] = aspect < 0.8 ? [-62, 27] : narrow ? [-46, 19] : [-31, 12]
    return fit(new Vector3(-25, 0, -2), new Vector3(24, 5.5, 2.4), az, el, aspect, headroom ?? (narrow ? 0.18 : 0.3))
  }
  if (selected === 'HSM-COIL-01') {
    return fit(new Vector3(asset.x - 2, 0, -1.68), new Vector3(asset.x + 2, 2.32, 1.82),
      16, 12, aspect, 0.12)
  }
  if (selected === 'HSM-COL-01') {
    return fit(new Vector3(asset.x - 4.9, 0, -1.7), new Vector3(asset.x + 4.9, 3, 1.7),
      narrow ? -53 : -32, 14, aspect, 0.14)
  }
  if (selected === 'HSM-FUR-01') {
    return fit(new Vector3(asset.x - 3.78, 0, -2.06), new Vector3(asset.x + 3.78, 4.56, 2.4),
      narrow ? 36 : 27, 10, aspect, 0.12)
  }
  if (selected === 'HSM-DSC-01') {
    // Look through the open service side, with room above the piping for its pin.
    return fit(new Vector3(asset.x - 1.45, -0.03, -1.37), new Vector3(asset.x + 1.45, 3.17, 1.58),
      13, 7, aspect, narrow ? 0.14 : 0.12)
  }
  if (selected === 'HSM-RGH-01') {
    return fit(new Vector3(asset.x - 1.96, 0, -1.8), new Vector3(asset.x + 1.6, 4.78, 1.9),
      -26, 11, aspect, narrow ? 0.13 : 0.11)
  }
  // F4 is the inspected stand: a low, close view that shows its roll ends and bearing face.
  if (selected === 'HSM-FM-F4') {
    return fit(new Vector3(asset.x - 0.95, -0.12, -1.2), new Vector3(asset.x + 0.95, 4.57, 1.75), -20, 8, aspect, narrow ? 0.02 : 0.07)
  }
  const half = asset.length / 2
  const long = asset.length > 6
  return fit(
    new Vector3(asset.x - half, 0, -asset.width / 2),
    new Vector3(asset.x + half, asset.height, asset.width / 2),
    isStand(selected) ? -28 : long ? (narrow ? -55 : -18) : -36,
    isStand(selected) ? 19 : 17,
    aspect,
    0.22,
  )
}
