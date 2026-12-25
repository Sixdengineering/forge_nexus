// The Blender model of finishing stand F4: fetched once, on demand. Until it arrives, or if it
// cannot be loaded, procedural stands are shown. Values come from the exported manifest.
import { useSyncExternalStore } from 'react'
import type { Group, Mesh, MeshStandardMaterial } from 'three'
import spec from '../assets/hsm-fm-f4.json'
import url from '../assets/hsm-fm-f4.glb?url'
import { stands } from './assets.ts'

// Stop the roller table at the two outer frames. Loopers support the gaps.
export const entry = stands[0].x - 0.95
export const exit = stands[4].x + 0.95
export const outsideBank = (x: number) => x < entry || x > exit
export const F4_BEARING_HEIGHT = spec.bearingFace[1]

/** Rotating nodes and their signed speeds. Positive is anticlockwise seen from the front; spindles
 * hang under their work rolls and turn with them. Each stand uses its own visual surface speed. */
export const F4_ROLLS = (
  [
    ['Backup_Lower', 1],
    ['Work_Lower', -1],
    ['Work_Upper', 1],
    ['Backup_Upper', -1],
  ] as const
).map(([name, turn]) => ({ node: `F4_Roll_${name}`, radius: spec.rollRadii[name], turn }))

let model: Group | null = null
let requested = false
const listeners = new Set<() => void>()

function prepare(scene: Group) {
  scene.traverse((object) => {
    const mesh = object as Mesh
    if (!mesh.isMesh) return
    mesh.castShadow = mesh.receiveShadow = true
    // Clicks are handled by the stand's simple hit boxes, not by testing 94,000 triangles.
    mesh.raycast = () => {}
    const material = mesh.material as MeshStandardMaterial
    material.fog = false
    // Stronger reflections from the existing hall light panels on machined steel.
    if (/Bearings|Rolls|Metal/.test(material.name)) material.envMapIntensity = 1.45
    for (const map of [material.map, material.normalMap, material.roughnessMap]) if (map) map.anisotropy = 4
  })
}

export function requestF4() {
  if (requested) return
  requested = true
  import('three/examples/jsm/loaders/GLTFLoader.js')
    .then(({ GLTFLoader }) => new GLTFLoader().loadAsync(url))
    .then(({ scene }) => {
      // A partial export should leave all five procedural stands intact.
      for (const name of [...spec.movingNodeIds, 'F4_Label']) {
        if (!scene.getObjectByName(name)) throw new Error('Missing GLB part: ' + name)
      }
      prepare(scene)
      model = scene
      for (const listener of listeners) listener()
    })
    .catch((error) => console.info('F4 model unavailable; keeping the procedural stand.', error))
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

/** The loaded model, or null while the procedural stand is in use. */
export const useF4Model = () => useSyncExternalStore(subscribe, () => model)
