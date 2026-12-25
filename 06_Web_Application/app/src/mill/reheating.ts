import type { Snapshot } from '../sim/engine.ts'
import { assets, PASS_LINE } from './assets.ts'

export const hearthStart = assets.find(a => a.id === 'HSM-FUR-01')!.x - 3.42
export const skidTop = PASS_LINE - 0.07
export const door = { bottom: 1.06, top: 1.85, halfWidth: 1.08 }

// Illustrative visual response only. A held slab retains heat without active firing.
export function firing({ equipment, lineRunning }: Snapshot) {
  const { readings, operating } = equipment['HSM-FUR-01']
  if (!lineRunning || operating !== 'running') return 0
  const valve = readings.find(r => r.key === 'fuelValve')?.value
  const temp = readings.find(r => r.key === 'zoneTemp')?.value
  if (!valve || !temp || valve < 0 || temp < 0) return 0
  return Math.min(1, valve / 80) * Math.min(1, temp / 1250)
}
