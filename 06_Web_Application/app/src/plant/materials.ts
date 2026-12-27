// Physically based material library for the plant. Surface variation comes from one generated
// noise texture, mapped by world position (no UVs): tone, roughness, grain relief, chips and
// grime that gathers towards the floor. Nothing is downloaded.
import {
  Vector4, CanvasTexture, Color, DataTexture, DoubleSide, MeshBasicMaterial,
  MeshStandardMaterial, RepeatWrapping, SRGBColorSpace,
} from 'three'
import { floorMaterial } from './floor.ts'
import { random, surfaceDetail } from './noise.ts'

/** Shared by every plant surface: the contact-shade map and how hot the strip is. */
export const lighting = {
  occlusion: { value: new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1) },
  /** x0, z0, width, depth of the map in world metres */
  bounds: { value: new Vector4(-300, -30, 600, 72) },
  heat: { value: 1 },
  /** where hot steel lies on the line: from, to, strength */
  hot: { value: Array.from({ length: 4 }, () => new Vector4()) },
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
    shader.uniforms.hallHot = lighting.hot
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
      uniform sampler2D hallAO; uniform vec4 hallBounds; ${shader.fragmentShader.includes('uniform float hallHeat') ? '' : 'uniform float hallHeat;'} uniform vec4 hallHot[4];\n` + shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `{
        vec3 p = vHallAt;
        vec3 n = normalize(vHallNormal);
        vec2 st = (p.xz + n.xz * .7 - hallBounds.xy) / hallBounds.zw;
        float open = texture2D(hallAO, st).r;
        float shade = mix(open, 1., smoothstep(.2, 7., p.y));
        float roof = smoothstep(9., 25., p.y);
        // skylight strips every 15 m throw slanting pools down the hall
        float panel = abs(mod(p.x + .42 * p.y - .2 * p.z + 3., 15.) - 7.5);
        float pool = (1. - smoothstep(1.4, 4.6, panel)) * (1. - roof) * max(.25, n.y * .5 + .75);
        vec3 body = max(vec3(0.), outgoingLight - totalEmissiveRadiance);
        body *= shade * mix(1., .34, roof);
        body *= mix(vec3(.90, .92, .96), vec3(1.1, 1.08, 1.04), pool);
        // the high-bay lamps: four rows, a lamp every 7.5 m, alternately warm and cool
        {
          float along = .5 + .5 * cos(p.x * 0.83776);
          float hue = .5 + .5 * cos(p.x * 0.41888);
          vec4 row = p.zzzz - vec4(-17., 1., 19., 33.);
          vec4 fall = exp(-row * row * .017);
          float lit = (fall.x + fall.y + fall.z + fall.w) * (.62 + .38 * along) * smoothstep(24., 19., p.y);
          body += diffuseColor.rgb * mix(vec3(.30, .335, .37), vec3(.40, .345, .265), hue) * lit * (.30 + .70 * clamp(n.y, 0., 1.)) * mix(.55, 1., shade);
        }
        // warm light thrown by the hot material, strongest beside and under it
        // it follows the pieces that are really there, dulling along the run-out
        float run = 0.;
        for (int i = 0; i < 4; i++) run = max(run, hallHot[i].z * smoothstep(-4.5, 1.5, p.x - hallHot[i].x) * smoothstep(-4.5, 1.5, hallHot[i].y - p.x));
        run *= 1. - .92 * smoothstep(60., 150., p.x);
        run = max(run, .5 * smoothstep(-198., -191., p.x) * (1. - smoothstep(-189., -181., p.x)));
        float spill = exp(-max(abs(p.z) - 1., 0.) * .27 - abs(p.y - 2.4) * .27) * run * hallHeat;
        // some of it climbs to the cranes and the roof steel over the line
        body += diffuseColor.rgb * vec3(.62, .135, .022) * run * hallHeat * smoothstep(8., 18., p.y) * exp(-p.z * p.z * .006) * clamp(.55 - n.y * .6, 0., 1.);
        body += diffuseColor.rgb * vec3(2.05, .56, .08) * spill * (.5 + .5 * clamp(.6 - n.z * sign(p.z) + n.y * .4, 0., 1.)) * shade;
        // cool daylight from the tall windows behind the line
        body += diffuseColor.rgb * vec3(.05, .07, .10) * max(-n.z, 0.) * smoothstep(2., 14., p.y) * (1. - roof);
        // a floor under the darkest tones keeps the roof steel and undersides readable
        body += diffuseColor.rgb * vec3(.044, .048, .055) * mix(1., 1.35, roof);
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
  bars?: boolean
}

/** Every painted, cast and rolled surface of the plant. */
const SURFACES = {
  // machine paint: matt olive with chips down to dark primer and rust
  green: { color: '#586548', roughness: 0.62, metalness: 0.18, tile: 5, tone: 0.28, wear: ['#3b2c1d', 0.85], grime: 0.75 },
  greenDark: { color: '#3f4c34', roughness: 0.66, metalness: 0.2, tile: 4, tone: 0.24, wear: ['#2c2018', 0.7], grime: 0.7 },
  // building steel
  structure: { color: '#4b4e50', roughness: 0.56, metalness: 0.42, tile: 7, tone: 0.22, wear: ['#4a3426', 0.45], grime: 0.5 },
  steel: { color: '#565a5f', roughness: 0.46, metalness: 0.82, tile: 3, tone: 0.24, rough: 0.3, wear: ['#4d3222', 0.55], grime: 0.5 },
  brushed: { color: '#9aa0a6', roughness: 0.32, metalness: 0.95, tile: 2.2, tone: 0.14, rough: 0.3, bump: 0.35, grime: 0.2 },
  chrome: { color: '#d5dade', roughness: 0.12, metalness: 1, tile: 2, tone: 0.05, rough: 0.08, bump: 0.05, grime: 0 },
  oxidized: { color: '#6b4632', roughness: 0.74, metalness: 0.45, tile: 2.5, tone: 0.45, wear: ['#2b2320', 0.8], grime: 0.45 },
  castIron: { color: '#33302c', roughness: 0.68, metalness: 0.55, tile: 2, tone: 0.3, bump: 1.1, wear: ['#4a3022', 0.6], grime: 0.5 },
  galvanized: { color: '#9da3a6', roughness: 0.5, metalness: 0.75, tile: 3, tone: 0.2, wear: ['#6d6a63', 0.5], grime: 0.4 },
  yellow: { color: '#c99a16', roughness: 0.55, metalness: 0.15, tile: 3, tone: 0.22, wear: ['#4b3414', 0.75], grime: 0.4 },
  craneYellow: { color: '#c28f12', roughness: 0.52, metalness: 0.25, tile: 9, tone: 0.26, wear: ['#5a3b16', 0.6], grime: 0.15 },
  cladding: { color: '#7f8785', roughness: 0.66, metalness: 0.3, tile: 11, tone: 0.26, wear: ['#57473a', 0.4], grime: 0.55 },
  duct: { color: '#a8aeb1', roughness: 0.55, metalness: 0.6, tile: 3, tone: 0.2, wear: ['#77685a', 0.55], grime: 0.3 },
  refractory: { color: '#8b8d8c', roughness: 0.66, metalness: 0.45, tile: 4, tone: 0.3, wear: ['#4e3b2d', 0.75], grime: 0.6 },
  concrete: { color: '#8a8882', roughness: 0.9, metalness: 0.02, tile: 4, tone: 0.3, bump: 1.4, wear: ['#6a675f', 0.6], grime: 0.6 },
  rubber: { color: '#141416', roughness: 0.78, metalness: 0.05, tile: 1.5, tone: 0.2, grime: 0.2 },
  bluePaint: { color: '#2b5a78', roughness: 0.55, metalness: 0.2, tile: 3, tone: 0.2, wear: ['#2a1f18', 0.6], grime: 0.5 },
  redPaint: { color: '#8e2f24', roughness: 0.55, metalness: 0.2, tile: 3, tone: 0.2, wear: ['#2a1f18', 0.6], grime: 0.4 },
  panel: { color: '#a7aca9', roughness: 0.5, metalness: 0.12, tile: 1.4, tone: 0.1, wear: ['#4c4f50', 0.4], grime: 0.22 },
  white: { color: '#dedcd2', roughness: 0.5, metalness: 0.05, tile: 1.5, tone: 0.08, grime: 0.05 },
  drain: { color: '#17181a', roughness: 0.6, metalness: 0.7, tile: 1, grime: 0 },
  // hot rolled strip after cooling: blue-grey scale
  coilWrap: { color: '#3b3d42', roughness: 0.5, metalness: 0.6, tile: 3.2, tone: 0.34, rough: 0.34, bump: 0.3, wear: ['#4a3227', 0.35], grime: 0.15 },
  // black and yellow warning bars
  hazard: { color: '#c6940f', roughness: 0.62, metalness: 0.05, tile: 2, tone: 0.2, wear: ['#3a352c', 0.8], grime: 0.4, bars: true },
} satisfies Record<string, Surface>
export type SurfaceKey = keyof typeof SURFACES

/** Where a surface stands in the shared material's table. Parts of many surfaces are drawn as
 * one mesh: each vertex carries this number and the shader looks the rest up. Sheeting stays
 * apart, since it casts no shadow. */
export const toneOf = (key: string) => (key === 'cladding' ? -1 : Object.keys(SURFACES).indexOf(key))

function tableOf() {
  const c = new Color()
  return Object.values(SURFACES as Record<string, Surface>).flatMap((s) => {
    const base = c.set(s.color).toArray()
    const wear = c.set(s.wear?.[0] ?? '#3a2a20').toArray()
    return [
      new Vector4(...(base as [number, number, number]), s.roughness),
      new Vector4(...(wear as [number, number, number]), s.metalness),
      new Vector4(1 / (s.tile ?? 4), s.tone ?? 0.18, s.rough ?? 0.22, s.bump ?? 0.5),
      new Vector4(s.wear?.[1] ?? 0, s.grime ?? 0.35, s.bars ? 1 : 0, 0),
    ]
  })
}

const LOOKUP = `
        int row = int(vTone + .5) * 4;
        diffuseColor.rgb = table[row].rgb;
        madeRough = table[row].a;
        wearColor = table[row + 1].rgb;
        madeMetal = table[row + 1].a;
        detailScale = table[row + 2].x;
        detailAmount = table[row + 2].yzw;
        wearAmount = table[row + 3].x;
        grime = table[row + 3].y;
        if (table[row + 3].z > 0.) {
          float lie = (vOwnAt.x + vOwnAt.y + vOwnAt.z) * 1.9;
          float soft = max(fwidth(lie), 1e-4);
          float bar = abs(fract(lie) - .5) * 2.;
          diffuseColor.rgb = mix(vec3(.012), diffuseColor.rgb, mix(smoothstep(.5 - soft, .5 + soft, bar), .5, smoothstep(.4, 1., soft)));
        }`

/** One surface, or with none given the material that holds them all. */
function surface(noise: DataTexture, only?: Surface) {
  const s: Surface = only ?? { color: '#ffffff', roughness: 1, metalness: 1 }
  const table = only ? null : tableOf()
  const material = new MeshStandardMaterial({ color: s.color, roughness: s.roughness, metalness: s.metalness })
  const uniforms = {
    detail: { value: noise },
    relief: { value: surfaceDetail().relief },
    detailScale: { value: 1 / (s.tile ?? 4) },
    detailAmount: { value: [s.tone ?? 0.18, s.rough ?? 0.22, s.bump ?? 0.5] as number[] },
    wearColor: { value: new Color(s.wear?.[0] ?? '#3a2a20') },
    wearAmount: { value: s.wear?.[1] ?? 0 },
    grime: { value: s.grime ?? 0.35 },
  }
  const varied = table ? 'varying float vTone;\n' : ''
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, table ? { detail: uniforms.detail, relief: uniforms.relief, table: { value: table } } : uniforms)
    shader.vertexShader = varied + (table ? 'attribute float tone;\n' : '') + 'attribute vec4 rim; varying vec4 vRim; varying vec3 vWorldAt; varying vec3 vWorldNormal; varying vec3 vOwnAt; varying vec3 vOwnNormal;\n' + shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      ${table ? 'vTone = tone;' : ''}
      vRim = rim * .005;
      vec4 at = vec4(transformed, 1.);
      vec3 n = objectNormal;
      // wear belongs to the part: it stays put on a crane that travels and turns with a roll
      vOwnAt = transformed;
      vOwnNormal = objectNormal;
      #ifdef USE_INSTANCING
        at = instanceMatrix * at;
        n = mat3(instanceMatrix) * n;
        vOwnAt += instanceMatrix[3].xyz;
      #endif
      vWorldAt = (modelMatrix * at).xyz;
      vWorldNormal = normalize(mat3(modelMatrix) * n);`,
    )
    shader.fragmentShader = varied + `varying vec4 vRim; varying vec3 vWorldAt; varying vec3 vWorldNormal; varying vec3 vOwnAt; varying vec3 vOwnNormal;
      uniform sampler2D detail; uniform sampler2D relief;
      ${table ? `uniform vec4 table[${table.length}]; float detailScale; vec3 detailAmount; vec3 wearColor; float wearAmount; float grime; float madeRough; float madeMetal;` : 'uniform float detailScale; uniform vec3 detailAmount; uniform vec3 wearColor; uniform float wearAmount; uniform float grime;'}
      vec3 facing;
      // mapped from the sides a face looks towards: most faces need a single look-up
      vec4 mapped(sampler2D t, vec3 p) {
        vec3 dx = dFdx(p), dy = dFdy(p);
        vec4 s = vec4(0.);
        if (facing.x > 0.) s += textureGrad(t, p.zy, dx.zy, dy.zy) * facing.x;
        if (facing.y > 0.) s += textureGrad(t, p.xz, dx.xz, dy.xz) * facing.y;
        if (facing.z > 0.) s += textureGrad(t, p.xy, dx.xy, dy.xy) * facing.z;
        return s;
      }
    ` + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${table ? LOOKUP : ''}
        vec3 own = normalize(vOwnNormal);
        facing = max(pow(abs(own), vec3(6.)) - .03, 0.);
        facing /= facing.x + facing.y + facing.z;
        vec4 grain = mapped(detail, vOwnAt * detailScale);
        vec4 broad = mapped(detail, vOwnAt * detailScale * .21 + .31);
        diffuseColor.rgb *= 1. + detailAmount.x * ((grain.r - .5) * 1.4 + (broad.r - .5) * 1.8);
        // paint goes first along the edges, where things rub and knock; only a little on the flat
        float edge = vRim.z > 0. ? max(0., min(vRim.z - abs(vRim.x), vRim.w - abs(vRim.y))) : 9.;
        float chips = mapped(detail, vOwnAt * detailScale * 3.1 + .17).a;
        float knocked = 1. - smoothstep(0., .012 + .15 * max(0., chips - .34), edge);
        float worn = max(smoothstep(.70, .86, grain.a * .6 + broad.a * .4) * .55, knocked * smoothstep(.40, .54, chips)) * wearAmount;
        // the outermost line is rubbed bright
        float bright = (1. - smoothstep(.0, .016, edge)) * smoothstep(.36, .5, grain.g) * step(.01, wearAmount);
        diffuseColor.rgb = mix(diffuseColor.rgb, wearColor, worn);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.5 + .05, bright * .6);
        // soot and grease settle a hand's breadth in from the edges of large plates
        diffuseColor.rgb *= 1. - .16 * smoothstep(.5, .05, edge) * smoothstep(.02, .1, edge) * smoothstep(.35, .7, broad.g);
        // runs of dirt down upright faces, and a soiled band above the floor
        float upright = 1. - abs(vWorldNormal.y);
        float runs = mapped(detail, vOwnAt * detailScale * vec3(1.6, .11, 1.6)).g;
        diffuseColor.rgb *= 1. - upright * smoothstep(.55, .85, runs) * grime * .45;
        float low = exp(-max(vWorldAt.y, 0.) * .85) * grime;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.028, .022, .017), low * (.35 + grain.r * .6) * step(.001, grime));`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        ${table ? 'roughnessFactor = madeRough;' : ''}
        roughnessFactor = clamp(roughnessFactor + (grain.g - .5) * detailAmount.y * 2. + worn * .25 + low * .3, .08, 1.);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        ${table ? 'metalnessFactor = madeMetal;' : ''}
        metalnessFactor *= 1. - worn * .5 - low * .5;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          // cast and rolled surface: a small normal map laid the same way, in the part's own axes
          vec4 r = mapped(relief, vOwnAt * detailScale * 1.9);
          vec2 tilt = (r.rg - .5) * detailAmount.z * .62;
          vec3 bent = own + (facing.x > facing.y && facing.x > facing.z ? vec3(0., tilt.y, tilt.x) : facing.y > facing.z ? vec3(tilt.x, 0., tilt.y) : vec3(tilt, 0.));
          // carried to view space through the same turn that takes the plain normal there
          vec3 q = dFdx(vOwnAt), w = dFdy(vOwnAt);
          vec3 qv = dFdx(-vViewPosition), wv = dFdy(-vViewPosition);
          vec3 off = bent - own;
          float qq = dot(q, q), ww = dot(w, w), qw = dot(q, w), det = qq * ww - qw * qw;
          if (det > 1e-14) {
            float s = (dot(off, q) * ww - dot(off, w) * qw) / det;
            float u = (dot(off, w) * qq - dot(off, q) * qw) / det;
            vec3 push = qv * s + wv * u;
            normal = normalize(normal + push * min(1., 1.4 / max(length(push), 1e-4)));
          }
        }`)
  }
  material.customProgramCacheKey = () => (table ? 'plantPaint' : 'plantSurface')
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

/** One 12 x 12 m bay of floor: poured slabs, joints, patches and stains. */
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
  const noise = surfaceDetail().detail
  const separate = Object.fromEntries(Object.entries(SURFACES as Record<string, Surface>).map(([key, s]) => [key, surface(noise, s)])) as Record<SurfaceKey, MeshStandardMaterial>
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
        // the front windows face the low sun, the back ones the cool sky
        diffuseColor.rgb *= vPane.z > 0. ? vec3(1.5, 1.2, .86) : vec3(.92, 1., 1.1);
        diffuseColor.rgb *= mix(.55, 1.08, high) * (.62 + cloud * .7) * (1. - smoothstep(.45, .8, streak) * .34);`)
    }
    return m
  }
  /** Operator displays: a dark page with a trend, bars and a row of values, drawn in the shader. */
  const display = () => {
    const m = glow('#ffffff', 1)
    m.onBeforeCompile = (shader) => {
      shader.vertexShader = 'varying vec3 vPane;\n' + shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n      vPane = (modelMatrix * vec4(transformed, 1.)).xyz;')
      shader.fragmentShader = 'varying vec3 vPane;\n' + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        vec2 at = vPane.xy * vec2(1., 1.) / .11;
        vec2 cell = floor(at), f = fract(at);
        float seed = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
        vec2 px = max(fwidth(at), vec2(1e-4));
        #define LINE(d, w, p) (1. - smoothstep(w, w + 1.5 * p, abs(d)))
        float frame = max(LINE(min(f.x, 1. - f.x), .012, px.x), LINE(min(f.y, 1. - f.y), .012, px.y));
        vec3 page = vec3(.012, .035, .055) + vec3(.03, .10, .13) * frame;
        if (seed < .45) {
          float wave = .5 + .2 * sin(f.x * 9. + seed * 40.) + .1 * sin(f.x * 23. + seed * 90.);
          page += vec3(.10, .62, .74) * LINE(f.y - wave, .02, px.y) + vec3(.02, .10, .12) * step(f.y, wave) * step(.06, f.y);
        } else if (seed < .75) {
          float bar = floor(f.x * 6.), tall = .2 + .6 * fract(seed * 17. + bar * .37);
          page += (bar == 4. ? vec3(.75, .42, .10) : vec3(.12, .50, .42)) * step(f.y, tall) * step(.08, f.y) * step(.25, fract(f.x * 6.));
        } else {
          float row = floor(f.y * 5.);
          page += vec3(.45, .55, .58) * step(.35, fract(f.y * 5.)) * step(.08, f.x) * step(f.x, .3 + .55 * fract(seed * 31. + row * .61)) * step(.3, fract(f.x * 13.));
        }
        // from a distance it settles to its average glow
        page = mix(page, vec3(.05, .17, .2), smoothstep(.12, .5, px.x));
        diffuseColor.rgb = page * 1.25;`)
    }
    return m
  }
  const floorMap = floorTexture()
  floorMap.repeat.set(600 / 12, 72 / 12)
  const floor = floorMaterial(floorMap, noise)
  const decal = (options: ConstructorParameters<typeof MeshStandardMaterial>[0]) =>
    new MeshStandardMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, roughness: 0.8, ...options })
  hallLight(floor)
  return {
    noise,
    ...separate,
    paint: surface(noise),
    glass: new MeshStandardMaterial({ color: '#8fb4c6', roughness: 0.08, metalness: 0.6, transparent: true, opacity: 0.45 }),
    // clear enough to see who and what is behind it
    pane: new MeshStandardMaterial({ color: '#a9c6d4', roughness: 0.06, metalness: 0.5, transparent: true, opacity: 0.17, depthWrite: false }),
    floor,
    damp: decal({ map: patchTexture(), opacity: 0.6, roughness: 0.14, metalness: 0.3 }),
    // lit things
    window: glazing('#9dbcda', 0.52),
    windowDim: glazing('#6e8aa6', 0.38),
    skylight: glow('#b9cfe4', 0.44),
    lamp: glow('#ffe0ae', 6.2),
    lampCool: glow('#dcebff', 6.2),
    signal: glow('#2dff86', 2.4),
    ember: glow('#ff8a1e', 2.6),
    emberDim: glow('#c23c07', 1.2),
    screen: display(),
    double: DoubleSide,
  }
}

export type Materials = ReturnType<typeof build>
export type MaterialKey = Exclude<keyof Materials, 'noise' | 'double' | 'paint'>

let library: Materials | undefined
/** Built once and kept: the canvas frees its GPU copies on leaving. */
export const materials = () => (library ??= build())
