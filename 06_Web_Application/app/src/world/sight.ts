// What needs drawing from where the camera is. The hall is closed on all sides, so from outside
// its interior can only be seen through the entrance, and from inside the site only through the
// same opening: everything else is left out before it costs a draw call. Fine detail also drops
// out with distance. Nothing here changes what a visitor can see.
import { Box3, Frustum, InstancedMesh, Matrix4, Mesh, Plane, Points, Sphere, Vector3, type Object3D, type PerspectiveCamera } from 'three'
import { ENTRANCE } from './site.ts'

type Part = { node: Object3D; sphere: Sphere; inner: boolean; edge: boolean }
type Fine = { node: Object3D; sphere: Sphere; far: number }

export function createSight() {
  const parts = new Map<Object3D, Part>()
  const fine = new Map<Object3D, Fine>()
  const whole = new Map<Object3D, boolean>()
  // meshes of those groups left out for now because the doorway does not show them
  const unseen: Mesh[] = []
  const reveal = () => {
    for (const mesh of unseen) mesh.layers.enable(0)
    unseen.length = 0
  }
  const ball = new Sphere()
  const [x0, x1] = [ENTRANCE.x - ENTRANCE.width / 2 - 1, ENTRANCE.x + ENTRANCE.width / 2 + 1]
  const corners = [new Vector3(x0, -0.5, ENTRANCE.z), new Vector3(x1, -0.5, ENTRANCE.z), new Vector3(x1, ENTRANCE.height + 1, ENTRANCE.z), new Vector3(x0, ENTRANCE.height + 1, ENTRANCE.z)]
  const doorway = new Box3().setFromPoints(corners)
  doorway.min.z -= 1.5
  doorway.max.z += 2.5
  const centre = doorway.getCenter(new Vector3())
  const planes = [new Plane(), new Plane(), new Plane(), new Plane()]
  const frustum = new Frustum()
  const matrix = new Matrix4()
  const count = { inner: 0, outer: 0 }

  const world = (node: Mesh | Points) => {
    if (node instanceof InstancedMesh) {
      if (!node.boundingSphere) node.computeBoundingSphere()
      return node.boundingSphere!.clone().applyMatrix4(node.matrixWorld)
    }
    if (!node.geometry.boundingSphere) node.geometry.computeBoundingSphere()
    return node.geometry.boundingSphere!.clone().applyMatrix4(node.matrixWorld)
  }

  return {
    doorInView: true,
    count,
    /** Registers a static subtree. Parts that move or hide themselves carry `userData.free`. */
    add(root: Object3D, inner: boolean) {
      root.updateMatrixWorld(true)
      const visit = (node: Object3D) => {
        if (node.userData.free) return
        if (node.userData.far) {
          const box = new Box3().setFromObject(node)
          fine.set(node, { node, sphere: box.getBoundingSphere(new Sphere()), far: node.userData.far as number })
        }
        if (node instanceof Mesh || node instanceof Points) {
          // the front skin carries the door's own frame, which is seen from both sides
          parts.set(node, { node, sphere: world(node), inner, edge: node.name.startsWith('skin-front') })
        }
        node.children.forEach(visit)
      }
      visit(root)
      return () => {
        root.traverse((node) => {
          parts.delete(node)
          fine.delete(node)
        })
      }
    },
    /** Registers a group that is shown or left out as one (steam, people, moving plant). */
    group(node: Object3D, inner: boolean) {
      whole.set(node, inner)
      return () => void whole.delete(node)
    },
    /** Everything on, for drawing shadow maps: `inner` and `outer` say which side matters.
     * Things that move are left out when their shadows would not be kept up to date. */
    all(inner: boolean, outer: boolean, moving = true) {
      reveal()
      for (const p of parts.values()) p.node.visible = p.inner ? inner : outer || p.node.name.startsWith('skin')
      for (const [node, isInner] of whole) node.visible = (isInner ? inner : outer) && (moving || !!node.userData.still)
      for (const f of fine.values()) f.node.visible = true
    },
    /** Shows the interior's groups only, to have their materials made ready. */
    groups() {
      for (const [node, isInner] of whole) node.visible = isInner
    },
    /** Interior parts still to be sent to the graphics card. */
    interior: () => [...parts.values()].filter((p) => p.inner).map((p) => p.node as Mesh),
    apply(camera: PerspectiveCamera, eye: Vector3, inside: boolean, doors: number, cut: boolean, reach: number) {
      matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      frustum.setFromProjectionMatrix(matrix)
      const seen = frustum.intersectsBox(doorway)
      this.doorInView = seen
      const through = seen && doors > 0.002
      // within a couple of metres of the opening the pyramid through it degenerates
      const close = Math.abs(eye.z - ENTRANCE.z) < 3 && eye.x > x0 - 3 && eye.x < x1 + 3
      if (through && !close) {
        for (let i = 0; i < 4; i++) {
          planes[i].setFromCoplanarPoints(eye, corners[i], corners[(i + 1) % 4])
          if (planes[i].distanceToPoint(centre) < 0) planes[i].negate()
        }
      }
      count.inner = count.outer = 0
      for (const p of parts.values()) {
        let show = p.inner === inside || cut
        if (!show && p.edge) show = seen
        else if (!show && through) {
          show = true
          if (!close) for (const plane of planes) if (plane.distanceToPoint(p.sphere.center) < -p.sphere.radius) { show = false; break }
        }
        p.node.visible = show
        if (show) count[p.inner ? 'inner' : 'outer']++
      }
      reveal()
      for (const [node, inner] of whole) {
        const here = inner === inside || cut
        node.visible = here || through
        if (here || !through || close) continue
        // these move, so where they are is worked out now
        node.traverseVisible((child) => {
          if (!(child instanceof Mesh)) return
          const own = (child as unknown as { boundingSphere?: Sphere | null }).boundingSphere
          if (!own && !child.geometry.boundingSphere) child.geometry.computeBoundingSphere()
          ball.copy(own ?? child.geometry.boundingSphere!).applyMatrix4(child.matrixWorld)
          if (!planes.some((plane) => plane.distanceToPoint(ball.center) < -ball.radius)) return
          child.layers.disable(0)
          unseen.push(child)
        })
      }
      for (const f of fine.values()) f.node.visible = eye.distanceTo(f.sphere.center) - f.sphere.radius < f.far * reach
    },
  }
}
