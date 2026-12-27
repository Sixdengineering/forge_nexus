import { MathUtils, Vector3 } from 'three'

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

/** Look down the aisles before moving in to the equipment controls. */
export function journeyPose(width: number, height: number): Pose {
  const aspect = width / height
  const portrait = aspect < .9
  return fit(new Vector3(-32, 0, -3), new Vector3(34, 10, 5),
    portrait ? -66 : -39, portrait ? 23 : 13, aspect, portrait ? .19 : .06)
}
