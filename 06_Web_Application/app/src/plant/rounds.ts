// Where each worker goes and what they do there. Floor rounds keep to walkways and the strip
// outside the guarding, clear of machines and of the ground that suspended loads pass over.
// Others are on the service gallery behind the line, and on the footway in front of the hall.
import { FOOTWAY } from '../world/site.ts'
import type { Step } from './gait.ts'

export type Round = { start: [number, number]; y?: number; speed: number; offset: number; outfit: number; tablet?: boolean; steps: Step[] }

const NORTH = Math.PI
const GALLERY = 8.06
export const ROUNDS: Round[] = [
  // nobody stands between the fence and the line: rounds keep to the walkway and the observation points
  { start: [36, 20.6], speed: 1.2, offset: 0, outfit: 0, steps: [{ wait: 6, act: 'look', face: NORTH }, { to: [46, 20.6] }, { wait: 4, act: 'point', face: NORTH - 0.5 }, { to: [36, 20.6] }] },
  // in the control pulpit: one at the desk, one watching the mill and talking
  { start: [-7.6, 24.25], y: 4.25, speed: 1, offset: 2, outfit: 2, steps: [{ wait: 14, act: 'panel', face: NORTH }, { wait: 5, act: 'look', face: NORTH + 0.7 }, { wait: 9, act: 'panel', face: NORTH }] },
  { start: [-4.3, 24.35], y: 4.25, speed: 0.9, offset: 17, outfit: 3, steps: [{ wait: 9, act: 'look', face: NORTH - 0.4 }, { to: [-3.2, 24.35] }, { wait: 8, act: 'panel', face: NORTH }, { to: [-4.3, 24.35] }, { wait: 6, act: 'talk', face: Math.PI / 2 }] },
  { start: [48, 21.4], speed: 1.35, offset: 3, outfit: 1, steps: [{ to: [84, 21.4] }, { wait: 3, act: 'look' }, { to: [48, 21.4] }, { wait: 2.5, act: 'stand' }] },
  // signaller for the roll crane, well out of the way of the load
  { start: [12, 22.4], speed: 1.1, offset: 7, outfit: 3, steps: [{ wait: 9, act: 'signal', face: 0.35 }, { to: [30, 22.4] }, { wait: 9, act: 'signal', face: -0.2 }, { to: [12, 22.4] }] },
  { start: [150, 21.4], speed: 1.15, offset: 11, outfit: 4, tablet: true, steps: [{ wait: 8, act: 'tablet', face: NORTH + 0.6 }, { to: [168, 21.4] }, { wait: 6, act: 'tablet', face: NORTH }, { to: [150, 21.4] }] },
  { start: [-101.5, 17], speed: 1.3, offset: 5, outfit: 0, steps: [{ to: [-84.5, 17] }, { to: [-80, 21.4] }, { to: [-60, 21.4] }, { wait: 4, act: 'look', face: NORTH }, { to: [-80, 21.4] }, { to: [-84.5, 17] }, { to: [-101.5, 17] }, { wait: 3, act: 'stand' }] },
  { start: [-150, 21.4], speed: 1.15, offset: 8.5, outfit: 5, tablet: true, steps: [{ wait: 7, act: 'tablet', face: NORTH }, { to: [-132, 21.4] }, { wait: 5, act: 'look', face: NORTH }, { to: [-150, 21.4] }] },
  { start: [96, 21.4], speed: 1.2, offset: 13, outfit: 2, steps: [{ to: [115, 21.4] }, { to: [119.5, 17] }, { to: [134, 17] }, { wait: 5, act: 'point', face: NORTH }, { to: [119.5, 17] }, { to: [115, 21.4] }, { to: [96, 21.4] }] },
  { start: [-196, 21.4], speed: 1.2, offset: 4, outfit: 3, steps: [{ to: [-176, 21.4] }, { wait: 6, act: 'look', face: NORTH }, { to: [-196, 21.4] }] },
  { start: [187, 14.7], speed: 1.2, offset: 9, outfit: 1, steps: [{ wait: 8, act: 'look', face: NORTH + 0.3 }, { to: [187, 21.4] }, { to: [206, 21.4] }, { wait: 5, act: 'look', face: NORTH }, { to: [187, 21.4] }, { to: [187, 14.7] }] },
  // on the service gallery behind the line
  { start: [32, -27.4], y: GALLERY, speed: 1.1, offset: 6, outfit: 5, steps: [{ to: [52, -27.4] }, { wait: 6, act: 'look', face: 0 }, { to: [32, -27.4] }, { wait: 3, act: 'stand' }] },
  { start: [-120, -27.4], y: GALLERY, speed: 1.2, offset: 15, outfit: 2, steps: [{ to: [-104, -27.4] }, { wait: 5, act: 'tablet' }, { to: [-120, -27.4] }], tablet: true },
  { start: [-14.4, 27], speed: 1, offset: 1, outfit: 4, tablet: true, steps: [{ wait: 12, act: 'tablet', face: NORTH - 0.7 }, { wait: 5, act: 'look', face: NORTH }] },
]

const PATH = 0.055
const z = FOOTWAY.z
/** In front of the hall: on the marked footway, and on foot at the entrance. */
export const OUTSIDE: Round[] = [
  { start: [160, z], y: PATH, speed: 1.3, offset: 6, outfit: 1, steps: [{ to: [98, z] }, { wait: 3, act: 'look', face: NORTH }, { to: [160, z] }, { wait: 2, act: 'stand' }] },
  { start: [100, z - 0.6], y: PATH, speed: 1.2, offset: 19, outfit: 0, steps: [{ to: [30, z - 0.6] }, { wait: 3, act: 'stand' }, { to: [100, z - 0.6] }, { wait: 4, act: 'look', face: NORTH + 0.4 }] },
  // two people talking beside the way in, and one checking the door
  { start: [124.6, 51.6], y: 0.035, speed: 1.1, offset: 3, outfit: 3, steps: [{ wait: 14, act: 'talk', face: Math.PI / 2 }, { wait: 5, act: 'look', face: Math.PI / 2 - 0.3 }] },
  { start: [126, 51.8], y: 0.035, speed: 1.1, offset: 11, outfit: 5, steps: [{ wait: 6, act: 'look', face: -Math.PI / 2 }, { wait: 12, act: 'talk', face: -Math.PI / 2 }] },
  { start: [100.6, 48.8], y: 0.035, speed: 1.05, offset: 8, outfit: 4, tablet: true, steps: [{ wait: 10, act: 'tablet', face: NORTH }, { wait: 4, act: 'look', face: NORTH - 0.5 }] },
  { start: [212, z], y: PATH, speed: 1.25, offset: 27, outfit: 2, steps: [{ to: [176, z] }, { wait: 4, act: 'point', face: NORTH }, { to: [212, z] }] },
]
