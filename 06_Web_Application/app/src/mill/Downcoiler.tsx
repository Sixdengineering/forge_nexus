import { useMemo } from 'react'
import { BoxGeometry, Mesh, PlaneGeometry, RingGeometry, type Group } from 'three'
import { badge, batch } from './machineParts'
import { mat } from './materials'
import { coilY, pinchX, rotors } from './coiling.ts'

function assembly() {
  const { box, cyl, hose, add, finish } = batch()
  const edge = mat.steelDull.clone()
  edge.emissive.set('#84482c')
  const cast = mat.olive.clone()
  cast.color.set('#657553')
  box(mat.plinth, [0, 0.045, 0], [3.94, 0.09, 3.64], 0.018)
  // Rear gearbox and the motor at the delivery end.
  box(cast, [0.43, 0.8, -1.32], [2.64, 1.42, 0.68], 0.07)
  box(mat.dark, [0.43, 1.55, -1.32], [2.76, 0.08, 0.78])
  cyl(mat.chock, [0, coilY, -0.88], 0.34, 0.26)
  for (const x of [-0.69, -0.45, 0.45, 0.69]) box(mat.oliveDark, [x, 0.82, -0.94], [0.08, 1.26, 0.08])
  box(mat.dark, [1.39, 0.32, 0], [1.02, 0.46, 2.12], 0.035)
  cyl(cast, [1.39, 0.95, -0.02], 0.425, 1.92, 'z', 40)
  for (let i = 0; i < 12; i++) cyl(mat.oliveDark, [1.39, 0.95, -0.81 + i * 0.14], 0.457, 0.037)
  cyl(mat.dark, [1.39, 0.95, 0.99], 0.444, 0.1)
  cyl(mat.chock, [1.39, 0.95, 1.05], 0.36, 0.025)
  for (let i = -4; i <= 4; i++) box(mat.black, [1.39, 0.95 + i * 0.067, 1.068], [0.59 - i*i*0.014, 0.036, 0.012])
  box(cast, [1.39, 1.56, -0.32], [0.54, 0.36, 0.68], 0.035)
  for (const z of [-0.45, -0.2]) hose(mat.black, 0.031, [[1.66,1.55,z],[1.86,1.45,z],[1.9,0.83,z],[1.84,0.52,z]])
  // Entry pinch frame and hydraulic adjustment.
  for (const s of [-1, 1]) {
    const z = s * 1.02
    box(mat.dark, [pinchX, 0.22, z], [0.96, 0.26, 0.62], 0.025)
    for (const h of [-1, 1]) {
      const x = pinchX + h * 0.336
      box(cast, [x, 1.16, z], [0.18, 1.62, 0.36], 0.025)
      box(mat.steelDull, [x, 1.22, z + s*0.19], [0.07, 1.3, 0.025])
    }
    box(cast, [pinchX, 0.57, z], [0.54, 0.44, 0.36])
    box(cast, [pinchX, 2, z], [0.96, 0.22, 0.47], 0.035)
    cyl(mat.chock, [pinchX, 1.78, z], 0.114, 0.22, 'y')
    cyl(mat.dark, [pinchX, 2.17, z], 0.19, 0.12, 'y')
    cyl(mat.yellow, [pinchX, 2.26, z], 0.157, 0.06, 'y')
    for (const { y } of rotors.slice(1, 3)) box(mat.chock, [pinchX, y, z], [0.48, 0.38, 0.34], 0.023)
    for (const { x, y } of rotors.slice(3)) {
      box(cast, [x, (y + 0.09) / 2, s * 0.9], [0.115, y - 0.09, 0.18], 0.016)
      cyl(mat.dark, [x, y, s * 0.9], 0.132, 0.19)
    }
  }
  box(mat.dark, [pinchX, 2.01, 0], [0.38, 0.16, 1.57])
  add(badge('DC-01'), new PlaneGeometry(0.70, 0.25), [pinchX, 0.55, 1.558])
  box(mat.dark, [pinchX, 0.55, 1.546], [0.78, 0.31, 0.018])
  for (const x of [-1.8, 1.8]) {
    box(mat.yellow, [x, 0.19, 1.62], [0.065, 0.20, 0.065])
    box(mat.dark, [x, 0.12, 1.62], [0.2, 0.06, 0.21])
  }
  box(mat.yellow, [0, 0.29, 1.62], [3.68, 0.065, 0.065])
  const group = finish('DC-01')
  // Support the plate ahead of the hydraulic rods without changing the baked batches.
  const bracket = new Mesh(new BoxGeometry(.28, .12, .337), mat.dark)
  bracket.position.set(pinchX, .55, 1.3685)
  bracket.raycast = () => {}
  group.add(bracket)
  for (const [i, { x, y, r }] of rotors.entries()) {
    const b = batch()
    if (i === 0) {
      b.cyl(mat.coil, [0,0,0], r, 1.5, 'z', 80)
      for (let j = 0; j < 14; j++) {
        const outer = r - j * 0.021
        b.add(j === 0 ? mat.ember : edge, new RingGeometry(outer - 0.009, outer, 80), [0,0,0.752])
      }
      b.cyl(mat.black, [0,0,0.78], 0.252, 0.06)
      b.cyl(mat.chock, [0,0,0.851], 0.211, 0.082)
      b.cyl(mat.dark, [0,0,0.93], 0.113, 0.076)
      for (let j = 0; j < 8; j++) {
        const a = j * Math.PI / 4
        b.cyl(mat.black, [0.165*Math.cos(a),0.165*Math.sin(a),0.902], 0.023, 0.024, 'z', 6)
      }
      b.box(mat.yellow, [0.065,0,0.973], [0.075,0.023,0.012])
    } else {
      const end = i < 3 ? 1.21 : 1.01
      b.cyl(mat.steelDull, [0,0,0], r, 1.59)
      b.cyl(mat.steel, [0,0,0], r * 0.6, 2*end)
      b.cyl(mat.dark, [0,0,end+0.022], r*0.8, 0.044)
      b.box(mat.yellow, [r*0.31,0,end+0.047], [r*0.65,0.022,0.01])
    }
    const rotor = b.finish('DC-rotor-' + i)
    rotor.position.set(x,y,0)
    group.add(rotor)
  }
  return group
}

let model: Group
export function Downcoiler() {
  const object = useMemo(() => (model ??= assembly()).clone(), [])
  return <primitive object={object} dispose={null} />
}
