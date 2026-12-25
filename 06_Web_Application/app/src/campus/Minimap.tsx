// Flat technical plan drawn from the same layout as the 3D campus.
import type { Ref } from 'react'
import { chimneys, coolingTowers, HSM, pipeRuns, RAIL_Z, roads, tanks, warehouses } from './layout.ts'

export default function Minimap({ heading }: { heading: Ref<SVGGElement> }) {
  return (
    <figure className="minimap">
      <svg viewBox="-70 -48 144 86" role="img" aria-label="Site plan with the hot strip mill highlighted">
        {roads.map((r, i) => (
          <rect
            key={i}
            className="minimap__road"
            x={r.x - (r.along === 'x' ? r.length : r.width) / 2}
            y={r.z - (r.along === 'x' ? r.width : r.length) / 2}
            width={r.along === 'x' ? r.length : r.width}
            height={r.along === 'x' ? r.width : r.length}
          />
        ))}
        {RAIL_Z.map((z) => (
          <line key={z} className="minimap__rail" x1="-70" x2="74" y1={z} y2={z} />
        ))}
        {pipeRuns.map((p, i) => (
          <line
            key={i}
            className="minimap__pipe"
            x1={p.along === 'x' ? p.x - p.length / 2 : p.x}
            x2={p.along === 'x' ? p.x + p.length / 2 : p.x}
            y1={p.along === 'z' ? p.z - p.length / 2 : p.z}
            y2={p.along === 'z' ? p.z + p.length / 2 : p.z}
          />
        ))}
        {warehouses.map((b) => (
          <rect key={b.id} className="minimap__block" x={b.x - b.w / 2} y={b.z - b.d / 2} width={b.w} height={b.d} />
        ))}
        {[...coolingTowers, ...chimneys, ...tanks].map((c, i) => (
          <circle key={i} className="minimap__block" cx={c.x} cy={c.z} r={c.r} />
        ))}
        <rect className="minimap__hsm" x={HSM.x - HSM.w / 2 - 6} y={HSM.z - HSM.d / 2} width={HSM.w + 6} height={HSM.d} />
        <text className="minimap__name" x={HSM.x - 3} y={HSM.z + 2.5} textAnchor="middle">
          HSM
        </text>
        {/* view direction: a wedge that turns with the camera */}
        <g ref={heading}>
          <path className="minimap__view" d={`M${HSM.x} ${HSM.z} l -9 36 h 18 z`} />
        </g>
      </svg>
      <figcaption>Site plan · fictional</figcaption>
    </figure>
  )
}
