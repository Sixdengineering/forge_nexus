// The air and the wet floor, worked out at half size from the depth of the finished picture:
//  - haze lit by the same sun, through the same shadow map, so shafts start at real windows;
//  - water vapour over the cooling table as a bounded volume (Ultra);
//  - reflections of what is on screen in the polished parts of the floor.
// One pass. Every loop has a fixed number of steps.
import { Matrix4, ShaderMaterial, Vector2, Vector3, type DirectionalLight, type PerspectiveCamera, type Texture } from 'three'
import { SUN, SUN_COLOR } from '../world/shade.ts'
import { HALL } from './layout.ts'
import { lighting } from './materials.ts'
import { surfaceDetail } from './noise.ts'
import { Color } from 'three'

const v3 = (v: { x: number; y: number; z: number }) => `vec3(${v.x.toFixed(5)}, ${v.y.toFixed(5)}, ${v.z.toFixed(5)})`
// the lit dust is paler than the sun itself
const sun = new Color(SUN_COLOR).lerp(new Color('#ffffff'), 0.42)

const fragment = `
  #include <packing>
  uniform sampler2D map; uniform sampler2D depth; uniform sampler2D shade; uniform sampler2D detail;
  uniform mat4 back; uniform mat4 view; uniform mat4 toSun; uniform vec3 eye; uniform float time;
  uniform float inside; uniform float beams; uniform float gloss; uniform float vapour; uniform vec4 hallHot[4]; uniform float hallHeat;
  varying vec2 at;
  vec3 place(vec2 uv, float d) {
    vec4 p = back * vec4(vec3(uv, d) * 2. - 1., 1.);
    return p.xyz / p.w;
  }
  float sunlit(vec3 p) {
    vec4 s = toSun * vec4(p, 1.);
    vec3 c = s.xyz / s.w;
    if (min(c.x, c.y) < 0. || max(c.x, c.y) > 1. || c.z > 1.) return 0.;
    return step(c.z - .0006, unpackRGBAToDepth(texture2D(shade, c.xy)));
  }
  // sixteen offsets in a 4 x 4 pattern: the finish pass averages exactly one pattern away
  float hash(vec2 p) {
    ivec2 q = ivec2(p) & 3;
    int v = ((q.x ^ q.y) & 1) << 3 | (q.y & 1) << 2 | (((q.x ^ q.y) >> 1) & 1) << 1 | ((q.y >> 1) & 1);
    return (float(v) + .5) / 16.;
  }
  // drifting vapour: two slices of the noise tile moving over each other
  float billow(vec3 p) {
    vec3 q = p * vec3(.055, .11, .13);
    float a = texture2D(detail, q.xz + vec2(q.y * .6 - time * .012, time * .006)).r;
    float b = texture2D(detail, q.xy * 1.9 + vec2(time * .017, -time * .055) + q.z * .7).a;
    return a * .55 + b * .45;
  }
  void main() {
    float d = texture2D(depth, at).r;
    vec3 far = place(at, d);
    vec3 way = far - eye;
    float reach = length(way);
    vec3 dir = way / reach;
    float jitter = hash(gl_FragCoord.xy);
    vec3 add = vec3(0.);
    float through = 1.;

    // ---- haze and vapour, only where the ray is under the roof ----
    vec3 lo = vec3(${HALL.from}., 0., ${HALL.back}.), hi = vec3(${HALL.to}., ${HALL.ridge.toFixed(2)}, ${HALL.front}.);
    vec3 inv = 1. / (dir + step(abs(dir), vec3(1e-5)) * 1e-5);
    vec3 t0 = (lo - eye) * inv, t1 = (hi - eye) * inv;
    vec3 a = min(t0, t1), b = max(t0, t1);
    float from = max(max(a.x, max(a.y, a.z)), 0.);
    float to = min(min(b.x, min(b.y, b.z)), min(reach, 190.));
    if (beams > 0. && to > from) {
      float facing = max(dot(dir, ${v3(SUN)}), 0.);
      float phase = .34 + 1.5 * pow(facing, 3.);
      float stride = (to - from) / float(STEPS);
      float glow = 0.;
      for (int i = 0; i < STEPS; i++) {
        float t = from + (float(i) + jitter) * stride;
        vec3 p = eye + dir * t;
        float dust = .55 + .9 * texture2D(detail, p.xz * .021 + vec2(time * .004, p.y * .03)).r;
        // thicker up where the warm air gathers
        float thick = (.55 + .45 * smoothstep(2., 20., p.y)) * dust * smoothstep(1., 9., t);
        glow += sunlit(p) * thick;
      }
      add += ${v3({ x: sun.r, y: sun.g, z: sun.b })} * glow * stride * phase * beams;
      #ifdef VAPOUR
      {
        // the box over the cooling table
        vec3 u0 = (vec3(60., 1.6, -4.2) - eye) * inv, u1 = (vec3(172., 11.5, 4.6) - eye) * inv;
        vec3 ua = min(u0, u1), ub = max(u0, u1);
        float s = max(max(ua.x, max(ua.y, ua.z)), 0.), e = min(min(ub.x, min(ub.y, ub.z)), reach);
        if (e > s && vapour > 0.) {
          float len = min(e - s, 60.) / float(VAPOUR);
          for (int i = 0; i < VAPOUR; i++) {
            vec3 p = eye + dir * (s + (float(i) + jitter) * len);
            float rise = (p.y - 1.6) / 9.9;
            float edge = (1. - smoothstep(1.4, 4.2 , abs(p.z - .2) - rise * 1.2)) * smoothstep(60., 65., p.x) * (1. - smoothstep(160., 172., p.x)) * smoothstep(1.6, 2.6, p.y);
            float n = smoothstep(.38 + rise * .25, .78 + rise * .2, billow(p)) * edge * (1. - smoothstep(.45, 1., rise)) * vapour * smoothstep(1., 7., distance(p, eye));
            float gone = exp(-n * len * .55);
            vec3 lit = vec3(.36, .40, .44) + vec3(1.5, 1.15, .75) * .55 * sunlit(p) + vec3(1.4, .42, .07) * exp(-rise * 7.) * .5 * hallHeat;
            add += through * (1. - gone) * lit;
            through *= gone;
          }
        }
      }
      #endif
    }

    // ---- reflections in the floor ----
    if (gloss > 0. && abs(far.y) < .035 && d < 1. && reach < 120. && far.z > ${HALL.back}. && far.z < ${HALL.front}. && abs(far.x) < ${HALL.to}. && eye.y > .3) {
      vec4 wet = texture2D(detail, far.xz * .031);
      vec4 fine = texture2D(detail, far.xz * .23 + .5);
      // worn smooth along the walkways and damp beside the line
      float polish = smoothstep(.36, .66, wet.r * .7 + fine.r * .3) * .8 + .2;
      polish = max(polish, 1. - smoothstep(4., 9., abs(far.z)));
      float fresnel = .05 + .95 * pow(1. - clamp(-dir.y, 0., 1.), 5.);
      vec3 out3 = normalize(vec3(dir.x + (fine.g - .5) * .035, -dir.y, dir.z + (fine.b - .5) * .035));
      vec3 hit = vec3(0.);
      float found = 0.;
      float t = .25 + jitter * .25;
      float last = 0.;
      for (int i = 0; i < MIRROR; i++) {
        vec3 p = far + out3 * t;
        vec4 c = view * vec4(p, 1.);
        vec3 s = c.xyz / c.w * .5 + .5;
        if (c.w <= 0. || max(abs(s.x - .5), abs(s.y - .5)) > .5) break;
        float seen = texture2D(depth, s.xy).r;
        if (s.z > seen) {
          float gap = distance(place(s.xy, seen), eye) - distance(p, eye);
          if (gap > -max(1.2, (t - last) * 1.6)) {
            vec2 e = smoothstep(vec2(.5), vec2(.38), abs(s.xy - .5));
            hit = min(texture2D(map, s.xy).rgb, vec3(3.));
            found = e.x * e.y * (1. - smoothstep(26., 46., t));
            break;
          }
        }
        last = t;
        t *= 1.0 + GROW;
      }
      add += hit * found * fresnel * polish * gloss * smoothstep(120., 70., reach) * through;
    }
    gl_FragColor = vec4(add, through);
  }`

export function createAir() {
  const uniforms = {
    map: { value: null as Texture | null }, depth: { value: null as Texture | null }, shade: { value: null as Texture | null },
    detail: { value: surfaceDetail().detail }, texel: { value: new Vector2() },
    back: { value: new Matrix4() }, view: { value: new Matrix4() }, toSun: { value: new Matrix4() }, eye: { value: new Vector3() },
    time: { value: 0 }, inside: { value: 0 }, beams: { value: 0 }, gloss: { value: 0 }, vapour: { value: 0 },
    hallHot: lighting.hot, hallHeat: lighting.heat,
  }
  const make = (steps: number, mirror: number, vapour: number) => new ShaderMaterial({
    vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: fragment, uniforms, depthTest: false, depthWrite: false,
    defines: { STEPS: steps, MIRROR: mirror, GROW: (Math.pow(180, 1 / mirror) - 1).toFixed(4), ...(vapour ? { VAPOUR: vapour } : {}) },
  })
  const materials = { balanced: make(14, 18, 0), ultra: make(28, 30, 14) }
  return {
    materials,
    /** Points the pass at this frame. */
    aim(camera: PerspectiveCamera, light: DirectionalLight | null, time: number, strength: number, vapour: number) {
      uniforms.view.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      uniforms.back.value.copy(uniforms.view.value).invert()
      uniforms.eye.value.setFromMatrixPosition(camera.matrixWorld)
      uniforms.time.value = time
      const map = light?.shadow.map?.texture ?? null
      uniforms.shade.value = map
      if (light) uniforms.toSun.value.copy(light.shadow.matrix)
      uniforms.beams.value = map ? 0.00145 * strength : 0
      uniforms.gloss.value = strength * 0.85
      uniforms.vapour.value = vapour
    },
    uniforms,
    dispose() {
      for (const material of Object.values(materials)) material.dispose()
    },
  }
}
