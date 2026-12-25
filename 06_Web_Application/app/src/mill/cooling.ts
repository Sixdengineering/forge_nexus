import type { Snapshot } from '../sim/engine.ts'
import { findEquipment, PASS_LINE } from './assets.ts'

export const table = findEquipment('HSM-COL-01')
export const headers = [-4.2, -2.52, -0.84, 0.84, 2.52, 4.2]
export const outlets = headers.flatMap(x => Array.from({ length: 9 }, (_, i) => ({ x, z: (i - 4) * 0.16 })))
export const stripTop = PASS_LINE + 0.035
export const nozzleY = 2.14
export const runoutStart = table.x - table.length / 2
export const rollerY = (x: number) => PASS_LINE - 0.14 - (x >= runoutStart ? 0.035 : 0.07)

// Illustrative strength across all six headers. Valve telemetry is an aggregate percentage.
export function coolingLevel({ equipment, lineRunning }: Snapshot) {
  const { readings, operating } = equipment['HSM-COL-01']
  if (!lineRunning || operating !== 'running') return 0
  const flow = readings.find(r => r.key === 'coolingFlow')?.value
  const valves = readings.find(r => r.key === 'valvesOpen')?.value
  if (!flow || !valves || flow < 0 || valves < 0) return 0
  return Math.min(1.2, Math.sqrt((flow / 3150) * (valves / 64)))
}

// Fixed, representative heat tint along the line, independent of scrolling surface detail.
export function coolingProgress(x: number) {
  return Math.max(0, Math.min(1, (x - table.x - headers[0]) / (headers[headers.length - 1] - headers[0])))
}
