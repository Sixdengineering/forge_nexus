import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  MeshBasicMaterial,
  SRGBColorSpace,
  Vector3,
} from 'three'
import { random } from './textures'
import { ramp, type Shot } from './timeline'
const clouds = [
  [-0.91, 0.74, 0.58, 1.47],
  [-0.76, 0.36, 0.43, 1.17],
  [0.99, 0.83, 0.69, 1.58],
  [0.89, 0.51, 0.48, 1.08],
  [0.97, -0.64, 0.41, 1.06],
  [0.51, -1.02, 0.58, 1.24],
  [-0.71, -0.84, 0.45, 1.16],
  [-0.19, 1.13, 0.76, 1.38],
  [-0.97, -0.14, 0.72, 0.84],
  [0.31, 0.96, 0.55, 0.69],
  [-0.16, -1.13, 0.54, 0.99],
]
const flock = [
  [0.12, 0.21, 1],
  [0.22, 0.24, 0.85],
  [0.32, 0.31, 0.92],
  [0.38, 0.32, 0.74],
  [0.54, 0.42, 0.76],
  [0.07, 0.34, 0.86],
  [-0.05, 0.47, 0.67],
  [0.61, 0.34, 0.68],
]

function cloud(seed: number) {
  const next = random(seed),
    lattice = Float32Array.from({ length: 65536 }, () => next())
  const sample = (x: number, y: number) => lattice[(x & 255) + 256 * (y & 255)]
  function noise(x: number, y: number) {
    const i = Math.floor(x),
      j = Math.floor(y),
      u = ramp(0, 1, x - i),
      v = ramp(0, 1, y - j)
    return (
      (sample(i, j) * (1 - u) + sample(i + 1, j) * u) * (1 - v) + (sample(i, j + 1) * (1 - u) + sample(i + 1, j + 1) * u) * v
    )
  }
  const canvas = document.createElement('canvas'),
    w = (canvas.width = 512),
    h = (canvas.height = 256)
  const ctx = canvas.getContext('2d')!,
    img = ctx.createImageData(w, h),
    field = new Float32Array(w * h)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let f = 0.015,
        t = 0.57,
        sum = 0
      for (let k = 0; k < 7; k++) {
        sum += t * noise(x * f + 7 * k, y * f)
        f *= 2.09
        t *= 0.54
      }
      const r = ((x - w * 0.5) / 246) ** 2 + ((y - h * 0.5) / 120) ** 2
      field[y * w + x] = Math.max(0, (sum + 0.155 - 0.85 * r) * (1 - ramp(0.57, 1, r)))
    }
  field.forEach((v, i) => {
    const shade = Math.min(1, Math.max(0, 0.54 + 2.43 * (v - (field[i - 6 * w + 6] ?? v)) + v * 0.29))
    img.data.set([129 + 126 * shade, 151 + 104 * shade, 177 + 78 * shade, 255 * ramp(0.012, 0.57, v)], 4 * i)
  })
  ctx.putImageData(img, 0, 0)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  return new MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false, toneMapped: false })
}

export default function Airspace({
  start,
  target,
  aspect,
  shot,
  animate,
}: {
  start: Vector3
  target: Vector3
  aspect: number
  shot: RefObject<Shot>
  animate: boolean
}) {
  const time = useRef(0),
    sky = useRef<Group>(null),
    birds = useRef<Group>(null)
  const mats = useMemo(() => [14, 38, 163].map(cloud), [])
  const bird = useMemo(
    () => new MeshBasicMaterial({ color: '#22323d', side: DoubleSide, transparent: true, depthWrite: false, fog: false }),
    [],
  )
  const wing = useMemo(
    () =>
      new BufferGeometry().setAttribute(
        'position',
        new Float32BufferAttribute(
          [
            0, 0.2, 0, 0, -0.23, 0, 0.46, 0.13, 0.09, 0.46, 0.13, 0.09, 0, -0.23, 0, 0.45, -0.08, 0.09, 0.46, 0.13, 0.09,
            0.45, -0.08, 0.09, 1, -0.06, -0.03, 0, 0.16, 0, 0, -0.48, 0, 0.095, -0.33, 0,
          ],
          3,
        ),
      ),
    [],
  )
  useEffect(
    () => () => {
      mats.forEach((m) => {
        m.map?.dispose()
        m.dispose()
      })
      bird.dispose()
      wing.dispose()
    },
    [bird, mats, wing],
  )
  const f = target.clone().sub(start),
    right = f
      .clone()
      .cross(new Vector3(0, 1, 0))
      .normalize(),
    up = right.clone().cross(f).normalize()
  const height = f.length() * Math.tan((23 * Math.PI) / 180)
  const point = (x: number, y: number, t: number, out = start.clone()) =>
    out
      .copy(start)
      .addScaledVector(f, t)
      .addScaledVector(right, x * t * aspect * height)
      .addScaledVector(up, y * t * height)
  useFrame((_, dt) => {
    if (animate) time.current += Math.min(dt, 0.06)
    const a = time.current,
      p = shot.current.arrival
    sky.current!.visible = p < 0.96
    birds.current!.visible = p < 0.69
    if (p >= 0.96) return
    mats.forEach((m) => (m.opacity = 0.76 * (1 - ramp(0.14, 0.96, p))))
    bird.opacity = 1 - ramp(0.31, 0.69, p)
    sky.current!.children.forEach((o, i) => (o.position.x = o.userData.x + Math.sin(a * 0.042 + i) * 2.6))
    birds.current!.children.forEach((o, i) => {
      const [x, y] = flock[i]
      point(x + 0.23 * Math.sin(a * 0.14 + i * 0.05), y + 0.036 * Math.sin(0.42 * a + i), 0.29 + i * 0.017, o.position)
      const flap = 0.08 + 0.38 * Math.sin(a * 4.7 + i * 2) * ramp(0.1, 0.7, Math.sin(a * 0.85 + i))
      o.children[0].rotation.y = flap
      o.children[1].rotation.y = -flap
    })
  })
  const pitch = (-48 * Math.PI) / 180,
    yaw = (-42 * Math.PI) / 180
  return (
    <>
      <group ref={sky}>
        {clouds.map(([x, y, t, w], i) => {
          const pos = point(x, y, t),
            s = height * t * w * Math.max(1.13, Math.min(2.3, aspect))
          return (
            <mesh
              key={i}
              position={pos}
              userData={{ x: pos.x }}
              rotation={[pitch, yaw, Math.sin(i * 2) * 0.26, 'YXZ']}
              material={mats[i % 3]}
              renderOrder={8}
              scale={[s, s * 0.52, 1]}
            >
              <planeGeometry />
            </mesh>
          )
        })}
      </group>
      <group ref={birds}>
        {flock.map(([, , size], i) => (
          <group key={i} rotation={[pitch, yaw, -0.82 + Math.sin(i) * 0.27, 'YXZ']} scale={size * height * 0.0158}>
            <mesh geometry={wing} material={bird} renderOrder={9} />
            <mesh geometry={wing} material={bird} scale={[-1, 1, 1]} renderOrder={9} />
          </group>
        ))}
      </group>
    </>
  )
}
