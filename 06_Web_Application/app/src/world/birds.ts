// Flocks over the works. Each bird is worked out on the graphics card from the time alone: its
// flock's long wandering way across the site, its own place in the flock, and bursts of wing
// beats between glides. The ways begin and end far outside the picture, where birds are smaller
// than a pixel, so nobody sees one appear.
import { BufferAttribute, BufferGeometry, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, UniformsLib, UniformsUtils } from 'three'
import { random } from '../plant/noise.ts'

type Flock = { from: [number, number]; to: [number, number]; height: number; speed: number; /** share of the way done at the start */ at: number; wander: number; birds: number; size: number }
const FLOCKS: Flock[] = [
  // across the opening view, a few hundred metres off, soon after the page comes up
  { from: [-920, 1690], to: [1790, -870], height: 250, speed: 11, at: 0.468, wander: 46, birds: 15, size: 1 },
  { from: [-2300, -420], to: [2300, 330], height: 150, speed: 11, at: 0.5, wander: 130, birds: 17, size: 1 },
  { from: [2100, -900], to: [-1500, 1500], height: 226, speed: 13, at: 0.36, wander: 170, birds: 11, size: 1.15 },
  { from: [1500, -2300], to: [-1700, 1400], height: 300, speed: 10, at: 0.42, wander: 240, birds: 23, size: 0.95 },
  { from: [-2100, 260], to: [2300, 60], height: 62, speed: 9.5, at: 0.46, wander: 60, birds: 9, size: 0.85 },
  { from: [2400, 640], to: [-2400, -760], height: 188, speed: 12, at: 0.2, wander: 200, birds: 14, size: 1.05 },
]

/** Body, tail and two jointed wings, one metre from the middle to a wing tip, looking along -z. */
function bird() {
  const position: number[] = []
  const tri = (...p: number[]) => position.push(...p)
  tri(0, 0.02, -0.42, -0.07, 0, 0.02, 0.07, 0, 0.02)
  tri(-0.07, 0, 0.02, -0.09, 0, 0.42, 0.09, 0, 0.42)
  tri(-0.07, 0, 0.02, 0.09, 0, 0.42, 0.07, 0, 0.02)
  for (const s of [-1, 1]) {
    tri(s * 0.05, 0.02, -0.16, s * 0.5, 0.02, -0.24, s * 0.05, 0.02, 0.14)
    tri(s * 0.5, 0.02, -0.24, s * 0.48, 0.02, 0.06, s * 0.05, 0.02, 0.14)
    tri(s * 0.5, 0.02, -0.24, s * 1, 0.02, 0.05, s * 0.48, 0.02, 0.06)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
  return g
}

export function buildBirds() {
  const next = random(1887)
  const [way, trip, own]: number[][] = [[], [], []]
  for (const f of FLOCKS) {
    const length = Math.hypot(f.to[0] - f.from[0], f.to[1] - f.from[1])
    for (let i = 0; i < f.birds; i++) {
      // a loose, uneven wedge behind the first bird
      const rank = Math.ceil(i / 2)
      const side = i % 2 ? 1 : -1
      way.push(f.from[0], f.from[1], f.to[0], f.to[1])
      trip.push(f.height, length / f.speed, f.at, f.wander)
      own.push(rank * (4.4 + next() * 4) + next() * 5, side * rank * (3 + next() * 3.4) + (next() - 0.5) * 5, (next() - 0.5) * 9, f.size * (0.85 + next() * 0.3))
    }
  }
  const shape = bird()
  const geometry = new InstancedBufferGeometry()
  geometry.setAttribute('position', shape.getAttribute('position'))
  geometry.setAttribute('way', new InstancedBufferAttribute(new Float32Array(way), 4))
  geometry.setAttribute('trip', new InstancedBufferAttribute(new Float32Array(trip), 4))
  geometry.setAttribute('own', new InstancedBufferAttribute(new Float32Array(own), 4))
  geometry.instanceCount = way.length / 4
  const material = new ShaderMaterial({
    side: 2, fog: true, defines: { SITE: '' },
    uniforms: UniformsUtils.merge([UniformsLib.fog, { time: { value: 0 } }]),
    vertexShader: `
      #include <fog_pars_vertex>
      attribute vec4 way; attribute vec4 trip; attribute vec4 own; uniform float time; varying float lit;
      // where the flock is at a share of its way
      vec3 track(float k) {
        vec2 d = normalize(way.zw - way.xy);
        float s = sin(k * 17. + trip.z * 9.) * .7 + sin(k * 43. + trip.z * 31.) * .3;
        vec2 p = mix(way.xy, way.zw, k) + vec2(-d.y, d.x) * s * trip.w;
        return vec3(p.x, trip.x * (1. + .16 * sin(k * 29. + trip.z * 13.)), p.y);
      }
      void main() {
        float seed = fract(own.x * 7.31 + own.y * 3.17);
        float k = fract(time / trip.y + trip.z);
        float lag = own.x / distance(way.xy, way.zw);
        vec3 here = track(k - lag), ahead = track(k - lag + .0016), later = track(k - lag + .0032);
        vec3 fore = normalize(ahead - here);
        vec3 right = normalize(cross(fore, vec3(0., 1., 0.)));
        // leans into a turn
        float turn = dot(normalize(later - ahead) - fore, right);
        float bank = clamp(turn * 26., -.8, .8);
        vec3 up = normalize(cross(right, fore));
        vec3 r = right * cos(bank) - up * sin(bank), u = up * cos(bank) + right * sin(bank);
        here += right * (own.y + 2.4 * sin(time * (.21 + seed * .17) + seed * 40.)) + vec3(0., own.z + 1.8 * sin(time * (.33 + seed * .2) + seed * 23.), 0.);
        // a burst of beats, then a glide with the wings held a little raised
        float burst = smoothstep(-.25, .3, sin(time * (.42 + seed * .36) + seed * 31.));
        float beat = sin(time * (11.5 + seed * 5.) + seed * 50.);
        vec3 p = position;
        float span = abs(p.x);
        float lift = mix(.16, beat * .82 + .1, burst);
        float outer = mix(.05, sin(time * (11.5 + seed * 5.) + seed * 50. - .9) * .5, burst);
        p.y += span * lift + max(span - .5, 0.) * outer;
        p.x *= 1. - .22 * abs(lift) * span;
        // full size all the way except at the far ends, where it is invisible anyway
        p *= own.w * 1.7 * smoothstep(0., .02, k) * smoothstep(1., .98, k);
        vec4 mvPosition = viewMatrix * vec4(here + r * p.x + u * p.y - fore * p.z, 1.);
        gl_Position = projectionMatrix * mvPosition;
        lit = .5 + .5 * clamp(u.y * .6 + lift * sign(position.x) * .5, -1., 1.);
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <fog_pars_fragment>
      varying float lit;
      void main() {
        gl_FragColor = vec4(mix(vec3(.028, .03, .036), vec3(.13, .12, .11), lit), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  })
  const mesh = new Mesh(geometry, material)
  mesh.name = 'birds'
  mesh.frustumCulled = false
  mesh.raycast = () => {}
  return { mesh, material }
}
