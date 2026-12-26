// Original Forge Nexus surface patterns. No input photos, maps or third-party artwork.
// Run from app with Node and ImageMagick 6 (convert) to regenerate the shipped WebPs.
import { execFileSync } from 'node:child_process'
const size = 768,
  rgb = Buffer.alloc(size * size * 3)
let seed = 83717
const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
const lattice = Float32Array.from({ length: 65536 }, () => rand() - 0.5)
function noise(x, y, n, m = n) {
  const u = (x * n) / size,
    v = (y * m) / size,
    i = Math.floor(u),
    j = Math.floor(v)
  const f = (a, b) => lattice[(a % n) + 256 * (b % m)]
  const a = u - i,
    b = v - j
  return ((1 - a) * f(i, j) + a * f(i + 1, j)) * (1 - b) + ((1 - a) * f(i, j + 1) + a * f(i + 1, j + 1)) * b
}
const seam = (v, p) => Math.min(v % p, p - (v % p))
const clamp = (x) => Math.min(255, Math.max(0, Math.round(x)))
for (let surface = 0; surface < 4; surface++) {
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const coarse = noise(x, y, 6) * 18 + noise(x, y, 18) * 12 + noise(x, y, 48) * 8
      const grain = rand() - 0.5,
        streak = noise(x, y, 192, 5)
      let value, r, g, b
      if (surface === 0) {
        const u = x % 32,
          screw = Math.hypot(u - 14, seam(y + 48, 192))
        value =
          56 + grain * 12 + coarse * 0.62 + streak * 17 + (u < 4 ? -22 : u < 7 ? 25 : u < 12 ? 9 : u < 16 ? -11 : 0)
        if (seam(y, 384) < 2) value -= 20
        if (screw < 2.4) value += u < 14 ? 36 : -26
        r = value
        g = value + 6
        b = value + 13
      } else if (surface === 1) {
        const u = x % 96,
          v = y % 96,
          edge = Math.min(seam(x, 96), seam(y, 96))
        const pane = lattice[x - u + (y - v) * 8]
        const sky = 1 - v / 96,
          reflection = noise(x, y, 18, 4) * 36 + coarse
        value = 80 + pane * 48 + reflection + sky * 35 + grain * 8 + streak * 7
        if (edge <= 4) value = edge === 4 ? 61 : 21
        if (seam(x, 384) < 7 || seam(y, 384) < 7) value = 17
        r = value * 0.78
        g = value
        b = value * 1.14
      } else if (surface === 2) {
        const joint = Math.min(seam(x, 192), seam(y, 192))
        value = 65 + coarse + noise(x, y, 120) * 10 + grain * 22 + noise(x, y, 8, 24) * 9
        if (joint < 1.2) value -= 21
        if (joint === 2) value += 8
        if (rand() < 0.028) value -= rand() * 38
        r = value
        g = value + 4
        b = value + 8
      } else {
        const scratch = noise(x, y, 5, 256)
        value = 63 + grain * 18 + coarse + scratch * 15 + noise(x, y, 92, 20) * 11
        if (scratch > 0.424) value += 23
        const oxidation = Math.max(0, coarse + grain * 6 - 7)
        r = value + oxidation * 2.2
        g = value + 1
        b = value + 4 - oxidation
      }
      const i = (y * size + x) * 3
      rgb[i] = clamp(r)
      rgb[i + 1] = clamp(g)
      rgb[i + 2] = clamp(b)
    }
  execFileSync(
    'convert',
    [
      '-size',
      size + 'x' + size,
      '-depth',
      '8',
      'rgb:-',
      '-strip',
      '-quality',
      '87',
      'src/daylight/atlas-' + surface + '.webp',
    ],
    { input: rgb },
  )
}
