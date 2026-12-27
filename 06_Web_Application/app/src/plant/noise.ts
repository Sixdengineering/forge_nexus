// The generated surface detail every material samples by world position. Two small tiles, worked
// out once from numeric noise: nothing is downloaded and no photograph is involved.
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat } from 'three'

export function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const SIZE = 512

/** One octave of tileable value noise, written out over the whole tile. */
function octave(cells: number, next: () => number) {
  const grid = Float32Array.from({ length: cells * cells }, next)
  const out = new Float32Array(SIZE * SIZE)
  const step = Float32Array.from({ length: SIZE }, (_, i) => (i / SIZE) * cells)
  for (let y = 0; y < SIZE; y++) {
    const y0 = Math.floor(step[y])
    const fy = (step[y] - y0) ** 2 * (3 - 2 * (step[y] - y0))
    const [row, below] = [y0 * cells, ((y0 + 1) % cells) * cells]
    for (let x = 0; x < SIZE; x++) {
      const x0 = Math.floor(step[x])
      const fx = (step[x] - x0) ** 2 * (3 - 2 * (step[x] - x0))
      const x1 = (x0 + 1) % cells
      const a = grid[row + x0] + (grid[row + x1] - grid[row + x0]) * fx
      const b = grid[below + x0] + (grid[below + x1] - grid[below + x0]) * fx
      out[y * SIZE + x] = a + (b - a) * fy
    }
  }
  return out
}

const tile = (data: Uint8Array) => {
  const texture = new DataTexture(data, SIZE, SIZE, RGBAFormat)
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = 8
  texture.needsUpdate = true
  return texture
}

let made: { detail: DataTexture; relief: DataTexture } | undefined

/** `detail`: R broad tone, G roughness with scratches, B fine relief, A wear patches.
 * `relief`: the matching surface normal in R and G, pitting in B, fine grit in A. */
export function surfaceDetail() {
  if (made) return made
  const next = random(9173)
  const [broad, mid, fine, grit, patch, speck] = [octave(5, next), octave(17, next), octave(61, next), octave(181, next), octave(11, next), octave(97, next)]
  const at = (field: Float32Array, x: number, y: number) => field[((y + SIZE) % SIZE) * SIZE + ((x + SIZE) % SIZE)]
  const scratches = new Uint8Array(SIZE * SIZE)
  for (let i = 0; i < 700; i++) {
    let x = next() * SIZE
    let y = next() * SIZE
    const angle = next() < 0.6 ? Math.PI / 2 + (next() - 0.5) * 0.3 : next() * Math.PI * 2
    for (let n = 4 + next() * 40; n > 0; n--) {
      scratches[((Math.floor(y) + SIZE) % SIZE) * SIZE + ((Math.floor(x) + SIZE) % SIZE)] = 200
      x += Math.cos(angle)
      y += Math.sin(angle)
    }
  }
  const data = new Uint8Array(SIZE * SIZE * 4)
  const height = new Float32Array(SIZE * SIZE)
  const pits = new Float32Array(SIZE * SIZE)
  const half = SIZE / 2
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const k = y * SIZE + x
      // the patches follow a warped field, so their outlines are ragged rather than round
      const warp = Math.round((mid[k] - 0.5) * 46)
      const wear = at(patch, x + warp, y - warp) * 0.55 + at(mid, x + 189, y + 56) * 0.25 + at(fine, x, y + half) * 0.2
      const scratch = scratches[k]
      data[k * 4] = (broad[k] * 0.5 + mid[k] * 0.32 + fine[k] * 0.18) * 255
      data[k * 4 + 1] = Math.min(255, (at(mid, x + half, y) * 0.6 + at(fine, x + 102, y) * 0.4) * 255 + scratch * 0.5)
      data[k * 4 + 2] = Math.min(255, Math.max(0, (fine[k] * 0.45 + grit[k] * 0.55) * 255 - scratch * 0.3))
      data[k * 4 + 3] = wear * 255
      pits[k] = Math.max(0, speck[k] - 0.74) * 3.8
      height[k] = fine[k] * 0.5 + grit[k] * 0.42 + mid[k] * 0.5 - pits[k] * 0.9 - scratch * 0.0016
    }
  }
  const normals = new Uint8Array(SIZE * SIZE * 4)
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const k = y * SIZE + x
      const dx = (at(height, x + 1, y) - at(height, x - 1, y)) * 2.2
      const dy = (at(height, x, y + 1) - at(height, x, y - 1)) * 2.2
      const l = Math.hypot(dx, dy, 1)
      normals[k * 4] = (-dx / l) * 127 + 128
      normals[k * 4 + 1] = (-dy / l) * 127 + 128
      normals[k * 4 + 2] = Math.min(255, pits[k] * 255)
      normals[k * 4 + 3] = grit[k] * 255
    }
  }
  return (made = { detail: tile(data), relief: tile(normals) })
}
