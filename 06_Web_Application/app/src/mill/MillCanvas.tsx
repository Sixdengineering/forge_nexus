import { CanvasResources } from '../daylight/Bake'
import { Canvas } from '@react-three/fiber'
import PlantScene, { type SceneProps } from '../plant/PlantScene'
import { QUALITY } from '../plant/quality.ts'

type Props = SceneProps & {
  onContextLost: () => void
}

export default function MillCanvas({ onContextLost, ...props }: Props) {
  return (
    <Canvas
      aria-label="Interactive 3D view of the production line. Use the section buttons below to select equipment."
      role="img"
      camera={{ fov: 42, near: 0.4, far: 2400 }}
      dpr={QUALITY[props.quality].dpr}
      shadows="soft"
      frameloop={props.reducedMotion ? 'demand' : 'always'}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener('webglcontextlost', onContextLost)
        // Nothing that casts a shadow moves, so the map is drawn once.
        gl.shadowMap.autoUpdate = false
        gl.shadowMap.needsUpdate = true
      }}
    >
      <PlantScene {...props} />
      <CanvasResources />
    </Canvas>
  )
}
