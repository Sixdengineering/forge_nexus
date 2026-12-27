// Where each worker goes and what they do there. Floor rounds keep to walkways and the strip
// outside the guarding; the others are on the service gallery behind the line.
import type { Step } from './gait.ts'

export type Round = { start: [number, number]; y?: number; speed: number; offset: number; outfit: number; tablet?: boolean; steps: Step[] }

const NORTH = Math.PI
export const ROUNDS: Round[] = [
  // the finishing bay: a round between the guarding and the vehicle aisle
  { start: [27, 10.8], speed: 1.25, offset: 0, outfit: 0, steps: [{ to: [39.5, 10.8] }, { wait: 4.5, act: 'look', face: NORTH }, { to: [45, 11.4] }, { wait: 3, act: 'point', face: NORTH - 0.5 }, { to: [27, 10.8] }, { wait: 5, act: 'stand' }] },
  // the F4 control panel
  { start: [33.6, 8.15], speed: 1.1, offset: 2, outfit: 2, steps: [{ wait: 9, act: 'panel', face: NORTH }, { wait: 5, act: 'look', face: NORTH + 0.9 }, { wait: 8, act: 'panel', face: NORTH }] },
  { start: [46, 22.7], speed: 1.35, offset: 3, outfit: 1, steps: [{ to: [64, 22.7] }, { wait: 3, act: 'look' }, { to: [46, 22.7] }, { wait: 2, act: 'stand' }] },
  { start: [16, 23], speed: 1.1, offset: 7, outfit: 3, tablet: true, steps: [{ wait: 6, act: 'tablet', face: NORTH }, { to: [30, 23] }, { wait: 7, act: 'tablet', face: NORTH }, { to: [16, 23] }] },
  { start: [56, 11.6], speed: 1.15, offset: 11, outfit: 1, tablet: true, steps: [{ wait: 8, act: 'tablet', face: NORTH + 0.6 }, { to: [66, 11.6] }, { wait: 4, act: 'look' }, { to: [56, 11.6] }] },
  { start: [-96, 22.6], speed: 1.3, offset: 5, outfit: 0, steps: [{ to: [-72, 22.6] }, { wait: 4, act: 'look', face: NORTH }, { to: [-96, 22.6] }, { wait: 3, act: 'stand' }] },
  { start: [108, 22.6], speed: 1.2, offset: 13, outfit: 2, steps: [{ to: [132, 22.6] }, { wait: 5, act: 'point', face: NORTH }, { to: [108, 22.6] }] },
  { start: [-196, 22.8], speed: 1.2, offset: 4, outfit: 3, steps: [{ to: [-180, 22.8] }, { wait: 6, act: 'look', face: NORTH }, { to: [-196, 22.8] }] },
  { start: [206, 22.8], speed: 1.25, offset: 9, outfit: 1, steps: [{ to: [218, 22.8] }, { wait: 5, act: 'look', face: NORTH }, { to: [206, 22.8] }] },
  // on the service gallery behind the line
  { start: [32, -27.3], y: 8.05, speed: 1.1, offset: 6, outfit: 0, steps: [{ to: [52, -27.3] }, { wait: 6, act: 'look', face: 0 }, { to: [32, -27.3] }, { wait: 3, act: 'stand' }] },
  { start: [-120, -27.3], y: 8.05, speed: 1.2, offset: 15, outfit: 2, steps: [{ to: [-104, -27.3] }, { wait: 5, act: 'tablet' }, { to: [-120, -27.3] }], tablet: true },
  { start: [-4.6, 23.1], speed: 1, offset: 1, outfit: 3, tablet: true, steps: [{ wait: 12, act: 'tablet', face: NORTH - 0.7 }, { wait: 5, act: 'look', face: NORTH }] },
]

