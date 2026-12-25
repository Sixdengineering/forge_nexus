// The site still, and the campus camera that sees the mill the same way, so one can dissolve into
// the other. Retune these numbers together if the still is replaced.
import { ramp } from './timeline.ts'

export const SITE_PICTURE = {
  width: 1672,
  height: 941,
  /** the mill roof: where the HSM marker sits and the point the picture moves into */
  focus: { x: 885, y: 356 },
  /** solved against the hall's corners in the picture; `stretch` widens our shorter hall to fit */
  camera: { position: [-74.5, 37.6, 76.3], target: [-9.5, 7.2, 7.4], fov: 26.7, stretch: 1.35 },
} as const

/** Horizontal crop, as a fraction of the overflow (object-position). */
export const picturePosition = (width: number) => (width <= 900 ? 0.52 : 0.55)

export const pictureZoom = (p: number) => 1 + 0.16 * ramp(0.05, 0.2, p)

/** Where the covering picture lies in a frame of this size at shot progress `p`, in CSS pixels. */
export function pictureFrame(width: number, height: number, p: number) {
  const { focus } = SITE_PICTURE
  const scale = Math.max(width / SITE_PICTURE.width, height / SITE_PICTURE.height)
  const coverWidth = SITE_PICTURE.width * scale
  const coverHeight = SITE_PICTURE.height * scale
  const left = (coverWidth - width) * picturePosition(width)
  const top = (coverHeight - height) / 2
  const focusX = focus.x * scale - left
  const focusY = focus.y * scale - top
  const zoom = pictureZoom(p)
  return {
    focusX,
    focusY,
    width: coverWidth * zoom,
    height: coverHeight * zoom,
    x: left * zoom + (zoom - 1) * focusX,
    y: top * zoom + (zoom - 1) * focusY,
  }
}
