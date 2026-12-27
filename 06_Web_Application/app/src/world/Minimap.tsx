// Flat technical plan drawn from the same site data as the 3D world, in metres.
import type { Ref } from 'react'
import { HALL } from '../plant/layout.ts'
import { BUILDINGS, COOLING_TOWERS, ENTRANCE, FURNACES, GAS_HOLDERS, ROADS, ROUTES, STACKS, TANKS, TRACKS } from './site.ts'

export default function Minimap({ heading }: { heading: Ref<SVGGElement> }) {
  const hall = { x: HALL.from, y: HALL.back, width: HALL.to - HALL.from, height: HALL.front - HALL.back }
  return (
    <figure className="minimap">
      <svg viewBox="-760 -700 1560 1030" role="img" aria-label="Site plan with the hot strip mill highlighted">
        {ROADS.map((r, i) => (
          <rect
            key={i}
            className="minimap__road"
            x={r.x - (r.along === 'x' ? r.length : r.width) / 2}
            y={r.z - (r.along === 'x' ? r.width : r.length) / 2}
            width={r.along === 'x' ? r.length : r.width}
            height={r.along === 'x' ? r.width : r.length}
          />
        ))}
        {TRACKS.map((t) => (
          <line key={t.z} className="minimap__rail" x1={t.x - t.length / 2} x2={t.x + t.length / 2} y1={t.z} y2={t.z} />
        ))}
        {ROUTES.map((r) => (
          <line key={r.id} className="minimap__pipe" x1={r.from[0]} y1={r.from[2]} x2={r.to[0]} y2={r.to[2]} />
        ))}
        {BUILDINGS.map((b) => (
          <rect key={b.id} className="minimap__block" x={b.x - b.w / 2} y={b.z - b.d / 2} width={b.w} height={b.d} />
        ))}
        {[...COOLING_TOWERS, ...STACKS, ...TANKS, ...GAS_HOLDERS, ...FURNACES.map((f) => ({ ...f, r: 14 }))].map((c, i) => (
          <circle key={i} className="minimap__block" cx={c.x} cy={c.z} r={c.r} />
        ))}
        <rect className="minimap__hsm" {...hall} />
        <rect className="minimap__door" x={ENTRANCE.x - 9} y={HALL.front - 4} width={18} height={14} />
        <text className="minimap__name" x={0} y={24} textAnchor="middle">
          HSM
        </text>
        {/* view direction: a wedge that turns with the camera */}
        <g ref={heading}>
          <path className="minimap__view" d="M38 0 l -95 380 h 190 z" />
        </g>
      </svg>
      <figcaption>Site plan · fictional</figcaption>
    </figure>
  )
}
