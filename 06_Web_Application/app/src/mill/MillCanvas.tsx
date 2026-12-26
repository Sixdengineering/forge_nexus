import { CanvasResources } from '../daylight/Bake'
import { Canvas } from '@react-three/fiber'
import { FOV } from './camera'
import Scene, { type SceneProps } from './Scene'

type Props = SceneProps & {
  onContextLost: () => void
}

export default function MillCanvas({ onContextLost, ...props }: Props) {
  return (
    <Canvas
      aria-label="Interactive 3D view of the production line. Use the section buttons below to select equipment."
      role="img"
      camera={{ fov: FOV, near: 0.5, far: 500 }}
      dpr={[1, 1.75]}
      shadows="soft"
      resize={props.arrive ? { scroll: false, debounce: 0 } : undefined}
      frameloop={props.reducedMotion && !props.arrive ? 'demand' : 'always'}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener('webglcontextlost', onContextLost)
        // Nothing that casts a shadow moves, so the map is drawn once.
        gl.shadowMap.autoUpdate = false
        gl.shadowMap.needsUpdate = true
      }}
    >
      <Scene {...props} />
      <CanvasResources />
    </Canvas>
  )
}
