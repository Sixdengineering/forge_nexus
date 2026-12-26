// Shot list for the scroll journey, as pure functions of scroll progress (0 to 1).
// Everything on screen is derived from these, so scrolling back reverses it exactly.

/** 0 before `from`, 1 after `to`, eased in between. */
export const ramp = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)))
  return t * t * (3 - 2 * t)
}

/** Share of the scroll taken by the aerial descent before the site's shot list begins. */
export const LEAD = 0.2
/** Scroll fraction to shot-list progress, and back. */
export const toShot = (scroll: number) => (scroll - LEAD) / (1 - LEAD)
export const atShot = (shot: number) => LEAD + shot * (1 - LEAD)
/** Scroll fractions where the four chapters rest: steelworks, approach, campus, mill reveal. */
export const CHAPTER_AT = [0, atShot(0.045), atShot(0.42), 1]

export const timeline = (p: number) => ({
  arrival: ramp(-.25, .045, p),
  campus: ramp(toShot(CHAPTER_AT[1]), toShot(CHAPTER_AT[2]), p),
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
