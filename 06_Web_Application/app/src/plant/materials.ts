// Physically based material library for the plant. Surface variation comes from one generated
// noise texture, mapped by world position (no UVs): tone, roughness, grain relief, chips and
// grime that gathers towards the floor. Nothing is downloaded.
import {
  Vector4, CanvasTexture, Color, DataTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter, MeshBasicMaterial,
  MeshStandardMaterial, RepeatWrapping, RGBAFormat, SRGBColorSpace,
} from 'three'
import { random } from '../campus/textures.ts'

const SIZE = 512

/** Tileable value noise: a lattice of `cells` per side, smoothly interpolated. */
function lattice(cells: number, next: () => number) {
  const grid = Float32Array.from({ length: cells * cells }, next)
  return (u: number, v: number) => {
    const x = u * cells
    const y = v * cells
    const x0 = Math.floor(x)
    const y0 = Math.floor(y)
    const fx = (x - x0) ** 2 * (3 - 2 * (x - x0))
    const fy = (y - y0) ** 2 * (3 - 2 * (y - y0))
    const g = (i: number, j: number) => grid[(((j % cells) + cells) % cells) * cells + (((i % cells) + cells) % cells)]
    const a = g(x0, y0) + (g(x0 + 1, y0) - g(x0, y0)) * fx
    const b = g(x0, y0 + 1) + (g(x0 + 1, y0 + 1) - g(x0, y0 + 1)) * fx
    return a + (b - a) * fy
  }
}

/** R broad tone, G roughness with scratches, B fine relief, A wear patches. */
function detailTexture() {
  const next = random(9173)
  const [broad, mid, fine, grain, patch] = [lattice(5, next), lattice(17, next), lattice(61, next), lattice(181, next), lattice(11, next)]
  const data = new Uint8Array(SIZE * SIZE * 4)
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
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const [u, v] = [x / SIZE, y / SIZE]
      const k = y * SIZE + x
      const tone = broad(u, v) * 0.5 + mid(u, v) * 0.32 + fine(u, v) * 0.18
      const wear = patch(u, v) * 0.55 + mid(u + 0.37, v + 0.11) * 0.25 + fine(u, v + 0.5) * 0.2
      data[k * 4] = tone * 255
      data[k * 4 + 1] = Math.min(255, (mid(u + 0.5, v) * 0.6 + fine(u + 0.2, v) * 0.4) * 255 + scratches[k] * 0.5)
      data[k * 4 + 2] = Math.min(255, (fine(u, v) * 0.45 + grain(u, v) * 0.55) * 255 - scratches[k] * 0.3)
      data[k * 4 + 3] = wear * 255
    }
  }
  const texture = new DataTexture(data, SIZE, SIZE, RGBAFormat)
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = 8
  texture.needsUpdate = true
  return texture
}

/** Shared by every plant surface: the contact-shade map and how hot the strip is. */
export const lighting = {
  occlusion: { value: new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1) },
  /** x0, z0, width, depth of the map in world metres */
  bounds: { value: new Vector4(-300, -30, 600, 72) },
  heat: { value: 1 },
}
lighting.occlusion.value.needsUpdate = true

/** The hall's indirect light, worked out per pixel from where a surface is: contact shade,
 * darkness up under the roof, pools below the skylights, the warm bounce off the hot line and
 * cool daylight from the back windows. */
export function hallLight(material: MeshStandardMaterial) {
  const before = material.onBeforeCompile
  const key = material.customProgramCacheKey()
  material.customProgramCacheKey = () => key + 'hall'
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer)
    shader.uniforms.hallAO = lighting.occlusion
    shader.uniforms.hallBounds = lighting.bounds
    shader.uniforms.hallHeat = lighting.heat
    shader.vertexShader = 'varying vec3 vHallAt; varying vec3 vHallNormal;\n' + shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      vec4 hallAt = vec4(transformed, 1.);
      vec3 hallN = objectNormal;
      #ifdef USE_INSTANCING
        hallAt = instanceMatrix * hallAt;
        hallN = mat3(instanceMatrix) * hallN;
      #endif
      vHallAt = (modelMatrix * hallAt).xyz;
      vHallNormal = normalize(mat3(modelMatrix) * hallN);`,
    )
    shader.fragmentShader = `varying vec3 vHallAt; varying vec3 vHallNormal;
      uniform sampler2D hallAO; uniform vec4 hallBounds; uniform float hallHeat;\n` + shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `{
        vec3 p = vHallAt;
        vec3 n = normalize(vHallNormal);
        vec2 st = (p.xz + n.xz * .7 - hallBounds.xy) / hallBounds.zw;
        float open = texture2D(hallAO, st).r;
        float shade = mix(open, 1., smoothstep(.2, 7., p.y));
        float roof = smoothstep(11., 27., p.y);
        // skylight strips every 15 m throw slanting pools down the hall
        float panel = abs(mod(p.x + .42 * p.y - .2 * p.z + 3., 15.) - 7.5);
        float pool = (1. - smoothstep(1.4, 4.6, panel)) * (1. - roof) * max(.25, n.y * .5 + .75);
        vec3 body = max(vec3(0.), outgoingLight - totalEmissiveRadiance);
        body *= shade * mix(1., .68, roof);
        body *= mix(vec3(.8, .86, .97), vec3(1.2, 1.17, 1.1), pool);
        // warm light thrown by the hot material, strongest beside and under it
        float run = smoothstep(-240., -226., p.x) * (1. - smoothstep(80., 196., p.x));
        float spill = exp(-max(abs(p.z) - 1., 0.) * .34 - abs(p.y - 2.4) * .34) * run * hallHeat;
        body += diffuseColor.rgb * vec3(1.55, .46, .07) * spill * (.5 + .5 * clamp(.6 - n.z * sign(p.z) + n.y * .4, 0., 1.)) * shade;
        // cool daylight from the tall windows behind the line
        body += diffuseColor.rgb * vec3(.05, .1, .2) * max(-n.z, 0.) * smoothstep(2., 14., p.y) * (1. - roof);
        // a floor under the darkest tones keeps the roof steel and undersides readable
        body += diffuseColor.rgb * vec3(.028, .04, .058) * mix(1., 1.9, roof);
        outgoingLight = body + totalEmissiveRadiance;
      }
      #include <opaque_fragment>`,
    )
  }
}

type Surface = {
  color: string
  roughness: number
  metalness: number
  /** metres covered by one tile of the noise */
  tile?: number
  /** strength of tone variation, roughness variation and relief */
  tone?: number
  rough?: number
  bump?: number
  /** colour and amount of chips, rust or stains */
  wear?: [string, number]
  /** how much dirt gathers near the floor */
  grime?: number
  env?: number
}

function surface(noise: DataTexture, s: Surface) {
  const material = new MeshStandardMaterial({ color: s.color, roughness: s.roughness, metalness: s.metalness, envMapIntensity: s.env ?? 1 })
  const uniforms = {
    detail: { value: noise },
    detailScale: { value: 1 / (s.tile ?? 4) },
    detailAmount: { value: [s.tone ?? 0.18, s.rough ?? 0.22, s.bump ?? 0.5] as number[] },
    wearColor: { value: new Color(s.wear?.[0] ?? '#3a2a20') },
    wearAmount: { value: s.wear?.[1] ?? 0 },
    grime: { value: s.grime ?? 0.35 },
  }
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = 'varying vec3 vWorldAt; varying vec3 vWorldNormal;\n' + shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      vec4 at = vec4(transformed, 1.);
      vec3 n = objectNormal;
      #ifdef USE_INSTANCING
        at = instanceMatrix * at;
        n = mat3(instanceMatrix) * n;
      #endif
      vWorldAt = (modelMatrix * at).xyz;
      vWorldNormal = normalize(mat3(modelMatrix) * n);`,
    )
    shader.fragmentShader = `varying vec3 vWorldAt; varying vec3 vWorldNormal;
      uniform sampler2D detail; uniform float detailScale; uniform vec3 detailAmount;
      uniform vec3 wearColor; uniform float wearAmount; uniform float grime;
      vec4 triplanar(vec3 p, vec3 n) {
        vec3 w = pow(abs(n), vec3(5.));
        w /= w.x + w.y + w.z;
        return texture2D(detail, p.zy) * w.x + texture2D(detail, p.xz) * w.y + texture2D(detail, p.xy) * w.z;
      }
    ` + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec4 grain = triplanar(vWorldAt * detailScale, vWorldNormal);
        vec4 broad = triplanar(vWorldAt * detailScale * .21 + .31, vWorldNormal);
        diffuseColor.rgb *= 1. + detailAmount.x * ((grain.r - .5) * 1.4 + (broad.r - .5) * 1.8);
        float worn = smoothstep(.64, .72, grain.a * .7 + broad.a * .3) * wearAmount;
        diffuseColor.rgb = mix(diffuseColor.rgb, wearColor, worn);
        // runs of dirt down upright faces, and a soiled band above the floor
        float upright = 1. - abs(vWorldNormal.y);
        float runs = triplanar(vWorldAt * detailScale * vec3(1.6, .11, 1.6), vWorldNormal).g;
        diffuseColor.rgb *= 1. - upright * smoothstep(.55, .85, runs) * grime * .45;
        float low = exp(-max(vWorldAt.y, 0.) * .85) * grime;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.028, .022, .017), low * (.35 + grain.r * .6) * step(.001, grime));`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (grain.g - .5) * detailAmount.y * 2. + worn * .25 + low * .3, .08, 1.);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor *= 1. - worn * .5 - low * .5;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          float h = (grain.b * .7 + grain.a * .3) * detailAmount.z * .012;
          vec3 dpdx = dFdx(-vViewPosition), dpdy = dFdy(-vViewPosition);
          vec3 r1 = cross(dpdy, normal), r2 = cross(normal, dpdx);
          float det = dot(dpdx, r1);
          vec3 grad = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
          normal = normalize(abs(det) * normal - grad);
        }`)
  }
  material.customProgramCacheKey = () => 'plantSurface'
  hallLight(material)
  return material
}

function canvas(width: number, height: number, paint: (g: CanvasRenderingContext2D) => void) {
  const element = document.createElement('canvas')
  element.width = width
  element.height = height
  paint(element.getContext('2d')!)
  const texture = new CanvasTexture(element)
  texture.colorSpace = SRGBColorSpace
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.anisotropy = 8
  return texture
}

/** One 12 x 12 m bay of floor: poured slabs, joints, patches, stains and tyre marks. */
function floorTexture() {
  const next = random(4411)
  return canvas(1024, 1024, (g) => {
    g.fillStyle = '#8d8a83'
    g.fillRect(0, 0, 1024, 1024)
    for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
      const v = 128 + next() * 22
      g.fillStyle = `rgba(${v},${v - 3},${v - 9},0.55)`
      g.fillRect(x * 512, y * 512, 512, 512)
    }
    const blot = (x: number, y: number, r: number, color: string) => {
      for (const [ox, oy] of [[0, 0], [1024, 0], [-1024, 0], [0, 1024], [0, -1024]]) {
        const fade = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r)
        fade.addColorStop(0, color)
        fade.addColorStop(1, 'rgba(0,0,0,0)')
        g.fillStyle = fade
        g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2)
      }
    }
    for (let i = 0; i < 260; i++) blot(next() * 1024, next() * 1024, 8 + next() ** 2 * 120, next() < 0.55 ? `rgba(35,30,24,${0.04 + next() * 0.16})` : `rgba(215,208,194,${next() * 0.1})`)
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = next() < 0.5 ? 'rgba(20,18,15,0.22)' : 'rgba(225,220,208,0.18)'
      g.fillRect(next() * 1024, next() * 1024, 1 + next() * 2, 1 + next() * 2)
    }
    g.strokeStyle = 'rgba(38,35,30,0.75)'
    g.lineWidth = 4
    for (const at of [2, 512]) {
      g.beginPath(); g.moveTo(at, 0); g.lineTo(at, 1024); g.moveTo(0, at); g.lineTo(1024, at); g.stroke()
    }
    g.strokeStyle = 'rgba(40,36,30,0.35)'
    g.lineWidth = 1.5
    for (let i = 0; i < 14; i++) {
      let x = next() * 1024
      let y = next() * 1024
      g.beginPath(); g.moveTo(x, y)
      for (let k = 0; k < 9; k++) { x += (next() - 0.4) * 40; y += (next() - 0.5) * 34; g.lineTo(x, y) }
      g.stroke()
    }
  })
}

/** Paired tyre tracks and scuffs, laid along the aisles. */
function tyreTexture() {
  const next = random(77)
  return canvas(1024, 256, (g) => {
    for (let i = 0; i < 22; i++) {
      const lane = 40 + next() * 150
      const drift = (next() - 0.5) * 50
      g.strokeStyle = `rgba(12,11,10,${0.08 + next() * 0.2})`
      g.lineWidth = 6 + next() * 7
      for (const gap of [0, 34]) {
        g.beginPath()
        g.moveTo(-20, lane + gap)
        g.bezierCurveTo(340, lane + gap + drift, 680, lane + gap - drift, 1044, lane + gap)
        g.stroke()
      }
    }
  })
}

function patchTexture() {
  const next = random(29)
  return canvas(256, 256, (g) => {
    for (let i = 0; i < 46; i++) {
      const a = next() * Math.PI * 2
      const d = next() * 70
      const [x, y, r] = [128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 16 + next() * 40]
      const fade = g.createRadialGradient(x, y, 0, x, y, r)
      fade.addColorStop(0, 'rgba(24,25,23,0.34)')
      fade.addColorStop(1, 'rgba(24,25,23,0)')
      g.fillStyle = fade
      g.fillRect(x - r, y - r, r * 2, r * 2)
    }
  })
}

function stripes() {
  return canvas(64, 64, (g) => {
    g.fillStyle = '#c6940f'
    g.fillRect(0, 0, 64, 64)
    g.fillStyle = '#1b1a17'
    for (const x of [-64, 0, 64]) {
      g.beginPath(); g.moveTo(x, 64); g.lineTo(x + 32, 64); g.lineTo(x + 96, 0); g.lineTo(x + 64, 0); g.fill()
    }
  })
}

export function plate(text: string, background = '#1d2622', ink = '#e8e4d4', ratio = 2) {
  const h = 128
  const map = canvas(h * ratio, h, (g) => {
    if (background !== 'none') {
      g.fillStyle = background
      g.fillRect(0, 0, h * ratio, h)
    }
    g.fillStyle = ink
    g.font = `bold ${h * 0.72}px "Segoe UI", sans-serif`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(text, (h * ratio) / 2, h * 0.54, h * ratio * 0.92)
  })
  map.wrapS = map.wrapT = 1001
  return new MeshStandardMaterial({ map, roughness: 0.7, metalness: 0.1, transparent: background === 'none' })
}

function build() {
  const noise = detailTexture()
  const s = (options: Surface) => surface(noise, options)
  const glow = (color: string, intensity = 1) => {
    const m = new MeshBasicMaterial({ color, toneMapped: false })
    m.color.multiplyScalar(intensity)
    return m
  }
  const glazing = (color: string, intensity: number) => {
    const m = glow(color, intensity)
    m.onBeforeCompile = (shader) => {
      shader.uniforms.detail = { value: noise }
      shader.vertexShader = 'varying vec3 vPane;\n' + shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n      vPane = (modelMatrix * vec4(transformed, 1.)).xyz;')
      shader.fragmentShader = 'uniform sampler2D detail; varying vec3 vPane;\n' + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        vec2 pane = vec2(vPane.x + vPane.z, vPane.y);
        float cloud = texture2D(detail, pane * .011).r;
        float streak = texture2D(detail, pane * vec2(.19, .012)).g;
        float high = smoothstep(9., 24., vPane.y);
        diffuseColor.rgb *= mix(.55, 1.08, high) * (.62 + cloud * .7) * (1. - smoothstep(.45, .8, streak) * .34);`)
    }
    return m
  }
  const floorMap = floorTexture()
  floorMap.repeat.set(600 / 12, 72 / 12)
  const floor = new MeshStandardMaterial({ map: floorMap, color: '#6b7078', roughness: 0.72, metalness: 0.1, bumpMap: floorMap, bumpScale: 1.2 })
  const decal = (options: ConstructorParameters<typeof MeshStandardMaterial>[0]) =>
    new MeshStandardMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, roughness: 0.8, ...options })
  hallLight(floor)
  return {
    noise,
    // machine paint: matt olive with chips down to dark primer and rust
    green: s({ color: '#5c6b45', roughness: 0.62, metalness: 0.18, tile: 5, tone: 0.28, wear: ['#3b2c1d', 0.85], grime: 0.75 }),
    greenDark: s({ color: '#3f4c34', roughness: 0.66, metalness: 0.2, tile: 4, tone: 0.24, wear: ['#2c2018', 0.7], grime: 0.7 }),
    // building steel
    structure: s({ color: '#39424e', roughness: 0.5, metalness: 0.66, tile: 7, tone: 0.22, wear: ['#4a3426', 0.45], grime: 0.5 }),
    steel: s({ color: '#565a5f', roughness: 0.46, metalness: 0.82, tile: 3, tone: 0.24, rough: 0.3, wear: ['#4d3222', 0.55], grime: 0.5 }),
    brushed: s({ color: '#9aa0a6', roughness: 0.32, metalness: 0.95, tile: 2.2, tone: 0.14, rough: 0.3, bump: 0.35, grime: 0.2 }),
    chrome: s({ color: '#d5dade', roughness: 0.12, metalness: 1, tile: 2, tone: 0.05, rough: 0.08, bump: 0.05, grime: 0, env: 1.3 }),
    oxidized: s({ color: '#6b4632', roughness: 0.74, metalness: 0.45, tile: 2.5, tone: 0.45, wear: ['#2b2320', 0.8], grime: 0.45 }),
    castIron: s({ color: '#33302c', roughness: 0.68, metalness: 0.55, tile: 2, tone: 0.3, bump: 1.1, wear: ['#4a3022', 0.6], grime: 0.5 }),
    galvanized: s({ color: '#9da3a6', roughness: 0.5, metalness: 0.75, tile: 3, tone: 0.2, wear: ['#6d6a63', 0.5], grime: 0.4 }),
    yellow: s({ color: '#c99a16', roughness: 0.55, metalness: 0.15, tile: 3, tone: 0.22, wear: ['#4b3414', 0.75], grime: 0.4 }),
    craneYellow: s({ color: '#c28f12', roughness: 0.52, metalness: 0.25, tile: 9, tone: 0.26, wear: ['#5a3b16', 0.6], grime: 0.15 }),
    cladding: s({ color: '#4d5864', roughness: 0.66, metalness: 0.45, tile: 11, tone: 0.26, wear: ['#57473a', 0.4], grime: 0.55 }),
    duct: s({ color: '#a8aeb1', roughness: 0.55, metalness: 0.6, tile: 3, tone: 0.2, wear: ['#77685a', 0.55], grime: 0.3 }),
    refractory: s({ color: '#8b8d8c', roughness: 0.66, metalness: 0.45, tile: 4, tone: 0.3, wear: ['#4e3b2d', 0.75], grime: 0.6 }),
    concrete: s({ color: '#8b877e', roughness: 0.9, metalness: 0.02, tile: 4, tone: 0.34, bump: 1.4, wear: ['#4b4439', 0.7], grime: 0.8 }),
    rubber: s({ color: '#141416', roughness: 0.78, metalness: 0.05, tile: 1.5, tone: 0.2, grime: 0.2 }),
    bluePaint: s({ color: '#2b5a78', roughness: 0.55, metalness: 0.2, tile: 3, tone: 0.2, wear: ['#2a1f18', 0.6], grime: 0.5 }),
    redPaint: s({ color: '#8e2f24', roughness: 0.55, metalness: 0.2, tile: 3, tone: 0.2, wear: ['#2a1f18', 0.6], grime: 0.4 }),
    orange: s({ color: '#d2661b', roughness: 0.6, metalness: 0.1, tile: 2, tone: 0.12, grime: 0.15 }),
    white: s({ color: '#dedcd2', roughness: 0.5, metalness: 0.05, tile: 1.5, tone: 0.08, grime: 0.05 }),
    navy: s({ color: '#1f2b45', roughness: 0.82, metalness: 0, tile: 0.8, tone: 0.2, grime: 0.1 }),
    skin: s({ color: '#a9745a', roughness: 0.7, metalness: 0, tile: 1, tone: 0.06, grime: 0 }),
    glass: new MeshStandardMaterial({ color: '#8fb4c6', roughness: 0.08, metalness: 0.6, transparent: true, opacity: 0.45 }),
    floor,
    tyres: decal({ map: tyreTexture(), roughness: 0.55 }),
    lane: decal({ color: '#bd9223', opacity: 0.82, roughness: 0.7 }),
    hazard: decal({ map: stripes(), opacity: 0.9 }),
    damp: decal({ map: patchTexture(), opacity: 0.6, roughness: 0.14, metalness: 0.3 }),
    drain: s({ color: '#17181a', roughness: 0.6, metalness: 0.7, tile: 1, grime: 0 }),
    // lit things
    window: glazing('#9dbcda', 0.92),
    windowDim: glazing('#6e8aa6', 0.7),
    skylight: glow('#c8dcef', 1.05),
    ground: new MeshStandardMaterial({ color: '#2b2f33', roughness: 0.95 }),
    lamp: glow('#ffe9bd', 3.4),
    ember: glow('#ff8a1e', 2.6),
    emberDim: glow('#c23c07', 1.2),
    screen: glow('#59d8ea', 0.9),
    reflective: glow('#cdd3d6', 0.55),
    double: DoubleSide,
  }
}

export type Materials = ReturnType<typeof build>
export type MaterialKey = Exclude<keyof Materials, 'noise' | 'double'>

let library: Materials | undefined
/** Built once and kept: the canvas frees its GPU copies on leaving. */
export const materials = () => (library ??= build())
