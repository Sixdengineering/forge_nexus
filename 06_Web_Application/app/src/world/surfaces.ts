// Exterior materials. One shader family, painted by vertex colour and mapped by world position,
// so a whole district is a handful of draw calls and nothing needs UVs. Profiled sheeting,
// panel laps, glazing bars, runs of dirt and soil at the foot of the walls are worked out in
// the shader and fade out before they get finer than a pixel.
import {
  Color, DataTexture, DoubleSide, LinearFilter, MeshBasicMaterial, MeshStandardMaterial, RedFormat, UnsignedByteType,
  Vector4, type Texture,
} from 'three'
import { surfaceDetail } from '../plant/noise.ts'
import { SITE } from './site.ts'

export type SiteKey = 'sheet' | 'steel' | 'metal' | 'concrete' | 'glass' | 'asphalt' | 'soil' | 'water' | 'glow' | 'leaf' | 'mark' | 'lattice'

const blank = () => {
  const t = new DataTexture(new Uint8Array([255]), 1, 1, RedFormat, UnsignedByteType)
  t.needsUpdate = true
  return t
}
/** Shared by every exterior surface. `shade` is contact shade between the buildings, from above. */
export const ground = {
  shade: { value: blank() as Texture },
  bounds: { value: new Vector4(SITE.x0, SITE.z0, SITE.x1 - SITE.x0, SITE.z1 - SITE.z0) },
  /** seconds on the plant's clock: cloud shadows and water move by it */
  time: { value: 0 },
}

/** Marks a lit material as standing in the open: no hall lamps, its own share of haze. */
export function outdoors<M extends MeshStandardMaterial>(material: M) {
  Object.assign(material, { defines: { STANDARD: '', SITE: '' } })
  return material
}

const COMMON = `
  varying vec3 vAt; varying vec3 vOut;
  uniform sampler2D detail; uniform sampler2D relief; uniform sampler2D siteShade; uniform vec4 siteBounds; uniform float siteTime;
  uniform float scale;
  float gRough; vec3 gNormal; float gMetal; vec3 gGlow; float gOpen;
  float hash(vec2 p) { p = fract(p * vec2(.1031, .1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.y * 17.3); }
  // a bar of half-width w round the edges of a repeating cell, no thinner than a pixel
  float bars(float t, float cell, float w) {
    float d = abs(fract(t / cell - .5) - .5) * cell;
    float px = fwidth(t);
    return (1. - smoothstep(w, w + max(px, .001), d)) * clamp(w * 2.5 / max(px, .001), 0., 1.);
  }`

/** Where a surface is and which way its sheets run. */
const FRAME = `
  vec3 N = normalize(vOut);
  vec3 T = abs(N.y) > .995 ? vec3(1., 0., 0.) : normalize(cross(vec3(0., 1., 0.), N));
  vec3 S = cross(N, T);
  float a = dot(vAt, T), b = dot(vAt, S);
  float roofy = step(.35, N.y);
  vec2 uv = vec2(a, b) * scale;
  vec4 g = texture2D(detail, uv);
  vec4 wide = texture2D(detail, uv * .17 + .31);
  vec4 bump = texture2D(relief, uv * 1.7);
  gNormal = N; gRough = roughness; gMetal = metalness; gGlow = vec3(0.);
  vec2 foot = (vAt.xz + N.xz * 4. - siteBounds.xy) / siteBounds.zw;
  gOpen = mix(texture2D(siteShade, foot).r, 1., smoothstep(1., 26., vAt.y) * .85);`

const BODY: Partial<Record<SiteKey, string>> = {
  sheet: `
    float period = mix(.34, .52, roofy);
    float px = max(fwidth(a), 1e-4);
    float seen = 1. - smoothstep(.2, .5, px / period);
    float t = fract(a / period);
    float rise = smoothstep(.02, .12, t) - smoothstep(.12, .22, t);
    float fall = smoothstep(.5, .6, t) - smoothstep(.6, .7, t);
    gNormal = normalize(N - T * (rise - fall) * mix(.95, .7, roofy) * seen);
    float valley = smoothstep(.55, .72, t) * (1. - smoothstep(.94, 1., t));
    // single sheets differ a little, as they do after years outside
    float rows = mix(6.4, 9.5, roofy);
    vec2 id = vec2(floor(a / 1.02), floor(b / rows + hash(vec2(floor(a / 1.02), 3.)) * .5));
    float piece = hash(id + floor(N.xz * 3.));
    vec3 paint = diffuseColor.rgb;
    paint *= 1. + (piece - .5) * mix(.13, .22, roofy) + (g.r - .5) * .16 + (wide.r - .5) * .34;
    paint *= 1. - valley * seen * .3;
    paint *= 1. - bars(b, rows, .035) * .42 - bars(a, 1.02, .012) * .2 * seen;
    // dirt washed down from the eaves and laps; older roofs bleach and rust along the seams
    float runs = texture2D(detail, vec2(a * .21, b * .012) + piece).g;
    paint *= 1. - smoothstep(.5, .82, runs) * mix(.3, .24, roofy);
    float old = smoothstep(.60, .74, wide.a * .6 + g.a * .4);
    paint = mix(paint, vec3(.20, .105, .06), old * mix(.24, .38, roofy));
    paint = mix(paint, paint * vec3(.52, .47, .42), exp(-max(vAt.y, 0.) * .5) * .75 * (1. - roofy));
    diffuseColor.rgb = max(paint, vec3(.004));
    gRough = clamp(roughness + (g.g - .5) * .3 + old * .25, .2, 1.);
    gNormal = normalize(gNormal + (T * (bump.r - .5) + S * (bump.g - .5)) * .22);`,
  steel: `
    vec3 paint = diffuseColor.rgb * (1. + (g.r - .5) * .22 + (wide.r - .5) * .3);
    float old = smoothstep(.60, .72, g.a * .65 + wide.a * .35);
    paint = mix(paint, vec3(.17, .085, .045), old * .6);
    float runs = texture2D(detail, vec2(a * .4, b * .03)).g;
    paint *= 1. - smoothstep(.52, .84, runs) * .32 * (1. - abs(N.y));
    diffuseColor.rgb = paint;
    gRough = clamp(roughness + (g.g - .5) * .34 + old * .3, .16, 1.);
    gMetal = metalness * (1. - old * .7);
    gNormal = normalize(N + (T * (bump.r - .5) + S * (bump.g - .5)) * .3);`,
  concrete: `
    vec3 paint = diffuseColor.rgb * (1. + (g.r - .5) * .3 + (wide.r - .5) * .36);
    float runs = texture2D(detail, vec2(a * .13, b * .011)).g;
    paint *= 1. - smoothstep(.48, .8, runs) * .42 * (1. - abs(N.y));
    paint *= 1. - bars(b, 3.2, .02) * .28 * (1. - abs(N.y)) - bump.b * .25;
    diffuseColor.rgb = paint;
    gRough = clamp(roughness + (g.g - .5) * .16, .5, 1.);
    gNormal = normalize(N + (T * (bump.r - .5) + S * (bump.g - .5)) * .45);`,
  glass: `
    vec2 cell = vec2(1.5, 1.35);
    vec2 id = floor(vec2(a, vAt.y) / cell);
    // single panes are told apart only while they are bigger than a few pixels
    float near = 1. - smoothstep(.10, .55, max(fwidth(a), fwidth(vAt.y)));
    float pane = mix(.5, hash(id), near), other = mix(.5, hash(id + 41.7), near);
    float frame = max(bars(a, cell.x, .045), bars(vAt.y, cell.y, .04));
    frame = max(frame, bars(a, 7.5, .16));
    // each pane sits at its own slight angle, which breaks the reflected sky up
    gNormal = normalize(N + T * (pane - .5) * .055 + vec3(0., (other - .5) * .05, 0.));
    vec3 tone = mix(vec3(.20, .25, .30), vec3(.46, .52, .57), pane * .7 + g.r * .3);
    // dust in the corners and a few boarded or whitened panes
    float dull = max(smoothstep(.62, .8, g.a) * .55, step(.93, other) * near * .8);
    tone = mix(tone, vec3(.20, .19, .17), dull);
    diffuseColor.rgb = mix(tone, vec3(.075, .082, .09), frame);
    gRough = mix(.07 + pane * .06 + g.g * .1 + dull * .4, .6, frame);
    gMetal = mix(.94 - dull * .7, .3, frame);
    // light from within, by the bay: a slow variation with a few panes brighter than the rest
    float bay = hash(vec2(floor(a / 15.), floor(b * .02) + floor(N.x * 3.)));
    gGlow = vec3(1., .60, .28) * diffuse * (1. - frame) * (.012 + .05 * bay * bay + .11 * smoothstep(.8, .97, pane) * near);`,
  asphalt: `
    vec4 fine = texture2D(detail, vAt.xz * .9);
    vec3 paint = diffuseColor.rgb * (1. + (fine.b - .5) * .3 + (g.r - .5) * .3 + (wide.r - .5) * .5);
    // sealed patches, cracks and oil
    float mend = step(.73, hash(floor(vAt.xz / vec2(9., 5.) + 7.))) * .22;
    paint *= 1. - mend * step(.4, wide.a);
    paint *= 1. - smoothstep(.62, .75, g.a) * .32;
    diffuseColor.rgb = paint;
    float wet = smoothstep(.60, .70, wide.a * .7 + g.r * .3);
    gRough = mix(clamp(roughness + (fine.g - .5) * .2, .6, 1.), .34, wet * .55);
    diffuseColor.rgb *= 1. - wet * .3;
    gNormal = normalize(N + vec3(bump.r - .5, 0., bump.g - .5) * .35 * (1. - wet));`,
  soil: `
    // compacted yard, gravel and rough grass, by what the plan's colour asks for
    vec4 fine = texture2D(detail, vAt.xz * .42);
    vec4 close = texture2D(detail, vAt.xz * vec2(1.9, 2.3) + .2);
    float by = 1. - smoothstep(25., 130., distance(cameraPosition, vAt));
    vec4 far = texture2D(detail, vAt.xz * .0041);
    vec4 mid = texture2D(detail, vAt.xz * .021);
    float green = clamp((diffuseColor.g - max(diffuseColor.r, diffuseColor.b)) * 26., 0., 1.);
    vec3 paint = diffuseColor.rgb * (.62 + fine.r * .3 + mid.r * .32 + far.r * .3);
    paint = mix(paint, paint * vec3(1.32, 1.12, .72), green * smoothstep(.45, .66, mid.a));
    paint = mix(paint, vec3(.105, .088, .066), (1. - green) * smoothstep(.55, .72, mid.a * .6 + far.a * .4) * .55);
    // vehicle-worn tracks are gone; what remains is drainage staining
    paint *= 1. - (1. - green) * smoothstep(.6, .8, texture2D(detail, vAt.xz * vec2(.006, .034)).g) * .3;
    // stones and blades close by
    paint *= 1. + by * ((close.b - .5) * 1.1 + (close.r - .5) * .7 * green);
    diffuseColor.rgb = paint;
    gRough = .96;
    vec4 nap = texture2D(relief, vAt.xz * 1.3);
    gNormal = normalize(N + vec3(bump.r - .5, 0., bump.g - .5) * mix(.5, .9, green) + vec3(nap.r - .5, 0., nap.g - .5) * by * 1.2);`,
  water: `
    vec2 w = vAt.xz * .23;
    vec4 r1 = texture2D(relief, w * .31 + siteTime * vec2(.011, .006));
    vec4 r2 = texture2D(relief, w * .83 - siteTime * vec2(.008, .015));
    gNormal = normalize(vec3((r1.r + r2.r - 1.) * .16, 1., (r1.g + r2.g - 1.) * .16));
    gRough = .06; gMetal = .1;`,
  leaf: `
    diffuseColor.rgb *= .46 + .56 * hash(floor(vAt.xz * .7)) * g.r + .26 * wide.r;
    gRough = .95;`,
}

export type SiteMaterials = Record<SiteKey, MeshStandardMaterial | MeshBasicMaterial>

function build(): SiteMaterials {
  const { detail, relief } = surfaceDetail()
  const make = (kind: SiteKey, body: string, options: { roughness: number; metalness: number; scale: number; env?: number; until?: number }) => {
    const material = new MeshStandardMaterial({ vertexColors: true, roughness: options.roughness, metalness: options.metalness, envMapIntensity: options.env ?? 1 })
    material.name = 'site-' + kind
    outdoors(material)
    if (options.until) Object.assign(material, { defines: { STANDARD: '', SITE: '', UNTIL: options.until.toFixed(1) } })
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        detail: { value: detail }, relief: { value: relief }, scale: { value: options.scale },
        siteShade: ground.shade, siteBounds: ground.bounds, siteTime: ground.time,
      })
      shader.vertexShader = 'varying vec3 vAt; varying vec3 vOut;\n' + shader.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec4 atW = vec4(transformed, 1.);
        vec3 outW = objectNormal;
        #ifdef USE_INSTANCING
          atW = instanceMatrix * atW;
          outW = mat3(instanceMatrix) * outW;
        #endif
        vAt = (modelMatrix * atW).xyz;
        vOut = mat3(modelMatrix) * outW;`,
      )
      shader.fragmentShader = COMMON + '\n' + shader.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
        // things thinner than a pixel dissolve before they start to sparkle
        #ifdef UNTIL
          { float gone = distance(cameraPosition, vAt) / UNTIL; if (gone > .65 + .35 * fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .0058))))) discard; }
        #endif
{ ${FRAME} ${body} }`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gMetal;')
        .replace('#include <normal_fragment_maps>', `normal = normalize((viewMatrix * vec4(gNormal, 0.)).xyz)${kind === 'leaf' ? '' : ' * faceDirection'};`)
        .replace('#include <aomap_fragment>', `
          reflectedLight.indirectDiffuse *= gOpen;
          reflectedLight.indirectSpecular *= mix(gOpen, 1., .35);
          totalEmissiveRadiance += gGlow;
          // broad shadows of the scattered cloud, drifting with the wind
          float veil = smoothstep(.42, .60, texture2D(detail, vAt.xz * .00052 + siteTime * vec2(-.0031, -.0012)).r);
          reflectedLight.directDiffuse *= mix(1., .58, veil);
          reflectedLight.directSpecular *= mix(1., .5, veil);`)
    }
    material.customProgramCacheKey = () => 'site-' + kind + (options.until ?? '')
    return material
  }
  const glow = new MeshBasicMaterial({ vertexColors: true, toneMapped: false })
  glow.name = 'site-glow'
  const leaf = make('leaf', BODY.leaf!, { roughness: 0.95, metalness: 0, scale: 0.4 }) as MeshStandardMaterial
  leaf.side = DoubleSide
  return {
    sheet: make('sheet', BODY.sheet!, { roughness: 0.5, metalness: 0.28, scale: 0.13 }),
    steel: make('steel', BODY.steel!, { roughness: 0.55, metalness: 0.3, scale: 0.21 }),
    metal: make('steel', BODY.steel!, { roughness: 0.36, metalness: 0.86, scale: 0.17 }),
    concrete: make('concrete', BODY.concrete!, { roughness: 0.88, metalness: 0, scale: 0.16 }),
    glass: make('glass', BODY.glass!, { roughness: 0.1, metalness: 0.55, scale: 0.09, env: 1.25 }),
    asphalt: make('asphalt', BODY.asphalt!, { roughness: 0.86, metalness: 0, scale: 0.12 }),
    soil: make('soil', BODY.soil!, { roughness: 0.96, metalness: 0, scale: 0.12 }),
    water: make('water', BODY.water!, { roughness: 0.06, metalness: 0.02, scale: 0.1, env: 0.8 }),
    glow,
    leaf,
    // painted lines and kerbs, and open lattice masts
    mark: make('concrete', BODY.concrete!, { roughness: 0.8, metalness: 0, scale: 0.16, until: 330 }),
    lattice: make('steel', BODY.steel!, { roughness: 0.55, metalness: 0.4, scale: 0.21, until: 620 }),
  }
}

let library: SiteMaterials | undefined
export const siteMaterials = () => (library ??= build())

/** Vertex colours are linear; hex tones are given as they look on screen. */
const tones = new Map<string, [number, number, number]>()
export function tone(hex: string, gain = 1): [number, number, number] {
  let c = tones.get(hex)
  if (!c) tones.set(hex, (c = new Color(hex).toArray() as [number, number, number]))
  return gain === 1 ? c : [c[0] * gain, c[1] * gain, c[2] * gain]
}

export function shadeTexture(data: Uint8Array, width: number, height: number) {
  const t = new DataTexture(data, width, height, RedFormat, UnsignedByteType)
  t.magFilter = t.minFilter = LinearFilter
  t.unpackAlignment = 1
  t.needsUpdate = true
  return t
}
