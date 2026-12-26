import { useGLTF } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useRef, type RefObject } from 'react'
import { Mesh, MeshStandardMaterial } from 'three'
import { ramp, type Shot } from '../campus/timeline'
import url from './works.glb?url'

const ignore = () => {}
// All three baked meshes share one cached file. Their parents supply the
// real roof and wall transforms, including a mid-transition reversal.
export function Works({
  name,
  shot,
  studio,
}: {
  name: 'Eaves' | 'Doors' | 'Flues'
  shot?: RefObject<Shot>
  studio?: RefObject<number>
}) {
  const { nodes } = useGLTF(url, false, false)
  const material = useRef<MeshStandardMaterial>(null)
  useFrame(() => {
    const m = material.current!
    const opacity =
      name === 'Flues' ? (studio ? ramp(0.22, 0.85, studio.current) : 1) : 1 - ramp(0.55, 1, shot?.current.studio ?? 0)
    m.opacity = opacity
    m.visible = opacity > 0.001
    if (m.transparent !== opacity < 1) {
      m.transparent = opacity < 1
      m.needsUpdate = true
    }
  })
  return (
    <mesh geometry={(nodes[name] as Mesh).geometry} receiveShadow raycast={ignore}>
      <meshStandardMaterial ref={material} vertexColors metalness={0.49} roughness={0.42} fog={name !== 'Flues'} />
    </mesh>
  )
}
