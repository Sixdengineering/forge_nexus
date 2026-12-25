// DSC-01. The service side is cut away to expose the two water curtains.
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending, BufferGeometry, CanvasTexture, DoubleSide, Float32BufferAttribute,
  Group, MeshBasicMaterial, PlaneGeometry, RepeatWrapping,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { random } from '../campus/textures.ts'
import { simStore } from '../sim/store.ts'
import { useReducedMotion } from '../ui/webgl'
import { headerX, jets, pinchRadius, pinchX, slabTop, sprayLevel, tipY } from './descaling.ts'
import { badge, batch } from './machineParts'
import { mat } from './materials'
import { softDot } from './surfaces'

const sides = [-1, 1]
const blue = mat.oliveDark.clone()
blue.color.set('#395767')
const cast = mat.olive.clone()
cast.color.set('#687454')

function housing() {
  const { add, cyl, box, hose, finish } = batch()
  // Drain pan and lined rear splash shield.
  box(mat.dark, [0, 0.22, 0], [2.72, 0.31, 2.97], 0.04)
  box(mat.black, [0, 0.395, 0], [2.49, 0.05, 2.68])
  box(mat.cladding, [0, 1.49, -1.31], [2.53, 2.2, 0.13], 0.025)
  for (let i = -5; i <= 5; i++) {
    box(mat.steelDull, [i * 0.19, 0.44, 0], [0.047, 0.061, 2.65])
    box(mat.dark, [i * 0.19, 1.55, -1.225], [0.038, 1.89, 0.05])
  }
  box(cast, [0, 0.63, 1.39], [2.58, 0.49, 0.12], 0.028)
  box(mat.steelDull, [0, 0.89, 1.4], [2.72, 0.055, 0.16])
  for (const x of [-0.56, 0.56]) {
    box(mat.dark, [x, 0.63, 1.47], [0.86, 0.34, 0.045], 0.022)
    box(mat.chock, [x, 0.63, 1.5], [0.77, 0.26, 0.03])
    for (const h of [-0.07, 0, 0.07]) {
      box(mat.black, [x, 0.63 + h, 1.518], [0.47, 0.034, 0.011])
      box(mat.steelDull, [x, 0.65 + h, 1.532], [0.51, 0.017, 0.044])
    }
    for (const s of sides) cyl(mat.black, [x + s * 0.32, 0.63, 1.53], 0.031, 0.045, 'z', 6)
  }
  // Pinch-roll uprights, adjustable chocks and piston caps.
  for (const x of pinchX) {
    for (const side of sides) {
      const z = side * 1.24
      box(cast, [x, 1.51, z], [0.29, 2.29, 0.37], 0.038)
      box(mat.dark, [x, 0.42, z], [0.45, 0.19, 0.55], 0.024)
      for (const dx of [-0.164, 0.164]) {
        cyl(mat.steelDull, [x + dx, 1.59, z + 0.14], 0.033, 1.53, 'y', 10)
        for (const y of [0.99, 2.14]) cyl(mat.dark, [x + dx, y, z + 0.14], 0.054, 0.11, 'y', 8)
      }
      box(mat.chock, [x, slabTop + pinchRadius, z], [0.46, 0.46, 0.45], 0.033)
      cyl(mat.black, [x, slabTop + pinchRadius, z + 0.238], 0.185, 0.051)
      cyl(mat.cap, [x, slabTop + pinchRadius, z + 0.27], 0.135, 0.036)
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3
        cyl(mat.steelDull, [x + Math.cos(a) * 0.159, slabTop + pinchRadius + Math.sin(a) * 0.159, z + 0.28], 0.017, 0.035, 'z', 6)
      }
      cyl(mat.steel, [x, 1.94, z], 0.079, 0.28, 'y')
      cyl(blue, [x, 2.24, z], 0.12, 0.36, 'y')
    }
    hose(mat.black, 0.031, [[x, 2.2, 1.36], [x * 1.2, 2.29, 1.42], [x * 1.23, 2.63, 1.34], [x, 2.74, 1.21]])
  }
  box(mat.dark, [0, 2.51, 0], [2.74, 0.14, 3.02], 0.025)
  box(cast, [0, 2.66, 0], [2.65, 0.23, 2.92], 0.048)
  for (const x of [-1.19, -0.71, 0.71, 1.19]) {
    box(mat.oliveDark, [x, 2.67, 0], [0.087, 0.27, 2.97], 0.014)
    cyl(mat.steelDull, [x, 2.66, 1.51], 0.032, 0.057, 'z', 6)
  }
  add(badge('D–01'), new PlaneGeometry(0.56, 0.21), [0, 2.65, 1.465])
  // Shared water main with flanged risers and two six-nozzle headers.
  cyl(blue, [0, 2.98, 0.25], 0.115, 2.56, 'x')
  hose(blue, 0.092, [[1.26, 2.98, 0.25], [1.39, 2.98, 0.21], [1.44, 2.98, -0.06],
    [1.44, 2.98, -1.35], [1.44, 2.74, -1.55], [1.44, 0.11, -1.55]])
  for (const y of [0.24, 1.72, 2.47]) cyl(mat.chock, [1.44, y, -1.55], 0.13, 0.081, 'y')
  for (const side of sides) {
    for (const x of [0.33, 0.64, 1.21]) cyl(mat.steelDull, [x * side, 2.98, 0.25], 0.16, 0.047, 'x')
    box(mat.dark, [side * 0.94, 2.84, 0.25], [0.14, 0.16, 0.28])
    cyl(mat.yellow, [side * 0.54, 2.436, 1.44], 0.033, 0.89, 'x', 10)
  }
  for (const x of headerX) {
    cyl(blue, [x, 2.69, 0.25], 0.083, 0.56, 'y')
    cyl(mat.steelDull, [x, 2.828, 0.25], 0.129, 0.052, 'y')
    cyl(blue, [x, 2.328, 0], 0.116, 2.38)
    for (const z of [-1.16, -0.91, 0.91, 1.16]) cyl(mat.chock, [x, 2.328, z], 0.153, 0.064)
    cyl(mat.cap, [x, 2.328, 1.206], 0.096, 0.046)
  }
  for (const { x, z } of jets) {
    cyl(mat.steelDull, [x, 2.167, z], 0.062, 0.14, 'y', 8)
    cyl(mat.yellow, [x, tipY + 0.034, z], 0.046, 0.068, 'y', 6)
  }
  return finish('DSC-01')
}

function pinch() {
  const { cyl, box, finish } = batch()
  cyl(mat.steel, [0, 0, 0], pinchRadius, 2.12, 'z', 32)
  for (const side of sides) {
    cyl(mat.chock, [0, 0, side * 0.999], 0.18, 0.084)
    box(mat.yellow, [pinchRadius, 0, side * 0.88], [0.006, 0.027, 0.13])
  }
  return finish('Pinch')
}

let frame: Group | undefined
let roller: Group | undefined
function assembly() {
  frame ??= housing()
  roller ??= pinch()
  const fixed = frame.clone()
  const rolls = pinchX.map((x) => {
    const copy = roller!.clone()
    copy.position.set(x, slabTop + pinchRadius, 0)
    fixed.add(copy)
    return copy
  })
  fixed.traverse((node) => { node.raycast = () => {} })
  return { fixed, rolls }
}

// Draw every fan in one transparent pass. A crossed pair of tapered sheets
// keeps the water visible from both the service side and the strip entry.
function curtains() {
  const vertices: number[] = []
  const uv: number[] = []
  for (const [i, { x, z, hitX }] of jets.entries()) {
    for (const [dx, dz] of [[0.035, 0.145], [0.075, -0.025]]) {
      for (const [s, t] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) {
        const span = s * (t ? 1 : 0.16)
        vertices.push(x + t * (hitX - x) + span * dx, t ? slabTop + 0.003 : tipY, z + span * dz)
        uv.push((s + 1) / 2, 1 - t + i * 0.37)
      }
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  const canvas = document.createElement('canvas')
  canvas.width = 96
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  const next = random(773)
  const fill = ctx.createLinearGradient(0, 0, 96, 0)
  fill.addColorStop(0, 'transparent')
  fill.addColorStop(0.5, 'rgba(222,244,255,0.63)')
  fill.addColorStop(1, 'transparent')
  ctx.fillStyle = fill
  ctx.fillRect(0, 0, 96, 256)
  ctx.fillStyle = 'rgba(255,255,255,0.51)'
  for (let i = 0; i < 330; i++) {
    const x = next() * 92 + 2
    const y = next() * 256
    const h = 5 + next() * 33
    for (const offset of [0, -256]) ctx.fillRect(x, y + offset, 1.5, h)
  }
  const map = new CanvasTexture(canvas)
  map.wrapT = RepeatWrapping
  const water = new MeshBasicMaterial({ map, color: '#d8f0ff', transparent: true, depthWrite: false,
    side: DoubleSide, toneMapped: false, fog: false })
  water.forceSinglePass = true
  // Shared contact haze along each impact row, with a higher plume at the open edge.
  const haze = mergeGeometries(jets.flatMap(({ hitX, z }) => [
    new PlaneGeometry(0.51, 0.37).translate(hitX, slabTop + 0.045, z),
    new PlaneGeometry(0.84, 0.59).rotateY(0.62).translate(hitX + 0.1, slabTop + 0.15, z),
  ]))
  const mist = new MeshBasicMaterial({ map: softDot(), side: DoubleSide, color: '#e3f3ff', transparent: true,
    blending: AdditiveBlending, depthWrite: false, fog: false, toneMapped: false })
  mist.forceSinglePass = true
  return { geometry, water, mist, map, haze }
}

export function Descaler() {
  const { fixed, rolls } = useMemo(assembly, [])
  const { geometry, water, mist, map, haze } = useMemo(curtains, [])
  const reduced = useReducedMotion()
  const phase = useRef(0)
  useEffect(() => {
    const qa = window as unknown as { __descaler?: () => number[] }
    if (import.meta.env.DEV) qa.__descaler = () => [water.opacity, map.offset.y, ...rolls.map((r) => r.rotation.z)]
    return () => {
      delete qa.__descaler
      haze.dispose()
      geometry.dispose()
      map.dispose()
      water.dispose()
      mist.map?.dispose()
      mist.dispose()
    }
  }, [geometry, water, mist, map, rolls, haze])
  useFrame((_, delta) => {
    const { current, paused } = simStore.getState()
    const level = sprayLevel(current)
    if (!paused && !reduced && current.lineRunning) {
      const dt = Math.min(delta, 0.05)
      phase.current += dt * level
      map.offset.y = (phase.current * 2.4) % 1
      for (const roll of rolls) roll.rotation.z += dt * 0.28 / pinchRadius
    }
    water.opacity = 0.64 * level
    mist.opacity = level * (0.22 + 0.03 * Math.sin(phase.current * 12))
    water.visible = mist.visible = level > 0
  })
  return (
    <group>
      <primitive object={fixed} dispose={null} />
      <mesh geometry={geometry} material={water} />
      <mesh geometry={haze} material={mist} />
    </group>
  )
}
