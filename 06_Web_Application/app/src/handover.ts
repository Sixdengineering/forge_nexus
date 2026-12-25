// The journey's last frame, passed to the line view so that Take control has no visible cut.
export type Handover = { image: string; width: number; height: number }

let pending: Handover | null = null

export const leaveHandover = (value: Handover) => {
  pending = value
}

export const peekHandover = () => pending

/** Called once the line view has taken it, so a later visit starts normally. */
export const clearHandover = () => {
  pending = null
}
