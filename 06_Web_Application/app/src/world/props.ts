// How a page drives the shared world. Types only.
import type { RefObject } from 'react'
import type { EquipmentId } from '../mill/assets.ts'
import type { CampusProps } from '../plant/stage.ts'
import type { Quality } from '../plant/quality.ts'
import type { View } from '../plant/views.ts'
import type { Layers } from '../ui/Toolbar'
import type { Rect } from '../ui/useFrameInsets'

export type LineProps = {
  /** presentation view, 0 when off */
  shot: number
  view: View
  /** keys held on the on-screen walk pad, by KeyboardEvent.code */
  pad: RefObject<Set<string>>
  /** the part of the canvas that no panel covers, in CSS pixels */
  frame: Rect
  /** panel rectangles the labels keep clear of */
  keepOut: RefObject<Rect[]>
  layers: Layers
  inspecting: boolean
  selected: EquipmentId | null
  onSelect: (id: EquipmentId) => void
  /** Changes whenever the camera should return to the pose for the current selection. */
  resetCount: number
  reducedMotion: boolean
  labels: RefObject<Map<EquipmentId, HTMLElement>>
  /** close-up of the F4 bearing */
  bearing: boolean
  callout: RefObject<HTMLDivElement | null>
}

export type Mode = 'journey' | 'campus' | 'line'

export type SceneProps = LineProps & {
  mode: Mode
  campus: CampusProps | null
  quality: Quality
  inner: boolean
  /** the inside is ready to be entered */
  open: boolean
  onSiteReady: () => void
  onReady: () => void
}

/** Walking is offered on the factory floor when nothing else holds the camera. */
export const canWalk = (p: Pick<SceneProps, 'mode' | 'view' | 'shot' | 'selected' | 'bearing' | 'inspecting'>) =>
  p.mode === 'line' && p.view === 'floor' && !p.shot && !p.selected && !p.bearing && !p.inspecting
