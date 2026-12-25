// Deterministic simulator: a snapshot is a pure function of (seed, scenario, tick).
// One tick is one simulated second. No geometry, DOM or network code belongs here.
import { BEARING_LIMITS, EQUIPMENT_IDS, METRICS, SCENARIOS, STAND_IDS, type EquipmentId, type Health, type MetricDef, type OperatingState, type ScenarioId } from './config.ts'

/** `value` is null when there is nothing to report; `note` then says why. Never a stand-in zero. */
export type Reading = { key: string; label: string; unit: string; digits: number; value: number | null; note?: string }
export type EquipmentState = { health: Health; operating: OperatingState; readings: Reading[] }
/** An originating event. Parents summarise their children's health but never add a record. */
export type Alert = { equipmentId: EquipmentId; kind: 'warning' | 'critical' | 'offline'; message: string; short: string }
export type Snapshot = {
  tick: number
  quality: 'simulated'
  lineRunning: boolean
  line: { health: Health; operating: OperatingState }
  equipment: Record<EquipmentId, EquipmentState>
  alerts: Alert[]
}

/** Repeatable value in [-1, 1] for a key and an integer step. */
function hashNoise(seed: number, key: string, step: number) {
  let h = seed ^ Math.imul(step + 1009, 0x9e3779b1)
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 0x01000193)
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return ((h ^ (h >>> 16)) >>> 0) / 0x7fffffff - 1
}

/** Noise that drifts between control points four seconds apart. */
function wander(seed: number, key: string, tick: number) {
  const step = Math.floor(tick / 4)
  const t = tick / 4 - step
  return hashNoise(seed, key, step) * (1 - t) + hashNoise(seed, key, step + 1) * t
}

export function healthFor(value: number, def: Pick<MetricDef, 'warnAt' | 'criticalAt'>): Health {
  if (def.criticalAt !== undefined && value >= def.criticalAt) return 'critical'
  if (def.warnAt !== undefined && value >= def.warnAt) return 'warning'
  return 'normal'
}

// A real warning is never hidden behind a sibling that simply cannot be read.
const rank: Record<Health, number> = { normal: 0, unavailable: 1, warning: 2, critical: 3 }
export const worstHealth = (values: Health[]): Health => values.reduce((a, b) => (rank[b] > rank[a] ? b : a), 'normal')

function measure(seed: number, scenario: ScenarioId, tick: number, id: keyof typeof METRICS, lineRunning: boolean): EquipmentState {
  const offline = scenario === 'offline' && id === SCENARIOS.offline.target && tick >= SCENARIOS.offline.startAt
  const levels: Health[] = offline ? ['unavailable'] : []
  const readings = METRICS[id].map((def): Reading => {
    const { key, label, unit, digits } = def
    if (offline) return { key, label, unit, digits, value: null, note: 'No data' }
    if (!lineRunning && def.stopped === null) return { key, label, unit, digits, value: null, note: 'No strip measurement' }
    let value = !lineRunning && typeof def.stopped === 'number' ? def.stopped : def.base + def.noise * wander(seed, `${id}.${key}`, tick)
    const fault = SCENARIOS.f4Bearing
    if (scenario === 'f4Bearing' && id === fault.target && key === 'bearingTemp' && tick > fault.startAt) {
      const progress = Math.min(1, (tick - fault.startAt) / fault.rampSeconds)
      // Wander shrinks as the ramp progresses so the reading cannot flicker around the threshold.
      value = def.base + (fault.peak - def.base) * progress + 0.25 * wander(seed, `${id}.${key}`, tick)
    }
    value = Number(value.toFixed(digits))
    levels.push(healthFor(value, def))
    return { key, label, unit, digits, value }
  })
  const operating: OperatingState = offline ? 'offline' : lineRunning ? 'running' : 'standby'
  return { health: worstHealth(levels), operating, readings }
}

/** The section has no sensors: its health and figures are derived from F1–F5. */
function finishingSummary(stands: EquipmentState[], lineRunning: boolean): EquipmentState {
  const values = (key: string) => stands.flatMap((s) => s.readings.filter((r) => r.key === key && r.value !== null).map((r) => r.value!))
  const online = stands.filter((s) => s.operating !== 'offline').length
  const load = values('motorLoad')
  return {
    health: worstHealth(stands.map((s) => s.health)),
    operating: lineRunning ? 'running' : 'stopped',
    readings: [
      { key: 'standsOnline', label: 'Stands online', unit: 'of 5', digits: 0, value: online },
      { key: 'exitSpeed', label: 'Exit speed (F5)', unit: 'm/s', digits: 2, value: lineRunning ? (values('rollSpeed').at(-1) ?? null) : 0 },
      { key: 'meanLoad', label: 'Mean motor load', unit: '%', digits: 0, value: Math.round(load.reduce((a, b) => a + b, 0) / load.length) },
      { key: 'maxBearing', label: 'Highest bearing temperature', unit: '°C', digits: 1, value: Math.max(...values('bearingTemp')) },
    ],
  }
}

/** One record per piece of equipment that raised something itself; the derived section never does. */
function alertsFor(equipment: Record<EquipmentId, EquipmentState>): Alert[] {
  return EQUIPMENT_IDS.flatMap((id): Alert[] => {
    if (id === 'HSM-FM-01') return []
    const { health, operating } = equipment[id]
    const kind = operating === 'offline' ? 'offline' : health === 'warning' || health === 'critical' ? health : null
    if (!kind) return []
    const name = id.replace('HSM-FM-', '')
    const message =
      kind === 'offline'
        ? `${name} is offline with no readings. The line is stopped; healthy equipment is on standby.`
        : `${name} bearing temperature is above the fictional ${kind === 'critical' ? BEARING_LIMITS.criticalAt : BEARING_LIMITS.warnAt} °C demo limit.`
    const short = kind === 'offline' ? `${name} offline · line stopped` : `${name} bearing temperature ${kind}`
    return [{ equipmentId: id, kind, message, short }]
  })
}

export function snapshot(scenario: ScenarioId, tick: number, seed: number): Snapshot {
  const lineRunning = !(scenario === 'offline' && tick >= SCENARIOS.offline.startAt)
  const equipment = {} as Record<EquipmentId, EquipmentState>
  for (const id of EQUIPMENT_IDS) if (id !== 'HSM-FM-01') equipment[id] = measure(seed, scenario, tick, id, lineRunning)
  equipment['HSM-FM-01'] = finishingSummary(STAND_IDS.map((id) => equipment[id]), lineRunning)
  const line = {
    health: worstHealth(EQUIPMENT_IDS.map((id) => equipment[id].health)),
    operating: lineRunning ? ('running' as const) : ('stopped' as const),
  }
  return { tick, quality: 'simulated', lineRunning, line, equipment, alerts: alertsFor(equipment) }
}
