// One reading over the last 60 simulated seconds, with its demo limit where it has one.
import { useId } from 'react'
import { SIM } from '../sim/config.ts'
import type { EquipmentId } from '../mill/assets.ts'
import { useSim } from '../sim/useSim.ts'
import type { Primary } from './metrics.ts'

const W = 280
const H = 72
const x = (i: number) => 4 + (i / (SIM.historySeconds - 1)) * (W - 8)

type Props = { id: EquipmentId; range: Primary; label: string; unit: string; hero?: boolean }

export default function Trend({ id, range, label, unit, hero = false }: Props) {
  const clip = useId()
  const history = useSim((s) => s.history)
  const { key, low, high, warnAt } = range
  const y = (value: number) => H - ((Math.min(high, Math.max(low, value)) - low) / (high - low)) * H
  const values = history.map((snap) => snap.equipment[id].readings.find((r) => r.key === key)?.value ?? null)
  const points = values.flatMap((v, i) => (v === null ? [] : [`${x(i).toFixed(1)},${y(v).toFixed(1)}`])).join(' ')
  const latest = values.at(-1)
  // spoken as it is shown elsewhere, not as a raw number
  const now = history.at(-1)?.equipment[id].readings.find((r) => r.key === key)
  const spoken = latest == null ? 'no data' : latest.toFixed(now!.digits)
  const limit = warnAt === undefined ? null : y(warnAt)
  const hot = latest != null && warnAt !== undefined && latest >= warnAt
  return (
    <figure className={hero ? 'chart chart--hero' : 'chart'}>
      <figcaption>
        {warnAt !== undefined && <span className="chart__threshold">{warnAt} {unit} demo limit</span>}
        <span>Last 60 s (simulated)</span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${label} history, now ${spoken} ${unit}${warnAt === undefined ? '' : `; demo limit ${warnAt} ${unit}`}`}>
        <rect className="chart__frame" x="0" y="0" width={W} height={H} />
        {[0.25, 0.5, 0.75].map((at) => <line key={at} className="chart__grid" x1="0" x2={W} y1={H * at} y2={H * at} />)}
        {limit !== null && <line className="chart__limit" x1="0" x2={W} y1={limit} y2={limit} />}
        {limit !== null && (
          <>
            <clipPath id={`${clip}a`}><rect x="0" y="-10" width={W} height={limit + 10} /></clipPath>
            <clipPath id={`${clip}b`}><rect x="0" y={limit} width={W} height={H - limit + 10} /></clipPath>
          </>
        )}
        <polyline className="chart__line chart__line--below" clipPath={limit === null ? undefined : `url(#${clip}b)`} points={points} />
        {limit !== null && <polyline className="chart__line chart__line--above" clipPath={`url(#${clip}a)`} points={points} />}
        {hero && latest != null && <circle className={hot ? 'chart__pulse chart__pulse--hot' : 'chart__pulse'} cx={x(values.length - 1)} cy={y(latest)} r="4" />}
        {latest != null && <circle className={hot ? 'chart__dot chart__dot--hot' : 'chart__dot'} cx={x(values.length - 1)} cy={y(latest)} r={hero ? 4 : 3} />}
      </svg>
      <div className="chart__axis">
        <span>−60 s</span>
        <span className="chart__key">scale {low}–{high} {unit}</span>
        <span>now</span>
      </div>
    </figure>
  )
}
