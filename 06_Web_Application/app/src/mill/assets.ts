// Equipment registry. Selection, camera focus, labels and the panel use only this data, so the
// geometry for an ID can later be swapped for a Blender GLB (see models in Equipment.tsx).
// Layout and sizes are representative, in scene units. They are not plant dimensions.

import { STAND_IDS, type EquipmentId, type StandId } from '../sim/config.ts'

export type { EquipmentId, StandId }
export type AssetId = Exclude<EquipmentId, StandId>

export type Asset = {
  id: AssetId
  label: string
  name: string
  /** centre along the line (x) */
  x: number
  /** footprint along the line and across it */
  length: number
  width: number
  height: number
  role: string
  description: string
  parts: string[]
}

export const PASS_LINE = 1.25

export const assets: Asset[] = [
  {
    id: 'HSM-FUR-01',
    label: 'Furnace',
    name: 'Reheating furnace',
    x: -19,
    length: 7.5,
    width: 4.8,
    height: 4.56,
    role: 'Heats slabs to rolling temperature',
    description: 'Cold slabs pass through the furnace and leave glowing, ready to be rolled.',
    parts: ['Refractory lining', 'Slab skids', 'Burner manifold', 'Discharge door', 'Flue ducts'],
  },
  {
    id: 'HSM-DSC-01',
    label: 'Descaler',
    name: 'Descaler',
    x: -12.6,
    length: 2.8,
    width: 3.4,
    height: 3.16,
    role: 'Removes surface scale',
    description: 'High-pressure water jets clear the oxide layer from the hot slab before rolling.',
    parts: ['Twin spray headers', 'Cutaway hood', 'Pinch rolls', 'Scale collection trough'],
  },
  {
    id: 'HSM-RGH-01',
    label: 'Rougher',
    name: 'Roughing mill',
    x: -8.2,
    length: 3.9,
    width: 4.6,
    height: 4.8,
    role: 'First heavy reduction',
    description: 'A large four-high stand turns the thick slab into a transfer bar.',
    parts: ['Vertical edger', 'Work and backup rolls', 'Hydraulic screwdown', 'Drive spindles and motor'],
  },
  {
    id: 'HSM-FM-01',
    label: 'Finishing mill',
    name: 'Finishing mill',
    x: 0.6,
    length: 9.8,
    width: 4.6,
    height: 4.2,
    role: 'Rolls the strip to final gauge',
    description: 'Five four-high stands in tandem reduce the bar step by step into thin strip.',
    parts: ['Stands F1 to F5', 'Work and backup rolls', 'Drive motors'],
  },
  {
    id: 'HSM-COL-01',
    label: 'Cooling table',
    name: 'Run-out cooling table',
    x: 11.8,
    length: 10,
    width: 3.4,
    height: 3,
    role: 'Controlled water cooling',
    description: 'The strip runs over a long roller table while water from overhead banks cools it.',
    parts: ['Run-out rollers', 'Six cooling headers', 'Water manifold', 'Collection channel'],
  },
  {
    id: 'HSM-COIL-01',
    label: 'Downcoiler',
    name: 'Downcoiler',
    x: 19.6,
    length: 4,
    width: 3.7,
    height: 2.32,
    role: 'Winds the strip into a coil',
    description: 'The cooled strip is wrapped around a mandrel to make a coil for transport.',
    parts: ['Pinch rolls', 'Mandrel', 'Wrapper rolls', 'Coil drive'],
  },
]

export type Stand = Omit<Asset, 'id'> & { id: StandId; parent: AssetId }

/** Child identities of the finishing mill, upstream to downstream. */
export const stands: Stand[] = STAND_IDS.map((id, i) => ({
  id,
  parent: 'HSM-FM-01',
  label: `F${i + 1}`,
  name: `Finishing stand F${i + 1}`,
  x: 0.6 + (i - 2) * 2,
  length: 3.2,
  width: 4.4,
  height: 4.2,
  role: 'Four-high finishing stand',
  description: 'One of five stands in tandem. Each takes the strip a step closer to its final gauge.',
  parts: ['Work rolls', 'Backup rolls', 'Drive motor'],
}))

export const equipment: (Asset | Stand)[] = [...assets, ...stands]
export const findEquipment = (id: EquipmentId) => equipment.find((item) => item.id === id)!
export const isStand = (id: EquipmentId | null): id is StandId => !!id && (STAND_IDS as readonly string[]).includes(id)
