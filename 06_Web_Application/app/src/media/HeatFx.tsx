// Sparks and drifting steam over the opening picture, drawn on one small canvas.
// Positions are in the picture's own 1672 x 941 coordinates, mapped the way object-fit: cover does.
import { useEffect, useRef } from 'react'

// the far edge of the hot strip, ending where it meets the rolls
const STRIP = { fromX: 420, fromY: 596, toX: 1350, toY: 548 }

export default function HeatFx({ active }: { active: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (!active) return
    const canvas = ref.current!
    const g = canvas.getContext('2d')!
    const puff = document.createElement('canvas')
    puff.width = puff.height = 128
    const p = puff.getContext('2d')!
    const soft = p.createRadialGradient(64, 64, 0, 64, 64, 64)
    soft.addColorStop(0, 'rgba(205,190,185,0.55)')
    soft.addColorStop(1, 'rgba(205,190,185,0)')
    p.fillStyle = soft
    p.fillRect(0, 0, 128, 128)

    type Spark = { x: number; y: number; vx: number; vy: number; age: number; life: number }
    const sparks: Spark[] = []
    const steam = Array.from({ length: 12 }, (_, i) => ({ phase: i / 12, x: 1100 + ((i * 97) % 190), size: 150 + ((i * 53) % 130) }))
    let frame = 0
    let last = performance.now()
    let due = 0
    let time = 0

    const draw = (now: number) => {
      frame = requestAnimationFrame(draw)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      time += dt
      const ratio = Math.min(window.devicePixelRatio, 1.5)
      const width = canvas.clientWidth
      const height = canvas.clientHeight
      if (canvas.width !== Math.round(width * ratio)) canvas.width = Math.round(width * ratio)
      if (canvas.height !== Math.round(height * ratio)) canvas.height = Math.round(height * ratio)
      const scale = Math.max(width / 1672, height / 941)
      const [px, py] = (canvas.dataset.position ?? '50 50').split(' ').map((v) => Number(v) / 100)
      g.setTransform(ratio * scale, 0, 0, ratio * scale, ratio * (width - 1672 * scale) * px, ratio * (height - 941 * scale) * py)
      g.clearRect(-2000, -2000, 6000, 6000)

      g.globalCompositeOperation = 'source-over'
      for (const s of steam) {
        const t = (s.phase + time * 0.07) % 1
        g.globalAlpha = 0.22 * Math.min(1, t * 4) * (1 - t)
        const size = s.size * (0.6 + t)
        g.drawImage(puff, s.x - t * 70 - size / 2, 540 - t * 230 - size / 2, size, size)
      }
      g.globalAlpha = 1

      due += dt * 38
      for (; due >= 1; due--) {
        // most sparks fly where the strip meets the rolls
        const at = 1 - Math.random() ** 2.2
        sparks.push({
          x: STRIP.fromX + (STRIP.toX - STRIP.fromX) * at + (Math.random() - 0.5) * 70,
          y: STRIP.fromY + (STRIP.toY - STRIP.fromY) * at + (Math.random() - 0.5) * 16,
          vx: -40 - Math.random() * 180,
          vy: -60 - Math.random() * 220,
          age: 0,
          life: 0.35 + Math.random() * 0.8,
        })
      }
      g.globalCompositeOperation = 'lighter'
      g.lineCap = 'round'
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i]
        s.age += dt
        if (s.age > s.life) {
          sparks.splice(i, 1)
          continue
        }
        s.vy += 480 * dt
        s.x += s.vx * dt
        s.y += s.vy * dt
        const left = 1 - s.age / s.life
        g.strokeStyle = `rgba(255, ${Math.round(110 + 130 * left)}, 40, ${left.toFixed(2)})`
        g.lineWidth = 0.8 + 1.6 * left
        g.beginPath()
        g.moveTo(s.x, s.y)
        g.lineTo(s.x - s.vx * 0.028, s.y - s.vy * 0.028)
        g.stroke()
      }
    }
    frame = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(frame)
      g.setTransform(1, 0, 0, 1, 0, 0)
      g.clearRect(0, 0, canvas.width, canvas.height)
    }
  }, [active])
  return <canvas ref={ref} className="heat__fx" aria-hidden="true" />
}
