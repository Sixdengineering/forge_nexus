// The steelworks in metres, on the mill hall's own grid: x runs down the line, +z is the front.
// The 600 x 72 m hall (plant/layout.ts) is the fixed point and everything else is placed round
// it, so the outside and the inside are one place. Fictional layout. Pure data: no three.js.
import { HALL } from '../plant/layout.ts'

/** The ground covered by the contact-shade map and the far shadow map. */
export const SITE = { x0: -1100, x1: 1100, z0: -1050, z1: 650 }

/** The way in: a real opening in bay 28 of the front wall, on the hall's column grid. */
export const ENTRANCE = {
  bay: 28,
  x: 112.5,
  /** clear opening between the bay's columns */
  width: 12,
  height: 11.4,
  z: HALL.front,
  sill: 0,
}
/** Number painted on each 15 m bay, from the furnace end. Shared by both faces of the wall. */
export const bayNumber = (x: number) => Math.floor((x - HALL.from) / HALL.bay) + 1

/** Openings in the end walls: slabs roll in from the caster, coils leave for finishing. */
export const PORTS = {
  slabs: { x: HALL.from, z: 0, width: 6.4, height: 6.2 },
  coils: { x: HALL.to, z: 8.5, width: 5.6, height: 5.4 },
}

export type Roof = 'gable' | 'monitor' | 'saw' | 'flat' | 'multi'
export type Building = {
  id: string
  name: string
  /** centre, footprint and eave height */
  x: number
  z: number
  w: number
  d: number
  h: number
  roof: Roof
  /** the ridge runs along this axis */
  along?: 'x' | 'z'
  wall?: string
  top?: string
  /** share of the wall that is glazed, 0 to 1 */
  glazed?: number
  spans?: number
}

const SILVER = '#9aa3a8'
const PALE = '#b9bcb8'
const CHARCOAL = '#4b545c'
const SLATE = '#66727b'
const SAGE = '#6d7a66'
const RUSTY = '#7c6455'

export const BUILDINGS: Building[] = [
  // upstream: steelmaking and casting feed the mill's west end
  { id: 'CC-01', name: 'Continuous caster', x: -432, z: -6, w: 190, d: 128, h: 36, roof: 'monitor', wall: SLATE, glazed: 0.5 },
  { id: 'SMS-01', name: 'Steelmaking shop', x: -622, z: -44, w: 170, d: 150, h: 58, roof: 'monitor', wall: CHARCOAL, glazed: 0.3 },
  { id: 'SMS-02', name: 'Converter tower', x: -636, z: -66, w: 74, d: 60, h: 84, roof: 'flat', wall: CHARCOAL, glazed: 0.2 },
  { id: 'SCR-01', name: 'Scrap bay', x: -640, z: 54, w: 150, d: 38, h: 24, roof: 'gable', wall: RUSTY },
  // behind the hall: drives, water and power
  { id: 'MTR-01', name: 'Main drive house', x: 25, z: -41.5, w: 112, d: 22, h: 15, roof: 'flat', wall: PALE, glazed: 0.35 },
  { id: 'PMP-01', name: 'Descaling pump house', x: -172, z: -40.5, w: 46, d: 20, h: 10, roof: 'flat', wall: SAGE, glazed: 0.2 },
  { id: 'WTP-01', name: 'Water treatment', x: -232, z: -92, w: 38, d: 24, h: 10, roof: 'gable', wall: PALE, glazed: 0.2 },
  { id: 'SUB-01', name: 'Switch house', x: 196, z: -52, w: 52, d: 16, h: 9, roof: 'flat', wall: PALE, glazed: 0.1 },
  // cold side
  { id: 'CRM-01', name: 'Cold rolling mill', x: 188, z: -196, w: 228, d: 112, h: 25, roof: 'saw', wall: SILVER, glazed: 0.4 },
  { id: 'FIN-01', name: 'Coil finishing', x: 446, z: -12, w: 206, d: 108, h: 21, roof: 'multi', spans: 3, wall: SILVER, glazed: 0.35, along: 'x' },
  { id: 'GAL-01', name: 'Galvanising line', x: 486, z: -178, w: 196, d: 66, h: 27, roof: 'monitor', wall: PALE, glazed: 0.3 },
  { id: 'GAL-02', name: 'Annealing tower', x: 540, z: -178, w: 34, d: 44, h: 58, roof: 'flat', wall: SAGE, glazed: 0.25 },
  { id: 'SHP-01', name: 'Coil dispatch', x: 706, z: -60, w: 184, d: 130, h: 18, roof: 'multi', spans: 4, wall: SLATE, glazed: 0.2, along: 'x' },
  // front of the works: shops, stores and offices
  { id: 'RSH-01', name: 'Roll shop', x: -186, z: 136, w: 132, d: 46, h: 17, roof: 'gable', wall: SAGE, glazed: 0.45 },
  { id: 'STO-01', name: 'Central stores', x: -46, z: 134, w: 96, d: 40, h: 12, roof: 'gable', wall: SILVER, glazed: 0.15 },
  { id: 'MNT-01', name: 'Maintenance shop', x: -352, z: 138, w: 118, d: 50, h: 19, roof: 'multi', spans: 2, wall: SLATE, glazed: 0.35, along: 'x' },
  { id: 'OFF-01', name: 'Mill offices', x: 40, z: 121, w: 46, d: 16, h: 13.5, roof: 'flat', wall: PALE, glazed: 0.8 },
  { id: 'LAB-01', name: 'Laboratory', x: 40, z: 150, w: 34, d: 14, h: 8, roof: 'flat', wall: PALE, glazed: 0.6 },
  // plate and slab side, further back
  { id: 'PLT-01', name: 'Plate mill', x: -470, z: -262, w: 330, d: 84, h: 26, roof: 'monitor', wall: SILVER, glazed: 0.4 },
  { id: 'BAR-01', name: 'Bar and section mill', x: -540, z: -356, w: 340, d: 62, h: 21, roof: 'gable', wall: SAGE, glazed: 0.3 },
  { id: 'OXY-01', name: 'Air separation', x: 146, z: -330, w: 42, d: 24, h: 14, roof: 'flat', wall: PALE, glazed: 0.1 },
  // iron and power, on the skyline
  { id: 'CST-01', name: 'Cast house A', x: -196, z: -486, w: 74, d: 46, h: 24, roof: 'monitor', wall: RUSTY },
  { id: 'CST-02', name: 'Cast house B', x: -20, z: -520, w: 74, d: 46, h: 24, roof: 'monitor', wall: RUSTY },
  { id: 'STK-01', name: 'Stock house', x: -108, z: -640, w: 210, d: 28, h: 26, roof: 'gable', wall: SLATE },
  { id: 'SIN-01', name: 'Sinter plant', x: -430, z: -640, w: 180, d: 44, h: 38, roof: 'monitor', wall: RUSTY },
  { id: 'PWR-01', name: 'Power station', x: 470, z: -478, w: 126, d: 62, h: 46, roof: 'flat', wall: SLATE, glazed: 0.3 },
  { id: 'PWR-02', name: 'Turbine hall', x: 470, z: -428, w: 126, d: 36, h: 27, roof: 'gable', wall: SILVER, glazed: 0.4 },
  // outer works, partly beyond the frame
  { id: 'TUB-01', name: 'Tube works', x: 790, z: -300, w: 230, d: 96, h: 20, roof: 'multi', spans: 3, wall: SILVER, along: 'x', glazed: 0.2 },
  { id: 'WHS-01', name: 'East warehouse', x: 830, z: 134, w: 210, d: 78, h: 16, roof: 'multi', spans: 3, wall: PALE, along: 'x' },
  { id: 'WHS-02', name: 'South warehouse', x: 820, z: 210, w: 180, d: 60, h: 14, roof: 'gable', wall: SLATE },
  { id: 'WHS-03', name: 'West store', x: -560, z: 178, w: 170, d: 60, h: 15, roof: 'gable', wall: SILVER },
  { id: 'WHS-04', name: 'Refractory store', x: -820, z: 160, w: 130, d: 60, h: 18, roof: 'multi', spans: 2, wall: RUSTY, along: 'x' },
  { id: 'FRG-01', name: 'Forge', x: -880, z: -72, w: 150, d: 88, h: 28, roof: 'monitor', wall: CHARCOAL, glazed: 0.3 },
  { id: 'FRG-02', name: 'Heavy plate finishing', x: -900, z: -300, w: 210, d: 80, h: 22, roof: 'monitor', wall: SLATE, glazed: 0.25 },
]

export type Round = { x: number; z: number; r: number; h: number }
export const COOLING_TOWERS: Round[] = [
  { x: 640, z: -520, r: 36, h: 92 },
  { x: 742, z: -500, r: 36, h: 92 },
  { x: 700, z: -610, r: 36, h: 92 },
]
export const STACKS: (Round & { band?: boolean })[] = [
  { x: 440, z: -516, r: 4.4, h: 138, band: true },
  { x: 500, z: -516, r: 4.4, h: 138, band: true },
  { x: -430, z: -684, r: 4.8, h: 124, band: true },
  { x: 214, z: -590, r: 3.4, h: 104 },
  { x: 300, z: -590, r: 3.4, h: 104 },
  { x: -700, z: -84, r: 3, h: 98 },
  { x: -224, z: -24, r: 1.9, h: 62 },
  { x: -470, z: -314, r: 2.4, h: 66 },
]
export const FURNACES = [
  { x: -196, z: -544, h: 78 },
  { x: -20, z: -578, h: 86 },
]
export const GAS_HOLDERS: Round[] = [
  { x: 366, z: -345, r: 29, h: 62 },
  { x: 424, z: -330, r: 20, h: 44 },
]
export const TANKS: Round[] = [
  { x: -300, z: -90, r: 9, h: 12 }, { x: -278, z: -90, r: 9, h: 12 },
  { x: 102, z: -330, r: 7, h: 18 }, { x: 84, z: -330, r: 7, h: 18 }, { x: 66, z: -330, r: 7, h: 18 },
  { x: 626, z: 42, r: 11, h: 11 }, { x: 654, z: 42, r: 11, h: 11 }, { x: 682, z: 42, r: 11, h: 11 },
]
export const CLARIFIERS: Round[] = [
  { x: -118, z: -96, r: 19, h: 3.2 }, { x: -72, z: -96, r: 19, h: 3.2 },
  { x: 262, z: 224, r: 15, h: 3 }, { x: 298, z: 236, r: 12, h: 3 },
]
/** Induced-draught cooling cells, in rows along x. */
export const COOLING_CELLS = [
  { x: 262, z: 118, n: 6, pitch: 13, h: 11 },
  { x: -10, z: -98, n: 7, pitch: 13, h: 11 },
]

export type Strip = { x: number; z: number; length: number; width: number; along: 'x' | 'z' }
export const ROADS: Strip[] = [
  { x: 0, z: 82, length: 2000, width: 10, along: 'x' },
  { x: 0, z: -132, length: 1900, width: 9, along: 'x' },
  { x: 0, z: -400, length: 1900, width: 9, along: 'x' },
  { x: 321, z: -60, length: 720, width: 9, along: 'z' },
  { x: -277, z: 132, length: 100, width: 8, along: 'z' },
  { x: 600, z: 50, length: 520, width: 8, along: 'z' },
  { x: -742, z: -40, length: 760, width: 9, along: 'z' },
]
/** Paved apron from the road to the entrance, and the marked way for people on foot. */
export const APRON = { x0: 88, x1: 137, z0: HALL.front, z1: 77 }
export const FOOTWAY = { z: 57, width: 2.4, x0: -290, x1: 290 }

/** Track centre lines. The four through tracks run on into the hills at both ends. */
export const TRACKS: Strip[] = [
  ...[268, 273.5, 281, 286.5].map((z): Strip => ({ x: 0, z, length: 4340, width: 1.435, along: 'x' })),
  ...[-150, -154.8].map((z): Strip => ({ x: -520, z, length: 800, width: 1.435, along: 'x' })),
]

/** Long elevated routes: [from, to] in plan, with the height of the deck at each end. */
export type Route = { id: string; kind: 'conveyor' | 'pipes'; from: [number, number, number]; to: [number, number, number] }
export const ROUTES: Route[] = [
  // raw material comes in from the south-east; the journey comes down beside it
  { id: 'C1', kind: 'conveyor', from: [742, 58, 620], to: [334, 31, 226] },
  { id: 'C2', kind: 'conveyor', from: [334, 31, 226], to: [334, 36, -300] },
  { id: 'C3', kind: 'conveyor', from: [334, 36, -300], to: [-4, 34, -640] },
  { id: 'C4', kind: 'conveyor', from: [-212, 30, -640], to: [-196, 74, -556] },
  { id: 'C5', kind: 'conveyor', from: [-40, 30, -640], to: [-24, 80, -590] },
  { id: 'P1', kind: 'pipes', from: [-330, 9.4, 64], to: [330, 9.4, 64] },
  { id: 'P2', kind: 'pipes', from: [-360, 12, -118], to: [320, 12, -118] },
  { id: 'P3', kind: 'pipes', from: [310, 12, -118], to: [310, 12, -330] },
  { id: 'P4', kind: 'pipes', from: [-150, 14, -420], to: [420, 14, -420] },
]
/** Where the front pipe bridge climbs over the way in: [x0, x1, height of its underside]. */
export const OVER_ENTRANCE = { x0: 78, x1: 166, deck: 17.2 }

export const TRANSFER_TOWERS = [
  { x: 334, z: 226, w: 13, d: 13, h: 44 },
  { x: 334, z: -300, w: 13, d: 13, h: 46 },
  { x: 742, z: 620, w: 13, d: 13, h: 66 },
]

/** Open yards with gantry cranes: slabs beside the caster, coils beside finishing. */
export const YARDS = [
  { id: 'slab', x0: -330, x1: 70, z0: -238, z1: -160, h: 15, cranes: [-270, -150, -36] },
  { id: 'coil', x0: 356, x1: 566, z0: 92, z1: 138, h: 13, cranes: [420, 520] },
]
export const PILES = [
  { x: -760, z: -700, w: 220, d: 46, h: 17, tone: '#5b3a2c' },
  { x: -760, z: -770, w: 220, d: 46, h: 15, tone: '#47352c' },
  { x: -760, z: -840, w: 220, d: 46, h: 18, tone: '#33302f' },
  { x: 60, z: -820, w: 300, d: 50, h: 17, tone: '#2b2a2a' },
  { x: 60, z: -900, w: 300, d: 50, h: 15, tone: '#6a4c39' },
]

/** Belts and clumps of trees: [x, z, spread along x, spread along z, count]. */
export const TREES: [number, number, number, number, number][] = [
  [0, 330, 1900, 44, 330], [0, 395, 2100, 70, 330], [-300, 205, 520, 12, 58], [96, 204, 130, 26, 26], [262, 180, 66, 16, 12],
  [22, 101, 150, 5, 15], [-190, 101, 190, 5, 20], [-400, 101, 130, 5, 13], [252, 102, 60, 6, 8], [-20, 176, 120, 14, 22],
  [900, 330, 340, 60, 90], [-960, 60, 60, 420, 80], [980, -120, 60, 460, 90], [0, -985, 1700, 60, 190], [-1000, -500, 70, 640, 110], [1000, -640, 70, 560, 110],
]

/** Walls a camera on foot height must not pass: used by the route test. */
export function insideBuilding(x: number, y: number, z: number, margin = 2) {
  return BUILDINGS.find((b) => Math.abs(x - b.x) < b.w / 2 + margin && Math.abs(z - b.z) < b.d / 2 + margin && y < b.h + 6 + margin)
}
