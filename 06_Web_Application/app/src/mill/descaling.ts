// Illustrative presentation mapping, independent of the simulation clock.
import type { Snapshot } from '../sim/engine.ts'
import { PASS_LINE } from './assets.ts'

export const slabTop = PASS_LINE + 0.17
export const tipY = 2.04
export const pinchRadius = 0.165
export const headerX = [-0.48, 0.48]
export const pinchX = [-1.08, 1.08]
export const jets = headerX.flatMap((x) =>
  Array.from({ length: 6 }, (_, i) => ({ x, z: (i - 2.5) * 0.25, hitX: x - 0.15 })),
)

export function sprayLevel({ equipment, lineRunning }: Snapshot) {
  if (!lineRunning) return 0
  const { readings, operating } = equipment['HSM-DSC-01']
  if (operating !== 'running') return 0
  const pressure = readings.find((v) => v.key === 'waterPressure')?.value ?? 0
  const flow = readings.find((v) => v.key === 'waterFlow')?.value ?? 0
  if (pressure <= 0 || flow <= 0) return 0
  return Math.min(1.2, Math.sqrt(pressure / 182) * (flow / 410))
}
