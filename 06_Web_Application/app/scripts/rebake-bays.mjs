// Offline only, run from app with Node 24. Execute the actual service-bay builder with inert canvas materials.
// Preserve machine bytes and compute cosine-weighted occlusion on each current batch.
import { readFileSync, writeFileSync } from 'node:fs'
import ts from 'typescript'
import { MeshBVH } from 'three-mesh-bvh'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import * as T from 'three'
import { batch } from '../src/mill/machineParts.ts'
import { HALL } from '../src/mill/hall.ts'
const read = (p) => readFileSync(p, 'utf8')
let source = read('src/mill/FactoryBays.tsx')
source = source.slice(source.indexOf('function shop()'), source.indexOf('let template:'))
const ctx = { fillRect() {} }
const scope = {
  ...T,
  batch,
  HALL,
  mat: Object.fromEntries(
    ['black', 'yellow', 'steelDull', 'lamp', 'coil'].map((k) => [
      k,
      k === 'lamp' ? new T.MeshBasicMaterial() : new T.MeshStandardMaterial(),
    ]),
  ),
  atlas: () => new T.Texture(),
  bayBoards: () => new T.MeshBasicMaterial(),
  wetConcrete: () => ({ map: new T.Texture(), roughness: new T.Texture() }),
  document: { createElement: () => ({ getContext: () => ctx }) },
}
const bays = Function(
  ...Object.keys(scope),
  ts.transpile(source, { target: ts.ScriptTarget.ES2022 }) + ';return shop()',
)(...Object.values(scope))
const file = 'src/daylight/Bake.tsx',
  bin = 'src/daylight/contact.bin'
const code = read(file),
  base = readFileSync(bin).subarray(0, 181272)
const meshes = bays.children.map((m, i) => [m, i]).filter(([m]) => m.material.isMeshStandardMaterial)
console.log(meshes.map(([m, i]) => [i, m.geometry.attributes.position.count]))
const bvh = new MeshBVH(mergeGeometries(meshes.map(([m]) => m.geometry)))
const ray = new T.Ray(),
  v = new T.Vector3(),
  n = new T.Vector3(),
  quat = new T.Quaternion(),
  axis = new T.Vector3(0, 0, 1)
const samples = Array.from({ length: 24 }, (_, i) => {
  const w = (i + 0.5) / 24,
    r = Math.sqrt(w)
  return new T.Vector3(r * Math.cos(i * 2.39996), r * Math.sin(i * 2.39996), Math.sqrt(1 - w))
})
const chunks = [base],
  entries = []
let offset = base.length
for (const [mesh, i] of meshes) {
  const { position, normal } = mesh.geometry.attributes,
    bytes = Buffer.alloc(position.count),
    cache = new Map()
  for (let j = 0; j < position.count; j++) {
    v.fromBufferAttribute(position, j)
    n.fromBufferAttribute(normal, j).normalize()
    const key = [...v, ...n].join(',')
    if (!cache.has(key)) {
      quat.setFromUnitVectors(axis, n)
      ray.origin.copy(v).addScaledVector(n, 0.006)
      let blocked = 0
      for (const dir of samples) {
        ray.direction.copy(dir).applyQuaternion(quat)
        const hit = bvh.raycastFirst(ray, T.DoubleSide, 0.002, 1.4)
        if (hit) blocked += 1 - hit.distance / 1.4
      }
      cache.set(key, Math.round(255 * (1 - blocked / samples.length)))
    }
    bytes[j] = cache.get(key)
  }
  entries.push("  'Mill service bays_" + i + "': [" + offset + ', ' + bytes.length + '],')
  offset += bytes.length
  chunks.push(bytes)
}
if (entries.length !== 9) throw Error('Unexpected batch count')
writeFileSync(file, code.replace(/  'Mill service bays_0'[\s\S]*?\n}/, entries.join('\n') + '\n}'))
writeFileSync(bin, Buffer.concat(chunks))
