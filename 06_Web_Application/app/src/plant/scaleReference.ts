// Developer-only proportion check (window.__mill.scale()): a one-metre floor grid, a 1.75 m
// pole beside F4, and a box round every selectable machine. Never part of a production build.
import { Box3, Box3Helper, BoxGeometry, GridHelper, Group, Mesh, MeshBasicMaterial, Vector3 } from 'three'
import { PLACES, STAND_X } from './layout.ts'

export function scaleReference() {
  const group = new Group()
  group.name = 'scale-reference'
  const grid = new GridHelper(40, 40, '#00dff5', '#2f6f7a')
  grid.position.set(STAND_X[3], 0.05, 16)
  const pole = new Mesh(new BoxGeometry(0.12, 1.75, 0.12), new MeshBasicMaterial({ color: '#ff3df2', toneMapped: false }))
  pole.position.set(STAND_X[3] + 3, 0.875, 8)
  group.add(grid, pole)
  for (const p of Object.values(PLACES)) {
    group.add(new Box3Helper(new Box3(new Vector3(p.x - p.length / 2, 0, p.z - p.width / 2), new Vector3(p.x + p.length / 2, p.height, p.z + p.width / 2)), '#00dff5'))
  }
  group.traverse((node) => void (node.raycast = () => {}))
  return group
}
