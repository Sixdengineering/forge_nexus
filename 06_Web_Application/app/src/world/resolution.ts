// How finely the picture is drawn when time is short. Pure functions, unit tested.
import { QUALITY, type Quality } from '../plant/quality.ts'

/** Shares of the preset's own resolution. */
export const STEPS = [1, 0.85, 0.72, 0.6]
export const [SLOW, FAST] = [1 / 29, 1 / 52]

/** The pixel ratio for a preset at a step; only Performance goes below one pixel per pixel. */
export function pixelRatio(quality: Quality, step: number, device = window.devicePixelRatio) {
  const own = QUALITY[quality].dpr
  const full = Array.isArray(own) ? Math.min(own[1], Math.max(own[0], device)) : own
  return Math.max(quality === 'performance' ? 0.5 : 1, full * STEPS[step])
}

/** The last step that still makes the picture smaller. */
export function lastStep(quality: Quality, device?: number) {
  let last = 0
  for (let i = 1; i < STEPS.length; i++) if (pixelRatio(quality, i, device) < pixelRatio(quality, i - 1, device)) last = i
  return last
}

/** Decides on the next step from the mean time of a run of frames. */
export function nextStep(step: number, mean: number, calm: number, last: number) {
  if (mean > SLOW) return Math.min(last, step + 1)
  // back up only after a good while of spare time, and one step at a time
  if (mean < FAST && calm >= 8) return Math.max(0, step - 1)
  return Math.min(step, last)
}
