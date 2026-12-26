import assert from 'node:assert/strict'
import { test } from 'node:test'
import { district } from '../src/campus/district.ts'
import { HSM } from '../src/campus/layout.ts'

test('the projection and the visible district generate identical, valid instances', () => {
  const scene = district()
  assert.deepEqual(scene, district())
  for (const { p, s, r = [] } of Object.values(scene).flat()) {
    assert.ok([...p, ...s, ...r].every(Number.isFinite))
    assert.ok(s.every(n => n > 0))
  }
})

test('road markings stay outside the interactive mill footprint', () => {
  const { markings } = district()
  assert.ok(markings.length > 0)
  for (const { p: [x, , z], s: [w, , d] } of markings) {
    assert.ok(Math.abs(x - HSM.x) >= (HSM.w + w) / 2 || Math.abs(z - HSM.z) >= (HSM.d + d) / 2)
  }
})

test('Blender details have separate moving sections and baked vertex colours', async () => {
  const { readFile } = await import('node:fs/promises')
  const bytes = await readFile(new URL('../src/daylight/works.glb', import.meta.url))
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF')
  assert.equal(bytes.readUInt32LE(8), bytes.length)
  const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)))
  assert.ok(gltf.buffers.every(buffer => !buffer.uri))
  assert.equal(gltf.images?.length ?? 0, 0)
  for (const name of ['Doors', 'Eaves', 'Flues']) {
    const node = gltf.nodes.find(n => n.name === name)
    const { attributes } = gltf.meshes[node.mesh].primitives[0]
    const pos = gltf.accessors[attributes.POSITION]
    assert.equal(gltf.accessors[attributes.COLOR_0].count, pos.count)
    if (name === 'Flues') assert.ok(pos.min[1] >= 4.47 && pos.max[2] < 0)
    if (name === 'Doors') assert.ok(pos.max[1] < HSM.h)
    if (name === 'Eaves') assert.ok(pos.min[1] > HSM.h)
  }
})
