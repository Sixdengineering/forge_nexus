import { useEffect, useRef, type RefObject } from 'react'
import { ramp } from '../campus/timeline'

const videos = import.meta.glob<string>('../media/flight.{mp4,webm}', { eager: true, query: '?url', import: 'default' })
const clip = videos['../media/flight.mp4'] ?? videos['../media/flight.webm']

// Optional matched footage. The live camera always follows the same scroll position underneath.
export default function Flight({ motion, progress }: { motion: boolean; progress: RefObject<number> }) {
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const video = ref.current
    if (!video) return
    let frame = 0
    function tick(v: HTMLVideoElement) {
      if (v.error) return
      const p = progress.current
      if (Number.isFinite(v.duration)) {
        const time = Math.max(0, Math.min(v.duration - 0.035, ((p + 0.25) / 0.67) * v.duration))
        if (!v.seeking && Math.abs(time - v.currentTime) > 0.024) v.currentTime = time
        if (v.readyState >= 2) v.style.opacity = String(1 - ramp(0.32, 0.42, p))
      }
      frame = requestAnimationFrame(() => tick(v))
    }
    tick(video)
    return () => cancelAnimationFrame(frame)
  }, [motion, progress])
  return clip && motion ? (
    <video
      ref={ref}
      className="flight"
      aria-hidden="true"
      src={clip}
      muted
      playsInline
      preload="auto"
      onError={(e) => {
        e.currentTarget.style.opacity = '0'
      }}
    />
  ) : null
}
