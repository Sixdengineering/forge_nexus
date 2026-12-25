import { rotors, windingRate } from './coiling.ts'
// Visual behaviour driven by the simulation. It reads the store inside the render loop, so a
// telemetry tick never re-renders React. Positions come from the layout, not from sim data.
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { InstancedMesh, MeshBasicMaterial, Object3D } from 'three'
import { simStore } from '../sim/store.ts'
import { edgerRadius, layout, roughRolls, roughSpeed } from './rollMarks.ts'
import { outsideBank, useF4Model } from './f4.ts'
import { unitBox } from './materials'

/** One instanced draw call: index marks on roll ends and the coil face, turning with the line. */
export function Spinners({ animate }: { animate: boolean }) {
  // The bank turns its own rolls and replaces table rollers within its footprint.
  const model = !!useF4Model()
  const marks = useMemo(
    () => layout().filter((m) => !model || outsideBank(m.x)),
    [model],
  )
  const scene = useThree((state) => state.scene)
  const drive = useRef<{ node: Object3D; axis: 'y' | 'z'; speed: number }[]>([])
  const ref = useRef<InstancedMesh>(null)
  const angle = useRef(0)
  const shafts = useRef<Object3D[]>([])
  const turned = useRef(0)
  const invalidate = useThree((state) => state.invalidate)
  const material = useMemo(() => new MeshBasicMaterial({ color: '#11151b' }), [])
  const dummy = useMemo(() => new Object3D(), [])

  const place = () => {
    for (const { node, axis, speed } of drive.current) node.rotation[axis] = turned.current * speed
    shafts.current.forEach((shaft, i) => { shaft.rotation.z = angle.current * rotors[i].ratio })
    marks.forEach((mark, i) => {
      dummy.position.set(mark.x, mark.y, mark.z)
      // The sign of each speed gives the direction; see rollMarks.ts.
      dummy.rotation.set(0, 0, mark.kind === 'coil' ? angle.current : turned.current * mark.speed)
      dummy.scale.set(mark.length, mark.thickness, 0.02)
      dummy.updateMatrix()
      ref.current!.setMatrixAt(i, dummy.matrix)
    })
    ref.current!.instanceMatrix.needsUpdate = true
  }

  useEffect(() => {
    const dc = scene.getObjectByName('DC-01')!
    shafts.current = rotors.map((_, i) => dc.getObjectByName('DC-rotor-' + i)!)
    const machine = scene.getObjectByName('R1-Housing')!
    drive.current = [
      ...roughRolls.map(({ kind, speed }) => ({
        node: machine.getObjectByName('R1-' + kind)!, axis: 'z' as const, speed,
      })),
      ...[-1, 1].map((side) => ({
        node: machine.getObjectByName('R1-edge-' + side)!, axis: 'y' as const, speed: -side * roughSpeed / edgerRadius,
      })),
    ]
    place()
    ref.current!.computeBoundingSphere()
    invalidate()
    // Local QA reads the drawn angles back from the instance matrices.
    const target = window as unknown as { __coil?: () => number[]; __rough?: () => number[]; __motion?: () => number; __marks?: () => object[] }
    if (import.meta.env.DEV) {
      target.__coil = () => shafts.current.map(s => s.rotation.z)
      target.__rough = () => drive.current.map(({ node, axis }) => node.rotation[axis])
      target.__motion = () => turned.current
      target.__marks = () => {
        const matrix = ref.current!.instanceMatrix.array
        return marks.map((mark, i) => ({ kind: mark.kind, x: mark.x, angle: Math.atan2(matrix[i * 16 + 1], matrix[i * 16]) }))
      }
    }
    return () => {
      delete target.__coil
      delete target.__rough
      delete target.__motion
      delete target.__marks
    }
  }, [marks, scene])

  useEffect(() => () => material.dispose(), [material])

  useFrame((_, delta) => {
    const { paused, current } = simStore.getState()
    if (!animate || paused || !current.lineRunning) return
    angle.current += Math.min(delta, 0.05) * windingRate(current)
    turned.current += Math.min(delta, 0.05)
    place()
  })

  return <instancedMesh key={marks.length} ref={ref} args={[unitBox, material, marks.length]} />
}
