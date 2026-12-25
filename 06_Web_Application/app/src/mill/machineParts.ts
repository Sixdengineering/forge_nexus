import {
  BoxGeometry, CanvasTexture, CatmullRomCurve3, CylinderGeometry, Group, Mesh,
  MeshStandardMaterial, SRGBColorSpace, TubeGeometry, Vector3,
  type BufferGeometry, type Material,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

type XYZ = [number, number, number]

export function badge(text: string) {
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
  ctx.fillText(text, 128, 74)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  return new MeshStandardMaterial({ map, fog: false })
}

// Helpers operate in local coordinates so moving parts keep a true shaft pivot.
export function batch() {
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
