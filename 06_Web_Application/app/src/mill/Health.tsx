// Event markers. Deliberately separate from the cyan selection frame: a filled pad and a
// translucent shell in the event colour, only on the equipment that raised it.
import { useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { MeshBasicMaterial } from 'three'
import type { Alert } from '../sim/engine.ts'
import { alertKey, useSim } from '../sim/useSim.ts'
import { findEquipment, isStand, type EquipmentId } from './assets.ts'
import { Box } from './Equipment'

const COLOR: Record<Alert['kind'], string> = {
  warning: '#ffb020',
  critical: '#e34d57',
  offline: '#5f6875',
}

function Marker({ id, kind, bare }: { id: EquipmentId; kind: Alert['kind']; bare: boolean }) {
  const item = findEquipment(id)
  const length = isStand(id) ? 1.75 : item.length
  const width = isStand(id) ? 3.9 : item.width
  const solid = useMemo(() => new MeshBasicMaterial({ color: COLOR[kind], transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }), [kind])
  const shell = useMemo(() => new MeshBasicMaterial({ color: COLOR[kind], transparent: true, opacity: kind === 'offline' ? 0.62 : 0.36, depthWrite: false, toneMapped: false }), [kind])
  useEffect(
    () => () => {
      solid.dispose()
      shell.dispose()
    },
    [solid, shell],
  )
  return (
    <group position={[item.x, 0, 0]}>
      <Box p={[0, 0.045, 0]} s={[length, 0.02, width]} m={solid} />
      {!bare && <Box p={[0, item.height / 2, 0]} s={[length, item.height, width * 0.82]} m={shell} />}
    </group>
  )
}

export function HealthMarkers({ inspected }: { inspected?: EquipmentId | null }) {
  // Parent summaries appear in text only, so one event is never drawn twice.
  const key = useSim(alertKey)
  const invalidate = useThree((state) => state.invalidate)
  useEffect(() => invalidate(), [key, invalidate])
  return (
    <>
      {key.split(',').filter(Boolean).map((entry) => {
        const [id, kind] = entry.split(':') as [EquipmentId, Alert['kind']]
        return <Marker key={entry} id={id} kind={kind} bare={id === 'HSM-FM-F4' && inspected === id} />
      })}
    </>
  )
}
