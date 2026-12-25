// Conceptual FUR-01. The near wall is sectioned so the actual line slab is visible.
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { CanvasTexture, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, type Group } from 'three'
import { simStore } from '../sim/store.ts'
import { useReducedMotion } from '../ui/webgl'
import { batch, badge } from './machineParts'
import { mat } from './materials'
import { door, firing, skidTop } from './reheating'

const bays = [-2.8, -1.4, 0, 1.4, 2.8]
function shell() {
  const { add, box, cyl, hose, finish } = batch()
  const shellPaint = mat.olive.clone()
  shellPaint.color.set('#627372')
  const lining = mat.cladding.clone()
  lining.color.set('#ae6744')
  lining.emissive.set('#722609')
  box(mat.plinth, [0, .19, 0], [7.5, .38, 4.1], .045)
  box(mat.dark, [0, .61, 0], [7.36, .46, 3.94])
  box(lining, [0, .91, 0], [7.34, .14, 3.88])
  box(shellPaint, [0, 1.68, -1.87], [7.36, 1.68, .22])
  box(shellPaint, [-3.55, 1.68, .09], [.26, 1.68, 3.7])
  for (const z of [-.52, 0, .52]) {
    box(mat.black, [0, (skidTop + .98) / 2, z], [7.46, skidTop - .98, .13])
  }
  // Real gap through the exit, with a raised leaf and paired slide guides.
  const { halfWidth: w, bottom, top } = door
  box(mat.dark, [3.59, (.98 + bottom) / 2, 0], [.18, bottom - .98, 3.88])
  box(mat.dark, [3.59, (2.52 + top) / 2, 0], [.18, 2.52 - top, 3.88])
  for (const side of [-1, 1]) {
    const z = side * (1.94 + w) / 2
    box(shellPaint, [3.59, (top + bottom) / 2, z], [.18, top - bottom, 1.94 - w])
    box(mat.dark, [3.73, 1.91, side * 1.23], [.1, 2.56, .16])
    cyl(mat.steel, [3.77, 2.99, side * .84], .047, .62, 'y')
  }
  box(mat.dark, [3.74, 2.28, 0], [.12, .86, 2.28], .025)
  for (let i = -4; i <= 4; i++) box(mat.chock, [3.812, 2.28, i * .24], [.032, .76, .09])
  box(mat.yellow, [3.815, 1.91, 0], [.035, .065, 2.22])
  box(lining, [0, 2.43, .07], [6.92, .18, 3.78])
  box(shellPaint, [0, 2.88, 0], [7.36, .72, 3.96], .04)
  box(mat.dark, [0, 3.3, 0], [7.49, .12, 4.08])
  for (const y of [.43, 1, 2.37, 3.17]) box(mat.dark, [0, y, 2], [7.44, .105, .17])
  // Buckstays, access covers and fuel drops.
  for (let i = 0; i <= 5; i++) {
    const x = i * 1.4 - 3.5
    for (const z of [-2, 2]) {
      box(mat.dark, [x, 1.87, z], [.095, 2.98, .2])
      box(mat.steelDull, [x, 1.87, z * 1.056], [.17, 2.98, .033])
    }
    box(mat.dark, [x, 3.405, 0], [.14, .09, 4.05])
    for (const y of [.53, 2.48, 3.09]) cyl(mat.black, [x, y, 2.147], .044, .05, 'z', 6)
  }
  cyl(mat.yellow, [0, 3.62, 1.47], .085, 7.28, 'x')
  for (const x of bays) {
    box(shellPaint, [x, .7, 2], [1.19, .45, .095], .02)
    if (x !== 2.8) for (const y of [.61, .7, .79]) box(mat.black, [x, y, 2.055], [.81, .04, .025])
    for (let i = -2; i <= 2; i++) {
      box(lining, [x + .25 * i, 2.27, 1.75], [.242, .14, .44])
      box(lining, [x + .25 * i, 1.05, 1.69], [.242, .14, .52])
    }
    cyl(mat.dark, [x, 2.8, 2.045], .24, .16)
    cyl(mat.steelDull, [x, 2.8, 2.155], .177, .06)
    cyl(mat.black, [x, 2.8, 2.195], .118, .04)
    hose(mat.yellow, .042, [[x,3.62,1.47],[x,3.62,2.15],[x,3.51,2.28],[x,2.92,2.28],[x,2.8,2.19]])
    cyl(mat.dark, [x, 3.28, 2.28], .079, .16, 'y')
    for (const s of [-1, 1]) {
      cyl(mat.steelDull, [x + s * .52, 3.62, 1.47], .122, .06, 'x')
      box(mat.dark, [x + s * .52, 3.44, 1.47], [.07, .16, .13])
    }
  }
  for (const x of [-2.1, 0, 2.1]) {
    box(mat.dark, [x, 3.53, -.69], [1.18, .34, 1.43], .045)
    cyl(mat.steelDull, [x, 4.09, -.69], .406, .78, 'y')
    for (const y of [3.76, 4.01, 4.45]) cyl(mat.dark, [x, y, -.69], .454, .078, 'y')
    cyl(mat.black, [x, 4.49, -.69], .373, .02, 'y')
  }
  // a flat plate: a box would repeat the lettering on its edges
  add(badge('F-01'), new PlaneGeometry(.87, .34), [2.8, .7, 2.097])
  return finish('FUR-01 • refractory shell and burner train')
}

function chamber() {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const gradient = ctx.createLinearGradient(0, 0, 0, 128)
  for (const [y, color] of [[0,'#922507'], [.32,'#ef5008'], [.69,'#ffb52c'], [1,'#932206']] as const)
    gradient.addColorStop(y, color)
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 512, 128)
  for (let i = 0; i < 5; i++) {
    const x = (i + .5) * 102.4
    const g = ctx.createRadialGradient(x, 74, 2, x, 74, 62)
    g.addColorStop(0, '#fff5ad')
    g.addColorStop(1, '#ff820000')
    ctx.fillStyle = g
    ctx.fillRect(x - 62, 0, 124, 128)
  }
  ctx.fillStyle = '#811b0733'
  for (let y = 0; y < 128; y += 16) {
    ctx.fillRect(0, y, 512, 1)
    for (let x = y % 32; x < 512; x += 32) ctx.fillRect(x, y, 1, 16)
  }
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  return new MeshBasicMaterial({ map, toneMapped: false, fog: false })
}

let frame: Group
export function Furnace() {
  const fixed = useMemo(() => (frame ??= shell()).clone(), [])
  const heat = useMemo(chamber, [])
  const reduced = useReducedMotion()
  const phase = useRef(0)
  useEffect(() => {
    const qa = window as unknown as { __furnace?: () => number[] }
    if (import.meta.env.DEV) qa.__furnace = () => [phase.current, heat.color.r]
    return () => {
      delete qa.__furnace
      heat.map?.dispose()
      heat.dispose()
    }
  }, [heat])
  useFrame((_, delta) => {
    const { current, paused } = simStore.getState()
    const level = firing(current)
    if (!paused && !reduced) phase.current += Math.min(delta, .05) * level
    const t = phase.current
    heat.color.setScalar(.21 + level * (1 + (reduced ? 0 : .045 * Math.sin(8*t) + .024 * Math.sin(17*t))))
  })
  return <group>
    <primitive object={fixed} dispose={null} />
    <mesh position={[.04, 1.66, -1.749]} material={heat} raycast={() => {}}>
      <planeGeometry args={[6.92, 1.36]} />
    </mesh>
  </group>
}
