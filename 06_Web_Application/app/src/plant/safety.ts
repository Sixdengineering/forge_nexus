// The finishing control pulpit and what keeps people apart from the process: the line fence with
// its gates, heat shields, splash screens and warning boards. Fictional visual arrangements, not
// an engineering design: no distance here is a certified one.
import { Group, Mesh, PlaneGeometry } from 'three'
import { Kit } from './kit.ts'
import { plate } from './materials.ts'
import { CROSSING } from './paths.ts'

/** The fence between the walking side and the line, along the operator side. */
export const FENCE = { z: 12.4, from: -232, to: 226 }
/** Open ways through it: each leads only to a stair up and clear of the process. */
export const OPENINGS: [number, number][] = [[CROSSING.x - 1.1, CROSSING.x + 1.1], [10.5, 12.5], [19.5, 21.5], [52.4, 54.6]]
/** Shut gates where spare rolls are run in to the stands on their rails. */
const ROLL_GATES = [7, 16, 25, -112]
/** Where the operators are; M4B's monitoring can attach here. */
export const PULPIT = { x: -6, z: 25, floor: 4.25 }

function board(group: Group, text: string, x: number, y: number, z: number, width: number, colors: [string, string] = ['#e2b01c', '#15171a']) {
  const sign = new Mesh(new PlaneGeometry(width, width / 6), plate(text, ...colors, 6))
  sign.position.set(x, y, z)
  sign.raycast = () => {}
  group.add(sign)
}

function fence() {
  const root = new Group()
  root.name = 'line-fence'
  const open = (x: number) => OPENINGS.some(([a, b]) => x > a && x < b)
  const z = FENCE.z
  for (let x0 = FENCE.from; x0 < FENCE.to; x0 += 60) {
    const kit = new Kit()
    const x1 = Math.min(x0 + 60, FENCE.to)
    // runs between the openings
    let from = x0
    const stops = [...OPENINGS.filter(([a]) => a >= x0 && a < x1), [x1, x1]].sort((p, q) => p[0] - q[0])
    for (const [a, b] of stops) {
      if (a > from) {
        for (const y of [0.22, 1.05, 1.85]) kit.box('yellow', [(from + a) / 2, y, z], [a - from, 0.07, 0.05])
        const n = Math.max(1, Math.round((a - from) / 2))
        for (let i = 0; i <= n; i++) {
          const x = from + ((a - from) * i) / n
          kit.box('yellow', [x, 0.98, z], [0.09, 1.96, 0.09])
          kit.box('steel', [x, 0.03, z], [0.24, 0.06, 0.24])
        }
        // mesh infill
        for (let x = from + 0.2; x < a; x += 0.2) kit.box('steel', [x, 1.03, z], [0.018, 1.62, 0.018])
        for (const y of [0.6, 1.45]) kit.box('steel', [(from + a) / 2, y, z], [a - from, 0.02, 0.02])
      }
      from = b
    }
    for (const x of ROLL_GATES) if (x >= x0 && x < x1) {
      kit.box('hazard', [x, 1.05, z + 0.05], [2.6, 0.22, 0.04])
      for (const s of [-1.35, 1.35]) kit.box('redPaint', [x + s, 1.05, z], [0.14, 2.1, 0.14])
      kit.box('lamp', [x + 1.35, 2.2, z], [0.12, 0.14, 0.12])
    }
    root.add(kit.build(`fence-${x0}`))
  }
  // gate posts with their interlock boxes at the openings
  const gates = new Kit()
  for (const [a, b] of OPENINGS) for (const x of [a, b]) {
    gates.box('redPaint', [x, 1.1, z], [0.14, 2.2, 0.14])
    gates.box('panel', [x, 1.3, z + 0.12], [0.18, 0.28, 0.1])
  }
  root.add(gates.build('gates'))
  for (const [a] of OPENINGS) board(root, 'AUTHORISED ACCESS', a - 1.5, 1.45, z + 0.06, 2.4, ['#1c4f9c', '#f4f6f8'])
  for (let x = FENCE.from + 14, i = 0; x < FENCE.to; x += 34, i++) if (!open(x)) board(root, i % 2 ? 'DANGER  MOVING MACHINERY' : 'DANGER  HOT STEEL', x, 1.45, z + 0.06, 2.6)
  return root
}

/** A heat shield: sheet panels on posts, striped along the top. */
function shield(kit: Kit, a: number, b: number, z: number, height: number) {
  const n = Math.max(1, Math.round((b - a) / 2.4))
  const w = (b - a) / n
  for (let i = 0; i < n; i++) {
    const x = a + w * (i + 0.5)
    kit.box('galvanized', [x, height / 2 + 0.18, z], [w - 0.08, height - 0.36, 0.05])
    kit.box('hazard', [x, height + 0.03, z], [w - 0.08, 0.12, 0.07])
  }
  for (let i = 0; i <= n; i++) kit.box('structure', [a + w * i, height / 2, z], [0.1, height, 0.12])
}

function sections() {
  const root = new Group()
  root.name = 'section-guards'
  const kit = new Kit()
  // furnace discharge, both sides of the hot slab's way to the descaler
  for (const z of [-3.9, 3.9]) shield(kit, -188.6, -181.4, z, 2.2)
  // transfer tables: low shields each side of the hot bar, broken at the crossing
  for (const [a, b] of [[-168.6, -131], [-103, CROSSING.x - 1.2], [CROSSING.x + 1.2, -1]]) shield(kit, a, b, 3.75, 1.25)
  // descaler: clear panels close the spray chamber's face, with a skirt down to the trough
  for (let x = -179.4; x < -170; x += 2.2) {
    kit.box('pane', [x, 3.2, 3.62], [1.86, 2.6, 0.04])
    kit.box('rubber', [x, 1.95, 3.78], [1.9, 0.5, 0.04], [0.25, 0, 0])
  }
  // cooling table: splash screens between the header posts, kerb and gutter below
  for (let x = 63; x < 167; x += 4.5) {
    kit.box('galvanized', [x + 2.25, 0.75, 3.05], [4.3, 1.1, 0.05])
    kit.box('pane', [x + 2.25, 1.95, 3.05], [4.3, 1.2, 0.04])
    kit.box('structure', [x, 1.35, 3.05], [0.1, 2.7, 0.1])
    kit.box('structure', [x + 2.25, 2.6, 3.05], [4.4, 0.08, 0.08])
  }
  kit.box('concrete', [115, 0.09, 3.3], [106, 0.18, 0.16])
  // downcoilers: a screen on the drive side of the pinch rolls, and the handling bay's posts
  shield(kit, 186, 192.5, -5.6, 2.4)
  for (let x = 214; x <= 226; x += 3) kit.box('hazard', [x, 0.55, 11.3], [0.16, 1.1, 0.16])
  root.add(kit.build('section-shields'))
  // the guarded places from which to watch
  const bays = new Kit()
  for (const [x, z] of [[34, 14], [187, 14.6]]) {
    bays.rail([x - 1.7, 0, z - 0.9], [x + 1.7, 0, z - 0.9])
    for (const s of [-1.7, 1.7]) bays.rail([x + s, 0, z - 0.9], [x + s, 0, z + 0.6])
  }
  root.add(bays.build('viewpoints'))
  board(root, 'OBSERVATION POINT', 34, 0.7, 13.14, 2.4, ['#1c4f9c', '#f4f6f8'])
  board(root, 'OBSERVATION POINT', 187, 0.7, 13.74, 2.4, ['#1c4f9c', '#f4f6f8'])
  return root
}

/** An enclosed pulpit on its columns, looking across the finishing mill's entry. */
function pulpit() {
  const { x, z, floor } = PULPIT
  const root = new Group()
  root.name = 'control-pulpit'
  const kit = new Kit()
  for (const dx of [-3.4, 3.4]) for (const dz of [-1.8, 1.8]) {
    kit.box('structure', [x + dx, 2, z + dz], [0.32, 4, 0.32])
    kit.box('concrete', [x + dx, 0.15, z + dz], [0.8, 0.3, 0.8])
  }
  for (const dz of [-1.8, 1.8]) {
    kit.beam('structure', [x - 3.3, 0.4, z + dz], [x, 3.9, z + dz], 0.14)
    kit.beam('structure', [x + 3.3, 0.4, z + dz], [x, 3.9, z + dz], 0.14)
  }
  kit.box('structure', [x, 4.08, z], [7.7, 0.34, 4.5])
  // sill, corner posts, roof with its plant
  for (const dz of [-2.1, 2.1]) kit.box('cladding', [x, floor + 0.33, z + dz], [7.5, 0.66, 0.12])
  for (const dx of [-3.7, 3.7]) kit.box('cladding', [x + dx, floor + 0.33, z], [0.12, 0.66, 4.3])
  const [lo, hi] = [floor + 0.66, floor + 2.55]
  const mid = (lo + hi) / 2
  // glazing: the face to the line leans out over it, to cut the glare
  const lean = 0.13
  kit.box('pane', [x, mid, z - 2.22], [7.4, (hi - lo) * 1.008, 0.04], [-lean, 0, 0])
  kit.box('pane', [x, mid, z + 2.1], [7.4, hi - lo, 0.04])
  for (const dx of [-3.7, 3.7]) kit.box('pane', [x + dx, mid, z], [0.04, hi - lo, 4.2])
  for (let dx = -3.7; dx <= 3.71; dx += 1.85) {
    kit.box('greenDark', [x + dx, mid, z - 2.22], [0.09, hi - lo + 0.05, 0.09], [-lean, 0, 0])
    kit.box('greenDark', [x + dx, mid, z + 2.1], [0.09, hi - lo, 0.09])
  }
  for (const [y, dz] of [[lo, -2.1], [hi, -2.34], [lo, 2.1], [hi, 2.1]]) kit.box('greenDark', [x, y, z + dz], [7.56, 0.1, 0.12])
  kit.box('cladding', [x, hi + 0.3, z - 0.1], [8.1, 0.5, 4.9])
  kit.box('galvanized', [x - 2, hi + 0.85, z + 0.6], [1.7, 0.62, 1.4])
  kit.box('galvanized', [x + 1.4, hi + 0.7, z + 0.6], [1, 0.34, 0.9])
  for (const dx of [-2.2, 0, 2.2]) kit.box('lampCool', [x + dx, hi + 0.035, z], [1.2, 0.03, 0.3])
  // the door to the landing
  kit.box('greenDark', [x + 3.74, floor + 1.05, z + 0.9], [0.08, 2.1, 1])
  kit.box('brushed', [x + 3.8, floor + 1.05, z + 0.55], [0.04, 0.22, 0.06])
  // the desk along the window: cabinets, sloped keyboards and a row of low screens
  for (const dx of [-2.5, -0.85, 0.8, 2.45]) {
    kit.box('panel', [x + dx, floor + 0.42, z - 1.45], [1.55, 0.84, 0.6])
    kit.box('castIron', [x + dx, floor + 0.88, z - 1.4], [1.58, 0.06, 0.78])
    kit.box('rubber', [x + dx, floor + 0.93, z - 1.22], [0.5, 0.03, 0.2])
    for (const s of [-0.36, 0.36]) {
      kit.box('rubber', [x + dx + s, floor + 1.14, z - 1.66], [0.66, 0.4, 0.05], [-0.2, 0, 0])
      kit.box('screen', [x + dx + s, floor + 1.14, z - 1.625], [0.6, 0.34, 0.01], [-0.2, 0, 0])
    }
    for (let i = 0; i < 4; i++) kit.cyl(i ? 'rubber' : 'redPaint', [x + dx + 0.42 + i * 0.09, floor + 0.93, z - 1.2], 0.025, 0.04)
  }
  // the overview screens above the back of the room
  for (const dx of [-2.55, -0.85, 0.85, 2.55]) {
    kit.box('rubber', [x + dx, floor + 1.98, z + 1.8], [1.62, 0.92, 0.1])
    kit.box('screen', [x + dx, floor + 1.98, z + 1.73], [1.52, 0.82, 0.02])
  }
  // cable tray from the room down a column and away under the floor to the line
  kit.box('galvanized', [x - 3.15, 2.1, z + 1.8], [0.14, 3.9, 0.42])
  for (const [i, s] of [-0.12, 0, 0.12].entries()) kit.pipe(i === 1 ? 'redPaint' : 'rubber', [[x - 3.05, 4, z + 1.8 + s], [x - 3.05, 0.25, z + 1.8 + s], [x - 3.05, 0.08, z - 2 + s]], 0.035, 0.02)
  // the landing and its stair, where the walking routes expect them
  kit.platform(x + 3.8, x + 5.2, 4.2, z - 2.2, z + 2.2, 'ne', 0)
  kit.stair([x + 4.5, 0, z + 9], [x + 4.5, 4.2, z + 2.2], 1.1)
  kit.rail([x - 4.5, 0, z + 2.8], [x + 3, 0, z + 2.8])
  root.add(kit.build('pulpit'))
  board(root, 'FINISHING CONTROL', x, floor + 0.34, z - 2.17, 3.6, ['#1c4f9c', '#f4f6f8'])
  root.children.at(-1)!.rotation.y = Math.PI
  return root
}

export const buildSafety = () => {
  const root = new Group()
  root.name = 'safety'
  root.add(pulpit(), fence(), sections())
  return root
}
