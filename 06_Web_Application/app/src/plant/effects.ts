// Cheap atmosphere: steam billboards and sparks at the roll bites (the sun shafts are in air.ts). All bounded counts; steam and sparks follow the line's running state.
import {
  AdditiveBlending, BufferGeometry, Float32BufferAttribute, Group, InstancedBufferAttribute, InstancedBufferGeometry,
  Mesh, PlaneGeometry, Points, PointsMaterial, ShaderMaterial, UniformsLib, UniformsUtils,
} from 'three'
import { random } from './noise.ts'
import type { Snapshot } from '../sim/engine.ts'
import { PASS_LINE as PL, STAND_X } from './layout.ts'
import type { Line } from './tracking.ts'

/** [x, y, z, spread, rise, size, strength, puffs]; how strong each is follows the steel under it */
const SOURCES: [number, number, number, number, number, number, number, number][] = [
  [-190, 3.4, 0, 2, 6, 3.4, 0.12, 8],
  [-180.5, 4, 0, 1.6, 7, 3.6, 0.3, 14],
  [-169.5, 4, 0, 1.6, 8, 4, 0.34, 16],
  [-115, 3.4, 0, 3, 7, 3.8, 0.16, 12],
  ...STAND_X.map((x): [number, number, number, number, number, number, number, number] => [x + 3.6, 3.2, 0, 1.2, 8, 3.4, 0.2, 10]),
  ...Array.from({ length: 12 }, (_, i): [number, number, number, number, number, number, number, number] => [66 + i * 9, 3.1, 0, 4.5, 6.5, 4.2, 0.22 - i * 0.008, 10]),
  [189, 3.2, 0, 2, 5, 3, 0.14, 8],
]

function steam(density: number) {
  const next = random(808)
  const offsets: number[] = []
  const shape: number[] = []
  const looks: number[] = []
  const places: number[] = []
  for (const [x, y, z, spread, rise, size, strength, puffs] of SOURCES) {
    for (let i = 0; i < Math.round(puffs * density); i++) {
      offsets.push(x + (next() - 0.5) * spread, y, z + (next() - 0.5) * 2.4)
      shape.push(rise * (0.6 + next() * 0.6), size * (0.6 + next() * 0.8), next(), 0.05 + next() * 0.07)
      looks.push(strength * (0.6 + next() * 0.7))
      places.push(SOURCES.findIndex((s) => s[0] === x))
    }
  }
  const quad = new PlaneGeometry(1, 1)
  const geometry = new InstancedBufferGeometry()
  geometry.index = quad.index
  geometry.setAttribute('position', quad.getAttribute('position'))
  geometry.setAttribute('uv', quad.getAttribute('uv'))
  geometry.setAttribute('offset', new InstancedBufferAttribute(new Float32Array(offsets), 3))
  geometry.setAttribute('shape', new InstancedBufferAttribute(new Float32Array(shape), 4))
  geometry.setAttribute('look', new InstancedBufferAttribute(new Float32Array(looks), 1))
  geometry.setAttribute('place', new InstancedBufferAttribute(new Float32Array(places), 1))
  geometry.instanceCount = looks.length
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: true,
    uniforms: UniformsUtils.merge([UniformsLib.fog, { time: { value: 0 }, strength: { value: 1 }, flow: { value: SOURCES.map(() => 1) } }]),
    vertexShader: `
      #include <fog_pars_vertex>
      attribute vec3 offset; attribute vec4 shape; attribute float look; attribute float place;
      uniform float flow[${SOURCES.length}];
      uniform float time;
      varying vec2 at; varying float alpha; varying float seed;
      void main() {
        float age = fract(shape.z + time * shape.w);
        vec3 centre = offset + vec3(age * age * 1.6, age * shape.x, sin(shape.z * 40. + time * .3) * age);
        vec4 mvPosition = viewMatrix * vec4(centre, 1.);
        float spin = shape.z * 6.28 + time * (shape.z - .5) * .4;
        vec2 p = mat2(cos(spin), sin(spin), -sin(spin), cos(spin)) * position.xy;
        mvPosition.xy += p * shape.y * (.45 + age);
        gl_Position = projectionMatrix * mvPosition;
        at = uv; seed = shape.z;
        // fades in, thins out, and never fills the lens
        alpha = look * flow[int(place + .5)] * smoothstep(0., .18, age) * (1. - smoothstep(.45, 1., age)) * smoothstep(1.5, 9., -mvPosition.z);
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform float strength;
      varying vec2 at; varying float alpha; varying float seed;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 4375.85); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
      }
      void main() {
        vec2 c = at - .5;
        float n = noise(at * 4. + seed * 31.) * .65 + noise(at * 9. + seed * 17.) * .35;
        float body = smoothstep(.5, .08, length(c) + (n - .5) * .3);
        float a = min(.55, body * (.45 + n) * alpha * strength * 1.7);
        if (a < .004) discard;
        gl_FragColor = vec4(vec3(.82, .85, .87), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  })
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.raycast = () => {}
  mesh.renderOrder = 3
  return { mesh, material }
}

/** Short-lived sparks thrown where the hot material enters a roll bite. */
function sparks(density: number) {
  const bites = [-115.7, STAND_X[0] - 1, STAND_X[1] - 1]
  const count = Math.round(70 * density) * bites.length
  const next = random(66)
  const seeds = Array.from({ length: count }, (_, i) => ({
    x: bites[i % bites.length], vx: -1.5 - next() * 3, vy: 0.5 + next() * 3, vz: (next() - 0.5) * 3, z: (next() - 0.5) * 1.8, life: 0.25 + next() * 0.55, age: next(),
  }))
  const geometry = new BufferGeometry()
  const positions = new Float32BufferAttribute(new Float32Array(count * 3), 3)
  geometry.setAttribute('position', positions)
  const material = new PointsMaterial({ color: '#ffc46a', size: 0.075, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false })
  const points = new Points(geometry, material)
  points.frustumCulled = false
  points.raycast = () => {}
  /** `lit` says at which of the bites there is steel to throw sparks from. */
  function advance(delta: number, lit: boolean[]) {
    seeds.forEach((s, i) => {
      s.age += delta / s.life
      if (s.age > 1) s.age %= 1
      const t = s.age * s.life
      positions.setXYZ(i, s.x + s.vx * t, lit[i % bites.length] ? PL + 0.1 + s.vy * t - 4.9 * t * t : -50, s.z + s.vz * t)
    })
    positions.needsUpdate = true
  }
  advance(0, [true, true, true])
  return { points, advance }
}

export function buildEffects(density: number) {
  const root = new Group()
  root.name = 'effects'
  const vapour = steam(density)
  const fire = sparks(density)
  root.add(vapour.mesh, fire.points)
  let time = 3
  let level = 1
  const flow = vapour.material.uniforms.flow.value as number[]
  function update(delta: number, snapshot: Snapshot, line: Line, paused: boolean, move: boolean) {
    const running = snapshot.lineRunning
    level += ((running ? 1 : 0.25) - level) * Math.min(1, delta * 1.5)
    vapour.material.uniforms.strength.value = level
    fire.points.visible = running
    if (!move || paused) return
    time += Math.min(delta, 0.05)
    vapour.material.uniforms.time.value = time
    // steam rises where water meets hot steel, and thins out when the piece has gone
    const settle = 1 - Math.exp(-Math.min(delta, 0.05) * 1.3)
    SOURCES.forEach(([x], i) => {
      const under = line.pieces.some((p) => p.to > x - 3 && p.from < x + 3 && p.to > -190)
      flow[i] += ((under || x > 187 ? 1.15 : x < -186 ? 0.7 : 0.22) - flow[i]) * settle
    })
    if (running) fire.advance(Math.min(delta, 0.05), [line.rough.pass > 0, line.bite[0], line.bite[1]])
  }
  vapour.material.uniforms.time.value = time
  return {
    root,
    update,
    dispose() {
      root.traverse((node) => {
        if (!(node instanceof Mesh || node instanceof Points)) return
        node.geometry.dispose()
        ;(node.material as ShaderMaterial).dispose()
      })
    },
  }
}
