import { BEARING_LIMITS, SIM, type StandId } from '../sim/config.ts'
import { useSim } from '../sim/useSim.ts'

const W = 280
const H = 110
const LOW = 70
const HIGH = 100
const x = (i: number) => 4 + (i / (SIM.historySeconds - 1)) * (W - 8)
const y = (value: number) => H - ((Math.min(HIGH, Math.max(LOW, value)) - LOW) / (HIGH - LOW)) * H

/** Bearing temperature over the last 60 simulated seconds. `hero` is the close-up version. */
export default function TemperatureChart({ id, hero = false }: { id: StandId; hero?: boolean }) {
  const history = useSim((s) => s.history)
  const values = history.map((snap) => snap.equipment[id].readings.find((r) => r.key === 'bearingTemp')!.value)
  const points = values.flatMap((v, i) => (v === null ? [] : [`${x(i).toFixed(1)},${y(v).toFixed(1)}`])).join(' ')
  const latest = values.at(-1)
  const limit = y(BEARING_LIMITS.warnAt)
  const hot = latest != null && latest >= BEARING_LIMITS.warnAt
  return (
    <figure className={hero ? 'chart chart--hero' : 'chart'}>
      <figcaption>{hero ? 'Last 60 s (simulated)' : 'Bearing temperature · last 60 s (simulated)'}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Bearing temperature history, now ${latest ?? 'no data'} °C; demo limit ${BEARING_LIMITS.warnAt} °C`}>
        {!hero &&
          [70, 80, 100].map((v) => <line key={v} className="chart__grid" x1="0" x2={W} y1={y(v)} y2={y(v)} />)}
        <line className="chart__limit" x1="0" x2={W} y1={limit} y2={limit} />
        {hero ? (
          <>
            <clipPath id="above-limit">
              <rect x="0" y="-10" width={W} height={limit + 10} />
            </clipPath>
            <clipPath id="below-limit">
              <rect x="0" y={limit} width={W} height={H - limit + 10} />
            </clipPath>
            <polyline className="chart__line chart__line--below" clipPath="url(#below-limit)" points={points} />
            <polyline className="chart__line chart__line--above" clipPath="url(#above-limit)" points={points} />
            {latest != null && <circle className={hot ? 'chart__pulse chart__pulse--hot' : 'chart__pulse'} cx={x(values.length - 1)} cy={y(latest)} r="4" />}
          </>
        ) : (
          <polyline className="chart__line" points={points} />
        )}
        {latest != null && <circle className={hero && hot ? 'chart__dot chart__dot--hot' : 'chart__dot'} cx={x(values.length - 1)} cy={y(latest)} r={hero ? 4 : 3} />}
      </svg>
      <div className="chart__axis">
        <span>−60 s</span>
        <span className="chart__key">- - {BEARING_LIMITS.warnAt} °C demo limit · scale {LOW}–{HIGH} °C</span>
        <span>now</span>
      </div>
    </figure>
  )
}
