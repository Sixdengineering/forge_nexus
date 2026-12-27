// A soft layer of cloud round the height of the opening view: banks beyond the works and over the
// hills, and a few thin veils the camera looks past as it comes down. Drifts with the wind and
// wraps round where it has faded out. One draw.
import { InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial, UniformsLib, UniformsUtils } from 'three'
import { random, surfaceDetail } from '../plant/noise.ts'

export function buildClouds() {
  const next = random(5512)
  const [offset, look]: number[][] = [[], []]
  const bank = (x: number, y: number, z: number, size: number, thick: number, puffs: number) => {
    for (let i = 0; i < puffs; i++) {
      const a = (i + 0.5) / puffs - 0.5
      const r = size * (0.42 + next() * 0.34) * (1 - Math.abs(a) * 0.9)
      offset.push(x + a * size * 2.3 + (next() - 0.5) * size * 0.4, y + r * 0.22 + next() * size * 0.06, z + (next() - 0.5) * size * 0.7)
      look.push(r, thick * (0.75 + next() * 0.4), next(), 0)
    }
  }
  for (let i = 0; i < 30; i++) bank(-5200 + i * 330 + next() * 260, 330 + next() * 260, -1700 - next() * 3300, 210 + next() * 260, 0.46, 6)
  for (let i = 0; i < 9; i++) bank(-4600 + i * 1050 + next() * 500, 360 + next() * 160, 1500 + next() * 1900, 220 + next() * 180, 0.42, 5)
  // thin veils in the middle distance
  for (let i = 0; i < 7; i++) bank(-3600 + i * 1240 + next() * 420, 205 + next() * 60, -320 - next() * 700, 170 + next() * 90, 0.12, 4)
  const quad = new PlaneGeometry(1, 1)
  const geometry = new InstancedBufferGeometry()
  geometry.index = quad.index
  geometry.setAttribute('position', quad.getAttribute('position'))
  geometry.setAttribute('uv', quad.getAttribute('uv'))
  geometry.setAttribute('offset', new InstancedBufferAttribute(new Float32Array(offset), 3))
  geometry.setAttribute('look', new InstancedBufferAttribute(new Float32Array(look), 4))
  geometry.instanceCount = offset.length / 3
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, fog: true, defines: { SITE: '' },
    uniforms: UniformsUtils.merge([UniformsLib.fog, { time: { value: 0 } }]),
    vertexShader: `
      #include <fog_pars_vertex>
      attribute vec3 offset; attribute vec4 look; uniform float time;
      varying vec2 at; varying float alpha; varying float seed; varying vec2 lit;
      void main() {
        // round and round a 10 km belt, faded out where it wraps
        float x = mod(offset.x + time * 5.5 + 5200., 10400.) - 5200.;
        vec4 mvPosition = viewMatrix * vec4(x, offset.y, offset.z + 40. * sin(time * .004 + look.z * 6.), 1.);
        float size = look.x * 2.;
        mvPosition.xy += position.xy * size * vec2(1.35, .62);
        gl_Position = projectionMatrix * mvPosition;
        at = uv; seed = look.z; lit = position.xy * 2.;
        alpha = look.y * smoothstep(5200., 4200., abs(x)) * smoothstep(120., 620., -mvPosition.z);
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform sampler2D grain; uniform float time; varying vec2 at; varying float alpha; varying float seed; varying vec2 lit;
      void main() {
        vec2 c = (at - .5) * 2.;
        vec2 q = at * .32 + seed * vec2(3.7, 9.1);
        float n = texture2D(grain, q + time * vec2(.0006, .0002)).r * .6 + texture2D(grain, q * 2.7 - time * .0009).a * .4;
        // flat underside, billowing top
        float d = length(c * vec2(1., c.y < 0. ? 1.5 : 1.));
        float a = smoothstep(.92, .34, d + (n - .5) * 1.5) * alpha;
        if (a < .004) discard;
        vec3 away = normalize(vFogWay);
        float side = clamp(.55 + lit.y * .45 - lit.x * sign(away.z) * .22 + (n - .5) * 1.1, 0., 1.);
        gl_FragColor = vec4(mix(vec3(.24, .30, .44), vec3(.96, .85, .73), side * side), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        // paler with distance, though never lost in the haze as the land is
        vec3 before = gl_FragColor.rgb;
        #include <fog_fragment>
        gl_FragColor.rgb = mix(before, gl_FragColor.rgb, .6);
      }`,
  })
  material.uniforms.grain = { value: surfaceDetail().detail }
  const mesh = new Mesh(geometry, material)
  mesh.name = 'clouds'
  mesh.frustumCulled = false
  mesh.raycast = () => {}
  mesh.renderOrder = 4
  return { mesh, material }
}

/** Thin vapour across the way down from the opening view. It is clear while the page rests at the
 * top, gathers as the descent begins and is left behind: it follows the scroll, both ways. */
export function buildWisps() {
  const next = random(808)
  const [offset, look]: number[][] = [[], []]
  // along the flight from the opening camera towards the approach, to either side and just below
  const from = [648, 286, 612], to = [428, 69, 343]
  for (let i = 0; i < 46; i++) {
    const k = 0.2 + next() * 0.55
    const side = (next() - 0.5) * 150
    offset.push(
      from[0] + (to[0] - from[0]) * k + side * 0.77,
      from[1] + (to[1] - from[1]) * k + (next() - 0.6) * 46,
      from[2] + (to[2] - from[2]) * k - side * 0.63,
    )
    look.push(14 + next() * 30, 0.13 + next() * 0.15, next(), 0)
  }
  const { mesh, material } = buildClouds()
  const geometry = mesh.geometry as InstancedBufferGeometry
  geometry.setAttribute('offset', new InstancedBufferAttribute(new Float32Array(offset), 3))
  geometry.setAttribute('look', new InstancedBufferAttribute(new Float32Array(look), 4))
  geometry.instanceCount = offset.length / 3
  material.uniforms.veil = { value: 0 }
  material.vertexShader = material.vertexShader
    .replace('float x = mod(offset.x + time * 5.5 + 5200., 10400.) - 5200.;', 'float x = offset.x + 9. * sin(time * .06 + look.z * 9.);')
    .replace('offset.z + 40. * sin(time * .004 + look.z * 6.)', 'offset.z + 6. * cos(time * .05 + look.z * 5.)')
    .replace('uniform float time;', 'uniform float time; uniform float veil;')
    // gone before it can fill the screen
    .replace('alpha = look.y * smoothstep(5200., 4200., abs(x)) * smoothstep(120., 620., -mvPosition.z);', 'alpha = look.y * veil * smoothstep(14., 80., -mvPosition.z);')
  mesh.name = 'wisps'
  mesh.renderOrder = 6
  return { mesh, material }
}
