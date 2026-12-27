// One post pass for Balanced and Ultra: the plant is drawn once into a linear HDR buffer, only
// things brighter than the white of the walls bloom (hot steel, furnace mouths, lamps), and tone
// mapping and the grade are applied once. The interface is HTML and is never touched.
// The same pass softens what surrounds an inspected component, so foreground objects stay in
// front and nothing is drawn twice.
import {
  DepthTexture, HalfFloatType, LinearFilter, Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, UnsignedIntType, Vector2,
  Vector4, WebGLRenderTarget, type DirectionalLight, type PerspectiveCamera, type WebGLRenderer,
} from 'three'
import { createAir } from './air.ts'

const vertex = 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }'

const bright = `
  uniform sampler2D map; uniform vec2 texel; varying vec2 at;
  void main() {
    vec3 sum = vec3(0.);
    for (int i = 0; i < 4; i++) {
      vec3 c = texture2D(map, at + texel * (vec2(float(i / 2), float(i - (i / 2) * 2)) - .5)).rgb;
      float level = max(c.r, max(c.g, c.b));
      sum += c * clamp((level - 1.7) / max(level, 1e-4), 0., 1.);
    }
    gl_FragColor = vec4(min(sum * .25, vec3(6.)), 1.);
  }`

// dual-filter blur: cheap, wide and stable
const down = `
  uniform sampler2D map; uniform vec2 texel; varying vec2 at;
  void main() {
    vec3 c = texture2D(map, at).rgb * 4.;
    for (int x = -1; x <= 1; x += 2) for (int y = -1; y <= 1; y += 2) c += texture2D(map, at + texel * vec2(x, y)).rgb;
    gl_FragColor = vec4(c / 8., 1.);
  }`
const up = `
  uniform sampler2D map; uniform sampler2D under; uniform vec2 texel; varying vec2 at;
  void main() {
    vec3 c = vec3(0.);
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) c += texture2D(map, at + texel * vec2(x, y)).rgb * (x == 0 && y == 0 ? 4. : x == 0 || y == 0 ? 2. : 1.);
    gl_FragColor = vec4(c / 16. + texture2D(under, at).rgb, 1.);
  }`

const finish = `
  uniform sampler2D map; uniform sampler2D glow; uniform float time; uniform float shimmer; uniform float strength; uniform float exposure;
  uniform sampler2D soft; uniform vec4 focus; uniform float aspect;
  uniform sampler2D air; uniform vec2 airTexel; uniform float hazy; uniform float inside;
  varying vec2 at;
  // the same ACES fit Three.js uses, so the look matches between presets
  vec3 fit(vec3 v) {
    vec3 a = v * (v + .0245786) - .000090537;
    vec3 b = v * (.983729 * v + .4329510) + .238081;
    return a / b;
  }
  vec3 aces(vec3 color) {
    const mat3 inM = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777);
    const mat3 outM = mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602);
    color *= exposure / .6;
    return clamp(outM * fit(inM * color), 0., 1.);
  }
  void main() {
    vec2 uv = at;
    // air over the hot steel wavers: offsets grow with the glow just below a pixel
    float heat = clamp(texture2D(glow, at - vec2(0., .025)).r * .5, 0., 1.) * shimmer;
    uv += heat * .0016 * vec2(sin(at.y * 420. - time * 9. + at.x * 60.), sin(at.x * 310. + time * 7.));
    vec3 hdr = texture2D(map, uv).rgb;
    if (hazy > 0.) {
      // the half-size air, smoothed over the pattern its samples were scattered in
      vec4 a = vec4(0.);
      vec2 corner = floor(uv / airTexel + .5) * airTexel;
      for (int x = -1; x <= 1; x += 2) for (int y = -1; y <= 1; y += 2) a += texture2D(air, corner + airTexel * vec2(x, y)) * .25;
      hdr = hdr * a.a + a.rgb;
    }
    if (focus.z > 0.) {
      float away = smoothstep(focus.w, focus.w * 2.1, length((at - focus.xy) * vec2(aspect, 1.)));
      hdr = mix(hdr, texture2D(soft, uv).rgb, away * focus.z) * (1. - away * focus.z * .45);
    }
    hdr += texture2D(glow, uv).rgb * strength;
    vec3 c = aces(hdr);
    // grade: a little more contrast, cool shade and warm light, held back under the roof
    float l = dot(c, vec3(.2126, .7152, .0722));
    c = mix(vec3(l), c, mix(1.14, 1.06, inside));
    c *= mix(mix(vec3(.92, .97, 1.07), vec3(.97, .99, 1.02), inside), mix(vec3(1.06, 1.005, .925), vec3(1.035, 1.005, .965), inside), smoothstep(.04, .55, l));
    c = clamp((c - .16) * 1.07 + .16, 0., 1.);
    vec2 d = at - .5;
    c *= 1. - dot(d, d) * .28;
    gl_FragColor = vec4(c, 1.);
    #include <colorspace_fragment>
  }`

export function createPost() {
  const camera = new OrthographicCamera(-1, 1, 1, -1, -1, 1)
  const scene = new Scene()
  const quad = new Mesh(new PlaneGeometry(2, 2))
  quad.frustumCulled = false
  scene.add(quad)
  const pass = (fragmentShader: string, uniforms: Record<string, { value: unknown }>) =>
    new ShaderMaterial({ vertexShader: vertex, fragmentShader, uniforms, depthTest: false, depthWrite: false })
  const tex = () => ({ value: null as unknown })
  const brightPass = pass(bright, { map: tex(), texel: { value: new Vector2() } })
  const downPass = pass(down, { map: tex(), texel: { value: new Vector2() } })
  const upPass = pass(up, { map: tex(), under: tex(), texel: { value: new Vector2() } })
  const air = createAir()
  const finishPass = pass(finish, { air: tex(), airTexel: { value: new Vector2() }, hazy: { value: 0 }, inside: { value: 0 }, map: tex(), glow: tex(), soft: tex(), focus: { value: new Vector4() }, aspect: { value: 1 }, time: { value: 0 }, shimmer: { value: 0 }, strength: { value: 0.42 }, exposure: { value: 1.04 } })

  const size = new Vector2()
  let targets: { hdr: WebGLRenderTarget; air: WebGLRenderTarget; mips: WebGLRenderTarget[]; ups: WebGLRenderTarget[]; soft: WebGLRenderTarget[] } | null = null
  const make = (w: number, h: number, samples = 0) =>
    new WebGLRenderTarget(Math.max(1, w), Math.max(1, h), { type: HalfFloatType, samples, depthBuffer: samples > 0, minFilter: LinearFilter, magFilter: LinearFilter })
  function release() {
    if (targets) for (const t of [targets.hdr, targets.air, ...targets.mips, ...targets.ups, ...targets.soft]) t.dispose()
    targets?.hdr.depthTexture?.dispose()
    targets = null
  }
  const draw = (gl: WebGLRenderer, material: ShaderMaterial, to: WebGLRenderTarget | null) => {
    quad.material = material
    gl.setRenderTarget(to)
    gl.render(scene, camera)
  }

  return {
    release,
    /** Has every pass made ready in the background, long before the first one is needed. */
    compile(gl: WebGLRenderer) {
      const small = make(4, 4)
      for (const material of [brightPass, downPass, upPass, ...Object.values(air.materials), finishPass]) {
        quad.material = material
        gl.setRenderTarget(material === finishPass ? null : small)
        gl.compile(scene, camera)
      }
      gl.setRenderTarget(null)
      small.dispose()
    },
    /** the kind of buffer the world is drawn into, for warming materials up */
    probe: () => make(4, 4, 0),
    /** `focus`: centre (screen 0..1), how strongly to soften, and the clear radius (of height) */
    render(gl: WebGLRenderer, world: Scene, view: PerspectiveCamera, time: number, shimmer: boolean, focus: [number, number, number, number], exposure: number, haze: { sun: DirectionalLight | null; inside: number; vapour: number; fine: boolean }) {
      gl.getDrawingBufferSize(size)
      if (!targets || targets.hdr.width !== size.x || targets.hdr.height !== size.y) {
        release()
        const level = (n: number) => make(size.x >> n, size.y >> n)
        const hdr = make(size.x, size.y, 2)
        hdr.depthTexture = new DepthTexture(size.x, size.y, UnsignedIntType)
        targets = { hdr, air: level(1), mips: [2, 3, 4].map(level), ups: [2, 3].map(level), soft: [2, 3].map(level) }
      }
      const { hdr, mips, ups, soft } = targets
      gl.setRenderTarget(hdr)
      gl.render(world, view)
      // the air of the hall, and only when the view has some of it
      const hazy = haze.inside > 0.02
      if (hazy) {
        air.aim(view, haze.sun, time, haze.inside, haze.vapour)
        air.uniforms.map.value = hdr.texture
        air.uniforms.depth.value = hdr.depthTexture
        draw(gl, haze.fine ? air.materials.ultra : air.materials.balanced, targets.air)
      }
      brightPass.uniforms.map.value = hdr.texture
      brightPass.uniforms.texel.value.set(1 / size.x, 1 / size.y)
      draw(gl, brightPass, mips[0])
      for (let i = 1; i < mips.length; i++) {
        downPass.uniforms.map.value = mips[i - 1].texture
        downPass.uniforms.texel.value.set(1 / mips[i - 1].width, 1 / mips[i - 1].height)
        draw(gl, downPass, mips[i])
      }
      for (let i = ups.length - 1; i >= 0; i--) {
        const from = i === ups.length - 1 ? mips[i + 1] : ups[i + 1]
        upPass.uniforms.map.value = from.texture
        upPass.uniforms.under.value = mips[i].texture
        upPass.uniforms.texel.value.set(1 / from.width, 1 / from.height)
        draw(gl, upPass, ups[i])
      }
      if (focus[2] > 0) {
        for (const [from, to] of [[hdr, soft[0]], [soft[0], soft[1]]]) {
          downPass.uniforms.map.value = from.texture
          downPass.uniforms.texel.value.set(1.6 / from.width, 1.6 / from.height)
          draw(gl, downPass, to)
        }
      }
      finishPass.uniforms.map.value = hdr.texture
      finishPass.uniforms.air.value = targets.air.texture
      finishPass.uniforms.airTexel.value.set(1 / targets.air.width, 1 / targets.air.height)
      finishPass.uniforms.hazy.value = hazy ? 1 : 0
      finishPass.uniforms.inside.value = haze.inside
      finishPass.uniforms.soft.value = soft[1].texture
      finishPass.uniforms.focus.value.set(...focus)
      finishPass.uniforms.aspect.value = size.x / size.y
      finishPass.uniforms.glow.value = ups[0].texture
      finishPass.uniforms.exposure.value = exposure
      finishPass.uniforms.time.value = time
      finishPass.uniforms.shimmer.value = shimmer ? 1 : 0
      draw(gl, finishPass, null)
    },
    dispose() {
      release()
      quad.geometry.dispose()
      air.dispose()
      for (const material of [brightPass, downPass, upPass, finishPass]) material.dispose()
    },
  }
}
