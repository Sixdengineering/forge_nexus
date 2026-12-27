// The application's only 3D canvas. It opens with the outside of the works; the inside of the
// mill is a separate download that is fetched on the way there and joins the same scene.
import { Canvas, useThree } from '@react-three/fiber'
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { drive } from '../plant/stage.ts'
import { Light } from './Light'
import type { SceneProps } from './props.ts'
import { Pace } from './Pace'
import { Probe, Render } from './Render'
import { CameraRig } from './Rig'
import { installShade } from './shade.ts'
import { pixelRatio } from './resolution.ts'
import { underRoof } from './shared.ts'
import { Anchors, Site, Skin } from './Outside'

installShade()

export const loadInterior = () => import('../plant/PlantScene')
const PlantScene = lazy(loadInterior)

type Pacing = { step: number; onStep: (step: number) => void }
type Props = SceneProps & { label: { current: HTMLElement | null } | null; onContextLost: () => void }

function World(props: Props & Pacing) {
  const { mode, inner, quality, reducedMotion, onReady, onSiteReady } = props
  const animate = !reducedMotion
  // Counted so QA can show that telemetry ticks do not re-render the scene.
  const renders = useRef(0)
  renders.current += 1
  const [built, setBuilt] = useState(false)
  // Straight to the line view: the mill comes first and the land around it follows.
  const [outside, setOutside] = useState(mode !== 'line')
  const camera = useThree((state) => state.camera)
  const invalidate = useThree((state) => state.invalidate)
  useEffect(() => {
    if (outside) return
    if (mode !== 'line') return setOutside(true)
    if (!props.open) return
    const timer = window.setTimeout(() => setOutside(true), 900)
    return () => window.clearTimeout(timer)
  }, [outside, mode, props.open])
  useEffect(() => {
    drive.redraw = invalidate
    return () => void (drive.redraw = null)
  }, [invalidate])
  // seen from outside, the interior is prepared behind its doors before they may open
  const [warming, setWarming] = useState(false)
  const markBuilt = useCallback(() => {
    setBuilt(true)
    if (underRoof(camera.position)) onReady()
    else setWarming(true)
  }, [camera, onReady])
  const warmed = useCallback(() => {
    setWarming(false)
    onReady()
  }, [onReady])

  return (
    <>
      <CameraRig {...props} />
      <Light quality={quality} />
      <Skin quality={quality} />
      {outside && <Site quality={quality} animate={animate} onSiteReady={onSiteReady} />}
      {inner && (
        <Suspense fallback={null}>
          <PlantScene {...props} onBuilt={markBuilt} />
        </Suspense>
      )}
      <Anchors campus={mode === 'campus' ? props.campus : null} label={mode === 'journey' ? props.label : null} />
      <Render quality={quality} animate={animate} warm={warming && built} onWarm={warmed} />
      <Pace quality={quality} step={props.step} onStep={props.onStep} />
      <Probe renders={renders} />
    </>
  )
}

export default function WorldCanvas(props: Props) {
  const { onContextLost, quality, reducedMotion, mode } = props
  const [step, setStep] = useState(0)
  useEffect(() => setStep(0), [quality])
  return (
    <Canvas
      aria-label={mode === 'line' ? 'Interactive 3D view of the production line. Use the section buttons below to select equipment.' : 'Interactive 3D view of the steelworks.'}
      aria-hidden={mode === 'journey' || undefined}
      role="img"
      camera={{ fov: 42, near: 0.4, far: 9000 }}
      dpr={pixelRatio(quality, step)}
      shadows="soft"
      // no waiting for scrolling to stop before measuring: the canvas is moved between pages
      resize={{ scroll: false, debounce: 0 }}
      frameloop={reducedMotion ? 'demand' : 'always'}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        // closing the canvas on purpose also loses its context: only a canvas still on the
        // page has really failed
        gl.domElement.addEventListener('webglcontextlost', () => gl.domElement.isConnected && onContextLost())
      }}
    >
      <World {...props} step={step} onStep={setStep} />
    </Canvas>
  )
}
