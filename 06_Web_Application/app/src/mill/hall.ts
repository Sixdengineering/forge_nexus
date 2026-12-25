import { HSM } from '../campus/layout.ts'
import { LINE_LIFT } from '../campus/timeline.ts'

// One uniform conversion for the hall, the mill, its lights and both cameras.
// The operating line occupies the central part of the long building.
export const MILL_SCALE = HSM.w / 108
export const HALL = {
  halfLength: (HSM.w / 2 - .65) / MILL_SCALE,
  back: (HSM.z - HSM.d / 2 + .55) / MILL_SCALE,
  front: (HSM.z + HSM.d / 2 - .55) / MILL_SCALE,
  height: (HSM.h - LINE_LIFT - .45) / MILL_SCALE,
}
