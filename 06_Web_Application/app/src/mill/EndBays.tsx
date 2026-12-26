// Extend the shop past the inspection zone without changing the baked batches.
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  BoxGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  RepeatWrapping,
  PlaneGeometry,
  SRGBColorSpace,
  Vector3,
} from 'three'
import { ramp } from '../campus/timeline'
import { HALL } from './hall'

const steel = '#768696',
  iron = '#25323e',
  trim = '#bac6cb',
  black = '#101b24',
  safety = '#e7a133',
  zinc = '#455664',
  rust = '#745044'
type V = [number, number, number]
type Item = { p: V; s: V; c: string; r: V }
const flat: V = [0, 0, 0]
const ignore = () => {}
function board(end: number) {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 128
  const g = canvas.getContext('2d')!
  g.fillStyle = '#10222e'
  g.fillRect(0, 0, 1024, 128)
  g.fillStyle = '#f0aa38'
  g.fillRect(8, 8, 13, 112)
  g.font = 'bold 76px sans-serif'
  g.fillStyle = '#effaff'
  g.fillText(end < 0 ? '01   SLAB RECEIVING' : '06   COIL DISPATCH', 49, 93, 950)
  const t = new CanvasTexture(canvas)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 4
  return t
}
function build(end: number) {
  const group = new Group()
  group.name = end < 0 ? 'Slab receiving' : 'Coil dispatch'
  const boxes: Item[] = [],
    round: Item[] = [],
    lights: Item[] = []
  // Work in distance from centre. Only x is mirrored.
  function box(x: number, y: number, z: number, w: number, h: number, d: number, c: string, r: V = flat) {
    boxes.push({ p: [end * x, y, z], s: [w, h, d], c, r })
  }
  function lamp(x: number, y: number, z: number, w: number, h: number, d: number, c = '#e6f6ff') {
    lights.push({ p: [end * x, y, z], s: [w, h, d], c, r: flat })
  }
  function cyl(x: number, y: number, z: number, r: number, l: number, c: string, axis: 'z' | 'x' | 'y' = 'z') {
    round.push({
      p: [end * x, y, z],
      s: [r, l, r],
      c,
      r: axis === 'z' ? [Math.PI / 2, 0, 0] : axis === 'x' ? [0, 0, Math.PI / 2] : flat,
    })
  }
  // Inward facing end elevation. Shutters line up with the marked lanes.
  for (let i = 0; i < 9; i++) {
    const z = -13 + 6 * i
    box(90.5, 9, z, 0.25, 18, 5.98, i % 2 ? zinc : '#394955')
    box(90, 8.8, z - 3, 0.6, 17.6, 0.34, iron)
    box(89.96, 1, z - 3, 0.69, 2, 0.41, safety)
    for (const y of [10.9, 14.5]) {
      lamp(90.26, y, z, 0.06, 1.85, 5.6, i % 3 ? '#91a9bc' : '#718795')
      for (let k = -2; k <= 2; k++) box(90.16, y, z + k, 0.12, 1.88, 0.083, iron)
      box(90.16, y, z, 0.12, 0.1, 5.7, iron)
    }
    for (const y of [8.85, 12.32, 16.35]) box(90, y, z, 0.52, 0.24, 6, iron)
  }
  for (const z of [-8, 7, 27]) {
    box(89.36, 3.7, z, 0.44, 7.4, 7.3, black)
    for (let i = 0; i < 19; i++) box(89.07, 0.19 + i * 0.37, z, 0.18, 0.33, 6.64, i % 2 ? steel : zinc)
    for (const d of [-3.59, 3.59]) {
      box(89, 3.7, z + d, 0.62, 7.4, 0.28, safety)
      lamp(88.63, 5.94, z + d, 0.16, 0.36, 0.19, '#ffc15e')
    }
    box(88.94, 7.6, z, 1.2, 0.32, 7.8, iron)
    lamp(88.31, 7.52, z, 0.08, 0.11, 5.6)
  }
  // Continue the side glazing, columns, overhead services and crane rails.
  const back = HALL.back
  for (let x = 56; x <= 84; x += 7) {
    box(x, 8.92, back + 0.25, 0.4, 17.84, 0.47, iron)
    for (const y of [5.7, 8.2, 12.4, 15.7]) {
      lamp(x + 3.5, y, back + 0.06, 6.45, 1.63, 0.04, '#91adbf')
      for (let j = 1; j < 7; j++) box(x + j, y, back + 0.14, 0.09, 1.66, 0.1, black)
      box(x + 3.5, y, back + 0.14, 6.52, 0.09, 0.1, black)
    }
  }
  for (const z of [back + 1, -7.7, 20.9, 32.5]) {
    box(69, 11, z, 40, 0.68, 0.48, iron)
    box(69, 11.4, z, 40, 0.1, 0.24, steel)
    for (const x of [56, 64, 72, 80, 88]) {
      box(x, 5.45, z, 0.49, 10.9, 0.49, zinc)
      box(x, 1, z, 0.52, 2, 0.52, safety)
      box(x, 0.18, z, 0.9, 0.36, 0.92, black)
    }
  }
  for (const y of [4, 4.28, 4.56, 4.84]) cyl(82.3, y, -8.33, 0.094, 14.6, steel, 'x')
  for (const x of [54, 62, 70, 78, 86]) {
    for (const y of [14.95, 16.65]) box(x, y, 7.9, 0.31, 0.24, 48, iron)
    for (let j = 0; j < 27; j++) box(x, 15.8, -15.1 + j * 1.75, 0.16, 2.4, 0.16, iron, [j % 2 ? 0.8 : -0.8, 0, 0])
    for (const z of [-11, -2, 8, 17, 27]) {
      box(x, 13.9, z, 0.1, 2, 0.1, iron)
      box(x, 12.88, z, 0.64, 0.19, 3.95, black)
      lamp(x, 12.76, z, 0.43, 0.08, 3.78)
    }
  }
  // Bridge crane and suspended lifting block over the stock lanes.
  const bridge = end < 0 ? 60 : 68
  for (const x of [bridge - 1, bridge + 1]) {
    box(x, 12.18, 6.6, 0.72, 1.28, 29.6, safety)
    for (const y of [11.56, 12.81]) box(x, y, 6.6, 0.82, 0.1, 29.6, rust)
    for (let z = -7; z < 21; z += 2) box(x - 0.4, 12.16, z, 0.1, 1.17, 0.1, '#a16a26')
  }
  const trolley = end < 0 ? 1 : 15
  box(bridge, 13.26, trolley, 3.45, 0.79, 3.1, zinc)
  for (const x of [bridge - 0.32, bridge + 0.32]) box(x, 9.7, trolley, 0.052, 6.42, 0.052, black)
  box(bridge, 6.45, trolley, 1.18, 0.66, 0.74, safety)
  box(bridge, 5.95, trolley, 0.28, 0.45, 0.28, steel)
  box(bridge, 5.68, trolley, 3.46, 0.23, 0.48, iron)
  // Maintain a through aisle, a cross aisle and pedestrian crossings.
  for (const z of [5.3, 8.7, 13.7, 18.7, 24.9, 29.1]) {
    const start = z > 23 ? 40 : 77.5
    box((start + 89) / 2, 0.021, z, 89 - start, 0.01, 0.1, safety)
  }
  for (let x = 75; x <= 87; x += 3) box(x, 0.023, 7, 1.45, 0.01, 0.085, trim)
  for (const x of [50, 76]) {
    for (let j = 0; j < 8; j++) box(x, 0.045, 5.64 + 0.39 * j, 2.32, 0.012, 0.18, trim)
    for (const z of [-1, 16]) for (const dx of [-1.6, 1.6]) box(x + dx, 0.034, z, 0.09, 0.009, z < 0 ? 11 : 14, safety)
  }
  function base(x: number, z: number, w: number, d: number) {
    box(x, 0.028, z, w + 0.32, 0.045, d + 0.28, black)
    box(x, 0.134, z, w, 0.18, d, iron)
  }
  function stack(x: number, z: number, n: number) {
    base(x, z, 6.48, 2.21)
    for (let i = 0; i < n; i++)
      box(x + Math.sin(i + x) * 0.064, 0.35 + i * 0.247, z, 6.22, 0.215, 2.06, [steel, zinc, rust, iron][(i + x) % 4])
    for (const dx of [-2.04, 2.04]) box(x + dx, 0.2305 + 0.247 * n, z, 0.12, 0.04, 2.06, black)
  }
  function coil(x: number, z: number) {
    base(x, z, 2.27, 1.84)
    for (const dx of [-0.82, 0.82]) box(x + dx, 0.32, z, 0.41, 0.26, 1.81, safety)
    cyl(x, 1.18, z, 0.96, 1.64, steel)
    for (const dz of [-0.5, 0.5]) cyl(x, 1.18, z + dz, 0.974, 0.068, iron)
    for (const dz of [-0.833, 0.833]) cyl(x, 1.18, z + dz, 0.382, 0.025, black)
    box(x + 0.63, 1.24, z + 0.839, 0.21, 0.115, 0.025, trim)
  }
  const slots = [45, 56, 63, 70, 82]
  for (const x of slots) {
    for (const z of [-4, -1, 2, 11, 16, 22.8, 31]) {
      if (x === 45 && (z === 11 || z === 16)) continue
      if (x === 45 && z === 22.8) continue
      if (end < 0) stack(x, z, 4 + (Math.floor(x + z * 5 + 40) % 6))
      else for (const dx of [-2.46, 0, 2.46]) coil(x + dx, z)
    }
  }
  // Close the open strip beyond the roll shop with a second storage lane.
  for (const x of [5, 13, 21, 29, 37]) {
    if (end < 0) stack(x, 21.4, 4 + (x % 5))
    else for (const dx of [-2.46, 0, 2.46]) coil(x + dx, 21.4)
  }
  // Pump cabinets along the new wall. Leave the 27 m lane unoccupied.
  for (const x of [4, 12, 20, 28, 36, 44]) {
    base(x, 31, 6.3, 3.2)
    for (const dx of [-2, 0, 2]) {
      box(x + dx, 1.43, 31, 1.92, 2.4, 2.8, zinc)
      box(x + dx, 1.46, 29.55, 1.74, 2.16, 0.12, steel)
      for (let k = 0; k < 6; k++) box(x + dx, 1.54 + k * 0.127, 29.46, 1.35, 0.068, 0.065, iron)
      lamp(x + dx, 0.94, 29.46, 0.32, 0.095, 0.045, '#ffd387')
    }
    box(x, 2.71, 31, 6.28, 0.15, 3.02, iron)
    for (const dx of [-2.6, 2.6]) box(x + dx, 1.61, 32.8, 0.19, 3.22, 0.19, safety)
  }
  for (const z of [24.9, 29.1]) box(20, 0.021, z, 40, 0.01, 0.1, safety)
  for (const x of [55, 62, 69, 82]) {
    base(x, -11.6, 6, 3.2)
    for (const dx of [-1.84, 0, 1.84]) {
      cyl(x + dx, 2.15, -11.6, 0.8, 3.87, zinc, 'y')
      for (const y of [0.44, 3.78]) cyl(x + dx, y, -11.6, 0.84, 0.13, steel, 'y')
      cyl(x + dx, 4.35, -11.6, 0.12, 0.68, steel, 'y')
    }
  }
  const map = board(end)
  const sign = new Mesh(new PlaneGeometry(14, 1.75), new MeshBasicMaterial({ map, toneMapped: false, fog: false }))
  sign.rotation.y = (-end * Math.PI) / 2
  sign.position.set(end * 88.61, 9.12, 6.9)
  sign.raycast = ignore
  group.add(sign)
  const metal = new MeshStandardMaterial({ roughness: 0.55, metalness: 0.43, fog: false })
  const luminous = new MeshBasicMaterial({ toneMapped: false, fog: false })
  function batch(
    items: Item[],
    geometry: BoxGeometry | CylinderGeometry,
    material: MeshBasicMaterial | MeshStandardMaterial,
  ) {
    const mesh = new InstancedMesh(geometry, material, items.length)
    const dummy = new Object3D()
    items.forEach(({ p, s, c, r }, i) => {
      dummy.position.set(...p)
      dummy.rotation.set(...r)
      dummy.scale.set(...s)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      mesh.setColorAt(i, new Color(c))
    })
    mesh.raycast = ignore
    mesh.receiveShadow = true
    group.add(mesh)
    return mesh
  }
  const batches = [
    batch(boxes, new BoxGeometry(), metal),
    batch(round, new CylinderGeometry(1, 1, 1, 16), metal),
    batch(lights, new BoxGeometry(), luminous),
  ]
  const mats = [metal, luminous, sign.material]
  return {
    group,
    mats,
    dispose() {
      for (const b of batches) {
        b.dispose()
        b.geometry.dispose()
      }
      mats.forEach((m) => m.dispose())
      sign.geometry.dispose()
      map.dispose()
    },
  }
}

export function EndBays({ studio }: { studio?: RefObject<number> }) {
  const root = useRef<Group>(null)
  const bays = useMemo(() => [build(-1), build(1)], [])
  const eye = useMemo(() => new Vector3(), [])
  useEffect(() => () => bays.forEach((b) => b.dispose()), [bays])
  useFrame(({ camera }) => {
    const reveal = studio ? ramp(0.22, 0.97, studio.current) : 1
    root.current!.worldToLocal(eye.copy(camera.position))
    bays.forEach(({ group, mats }, i) => {
      const near = eye.x * (i ? 1 : -1)
      const opacity = reveal * (1 - ramp(38, 53, near))
      group.visible = opacity > 0.001
      for (const m of mats) {
        m.opacity = opacity
        if (m.transparent !== opacity < 1) {
          m.transparent = opacity < 1
          m.needsUpdate = true
        }
      }
    })
  })
  return (
    <group ref={root}>
      <SideWall studio={studio} />
      {bays.map(({ group }) => (
        <primitive key={group.name} object={group} dispose={null} />
      ))}
    </group>
  )
}
// One-sided panels close the opposite wall in a view down the line. An
// outside camera sees through their backs, as it does through the roof.
function SideWall({ studio }: { studio?: RefObject<number> }) {
  const wall = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 1024
    const g = canvas.getContext('2d')!
    g.fillStyle = '#384555'
    g.fillRect(0, 0, 512, 1024)
    for (let i = 0; i < 512; i += 9) {
      g.fillStyle = '#293341'
      g.fillRect(i, 0, 3, 1024)
      g.fillStyle = '#475564'
      g.fillRect(i + 3, 0, 1, 1024)
    }
    for (const y of [112, 316, 542]) {
      g.fillStyle = '#111923'
      g.fillRect(12, y - 9, 490, 130)
      for (let i = 0; i < 11; i++)
        for (let j = 0; j < 3; j++) {
          g.fillStyle = ['#879bac', '#b9ccdb', '#a0b5c3', '#6e879d'][(i * 7 + j * 5) % 4]
          g.fillRect(24 + i * 43, y + j * 38, 39, 34)
        }
    }
    for (const y of [79, 253, 480, 702]) {
      g.fillStyle = '#152333'
      g.fillRect(0, y, 512, 26)
      g.fillStyle = '#596a78'
      g.fillRect(0, y, 512, 5)
    }
    for (let i = 0; i < 2; i++) {
      g.strokeStyle = '#1d2a35'
      g.lineWidth = 12
      g.beginPath()
      g.moveTo(i * 512, 720)
      g.lineTo((1 - i) * 512, 1024)
      g.stroke()
    }
    g.fillStyle = '#192531'
    g.fillRect(0, 0, 36, 1024)
    g.fillStyle = '#506172'
    g.fillRect(0, 0, 7, 1024)
    g.fillStyle = '#bc8729'
    g.fillRect(0, 925, 36, 99)
    const map = new CanvasTexture(canvas)
    map.colorSpace = SRGBColorSpace
    map.wrapS = RepeatWrapping
    map.repeat.x = 23
    map.anisotropy = 4
    const plane = new Mesh(
      new PlaneGeometry(181.8, HALL.height),
      new MeshBasicMaterial({ map, toneMapped: false, fog: false }),
    )
    plane.position.set(0, HALL.height / 2, 35.65)
    plane.rotation.y = Math.PI
    plane.raycast = ignore
    return plane
  }, [])
  useFrame(() => {
    const alpha = studio ? ramp(0.22, 0.97, studio.current) : 1
    wall.visible = alpha > 0.001
    wall.material.opacity = alpha
    if (wall.material.transparent !== alpha < 1) {
      wall.material.transparent = alpha < 1
      wall.material.needsUpdate = true
    }
  })
  useEffect(
    () => () => {
      wall.material.map?.dispose()
      wall.material.dispose()
      wall.geometry.dispose()
    },
    [wall],
  )
  return <primitive object={wall} dispose={null} />
}
