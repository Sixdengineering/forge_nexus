// Which reading leads each inspector, and the fictional display range of its gauge and trend.
// Thresholds come from the simulator configuration; ranges here are presentation only.
import { BEARING_LIMITS } from '../sim/config.ts'
import { isStand, type EquipmentId } from '../mill/assets.ts'

export type Primary = { key: string; low: number; high: number; warnAt?: number; criticalAt?: number }

const bearing = (key: string): Primary => ({ key, low: 40, high: 110, warnAt: BEARING_LIMITS.warnAt, criticalAt: BEARING_LIMITS.criticalAt })

const PRIMARY: Partial<Record<EquipmentId, Primary>> = {
  'HSM-FUR-01': { key: 'zoneTemp', low: 1100, high: 1350 },
  'HSM-DSC-01': { key: 'waterPressure', low: 0, high: 250 },
  'HSM-RGH-01': bearing('bearingTemp'),
  'HSM-FM-01': bearing('maxBearing'),
  'HSM-COL-01': { key: 'exitTemp', low: 400, high: 800 },
  'HSM-COIL-01': { key: 'coilingTemp', low: 400, high: 800 },
}

/** With nothing selected the panel summarises the line and leads with the exit speed. */
export const LINE_PRIMARY: Primary = { key: 'exitSpeed', low: 0, high: 12 }

export const primaryFor = (id: EquipmentId): Primary => (isStand(id) ? bearing('bearingTemp') : PRIMARY[id]!)
