// Graphics presets, for the whole world.
export type Quality = 'performance' | 'balanced' | 'ultra'

type Preset = {
  name: string
  dpr: number | [number, number]
  /** size of the shadow map that follows the view, and of the still one for the whole site */
  shadow: number
  siteShadow: number
  /** how often a second moving cranes and people refresh their shadows; 0 leaves them out */
  moving: number
  particles: number
  /** steps of the lit air: none, a few, or fine with vapour */
  air: 'none' | 'plain' | 'fine'
  post: boolean
  shimmer: boolean
  /** multiplies the distances at which fine detail is kept */
  reach: number
}

export const QUALITY: Record<Quality, Preset> = {
  performance: { name: 'Performance', dpr: 1, shadow: 1024, siteShadow: 2048, moving: 0, particles: 0.4, air: 'none', post: false, shimmer: false, reach: 0.55 },
  balanced: { name: 'Balanced', dpr: [1, 1.5], shadow: 2048, siteShadow: 4096, moving: 15, particles: 1, air: 'plain', post: true, shimmer: true, reach: 1 },
  ultra: { name: 'Ultra', dpr: [1, 2], shadow: 4096, siteShadow: 8192, moving: 30, particles: 1.6, air: 'fine', post: true, shimmer: true, reach: 1.7 },
}
