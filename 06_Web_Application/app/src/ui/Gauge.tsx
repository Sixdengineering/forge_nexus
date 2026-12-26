// Segmented semicircular gauge. Segments past the warning limit are amber, past the critical
// limit red; segments above the current value are dimmed. No reading lights nothing.
import type { Primary } from './metrics.ts'

const COUNT = 36

export default function Gauge({ label, value, text, unit, range }: { label: string; value: number | null; text: string; unit: string; range: Primary }) {
  const { low, high, warnAt, criticalAt } = range
  const share = value === null ? -1 : (Math.min(high, Math.max(low, value)) - low) / (high - low)
  const zone = (at: number) => (criticalAt !== undefined && at >= criticalAt ? 'critical' : warnAt !== undefined && at >= warnAt ? 'warning' : 'normal')
  return (
    <figure className="gauge" data-zone={value === null ? 'none' : zone(value)}>
      <svg viewBox="0 0 240 128" aria-hidden="true">
        {Array.from({ length: COUNT }, (_, i) => {
          const t = (i + 0.5) / COUNT
          const angle = Math.PI * (1 - t)
          const [c, s] = [Math.cos(angle), Math.sin(angle)]
          return (
            <line
              key={i}
              className={`gauge__seg gauge__seg--${zone(low + t * (high - low))}`}
              data-lit={t <= share}
              x1={120 + c * 92} y1={120 - s * 92} x2={120 + c * 112} y2={120 - s * 112}
            />
          )
        })}
      </svg>
      <figcaption>
        <span className="gauge__label">{label}</span>
        <span className="gauge__value">
          {text} {value !== null && <small>{unit}</small>}
        </span>
      </figcaption>
    </figure>
  )
}
