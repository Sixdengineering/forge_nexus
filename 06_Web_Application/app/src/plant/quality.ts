// Graphics presets of the line view.
export type Quality = 'performance' | 'balanced' | 'ultra'

export const QUALITY: Record<Quality, { name: string; dpr: number | [number, number]; shadow: number; particles: number; shafts: boolean }> = {
  performance: { name: 'Performance', dpr: 1, shadow: 1024, particles: 0.4, shafts: false },
  balanced: { name: 'Balanced', dpr: [1, 1.5], shadow: 2048, particles: 1, shafts: true },
  ultra: { name: 'Ultra', dpr: [1, 2], shadow: 4096, particles: 1.6, shafts: true },
}
