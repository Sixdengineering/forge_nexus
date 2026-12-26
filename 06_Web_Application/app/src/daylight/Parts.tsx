import { useGLTF } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useMemo, useEffect, type RefObject } from 'react'
import { Group, Mesh, InstancedMesh, Matrix4, Material } from 'three'
import { ramp, type Shot } from '../campus/timeline'
import { stands } from '../mill/assets'
import modules from './modules.glb?url'
import stations from './stations.glb?url'

const positions: Record<string, [number, number, number][]> = {
  Combustion: [[-19, 0, 0]],
  DescalePack: [[-12.6, 0, 0]],
  MillHydraulics: [[-7.85, 0, 0]],
  // Drive side, clear of the chocks and spindles. Rotated local Z spans
  // -4.73 to -3.93, between the receiver pads and the rear stand base.
  StandLube: stands.map(({ x }) => [x, 0, -2.19]),
  HeaderControls: [
    [7.6, 0, 0],
    [9.28, 0, 0],
    [10.96, 0, 0],
    [12.64, 0, 0],
    [14.32, 0, 0],
    [16, 0, 0],
  ],
  MandrelDrive: [[19.6, 0, 0]],
  Portal: [[0, 0, 0]],
  Monitor: [[0, 0, 0]],
  StackAccess: [[0, 0, 0]],
  Viaduct: [[0, 0, 0]],
  Annex: [[0, 0, 0]],
  Freight: Array.from({ length: 9 }, (_, i) => [-34 + i * 6.3, 0, 27.5]),
  Extract: Array.from({ length: 12 }, (_, i) => [-24 + (i % 6) * 9.6, 13.08, i < 6 ? -3.75 : 1.75]),
  Receiver: [-27, -11, 7, 25].map((x) => [x, 0, 10.03]),
  Seats: [],
  Hydraulic: [],
}
for (let x = -39; x <= 39; x += 6) positions[(x - 3) % 18 === 0 ? 'Hydraulic' : 'Seats'].push([x, 0, 16.2])

export function Parts({ parts, studio, shot }: { parts: string; studio?: RefObject<number>; shot?: RefObject<Shot> }) {
  const [a, b] = useGLTF([modules, stations], false, false)
  const { group, mats } = useMemo(() => {
    const nodes = { ...a.nodes, ...b.nodes },
      group = new Group(),
      mats = new Map<Material, Material>()
    for (const name of parts.split(' '))
      nodes[name].traverse((mesh) => {
        if (!(mesh instanceof Mesh)) return
        const original = mesh.material
        if (!mats.has(original)) {
          const mat = original.clone()
          mat.fog = !studio && !parts.includes('Seats')
          mats.set(original, mat)
        }
        const offsets = positions[name]
        const batch = new InstancedMesh(mesh.geometry, mats.get(original)!, offsets.length)
        const pose = new Matrix4()
        if (name === 'StandLube') pose.makeRotationY(Math.PI)
        offsets.forEach(([x, y, z], i) => batch.setMatrixAt(i, pose.setPosition(x, y, z)))
        batch.raycast = () => {}
        batch.receiveShadow = true
        group.add(batch)
      })
    return { group, mats }
  }, [a, b, parts, studio])
  useFrame(() => {
    const opacity = studio ? ramp(0.18, 0.97, studio.current) : 1 - ramp(0.55, 1, shot?.current.studio ?? 0)
    group.visible = opacity > 0
    mats.forEach((mat) => {
      mat.opacity = opacity
      if (mat.transparent !== opacity < 1) {
        mat.transparent = opacity < 1
        mat.needsUpdate = true
      }
    })
  })
  useEffect(
    () => () => {
      mats.forEach((m) => m.dispose())
      group.children.forEach((o) => (o as InstancedMesh).dispose())
    },
    [group, mats],
  )
  return <primitive object={group} dispose={null} />
}
