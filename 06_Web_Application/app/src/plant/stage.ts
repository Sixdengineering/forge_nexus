// The one world shared by the journey, the campus view and the line view. Whichever page is up
// offers a place for its canvas and says how to drive it; the canvas itself (see PlantHost) is
// only moved, so camera, light, clock, people and production carry straight across. No three.js.
import { useSyncExternalStore, type RefObject } from 'react'
import type { EquipmentId } from '../sim/config.ts'
import type { LineProps } from '../world/props.ts'
import type { Quality } from './quality.ts'

export type CampusProps = {
  resetCount: number
  /** set once the visitor asks to go in: the camera flies through the door */
  entering: boolean
  label: RefObject<HTMLElement | null>
  heading: RefObject<SVGGElement | null>
  onEntered: () => void
}

export type Stage = {
  owner: 'journey' | 'campus' | 'line' | null
  slot: HTMLElement | null
  /** how the line view and the campus view want it driven */
  line: LineProps | null
  campus: CampusProps | null
  quality: Quality
  /** the canvas is wanted: set by the first page that shows it, then kept */
  wanted: boolean
  /** the inside of the mill is wanted; fetched on the way down to it */
  inner: boolean
  /** the outside is on screen */
  siteReady: boolean
  /** the inside is built, uploaded and ready to be seen */
  ready: boolean
  failed: boolean
  /** the machine a visitor on foot is standing at and looking towards */
  near: EquipmentId | null
}

let state: Stage = {
  owner: null, slot: null, line: null, campus: null, quality: 'balanced', wanted: false, inner: false, siteReady: false, ready: false, failed: false, near: null,
}
const listeners = new Set<() => void>()

export function setStage(patch: Partial<Stage>) {
  if ((Object.keys(patch) as (keyof Stage)[]).every((key) => state[key] === patch[key])) return
  state = { ...state, ...patch }
  for (const listener of listeners) listener()
}

export const getStage = () => state
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
export function useStage<T>(select: (s: Stage) => T) {
  return useSyncExternalStore(subscribe, () => select(state))
}

/** Values that change every frame, read inside the render loop. */
export const drive = {
  /** where the journey's camera is along its route, 0 to 1 */
  journey: 0,
  /** the free camera is being held */
  flying: false,
  /** asks for a frame when nothing is animating (reduced motion) */
  redraw: null as (() => void) | null,
}

/** The journey's label over the mill, positioned by the world. */
export const mapLabel: { current: HTMLButtonElement | null } = { current: null }
