import { coolingProgress } from './cooling.ts'

// Linear RGB multipliers for the animated strip. Only the coil's closing seam
// shifts toward dark oxide. Bank colours follow the existing cooling profile.
export function stripTint(x: number, relief = 1): [number, number, number] {
  const heat = 1 - coolingProgress(x)
  const t = Math.max(0, Math.min(1, relief))
  const blend = t * t * (3 - 2 * t)
  return [
    0.055 + blend * (0.365 + 0.58 * heat),
    0.043 + blend * (0.022 + 0.935 * heat ** 2),
    0.12 + 0.88 * heat ** 2,
  ]
}
