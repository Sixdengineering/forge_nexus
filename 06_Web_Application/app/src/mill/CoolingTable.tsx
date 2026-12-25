// COL-01: a rear manifold feeds six cross headers. Keep the service side open.
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  CanvasTexture, CylinderGeometry, MeshBasicMaterial, PlaneGeometry, RepeatWrapping, type Group,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { simStore } from '../sim/store.ts'
import { useReducedMotion } from '../ui/webgl'
import { coolingLevel, headers, nozzleY, outlets, stripTop } from './cooling.ts'
import { batch, badge } from './machineParts'
import { mat } from './materials'
import { softDot } from './surfaces'

function structure() {
  const { box, cyl, hose, add, finish } = batch()
  const blue = mat.oliveDark.clone()
  blue.color.set('#386278')
  // Collection channel inside the existing table legs.
  box(mat.dark, [0, 0.16, 0], [9.72, 0.26, 1.6])
  box(mat.black, [0, 0.3, 0], [9.68, 0.02, 1.45])
  for (const s of [-1, 1]) {
    box(blue, [0, 0.39, s * 0.765], [9.72, 0.2, 0.07])
    box(mat.dark, [0, 0.65, s * 1.37], [9.32, 0.15, 0.12])
    cyl(blue, [s * 4.78, 2.56, -1.46], 0.225, 0.09, 'x')
  }
  cyl(blue, [0, 2.56, -1.46], 0.17, 9.5, 'x')
  for (const [index, x] of headers.entries()) {
    for (const s of [-1, 1]) {
      const z = s * 1.37
      box(mat.plinth, [x, 0.1, z], [0.6, 0.2, 0.55], 0.025)
      box(mat.dark, [x, 0.24, z], [0.48, 0.08, 0.43])
      box(blue, [x, 1.27, z], [0.18, 1.98, 0.16])
      for (const side of [-1, 1]) {
        box(mat.dark, [x + side * 0.1, 1.27, z], [0.035, 1.98, 0.22])
        cyl(mat.steelDull, [x + side * 0.18, 0.3, z], 0.037, 0.05, 'y', 6)
      }
      box(mat.chock, [x, 2.27, z], [0.4, 0.12, 0.34], 0.015)
      box(mat.yellow, [x, 1.92, z], [0.24, 0.082, 0.23])
    }
    box(mat.dark, [x, 2.38, -1.45], [0.32, 0.1, 0.25])
    // A branch valve with actuator and a flanged inspection cap at the opposite end.
    cyl(mat.steelDull, [x, 2.46, 0.13], 0.135, 2.84)
    for (const z of [-1.18, -0.88, 1.34, 1.56]) cyl(mat.dark, [x, 2.46, z], 0.186, 0.05)
    cyl(blue, [x, 2.46, -1.03], 0.185, 0.24)
    cyl(mat.steel, [x, 2.72, -1.03], 0.046, 0.19, 'y')
    box(mat.yellow, [x, 2.87, -1.03], [0.3, 0.18, 0.23], 0.025)
    hose(mat.black, 0.019, [[x,2.87,-1.14],[x,2.86,-1.51],[x,2.71,-1.55]])
    cyl(mat.chock, [x, 2.46, 1.607], 0.15, 0.05)
    for (let i = 0; i < 6; i++) {
      const angle = i * Math.PI / 3
      cyl(mat.black, [x + Math.cos(angle) * 0.115, 2.46 + Math.sin(angle) * 0.115, 1.64], 0.022, 0.025, 'z', 6)
    }
    box(mat.dark, [x, 0.66, 1.49], [0.67, 0.32, 0.1], 0.02)
    add(badge('C-0' + (index + 1)), new PlaneGeometry(0.62, 0.255), [x, 0.66, 1.542])
  }
  for (const { x, z } of outlets) {
    cyl(mat.dark, [x, 2.31, z], 0.064, 0.09, 'y', 10)
    cyl(mat.steelDull, [x, (2.265 + nozzleY) / 2, z], 0.043, 2.265 - nozzleY, 'y', 10)
  }
  return finish('COL-01 • water headers and drain channel')
}

function streams() {
  // Round tapered streams stay visible from either end of the table.
  const length = nozzleY - stripTop
  const geometry = mergeGeometries(outlets.map(({ x, z }, index) => {
    const g = new CylinderGeometry(0.036, 0.024, length, 8, 1, true)
    const uv = g.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) + index * 0.381)
    return g.translate(x, stripTop + length / 2, z)
  }))
  const canvas = document.createElement('canvas')
  canvas.width = 32
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  for (let i = 0; i < 128; i++) {
    const t = i * Math.PI / 64
    const glint = ctx.createLinearGradient(0, 0, 32, 0)
    glint.addColorStop(0, '#76badc')
    glint.addColorStop(0.4 + 0.14 * Math.sin(t * 3), '#ffffff')
    glint.addColorStop(1, '#76badc')
    ctx.globalAlpha = 0.75 + 0.14 * Math.sin(t * 5) + 0.1 * Math.sin(t * 9)
    ctx.fillStyle = glint
    ctx.fillRect(0, i, 32, 1)
  }
  const map = new CanvasTexture(canvas)
  map.wrapT = RepeatWrapping
  const opts = { transparent: true, depthWrite: false, toneMapped: false, fog: false }
  const water = new MeshBasicMaterial({ ...opts, map })
  const impacts = mergeGeometries(outlets.map(({ x, z }) =>
    new PlaneGeometry(0.48, 0.26).rotateX(-Math.PI / 2).translate(x + 0.04, stripTop + 0.006, z)))
  const foam = new MeshBasicMaterial({ ...opts, map: softDot(), color: '#ddf5ff' })
  return { geometry, map, water, impacts, foam }
}

let frame: Group
export function CoolingTable() {
  const fixed = useMemo(() => (frame ??= structure()).clone(), [])
  const { geometry, map, water, impacts, foam } = useMemo(streams, [])
  const reduced = useReducedMotion()
  const phase = useRef(0)
  const initialized = useRef(false)
  useEffect(() => {
    const qa = window as unknown as { __cooling?: () => number[] }
    if (import.meta.env.DEV) qa.__cooling = () => [phase.current, water.opacity, foam.opacity]
    return () => {
      delete qa.__cooling
      geometry.dispose()
      impacts.dispose()
      map.dispose()
      water.dispose()
      foam.map?.dispose()
      foam.dispose()
    }
  }, [geometry, map, water, impacts, foam])
  useFrame((_, delta) => {
    const { current, paused } = simStore.getState()
    if (paused && initialized.current) return
    initialized.current = true
    const level = coolingLevel(current)
    if (!paused && !reduced) phase.current += Math.min(delta, 0.05) * level
    map.offset.y = (phase.current * 1.75) % 1
    water.visible = foam.visible = level > 0
    water.opacity = level * 0.81
    foam.opacity = level * 0.75
  })
  return <group>
    <primitive object={fixed} dispose={null} />
    <mesh geometry={geometry} material={water} />
    <mesh geometry={impacts} material={foam} />
  </group>
}
