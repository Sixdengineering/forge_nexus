// Visual behaviour driven by the simulation. It reads the store inside the render loop, so a
// telemetry tick never re-renders React. Positions come from the layout, not from sim data.
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { InstancedMesh, MeshBasicMaterial, Object3D } from 'three'
import { simStore } from '../sim/store.ts'
import { layout } from './rollMarks.ts'
import { F4_X, useF4Model } from './f4.ts'
import { unitBox } from './materials'

/** One instanced draw call: index marks on roll ends and the coil face, turning with the line. */
export function Spinners({ animate }: { animate: boolean }) {
  // The F4 model has static bearing covers and turns its own rolls, so it takes no marks.
  const model = !!useF4Model()
  const marks = useMemo(
    () => layout().filter((m) => !model || (m.kind === 'table' ? Math.abs(m.x - F4_X) > 0.75 : m.x !== F4_X)),
    [model],
  )
  const ref = useRef<InstancedMesh>(null)
  const turned = useRef(0)
  const invalidate = useThree((state) => state.invalidate)
  const material = useMemo(() => new MeshBasicMaterial({ color: '#11151b' }), [])
  const dummy = useMemo(() => new Object3D(), [])

  const place = () => {
    marks.forEach((mark, i) => {
      dummy.position.set(mark.x, mark.y, mark.z)
      // The sign of each speed gives the direction; see rollMarks.ts.
      dummy.rotation.set(0, 0, turned.current * mark.speed)
      dummy.scale.set(mark.length, mark.thickness, 0.02)
      dummy.updateMatrix()
      ref.current!.setMatrixAt(i, dummy.matrix)
    })
    ref.current!.instanceMatrix.needsUpdate = true
  }

  useEffect(() => {
    place()
    ref.current!.computeBoundingSphere()
    invalidate()
    // Local QA reads the drawn angles back from the instance matrices.
    const target = window as unknown as { __motion?: () => number; __marks?: () => object[] }
    if (import.meta.env.DEV) {
      target.__motion = () => turned.current
      target.__marks = () => {
        const matrix = ref.current!.instanceMatrix.array
        return marks.map((mark, i) => ({ kind: mark.kind, x: mark.x, angle: Math.atan2(matrix[i * 16 + 1], matrix[i * 16]) }))
      }
    }
    return () => {
      delete target.__motion
      delete target.__marks
    }
  }, [marks])

  useEffect(() => () => material.dispose(), [material])

  useFrame((_, delta) => {
    const { paused, current } = simStore.getState()
    if (!animate || paused || !current.lineRunning) return
    turned.current += Math.min(delta, 0.05)
    place()
  })

  return <instancedMesh key={marks.length} ref={ref} args={[unitBox, material, marks.length]} />
}
