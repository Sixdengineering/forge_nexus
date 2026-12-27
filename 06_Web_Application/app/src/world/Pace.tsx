// Keeps slow machines moving: when frames take too long for a few seconds, the picture is drawn
// a little smaller, and larger again once there is time to spare. The interface stays sharp.
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import type { Quality } from '../plant/quality.ts'
import { FAST, lastStep, nextStep } from './resolution.ts'

const WINDOW = 40

export function Pace({ quality, step, onStep }: { quality: Quality; step: number; onStep: (step: number) => void }) {
  const run = useRef({ time: 0, frames: 0, calm: 0, settle: 0 })
  const frameloop = useThree((state) => state.frameloop)
  useEffect(() => void Object.assign(run.current, { time: 0, frames: 0, calm: 0, settle: 0 }), [quality, step])
  useFrame((_, delta) => {
    const r = run.current
    // nothing is learnt from loading, a hidden tab or frames drawn on demand
    if (frameloop !== 'always' || delta > 0.4) return void Object.assign(r, { time: 0, frames: 0 })
    if ((r.settle += delta) < 4) return
    r.time += delta
    if (++r.frames < WINDOW) return
    const mean = r.time / r.frames
    r.calm = mean < FAST ? r.calm + 1 : 0
    Object.assign(r, { time: 0, frames: 0 })
    const next = nextStep(step, mean, r.calm, lastStep(quality))
    if (next !== step) onStep(next)
  })
  return null
}
