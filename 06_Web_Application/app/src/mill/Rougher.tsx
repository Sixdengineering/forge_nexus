// R1 is built in line units, centred on its rolls. Batch all fixed fittings by
// material once, then reuse the buffers across the journey and interactive view.
import { useMemo } from 'react'
import {
  BoxGeometry, CanvasTexture, CatmullRomCurve3, CylinderGeometry, Group, Mesh,
  MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, TubeGeometry, Vector3,
  type BufferGeometry, type Material,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { random } from '../campus/textures.ts'
import { PASS_LINE } from './assets.ts'
import { mat } from './materials'
import { roughRolls } from './rollMarks.ts'

type XYZ = [number, number, number]
const sides = [-1, 1]
const paint = mat.olive.clone()
// A small deterministic cast-paint map. Concentrate chips at panel edges.
function casting() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(mat.olive.map!.image, 0, 0)
  const next = random(89)
  for (let i = 0; i < 4200; i++) {
    const x = next() * 256
    const y = next() * 256
    const edge = Math.min(x, y, 256 - x, 256 - y) < 5
    ctx.fillStyle = edge ? 'rgba(46,28,12,0.64)' : 'rgba(31,21,10,0.15)'
    ctx.fillRect(x, y, 1 + next() * 2, 0.5 + next() * (edge ? 4 : 1.5))
    if (edge) {
      ctx.fillStyle = 'rgba(233,225,190,0.48)'
      ctx.fillRect(x, y + 2, 1.8, 1)
    }
  }
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  return map
}
paint.map = casting()
paint.bumpMap = paint.map
paint.bumpScale = 0.003
paint.color.set('#747c54')
paint.roughness = 0.61
const motor = mat.oliveDark.clone()
motor.color.set('#415866')
const steel = mat.steel.clone()
steel.envMapIntensity = 1.55

function badge() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 96
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#1d292a'
  ctx.fillRect(0, 0, 256, 96)
  ctx.fillStyle = ctx.strokeStyle = '#f6e7bd'
  ctx.lineWidth = 4
  ctx.strokeRect(5, 5, 246, 86)
  ctx.font = 'bold 74px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('R–01', 128, 74)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  return new MeshStandardMaterial({ map, fog: false })
}

// Helpers operate in local coordinates so moving parts keep a true shaft pivot.
function batch() {
  const parts = new Map<Material, BufferGeometry[]>()
  function add(m: Material, g: BufferGeometry, at: XYZ) {
    const list = parts.get(m) ?? []
    list.push((g.index ? g.toNonIndexed() : g).translate(...at))
    parts.set(m, list)
  }
  function box(m: Material, at: XYZ, size: XYZ, bevel = 0) {
    add(m, bevel ? new RoundedBoxGeometry(...size, 1, bevel) : new BoxGeometry(...size), at)
  }
  function cyl(m: Material, at: XYZ, radius: number, length: number, axis: 'x' | 'y' | 'z' = 'z', n = 24) {
    const g = new CylinderGeometry(radius, radius, length, n)
    if (axis === 'z') g.rotateX(Math.PI / 2)
    if (axis === 'x') g.rotateZ(Math.PI / 2)
    add(m, g, at)
  }
  function hose(m: Material, radius: number, points: XYZ[]) {
    const path = new CatmullRomCurve3(points.map((p) => new Vector3(...p)))
    add(m, new TubeGeometry(path, points.length * 4, radius, 7, false), [0, 0, 0])
  }
  function finish(name: string) {
    const group = new Group()
    group.name = name
    for (const [material, list] of parts) {
      const mesh = new Mesh(mergeGeometries(list), material)
      mesh.raycast = () => {} // the registry's hit box handles selection
      group.add(mesh)
    }
    return group
  }
  return { add, box, cyl, hose, finish }
}

function fixedParts() {
  const { add, box, cyl, hose, finish } = batch()
  // Paired cast housings, replaceable guides and anchor shoes.
  for (const side of sides) {
    const z = side * 1.34
    box(mat.dark, [0, 0.045, z], [2.31, 0.09, 0.88], 0.018)
    box(paint, [0, 3.55, z], [2.14, 0.66, 0.72], 0.065)
    box(mat.oliveDark, [0, 3.2, z], [1.4, 0.12, 0.64], 0.022)
    for (const hand of sides) {
      const x = hand * 0.804
      box(paint, [x, 1.78, z], [0.46, 3.36, 0.64], 0.041)
      box(mat.oliveDark, [x, 0.39, z], [0.62, 0.62, 0.8], 0.045)
      box(paint, [x, 0.24, z], [0.69, 0.21, 0.84], 0.025)
      box(mat.steelDull, [hand * 0.55, 1.55, z], [0.051, 2.83, 0.5])
      for (const dx of [-0.24, 0.24]) cyl(mat.dark, [x + dx, 0.38, z + 0.35], 0.052, 0.105, 'y', 6)
      for (const y of [0.57, 1.93, 3.45, 3.72]) cyl(mat.chock, [x, y, z + 0.354], 0.046, 0.082, 'z', 6)
      // Hydraulic supply and return, with visible hose ferrules.
      for (const k of [0, 1]) {
        const px = hand * (0.91 + k * 0.09)
        const pz = z + 0.362
        cyl(mat.steelDull, [px, 1.63, pz], 0.027, 1.86, 'y', 10)
        for (const y of [0.76, 1.34, 2.12, 2.54]) cyl(mat.dark, [px, y, pz], 0.045, 0.09, 'y', 8)
        hose(mat.black, 0.032, [[px, 2.55, pz], [px + hand * 0.14, 2.8, pz],
          [px + hand * 0.11, 3.17, pz], [hand * 0.68, 3.29 + k * 0.09, pz], [hand * 0.65, 3.4 + k * 0.09, z + 0.28]])
      }
    }
    // Screwdown ram, polished plunger and bearing saddle.
    for (const [y, r, len, m] of [
      [3.02, 0.32, 0.27, mat.dark], [2.89, 0.36, 0.085, mat.chock],
      [2.75, 0.24, 0.23, steel], [2.62, 0.35, 0.084, mat.dark],
    ] as const) cyl(m, [0, y, z], r, len, 'y')
    box(mat.chock, [0, 2.505, z], [0.98, 0.15, 0.59], 0.025)
    for (const [i, roll] of roughRolls.entries()) {
      const { y, radius: r } = roll
      const front = z + 0.32
      box(mat.chock, [0, y, z], [1.03, 1.93 * r, 0.59], 0.035)
      cyl(mat.black, [0, y, front], r * 0.956, 0.07)
      cyl(mat.steelDull, [0, y, front + 0.046], r * 0.883, 0.04)
      for (let j = 0; j < 8; j++) {
        const a = j * Math.PI / 4
        cyl(mat.dark, [Math.cos(a) * r * 0.738, y + Math.sin(a) * r * 0.738, front + 0.08], r * 0.088, 0.044, 'z', 6)
      }
      for (const h of sides) {
        cyl(mat.dark, [h * 0.433, y, front], 0.043, 0.085, 'z', 6)
        if (side > 0) hose(mat.black, 0.019, [[h * 0.39, y + 0.08, front], [h * 0.5, y + 0.14, 1.79],
          [h * 0.72, y + 0.07, 1.78], [h * 0.9, y + 0.12, 1.7]])
      }
      if (side < 0 && (i === 0 || i === 3)) cyl(mat.dark, [0, y, -1.65], r * 0.68, 0.16)
    }
  }
  add(badge(), new PlaneGeometry(0.63, 0.236), [0, 3.55, 1.707])
  // Maintenance bridge, twin actuators and pipe guard.
  box(mat.dark, [0, 3.94, 0], [2.22, 0.12, 3.55], 0.017)
  for (const s of sides) {
    for (const y of [4.34, 4.69]) {
      cyl(mat.yellow, [0, y, s * 1.69], 0.024, 2.1, 'x', 8)
      cyl(mat.yellow, [s * 1.04, y, 0], 0.024, 3.42, 'z', 8)
    }
    for (const z of [-1.69, -0.55, 0.55, 1.69]) cyl(mat.yellow, [s * 1.04, 4.34, z], 0.028, 0.72, 'y', 8)
    cyl(mat.yellow, [0, 4.34, s * 1.69], 0.028, 0.72, 'y', 8)
    box(mat.yellow, [0, 4.04, s * 1.7], [2.14, 0.08, 0.035])
    cyl(paint, [0, 4.18, s * 1.19], 0.31, 0.36, 'y')
    cyl(mat.dark, [0, 4.38, s * 1.19], 0.33, 0.067, 'y')
    cyl(steel, [0, 4.48, s * 1.19], 0.17, 0.14, 'y')
    hose(mat.black, 0.04, [[0.28, 4.2, s * 1.19], [0.58, 4.29, s * 1.12], [0.78, 4.12, s * 0.88], [0.78, 3.93, s * 0.76]])
  }
  // Upstream vertical edger, with free space for the slab between its posts.
  for (const s of sides) {
    box(mat.dark, [-1.84, 0.105, 1.25 * s], [0.78, 0.21, 0.86], 0.03)
    box(paint, [-1.84, 1.24, 1.39 * s], [0.58, 2.1, 0.28], 0.038)
    for (const y of [0.83, 1.74]) {
      box(mat.oliveDark, [-1.84, y, s * 1.13], [0.64, 0.22, 0.75], 0.03)
      cyl(mat.chock, [-1.84, y, s * 1.53], 0.096, 0.06)
    }
    // Outboard guide rods and bolted retainers on the edge-roll cartridge.
    for (const dx of [-0.21, 0.21]) {
      cyl(mat.steelDull, [-1.84 + dx, 1.29, s * 1.55], 0.028, 1.58, 'y', 10)
      for (const y of [0.56, 1.26, 2.01]) {
        box(mat.dark, [-1.84 + dx, y, s * 1.56], [0.11, 0.086, 0.09])
        cyl(mat.chock, [-1.84 + dx, y, s * 1.62], 0.03, 0.04, 'z', 6)
      }
    }
    cyl(steel, [-1.84, 1.99, s], 0.105, 0.3, 'y')
    cyl(mat.dark, [-1.84, 2.43, s], 0.21, 0.19, 'y')
    hose(mat.black, 0.034, [[-1.84, 2.49, s], [-2.17, 2.56, s * 1.17], [-2.23, 2.1, s * 1.42], [-2.1, 1.95, s * 1.46]])
  }
  box(paint, [-1.84, 2.22, 0], [0.64, 0.24, 3.08], 0.034)
  // Twin-output gearbox with one ribbed motor behind the drive-side housing.
  box(mat.dark, [0, 0.12, -3.52], [1.56, 0.24, 2.16], 0.025)
  box(motor, [0, 1.03, -2.97], [1.24, 1.72, 0.79], 0.09)
  cyl(motor, [0, 1.18, -3.97], 0.55, 1.21)
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8
    add(motor, new BoxGeometry(0.075, 0.04, 0.86).rotateZ(a), [0.57 * Math.cos(a), 1.18 + 0.57 * Math.sin(a), -3.95])
  }
  for (const z of [-3.48, -4.45]) cyl(mat.dark, [0, 1.18, z], 0.593, 0.09)
  box(motor, [0, 0.44, -3.95], [0.76, 0.49, 0.84], 0.025)
  return finish('R1-Housing')
}

function rotatingParts() {
  const parts = roughRolls.map(({ kind, y, radius }) => {
    const { cyl, box, finish } = batch()
    cyl(steel, [0, 0, 0], radius, 2.12, 'z', 40)
    cyl(mat.dark, [0, 0, 1.75], radius * 0.55, 0.144)
    cyl(mat.cap, [0, 0, 1.829], radius * 0.51, 0.036)
    box(mat.yellow, [radius, 0, 0.883], [0.004, 0.032, 0.18])
    if (kind.startsWith('work')) {
      cyl(steel, [0, 0, -2.12], 0.107, 1.06)
      for (const z of [-1.81, -2.46]) {
        cyl(mat.dark, [0, 0, z], 0.17, 0.18, 'z', 12)
        box(mat.yellow, [0.17, 0, z], [0.01, 0.027, 0.13])
      }
    }
    const g = finish('R1-' + kind)
    g.position.y = y
    return g
  })
  for (const s of sides) {
    const { cyl, box, finish } = batch()
    cyl(steel, [0, 0, 0], 0.25, 0.67, 'y', 32)
    box(mat.yellow, [0.25, 0.244, 0], [0.006, 0.09, 0.032])
    const g = finish('R1-edge-' + s)
    g.position.set(-1.84, PASS_LINE + 0.035, s)
    parts.push(g)
  }
  return parts
}

let template: Group | undefined
function machine() {
  if (!template) {
    template = fixedParts()
    template.add(...rotatingParts())
  }
  return template.clone()
}

export function Rougher() {
  const model = useMemo(machine, [])
  return <primitive object={model} position={[0.35, 0, 0]} dispose={null} />
}
