// Contact shading for the metre-scale plan, computed once from the built geometry: everything
// near the floor is rasterised from above into a height-weighted footprint, blurred at two
// radii, and sampled by world position in the surface shaders. It replaces a baked floor map.
import { DataTexture, InstancedMesh, LinearFilter, Matrix4, Mesh, RedFormat, UnsignedByteType, Vector3, type Object3D } from 'three'
import { HALL } from './layout.ts'

const CELL = 0.5
const W = Math.round((HALL.to - HALL.from) / CELL)
const D = Math.round((HALL.front - HALL.back) / CELL)

function blur(source: Float32Array, radius: number) {
  let from = source
  for (const [step, length, lines, stride] of [[1, W, D, W], [W, D, W, 1]]) {
    const out = new Float32Array(W * D)
    for (let line = 0; line < lines; line++) {
      const at = line * stride
      let sum = 0
      for (let i = -radius; i <= radius; i++) sum += from[at + Math.min(length - 1, Math.max(0, i)) * step]
      for (let i = 0; i < length; i++) {
        out[at + i * step] = sum / (radius * 2 + 1)
        sum += from[at + Math.min(length - 1, i + radius + 1) * step] - from[at + Math.max(0, i - radius) * step]
      }
    }
    from = out
  }
  return from
}

export function occlusionMap(roots: Object3D[]) {
  const weight = new Float32Array(W * D)
  const points = [new Vector3(), new Vector3(), new Vector3()]
  const world = new Matrix4()
  const instance = new Matrix4()
  for (const root of roots) {
    root.updateMatrixWorld(true)
    root.traverse((node) => {
      if (!(node instanceof Mesh) || (node.material as { transparent?: boolean }).transparent) return
      const position = node.geometry.getAttribute('position')
      const index = node.geometry.index
      const count = index ? index.count : position.count
      const copies = node instanceof InstancedMesh ? node.count : 1
      for (let c = 0; c < copies; c++) {
        world.copy(node.matrixWorld)
        if (node instanceof InstancedMesh) {
          node.getMatrixAt(c, instance)
          world.multiply(instance)
        }
        for (let t = 0; t < count; t += 3) {
          for (let k = 0; k < 3; k++) points[k].fromBufferAttribute(position, index ? index.getX(t + k) : t + k).applyMatrix4(world)
          const low = Math.min(points[0].y, points[1].y, points[2].y)
          // the floor itself and anything well overhead cast no contact shade
          if (low > 6 || Math.max(points[0].y, points[1].y, points[2].y) < 0.12) continue
          const strength = low < 0.4 ? 1 : low < 2 ? 0.75 : 0.45
          const x0 = Math.max(0, Math.floor((Math.min(points[0].x, points[1].x, points[2].x) - HALL.from) / CELL))
          const x1 = Math.min(W - 1, Math.floor((Math.max(points[0].x, points[1].x, points[2].x) - HALL.from) / CELL))
          const z0 = Math.max(0, Math.floor((Math.min(points[0].z, points[1].z, points[2].z) - HALL.back) / CELL))
          const z1 = Math.min(D - 1, Math.floor((Math.max(points[0].z, points[1].z, points[2].z) - HALL.back) / CELL))
          // skip long thin triangles whose box would darken a whole area
          if ((x1 - x0 + 1) * (z1 - z0 + 1) > 900) continue
          for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) weight[z * W + x] = Math.max(weight[z * W + x], strength)
        }
      }
    })
  }
  const near = blur(blur(weight, 2), 2)
  const wide = blur(blur(weight, 9), 9)
  const data = new Uint8Array(W * D)
  for (let i = 0; i < data.length; i++) data[i] = 255 * Math.max(0.16, 1 - near[i] * 0.55 - wide[i] * 0.5)
  const texture = new DataTexture(data, W, D, RedFormat, UnsignedByteType)
  texture.magFilter = texture.minFilter = LinearFilter
  texture.unpackAlignment = 1
  texture.needsUpdate = true
  return texture
}
