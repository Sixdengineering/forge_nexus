import type { Snapshot } from '../sim/engine.ts'
import { findEquipment, PASS_LINE } from './assets.ts'

export const coilX = findEquipment('HSM-COIL-01').x
export const radius = 0.55
export const coilY = PASS_LINE - 0.035 - radius
export const pinchX = -1.36
export const pinchR = 0.19
export const wrapperR = 0.115
// Local centres, with signed turns relative to the clockwise mandrel.
export const rotors = [
  { x: 0, y: coilY, r: radius, ratio: 1 },
  ...[-1, 1].map(s => ({
    x: pinchX, y: PASS_LINE + s * (pinchR + 0.035), r: pinchR, ratio: -s * radius / pinchR,
  })),
  ...[155, -15, -40].map(degrees => {
    const a = degrees * Math.PI / 180
    return { x: (radius + wrapperR) * Math.cos(a), y: coilY + (radius + wrapperR) * Math.sin(a),
      r: wrapperR, ratio: -radius / wrapperR }
  }),
]

// A fixed-size coil with a partial outer wrap. The incoming strip meets the crown tangentially.
export const wrap = Array.from({ length: 17 }, (_, i) => {
  const a = i * Math.PI / 32
  // Blend only the visible outer surface into the fixed drum over the final 45 degrees.
  // This hides the cross-section at the seam without simulating a growing coil.
  const t = Math.max(0, (i - 8) / 8)
  const relief = 1 - t * t * (3 - 2 * t)
  return { x: Math.sin(a), y: Math.cos(a), relief }
})

// Slow the simulated rpm for a readable animation.
export function windingRate({ equipment, lineRunning }: Snapshot) {
  const { operating, readings } = equipment['HSM-COIL-01']
  const rpm = readings.find(r => r.key === 'mandrelSpeed')?.value
  return lineRunning && operating === 'running' && rpm && rpm > 0 ? -rpm * Math.PI / 300 : 0
}
