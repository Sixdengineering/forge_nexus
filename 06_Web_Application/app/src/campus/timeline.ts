// Shot list for the scroll journey, as pure functions of scroll progress (0 to 1).
// Everything on screen is derived from these, so scrolling back reverses it exactly.

/** 0 before `from`, 1 after `to`, eased in between. */
export const ramp = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)))
  return t * t * (3 - 2 * t)
}

/** Share of the scroll taken by the opening picture before the site's shot list begins. */
export const HEAT = 0.2
/** Scroll fraction to shot-list progress, and back. */
export const toShot = (scroll: number) => Math.max(0, (scroll - HEAT) / (1 - HEAT))
export const atShot = (shot: number) => HEAT + shot * (1 - HEAT)
/** Scroll fractions where the four chapters rest: heat, site, campus, mill reveal. */
export const CHAPTER_AT = [0, atShot(0.045), atShot(0.42), 1]

export const timeline = (p: number) => ({
  /** a short dissolve from the site picture to the campus seen from the same viewpoint */
  photo: 1 - ramp(0.14, 0.2, p),
  campus: ramp(0.11, 0.18, p),
  /** camera position along its path: campus, approach, reveal, line */
  travel: p,
  roof: ramp(0.55, 0.72, p),
  wall: ramp(0.67, 0.82, p),
  /** surroundings dissolve and the light becomes the line view's */
  studio: ramp(0.8, 0.96, p),
})

export type Shot = ReturnType<typeof timeline>

/** Where the line model stands inside the mill hall: raised above the yard paving. */
export const LINE_LIFT = 0.6
