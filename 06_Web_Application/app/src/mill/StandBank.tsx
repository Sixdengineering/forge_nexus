// Batch F1–F3 and F5 by mesh. F4 stays separate for its inspection render layer.
// Both paths use the same cached GLB buffers and maps, even across canvas changes.
import { useFrame, useThree } from '@react-three/fiber'
import { useLayoutEffect, useMemo } from 'react'
import {
  CanvasTexture, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial,
  PlaneGeometry, SRGBColorSpace, type Object3D,
} from 'three'
import { simStore } from '../sim/store.ts'
import { useReducedMotion } from '../ui/webgl'
import { stands } from './assets.ts'
import { F4_ROLLS } from './f4.ts'
import { unitBox } from './materials'

const neighbours = stands.map((_, i) => i).filter((i) => i !== 3)
const plate = new PlaneGeometry(0.275, 0.165)
const paint = new MeshStandardMaterial({ color: '#ead7a1', roughness: 0.68, fog: false })
const ignore = () => {}

function numberPlate(label: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 80
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#272f2b'
  ctx.fillRect(0, 0, 128, 80)
  ctx.fillStyle = ctx.strokeStyle = '#efe5c4'
  ctx.lineWidth = 3
  ctx.strokeRect(4, 4, 120, 72)
  ctx.font = 'bold 63px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText(label, 64, 62)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  // like the other line materials: the homepage's campus fog must not cover them
  return new MeshStandardMaterial({ map, roughness: 0.68, fog: false })
}

function createBank(model: Group) {
  const root = new Group()
  const batches: InstancedMesh[] = []
  const plates: MeshStandardMaterial[] = []
  const parts = new Map<string, Mesh[]>()
  const trains = stands.map((stand, index) => {
    const copy = model.clone(true)
    copy.name = 'stand-' + stand.id
    copy.position.x = stand.x - stands[2].x
    const rolls = F4_ROLLS.map(({ node, turn, radius }) => {
      const roll = copy.getObjectByName(node)!
      // Short paint witness on the barrel shoulder, clear of the strip and fixed cover.
      const cue = new Mesh(unitBox, paint)
      cue.name = node + '_Witness'
      cue.scale.set(0.004, 0.032, 0.18)
      cue.position.set(radius, 0, 0.87)
      roll.add(cue)
      return { roll, speed: turn * (0.32 + index * 0.14) / radius }
    })
    const label = copy.getObjectByName('F4_Label')!
    const badge = numberPlate(stand.label)
    plates.push(badge)
    const sign = new Mesh(plate, badge)
    sign.position.copy(label.position)
    sign.position.z += 0.012
    sign.raycast = ignore
    label.removeFromParent()
    copy.add(sign)
    copy.traverse((obj) => {
      const mesh = obj as Mesh
      if (!mesh.isMesh || mesh === sign) return
      mesh.raycast = ignore
      if (index === 3) return
      const list = parts.get(mesh.name) ?? []
      list.push(mesh)
      parts.set(mesh.name, list)
      mesh.name = mesh.name.replace(/^F4_/, stand.label + '_')
    })
    if (index === 3) root.add(copy)
    else {
      // Local pose sources stay off-scene. Only the unique badge is drawn separately.
      sign.position.x += copy.position.x
      root.add(sign)
      copy.updateMatrixWorld(true)
    }
    return { copy, rolls }
  })

  const moving: Array<() => void> = []
  for (const [name, meshes] of parts) {
    const source = meshes[0]
    const batch = new InstancedMesh(source.geometry, source.material, meshes.length)
    batch.name = name.replace(/^F4_/, 'Bank_')
    batch.castShadow = source.castShadow
    batch.receiveShadow = source.receiveShadow
    batch.raycast = ignore
    const update = () => {
      meshes.forEach((mesh, i) => batch.setMatrixAt(i, mesh.matrixWorld))
      batch.instanceMatrix.needsUpdate = true
    }
    update()
    if (/^F4_(Roll|Spindle)_/.test(name)) {
      // Small rotating batches have no fixed bounds (especially the paint ticks).
      batch.frustumCulled = false
      moving.push(update)
    }
    batches.push(batch)
    root.add(batch)
  }
  let elapsed = 0
  function advance(delta: number) {
    elapsed += Math.min(delta, 0.05)
    trains.forEach(({ rolls, copy }, i) => {
      for (const { roll, speed } of rolls) roll.rotation.z = elapsed * speed
      if (i !== 3) copy.updateMatrixWorld()
    })
    for (const update of moving) update()
  }

  // Read actual instance transforms for browser QA, including both child spindles.
  function angles() {
    const matrix = new Matrix4()
    return trains.map(({ rolls }, i) => {
      const nodes: Object3D[] = [...rolls.map((r) => r.roll),
        ...rolls.flatMap(({ roll }) => roll.children.filter((c) => c.name.includes('Spindle')))]
      return nodes.map((node) => {
        if (i === 3) return node.name.includes('Spindle') ? node.parent!.rotation.z : node.rotation.z
        const batch = batches.find((b) => b.name === node.name.replace(/^F\d_/, 'Bank_'))!
        batch.getMatrixAt(neighbours.indexOf(i), matrix)
        return Math.atan2(matrix.elements[1], matrix.elements[0])
      })
    })
  }
  // off-scene copies, for the selection outline of a single batched stand
  root.userData.copies = Object.fromEntries(trains.map(({ copy }, i) => [stands[i].id, i === 3 ? undefined : copy]))
  return { root, advance, angles, dispose() {
    batches.forEach((batch) => batch.dispose())
    plates.forEach((material) => { material.map?.dispose(); material.dispose() })
  } }
}

export function StandBank({ model }: { model: Group }) {
  const animate = !useReducedMotion()
  const gl = useThree((state) => state.gl)
  const invalidate = useThree((state) => state.invalidate)
  const bank = useMemo(() => createBank(model), [model])
  useLayoutEffect(() => {
    gl.shadowMap.needsUpdate = true
    invalidate()
    const qa = window as unknown as { __f4?: () => number[]; __bank?: typeof bank.angles }
    if (import.meta.env.DEV) {
      qa.__bank = bank.angles
      qa.__f4 = () => bank.angles()[3].slice(0, 4)
    }
    return () => {
      if (qa.__bank === bank.angles) { delete qa.__f4; delete qa.__bank }
      bank.dispose()
    }
  }, [bank, gl, invalidate])
  useFrame((_, delta) => {
    const { paused, current } = simStore.getState()
    if (animate && !paused && current.lineRunning) bank.advance(delta)
  })
  return <primitive object={bank.root} dispose={null} />
}
