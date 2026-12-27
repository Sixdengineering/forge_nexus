// Fills the walking grid (walk.ts) from the plant as it is drawn. Done a little at a time between
// frames, after the picture is up.
import { InstancedMesh, Matrix4, Mesh, Vector3, type Object3D } from 'three'
import { JOBS } from './lifting.ts'
import { BAND, solid } from './walk.ts'

/** Half length and half width of what each crane sets down, and a margin to stand clear of it. */
const LOADS = { slab: [4.6, 1.4], roll: [4, 1], coil: [1.3, 1.4] } as const

function* fill(roots: Object3D[]) {
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()]
  const world = new Matrix4()
  const instance = new Matrix4()
  const meshes: Mesh[] = []
  const visit = (node: Object3D) => {
    // the moving steel stays on the line, which is closed off as a whole
    if (node.userData.free) return
    if (node instanceof Mesh && !(node.material as { transparent?: boolean }).transparent) meshes.push(node)
    node.children.forEach(visit)
  }
  for (const root of roots) {
    root.updateMatrixWorld(true)
    visit(root)
  }
  let work = 0
  for (const mesh of meshes) {
    const position = mesh.geometry.getAttribute('position')
    const index = mesh.geometry.index
    const count = index ? index.count : position.count
    if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere()
    const ball = mesh.geometry.boundingSphere!
    const copies = mesh instanceof InstancedMesh ? mesh.count : 1
    for (let i = 0; i < copies; i++) {
      world.copy(mesh.matrixWorld)
      if (mesh instanceof InstancedMesh) {
        mesh.getMatrixAt(i, instance)
        world.multiply(instance)
      }
      a.copy(ball.center).applyMatrix4(world)
      const r = ball.radius * world.getMaxScaleOnAxis()
      if (a.y - r > BAND.high || a.y + r < BAND.low) continue
      for (let t = 0; t < count; t += 3) {
        a.fromBufferAttribute(position, index ? index.getX(t) : t).applyMatrix4(world)
        b.fromBufferAttribute(position, index ? index.getX(t + 1) : t + 1).applyMatrix4(world)
        c.fromBufferAttribute(position, index ? index.getX(t + 2) : t + 2).applyMatrix4(world)
        solid.triangle(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z)
        if (++work % 1500 === 0) yield
      }
    }
  }
  for (const { load, spots } of JOBS) if (load) for (const s of spots) {
    const [l, w] = LOADS[load]
    for (let x = -l; x <= l; x += 0.25) for (let z = -w; z <= w; z += 0.25) solid.mark(s.x + x, s.z + z)
  }
}

/** Starts the work; returns a way to stop it. */
export function fillSolids(roots: Object3D[]) {
  solid.cells.fill(0)
  solid.ready = false
  const steps = fill(roots)
  let timer = 0
  const run = () => {
    const end = performance.now() + 5
    while (performance.now() < end) if (steps.next().done) return void (solid.ready = true)
    timer = window.setTimeout(run, 8)
  }
  timer = window.setTimeout(run, 400)
  return () => window.clearTimeout(timer)
}
