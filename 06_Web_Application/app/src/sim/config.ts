// Every value, unit range, threshold and scenario here is FICTIONAL demo data.
// Nothing is derived from a real plant, and none of it is an operating limit.

export const SIM = {
  seed: 20261224,
  tickMs: 1000,
  historySeconds: 60,
}

export const EQUIPMENT_IDS = [
  'HSM-FUR-01', 'HSM-DSC-01', 'HSM-RGH-01', 'HSM-FM-01', 'HSM-COL-01', 'HSM-COIL-01',
  'HSM-FM-F1', 'HSM-FM-F2', 'HSM-FM-F3', 'HSM-FM-F4', 'HSM-FM-F5',
] as const
export type EquipmentId = (typeof EQUIPMENT_IDS)[number]

export const STAND_IDS = ['HSM-FM-F1', 'HSM-FM-F2', 'HSM-FM-F3', 'HSM-FM-F4', 'HSM-FM-F5'] as const
export type StandId = (typeof STAND_IDS)[number]

/** Condition of the equipment itself. */
export type Health = 'normal' | 'warning' | 'critical' | 'unavailable'
/** What the equipment is doing, independent of its condition. */
export type OperatingState = 'running' | 'standby' | 'stopped' | 'offline'

export type MetricDef = {
  key: string
  label: string
  unit: string
  base: number
  /** peak size of the slow random wander */
  noise: number
  digits: number
  /** value while the line is stopped; omitted = keeps reading, null = nothing to measure */
  stopped?: number | null
  warnAt?: number
  criticalAt?: number
}

const metric = (key: string, label: string, unit: string, base: number, noise: number, digits = 0, extra: Partial<MetricDef> = {}): MetricDef => ({
  key, label, unit, base, noise, digits, ...extra,
})

/** Demo thresholds for stand bearings, in °C. */
export const BEARING_LIMITS = { warnAt: 90, criticalAt: 100 }

const standMetrics = (temp: number, load: number, speed: number, vibration: number, force: number): MetricDef[] => [
  metric('bearingTemp', 'Bearing temperature', '°C', temp, 1.2, 1, BEARING_LIMITS),
  metric('motorLoad', 'Motor load', '%', load, 3, 0, { stopped: 6 }),
  metric('rollSpeed', 'Roll speed', 'm/s', speed, speed * 0.02, 2, { stopped: 0 }),
  metric('vibration', 'Vibration', 'mm/s', vibration, 0.2, 1, { stopped: 0.2 }),
  metric('rollForce', 'Roll force', 'MN', force, 0.5, 1, { stopped: 0 }),
]

/** The finishing mill section has no sensors of its own; its figures are derived from F1–F5. */
export const METRICS: Record<Exclude<EquipmentId, 'HSM-FM-01'>, MetricDef[]> = {
  'HSM-FUR-01': [
    metric('zoneTemp', 'Zone temperature', '°C', 1235, 6),
    metric('dischargeTemp', 'Slab discharge temperature', '°C', 1182, 5),
    metric('fuelValve', 'Fuel valve opening', '%', 62, 3, 0, { stopped: 18 }),
  ],
  'HSM-DSC-01': [
    metric('waterPressure', 'Water pressure', 'bar', 182, 3, 0, { stopped: 0 }),
    metric('waterFlow', 'Water flow', 'm³/h', 410, 9, 0, { stopped: 0 }),
    metric('pumpLoad', 'Pump motor load', '%', 68, 3, 0, { stopped: 5 }),
  ],
  'HSM-RGH-01': [
    metric('bearingTemp', 'Bearing temperature', '°C', 71, 1.2, 1, BEARING_LIMITS),
    metric('motorLoad', 'Motor load', '%', 72, 4, 0, { stopped: 6 }),
    metric('rollSpeed', 'Roll speed', 'm/s', 2.4, 0.05, 2, { stopped: 0 }),
    metric('vibration', 'Vibration', 'mm/s', 2.6, 0.2, 1, { stopped: 0.2 }),
    metric('rollForce', 'Roll force', 'MN', 27, 0.8, 1, { stopped: 0 }),
  ],
  'HSM-COL-01': [
    metric('entryTemp', 'Strip entry temperature', '°C', 872, 6, 0, { stopped: null }),
    metric('exitTemp', 'Strip exit temperature', '°C', 604, 7, 0, { stopped: null }),
    metric('coolingFlow', 'Cooling water flow', 'm³/h', 3150, 60, 0, { stopped: 0 }),
    metric('valvesOpen', 'Header valves open', '%', 64, 4, 0, { stopped: 0 }),
  ],
  'HSM-COIL-01': [
    metric('mandrelSpeed', 'Mandrel speed', 'rpm', 215, 5, 0, { stopped: 0 }),
    metric('coilingTemp', 'Coiling temperature', '°C', 598, 6, 0, { stopped: null }),
    metric('tension', 'Strip tension', 'kN', 46, 2, 1, { stopped: 0 }),
    metric('motorLoad', 'Motor load', '%', 57, 3, 0, { stopped: 4 }),
  ],
  'HSM-FM-F1': standMetrics(76, 74, 1.6, 2.1, 24),
  'HSM-FM-F2': standMetrics(77, 76, 2.7, 2.2, 22),
  'HSM-FM-F3': standMetrics(79, 73, 4.1, 2.4, 19),
  'HSM-FM-F4': standMetrics(78, 71, 6.0, 2.3, 16),
  'HSM-FM-F5': standMetrics(75, 68, 8.4, 2.0, 12),
}

export type ScenarioId = 'normal' | 'f4Bearing' | 'offline'

export const SCENARIOS = {
  normal: { label: 'Normal production' },
  f4Bearing: { label: 'F4 bearing temperature warning', target: 'HSM-FM-F4' as StandId, startAt: 4, rampSeconds: 30, peak: 94 },
  offline: { label: 'Equipment offline (F3)', target: 'HSM-FM-F3' as StandId, startAt: 3 },
}
