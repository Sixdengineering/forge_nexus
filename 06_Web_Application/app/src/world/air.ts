// Sky, drifting plumes and the exterior's moving parts. All motion runs on the plant's clock, so
// it holds on pause and does not depend on the scroll position.
import {
  BackSide, BoxGeometry, BufferAttribute, BufferGeometry, Group, IcosahedronGeometry, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh,
  PlaneGeometry, Quaternion, Scene, ShaderMaterial, SphereGeometry, UniformsLib, UniformsUtils, Vector3,
} from 'three'
import { random, surfaceDetail } from '../plant/noise.ts'
import { SKY, SUN } from './shade.ts'
import { ROUTES } from './site.ts'
import { painted } from './skin.ts'
import { siteMaterials, tone } from './surfaces.ts'
import { movers, plumes } from './works.ts'

export function buildSky() {
  const material = new ShaderMaterial({
    side: BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: { grain: { value: surfaceDetail().detail }, drift: { value: 0 }, lamp: { value: 1 } },
    vertexShader: `varying vec3 way; void main() { way = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }`,
    fragmentShader: `${SKY}
      uniform float lamp; varying vec3 way;
      void main() {
        vec3 d = normalize(way);
        vec3 c = skyAt(d);
        // the sun's disc is left out of the reflection probe, which would alias it
        c += vec3(9., 6.4, 3.8) * smoothstep(.99975, .9999, dot(d, vec3(${SUN.x.toFixed(5)}, ${SUN.y.toFixed(5)}, ${SUN.z.toFixed(5)}))) * lamp;
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new Mesh(new SphereGeometry(1, 48, 32), material)
  mesh.name = 'sky'
  mesh.frustumCulled = false
  mesh.renderOrder = -100
  mesh.raycast = () => {}
  return { mesh, material }
}

/** A little world of sky over dull ground, for the reflection probe. */
export function probeScene() {
  const scene = new Scene()
  const sky = buildSky()
  sky.material.uniforms.lamp.value = 0
  sky.material.toneMapped = false
  sky.material.vertexShader = 'varying vec3 way; void main() { way = position; gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.)).xyww; }'
  sky.material.fragmentShader = sky.material.fragmentShader.replace('gl_FragColor = vec4(c, 1.);', 'c = mix(c, vec3(.15, .135, .11), smoothstep(.02, -.06, d.y)); gl_FragColor = vec4(c, 1.);').replace('#include <tonemapping_fragment>', '')
  scene.add(sky.mesh)
  return { scene, dispose: () => (sky.mesh.geometry.dispose(), sky.material.dispose()) }
}

/** Every plume of the site in one draw: soft puffs that rise, spread and lean with one wind. */
export function buildPlumes(density: number) {
  const next = random(4107)
  const [offset, shape, look]: number[][] = [[], [], []]
  for (const p of plumes) {
    const n = Math.max(3, Math.round(p.count * density))
    const kind = p.tone === 'smoke' ? 0.42 : p.tone === 'fume' ? 0.7 : 1
    for (let i = 0; i < n; i++) {
      offset.push(p.x, p.y, p.z)
      // rise, drift, radius, start in the cycle
      shape.push(p.rise * (0.85 + next() * 0.3), p.drift * (0.8 + next() * 0.4), p.r * (0.8 + next() * 0.5), (i + next() * 0.6) / n)
      look.push((p.strength * Math.min(1.7, 1 / Math.sqrt(density))) * (0.75 + next() * 0.5), kind, next(), 0)
    }
  }
  const quad = new PlaneGeometry(1, 1)
  const geometry = new InstancedBufferGeometry()
  geometry.index = quad.index
  geometry.setAttribute('position', quad.getAttribute('position'))
  geometry.setAttribute('uv', quad.getAttribute('uv'))
  geometry.setAttribute('offset', new InstancedBufferAttribute(new Float32Array(offset), 3))
  geometry.setAttribute('shape', new InstancedBufferAttribute(new Float32Array(shape), 4))
  geometry.setAttribute('look', new InstancedBufferAttribute(new Float32Array(look), 4))
  geometry.instanceCount = offset.length / 3
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, fog: true, defines: { SITE: '' },
    uniforms: UniformsUtils.merge([UniformsLib.fog, { time: { value: 0 } }]),
    vertexShader: `
      #include <fog_pars_vertex>
      attribute vec3 offset; attribute vec4 shape; attribute vec4 look; uniform float time;
      varying vec2 at; varying float alpha; varying float seed; varying float kind; varying vec2 lit;
      void main() {
        float span = sqrt(shape.x * 6. + shape.y * 3.);
        float age = fract(shape.w + time / max(9., span * 1.5));
        float up = 1. - (1. - age) * (1. - age);
        // one wind for the whole site: from upstream, a little towards the front
        vec3 wind = vec3(.93, 0., .37);
        vec3 centre = offset + vec3(0., shape.x * up, 0.) + wind * shape.y * age * age;
        centre += vec3(sin(look.z * 40. + age * 7.), cos(look.z * 23. + age * 5.) * .6, cos(look.z * 31. + age * 6.)) * shape.z * age * .8;
        vec4 mvPosition = viewMatrix * vec4(centre, 1.);
        float size = shape.z * (1.7 + age * 4.6);
        float spin = look.z * 6.28 + age * (look.z - .5) * 1.6;
        vec2 p = mat2(cos(spin), sin(spin), -sin(spin), cos(spin)) * position.xy;
        mvPosition.xy += p * size;
        gl_Position = projectionMatrix * mvPosition;
        at = uv; seed = look.z; kind = look.y;
        lit = p;
        alpha = look.x * smoothstep(0., .07, age) * pow(1. - age, 1.25) * smoothstep(3., 24., -mvPosition.z);
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform sampler2D grain; varying vec2 at; varying float alpha; varying float seed; varying float kind; varying vec2 lit;
      void main() {
        vec2 c = at - .5;
        float n = texture2D(grain, at * .23 + seed * vec2(3.1, 7.3)).r * .6 + texture2D(grain, at * .7 + seed * 5.).a * .4;
        float body = smoothstep(.5, .06, length(c) + (n - .5) * .55);
        float a = body * alpha * (.6 + n);
        if (a < .004) discard;
        // lit from the sun's side, blue in the shade
        vec3 away = normalize(vFogWay);
        float side = clamp(.5 - lit.x * sign(away.z) * 1.1 + lit.y * .8, 0., 1.);
        vec3 colour = mix(vec3(.38, .45, .55), vec3(1.32, 1.12, .90), side) * mix(vec3(.5, .46, .43), vec3(1.), kind);
        gl_FragColor = vec4(colour, min(a, .86));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  })
  material.uniforms.grain = { value: surfaceDetail().detail }
  const mesh = new Mesh(geometry, material)
  mesh.name = 'plumes'
  mesh.frustumCulled = false
  mesh.raycast = () => {}
  mesh.renderOrder = 5
  return { mesh, material }
}

/** Fans, sheaves and the loaded belt beside the way down. */
export function buildMotion() {
  const root = new Group()
  root.name = 'site-motion'
  // fans of the cooling cells: one mesh of blades, one draw
  const fans = movers.filter((m) => m.kind === 'fan')
  const blades = new BufferGeometry()
  {
    const position: number[] = []
    const normal: number[] = []
    const n = 6
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2
      const [c, s] = [Math.cos(a), Math.sin(a)]
      const p = (r: number, w: number, y: number) => [c * r - s * w, y, s * r + c * w]
      const [q0, q1, q2, q3] = [p(0.12, -0.07, 0.03), p(1, -0.13, 0.05), p(1, 0.1, -0.05), p(0.12, 0.07, -0.03)]
      for (const v of [q0, q2, q1, q0, q3, q2, q0, q1, q2, q0, q2, q3]) {
        position.push(...v)
        normal.push(0, 1, 0)
      }
    }
    blades.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
    blades.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3))
    const c = tone('#59636a')
    blades.setAttribute('color', new BufferAttribute(new Float32Array(position.length).map((_, i) => c[i % 3]), 3))
  }
  const spinning = new InstancedMesh(blades, siteMaterials().steel, fans.length)
  // sheaves of the winding gear
  const wheels = movers.filter((m) => m.kind === 'wheel')
  const wheelParts = wheels.map((w) => {
    const g = new Group()
    for (let i = 0; i < 4; i++) {
      const spoke = painted(new BoxGeometry(w.r * 1.86, 0.2, 0.22), '#d39a22')
      spoke.rotation.z = (i / 4) * Math.PI
      g.add(spoke)
    }
    for (let i = 0; i < 20; i++) {
      const rim = painted(new BoxGeometry(w.r * 0.34, 0.34, 0.5), i % 5 ? '#3b4348' : '#d39a22')
      const a = (i / 20) * Math.PI * 2
      rim.position.set(Math.cos(a) * w.r, Math.sin(a) * w.r, 0)
      rim.rotation.z = a + Math.PI / 2
      g.add(rim)
    }
    g.position.set(w.x, w.y, w.z)
    root.add(g)
    return g
  })
  // ore on the open belt
  const belt = ROUTES.find((r) => r.id === 'C1')!
  const from = new Vector3(...belt.from)
  const way = new Vector3(...belt.to).sub(from)
  const length = way.length()
  way.normalize()
  const lumps = 420
  const rock = new IcosahedronGeometry(1, 0)
  const next = random(808)
  const rocks = new InstancedMesh(rock, siteMaterials().concrete, lumps)
  {
    const c = tone('#6a4735')
    rock.setAttribute('color', new BufferAttribute(new Float32Array(rock.getAttribute('position').count * 3).map((_, i) => c[i % 3]), 3))
  }
  const side = new Vector3(-way.z, 0, way.x).normalize()
  const ore = Array.from({ length: lumps }, (_, i) => ({ at: ((i + next() * 0.8) / lumps) * length, s: (next() - 0.5) * 1.15, r: 0.2 + next() * 0.24, q: new Quaternion().setFromAxisAngle(new Vector3(next(), next(), next()).normalize(), next() * 6) }))
  root.add(spinning, rocks)
  for (const mesh of [spinning, rocks]) {
    mesh.raycast = () => {}
    mesh.receiveShadow = true
    mesh.frustumCulled = false
  }
  const m = new Matrix4()
  const q = new Quaternion()
  const up = new Vector3(0, 1, 0)
  const p = new Vector3()
  const s = new Vector3()
  function update(time: number) {
    fans.forEach((f, i) => spinning.setMatrixAt(i, m.compose(p.set(f.x, f.y, f.z), q.setFromAxisAngle(up, time * f.speed + i), s.set(f.r, f.r, f.r))))
    spinning.instanceMatrix.needsUpdate = true
    wheelParts.forEach((g, i) => (g.rotation.z = -time * wheels[i].speed))
    ore.forEach((o, i) => {
      const d = (o.at + time * 2.6) % length
      p.copy(from).addScaledVector(way, d).addScaledVector(side, o.s)
      p.y += 0.84 + (0.55 - Math.abs(o.s)) * 0.42
      rocks.setMatrixAt(i, m.compose(p, o.q, s.set(o.r, o.r * 0.8, o.r)))
    })
    rocks.instanceMatrix.needsUpdate = true
  }
  update(0)
  return { root, update }
}
