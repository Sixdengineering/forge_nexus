import { CanvasResources } from '../daylight/Bake'
import { Canvas } from '@react-three/fiber'
import PlantScene, { type SceneProps } from '../plant/PlantScene'
import { QUALITY } from '../plant/quality.ts'

type Props = SceneProps & {
  /** loaded but off screen: draw nothing */
  idle: boolean
  onContextLost: () => void
}

export default function MillCanvas({ onContextLost, idle, ...props }: Props) {
  return (
    <Canvas
      aria-label="Interactive 3D view of the production line. Use the section buttons below to select equipment."
      role="img"
      camera={{ fov: 42, near: 0.4, far: 2400 }}
      dpr={QUALITY[props.quality].dpr}
      shadows="soft"
      // no waiting for scrolling to stop before measuring: the canvas is moved between pages
      resize={{ scroll: false, debounce: 0 }}
      frameloop={idle ? 'never' : props.reducedMotion && !props.journey ? 'demand' : 'always'}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        // closing the canvas on purpose also loses its context: only a canvas still on the
        // page has really failed
        gl.domElement.addEventListener('webglcontextlost', () => gl.domElement.isConnected && onContextLost())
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
