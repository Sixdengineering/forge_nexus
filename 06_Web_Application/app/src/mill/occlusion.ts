// Whether a machine stands between the camera and a point, judged against the simple selection
// boxes rather than the detailed geometry: cheap enough for every frame.
import { useThree } from '@react-three/fiber'
import { useCallback, useRef } from 'react'
import { Raycaster, Vector3, type Camera, type Object3D } from 'three'
import type { EquipmentId } from './assets.ts'

const ray = new Raycaster()
const eye = new Vector3()
const towards = new Vector3()

export function useOccluders() {
  const scene = useThree((state) => state.scene)
  const list = useRef<Object3D[]>([])
  return useCallback(() => {
    if (!list.current.length || !list.current[0].parent) {
      list.current = []
      scene.traverse((node) => void (node.userData.occluder && list.current.push(node)))
    }
    return list.current
  }, [scene])
}

export function blocked(occluders: Object3D[], camera: Camera, point: Vector3, own: EquipmentId) {
  camera.getWorldPosition(eye)
  const distance = towards.copy(point).sub(eye).length()
  ray.set(eye, towards.normalize())
  ray.far = distance - 0.3
  // a stand sits inside the finishing mill's box, so neither counts against it
  const inMill = own === 'HSM-FM-01' || own.startsWith('HSM-FM-F')
  return ray.intersectObjects(occluders, false).some(({ object }) => {
    const id = object.userData.occluder as EquipmentId
    if (id === own) return false
    // stand labels sit above one open bank, so its stands never hide each other
    return !(inMill && id.startsWith('HSM-FM-'))
  })
}
