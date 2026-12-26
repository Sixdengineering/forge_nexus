// Reuse the district's material batches. The site coordinate system is shared
// by the aerial approach and free orbit. Keep the opening hall unobstructed.
import { random } from './textures.ts'
import { roads } from './layout.ts'

type V = [number, number, number]
type SetOfParts = { p: V; s: V; r?: V }[]
export function works(
  parts: Record<'steel' | 'siding' | 'roofs' | 'pipes' | 'rail' | 'warm' | 'drums' | 'oxide' | 'markings', SetOfParts>,
) {
  const { steel, siding, roofs, pipes, rail, warm, drums, oxide, markings } = parts
  const next = random(9263)
  const box = (to: SetOfParts, x: number, y: number, z: number, w: number, h: number, d: number, r?: V) =>
    to.push({ p: [x, y, z], s: [w, h, d], r })
  // Roof monitors, access hatches, ridgeline flashings and exhaust banks.
  for (const {
    p: [x, , z],
    s: [w, h, d],
  } of siding) {
    const span = Math.floor((w - 4) / 6)
    const side = next() < 0.5 ? -1 : 1
    const ventZ = z + side * d * 0.29
    const type = next()
    for (let i = 0; i < span; i++) {
      const u = x + (i - (span - 1) / 2) * 6
      if (type < 0.4) {
        box(rail, u, h + 0.23, ventZ, 4.7, 0.12, 1.12)
        box(steel, u, h + 0.3, ventZ, 0.083, 0.055, 1.18)
      } else if (type < 0.76 && i % 2 === 0) {
        box(steel, u, h + 0.49, ventZ, 2.2, 0.6, 1.6)
        box(rail, u, h + 0.84, ventZ, 2.28, 0.1, 1.68)
        box(drums, u, h + 1, ventZ, 0.53, 0.25, 0.53)
      }
    }
    for (const sign of [-1, 1]) {
      box(steel, x, h + 0.22, z + sign * d * 0.5, w, 0.17, 0.19)
      for (let j = -w * 0.45; j < w * 0.46; j += 11)
        box(rail, x + j, h * 0.5, z + sign * (d * 0.5 + 0.14), 0.13, h, 0.13)
    }
  }
  // Pipe galleries linking the tall gas-cleaning trains. Tanks receive
  // access decks, ladders and transfer lines rather than bare cylinders.
  const tanks = drums.filter((d) => d.s[0] > 2)
  for (const {
    p: [x, , z],
    s: [r, h],
  } of tanks) {
    box(steel, x, h + 0.12, z, 2 * r + 0.25, 0.18, 1.28)
    box(pipes, x + r + 0.17, h / 2, z, 0.12, h, 0.12)
    box(steel, x + r + 0.08, h + 0.05, z, 0.5, 0.2, 1.5)
    for (const side of [-1, 1]) box(steel, x, h + 0.68, z + side * 0.55, 2 * r + 0.23, 0.07, 0.07)
    box(pipes, x, h + 0.43, z, 0.19, 1.3, 0.19)
  }
  for (const [cx, z] of [
    [-70, -49],
    [4, -78],
    [79, -46],
    [122, -105],
    [-132, -105],
    [12, -143],
  ]) {
    for (let i = 0; i < 4; i++) {
      const x = cx + 2.3 + i * 4.6
      box(pipes, x, 9.4, z + 1.5, 0.28, 4.68, 0.28, [0, 0, Math.PI / 2])
      for (const y of [5.1, 9.05, 12.1]) box(steel, x, y, z + 1.38, 4.6, 0.16, 0.95)
      for (let k = 0; k < 3; k++) box(rail, x, 2.9 + 4 * k, z + 1.64, 6, 0.095, 0.09, [0, 0, (i % 2 ? 1 : -1) * 0.7])
    }
  }
  // Worn lane edges, broken centrelines, crossing stripes and stop bars.
  for (const { x, z, length, width, along } of roads) {
    const horizontal = along === 'x'
    function stripe(t: number, u: number, l: number, w: number) {
      const px = x + (horizontal ? t : u),
        pz = z + (horizontal ? u : t)
      if (horizontal && [58, -36].some((v) => Math.abs(v - px) < 3.1)) return
      if (!horizontal && Math.abs(pz - 20) < 3.1) return
      box(markings, px, 0.108, pz, horizontal ? l : w, 0.009, horizontal ? w : l)
    }
    for (let t = -length / 2 + 1.5; t < length / 2; t += 3) {
      stripe(t, 0, 1.35, 0.075)
      for (const side of [-1, 1]) stripe(t, side * (width / 2 - 0.24), 2.98, 0.065)
    }
  }
  for (const x of [-29, -8, 22]) {
    for (let i = -5; i <= 5; i++) box(markings, x, 0.108, 20 + i * 0.43, 1.42, 0.009, 0.21)
    for (const side of [-1, 1]) box(markings, x + side * 1.38, 0.108, 20 + side * 1.36, 0.12, 0.01, 2.35)
  }
  // Parked tractor units with weathered flatbeds give the hall a scale reference.
  for (const [x, z] of [
    [-49, 21.52],
    [11, 18.56],
    [31, 21.56],
    [-15, -40],
    [78, -48],
  ]) {
    box(steel, x, 0.43, z, 6.6, 0.23, 1.34)
    box(oxide, x + 0.78, 0.66, z, 5.1, 0.24, 1.49)
    box(markings, x - 2.47, 0.92, z, 1.46, 1.19, 1.44)
    box(steel, x - 2.47, 1.26, z, 1.5, 0.44, 1.48)
    box(markings, x - 2.47, 1.55, z, 1.53, 0.14, 1.5)
    box(rail, x - 3.24, 0.78, z, 0.09, 0.39, 0.95)
    for (const s of [-1, 1]) {
      box(warm, x - 3.24, 0.58, z + s * 0.56, 0.1, 0.12, 0.22)
      box(steel, x - 2.93, 1.25, z + s * 0.8, 0.18, 0.21, 0.08)
      for (const axle of [-2.64, -0.76, 1.94, 2.71]) {
        box(pipes, x + axle, 0.38, z + s * 0.64, 0.31, 0.27, 0.31, [Math.PI / 2, 0, 0])
        box(steel, x + axle, 0.38, z + s * 0.79, 0.32, 0.32, 0.04)
      }
    }
    for (let i = 0; i < 3; i++) box(roofs, x + 0.83, 0.84 + i * 0.13, z, 4.45, 0.12, 1.16)
  }
  // Longitudinal crane runway braces and cross ties.
  for (const z of [44, 57])
    for (let x = -84; x <= 84; x += 8) {
      for (const s of [-1, 1]) box(steel, x + s * 2.95, 4.84, z, 3, 0.18, 0.18, [0, 0, s * -0.77])
      box(rail, x, 6.27, z, 8, 0.12, 0.14)
    }
}
