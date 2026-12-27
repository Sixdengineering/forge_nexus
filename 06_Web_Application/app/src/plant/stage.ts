// The one plant view shared by the journey's Chapter 04 and the line view. Whichever page is up
// offers a place for it and says how to drive it; the canvas itself (see PlantHost) is only moved,
// so camera, lighting, clock, people and effects carry straight across. No three.js here.
import { useSyncExternalStore } from 'react'
import type { ComponentProps } from 'react'
import type MillCanvas from '../mill/MillCanvas'
import type { Quality } from './quality.ts'

export type LineProps = Omit<ComponentProps<typeof MillCanvas>, 'journey' | 'idle' | 'onReady' | 'onContextLost' | 'quality'>

export type Stage = {
  /** which page is showing the plant */
  owner: 'journey' | 'line' | null
  slot: HTMLElement | null
  /** how the line view wants it driven */
  line: LineProps | null
  /** the journey's doorway is open (the plant is on screen there) */
  visible: boolean
  quality: Quality
  ready: boolean
  failed: boolean
  /** loaded once, then kept until the visitor goes to the campus */
  wanted: boolean
}

let state: Stage = { owner: null, slot: null, line: null, visible: false, quality: 'balanced', ready: false, failed: false, wanted: false }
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
  /** journey: 0 just inside the doorway, 1 at the hand-over viewpoint */
  journey: 1,
  /** set when arriving through the mill door from the campus view */
  fromDoor: false,
}
