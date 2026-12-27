// The material itself: slabs, bars, strip and coils drawn from the tracking, glowing by their
// temperature, with a surface that travels with the steel. Two draw calls in all.
import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Vector4,
} from 'three'
import { PASS_LINE as PL, STRIP_WIDTH } from './layout.ts'
import { hallLight, lighting } from './materials.ts'
import { surfaceDetail } from './noise.ts'
import { COILERS, CORE, type Line } from './tracking.ts'

/** Light given off by steel at a temperature in hundreds of degrees: red, then orange, then yellow. */
export const GLOW = `
  vec3 glowAt(float t) {
    float k = clamp((t - 5.4) / 7., 0., 1.);
    return vec3(3.1, 1.12 * k + .1, .26 * k * k) * vec3(pow(k, 1.55), pow(k, 1.85), pow(k, 2.1)) * 1.02;
  }
  // temperature along the line, from the charging table to the downcoilers
  float heatAt(float x) {
    float t = mix(.6, 12.4, smoothstep(-236., -206., x));
    t = mix(t, 11.2, smoothstep(-184., -120., x));
    t = mix(t, 10.2, smoothstep(-110., 6., x));
    t = mix(t, 8.9, smoothstep(6., 46., x));
    t = mix(t, 8.3, smoothstep(46., 62., x));
    return mix(t, 5.9, smoothstep(62., 172., x));
  }`
const PIECES = 40
const COILS = 14

/** How far the material rides above the table where machines take it at the pass line. */
const LIFT = `
  float lift(float x) { return .13 * smoothstep(-3., 4., x) * (1. - smoothstep(46., 53., x)) + .13 * smoothstep(182., 189., x); }`

function steel(kind: 'bar' | 'coil') {
  const { detail, relief } = surfaceDetail()
  const material = new MeshStandardMaterial({ color: '#45403d', roughness: 0.55, metalness: 0.45, envMapIntensity: 0.6 })
  material.customProgramCacheKey = () => 'product-' + kind
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { detail: { value: detail }, relief: { value: relief }, hallHeat: lighting.heat })
    const head = kind === 'bar'
      ? `attribute vec4 span; varying vec3 vSteel; varying float vHeat; varying float vEdge; ${GLOW} ${LIFT}`
      : `attribute vec4 span; attribute float rim; varying vec3 vSteel; varying float vHeat; varying float vEdge;`
    shader.vertexShader = head + '\n' + shader.vertexShader.replace('#include <begin_vertex>', kind === 'bar' ? `
      // span: from, to, thickness, distance travelled
      float x = mix(span.x, span.y, position.x + .5);
      // rides on the rollers; slabs are carried with their middle on the pass line
      vec3 transformed = vec3(x, ${PL.toFixed(3)} - .13 + lift(x) + (position.y + .5) * max(span.z, .012), position.z * ${STRIP_WIDTH.toFixed(2)});
      vSteel = vec3(x - span.w, transformed.z, span.z);
      vHeat = heatAt(x);
      vEdge = abs(position.z) * 2.;` : `
      // span: radius, turns, warmth, number
      float r = mix(.38, span.x, rim);
      vec3 transformed = vec3(position.xy * r, position.z * ${STRIP_WIDTH.toFixed(2)});
      vSteel = vec3(atan(position.y, position.x) * span.x, transformed.z, r);
      vHeat = span.z;
      vEdge = rim;`)
    shader.fragmentShader = `varying vec3 vSteel; varying float vHeat; varying float vEdge; uniform sampler2D detail; uniform sampler2D relief; ${kind === 'bar' ? 'uniform float hallHeat;' : ''} ${GLOW}\n` + shader.fragmentShader
      .replace('#include <color_fragment>', kind === 'bar' ? `#include <color_fragment>
        // rolled lengthways: the scale is drawn out more the thinner the piece
        float draw = mix(.55, .06, smoothstep(.2, .01, vSteel.z));
        vec4 scale = texture2D(detail, vec2(vSteel.x * .33 * draw, vSteel.y * .46));
        vec4 fine = texture2D(detail, vec2(vSteel.x * 1.3 * draw, vSteel.y * 1.7) + .4);
        float crust = smoothstep(.50, .66, scale.a * .6 + fine.r * .4);
        float cool = crust * mix(2.1, 1.05, smoothstep(.2, .02, vSteel.z)) + pow(vEdge, 9.) * 1.5 + (fine.g - .5) * 1.1;
        // broad reaches that hold their heat and others already dulling, carried along with the steel
        cool += (texture2D(detail, vec2(vSteel.x * .045 * draw, vSteel.y * .2) + .7).r - .5) * 3.2;
        float cold = step(vHeat, 3.);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.12, .085, .065), cold * .6) * (.7 + scale.r * .6);` : `#include <color_fragment>
        vec4 scale = vEdge < .995 ? texture2D(detail, vSteel.zz * .7) : texture2D(detail, vec2(vSteel.x * .21, vSteel.y * .5));
        // the ends show the wound edges as fine rings, a little uneven
        float rings = texture2D(detail, vec2(vSteel.z * 3.1, .37)).g * .6 + texture2D(detail, vec2(vSteel.z * 11., .71)).b * .4;
        float cool = (rings - .5) * (vEdge < .995 ? 2.2 : 0.) + (scale.r - .5) * .8;
        diffuseColor.rgb *= vEdge < .02 ? .3 : vEdge < .995 ? .55 + rings * .9 : .75 + scale.r * .5;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(roughness + (scale.g - .5) * .5, .16, 1.);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        ${kind === 'bar' ? 'totalEmissiveRadiance += glowAt((vHeat - cool) * mix(.62, 1., hallHeat));' : 'totalEmissiveRadiance += glowAt(vHeat - cool) * (vEdge < .995 ? .16 + .5 * smoothstep(.35, .8, rings) : 1.) * step(.02, vEdge);'}`)
  }
  hallLight(material)
  return material
}

function coilShape() {
  const n = 56
  const [position, normal, rim, index]: number[][] = [[], [], [], []]
  const ring = (z: number, edge: number, nx: number, nz: number) => {
    const at = position.length / 3
    for (let i = 0; i <= n; i++) {
      const [c, s] = [Math.cos((i / n) * Math.PI * 2), Math.sin((i / n) * Math.PI * 2)]
      position.push(c, s, z)
      normal.push(c * nx, s * nx, nz)
      rim.push(edge)
    }
    return at
  }
  const quad = (a: number, b: number) => {
    for (let i = 0; i < n; i++) index.push(a + i, b + i, a + i + 1, a + i + 1, b + i, b + i + 1)
  }
  quad(ring(0.5, 1, 1, 0), ring(-0.5, 1, 1, 0))
  quad(ring(0.5, 0, 0, 1), ring(0.5, 1, 0, 1))
  quad(ring(-0.5, 1, 0, -1), ring(-0.5, 0, 0, -1))
  quad(ring(-0.5, 0, -1, 0), ring(0.5, 0, -1, 0))
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
  g.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3))
  g.setAttribute('rim', new BufferAttribute(new Float32Array(rim), 1))
  g.setIndex(index)
  return g
}

export function buildProduct() {
  const group = new Group()
  group.name = 'product'
  const bar = new BoxGeometry(1, 1, 1, 24, 1, 1)
  const barSpan = new InstancedBufferAttribute(new Float32Array(PIECES * 4), 4)
  bar.setAttribute('span', barSpan)
  const bars = new InstancedMesh(bar, steel('bar'), PIECES)
  bars.name = 'bars'
  const coilGeometry = coilShape()
  const coilSpan = new InstancedBufferAttribute(new Float32Array(COILS * 4), 4)
  coilGeometry.setAttribute('span', coilSpan)
  const coils = new InstancedMesh(coilGeometry, steel('coil'), COILS)
  coils.name = 'coils'
  const still = new Matrix4()
  for (let i = 0; i < PIECES; i++) bars.setMatrixAt(i, still)
  for (const mesh of [bars, coils]) {
    mesh.frustumCulled = false
    mesh.receiveShadow = true
    mesh.raycast = () => {}
    mesh.userData.free = true
    group.add(mesh)
  }
  // strip between the pinch rolls and the coil, down to where it meets the wraps
  const lead = new Mesh(new BoxGeometry(1, 0.012, STRIP_WIDTH), new MeshStandardMaterial({ color: '#38312d', roughness: 0.6, metalness: 0.4, envMapIntensity: 0.5, emissive: new Color('#8a2604'), emissiveIntensity: 0.6 }))
  lead.raycast = () => {}
  lead.name = 'strip-lead'
  group.add(lead)

  const turn = new Matrix4()
  const hot = lighting.hot.value as Vector4[]
  function update(line: Line) {
    let i = 0
    for (const p of line.pieces) {
      if (i >= PIECES || p.to < -316) continue
      barSpan.setXYZW(i++, p.from, p.to, p.thickness, p.run)
    }
    bars.count = i
    barSpan.needsUpdate = true
    let c = 0
    for (const coil of line.coils) {
      if (c >= COILS) break
      const warm = coil.winding ? 6.35 : 6.35 - Math.min(2.4, coil.age * 0.011)
      coilSpan.setXYZW(c, coil.r, coil.angle, warm, coil.n)
      // wound from above, so it turns clockwise seen from the operator side
      coils.setMatrixAt(c++, turn.makeRotationZ(-(coil.angle % (Math.PI * 2))).setPosition(coil.x, coil.y, coil.z))
    }
    coils.count = c
    coilSpan.needsUpdate = coils.instanceMatrix.needsUpdate = true
    const { active, index, radius } = line.coiler
    lead.visible = active
    if (active) {
      const x = COILERS[index]
      const [x0, y0, x1, y1] = [x - 3.9, PL, x - 0.12, 1.43 + radius]
      lead.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0)
      lead.scale.x = Math.hypot(x1 - x0, y1 - y0)
      lead.rotation.z = Math.atan2(y1 - y0, x1 - x0)
    }
    // where light is thrown onto the plant: the longest hot stretches, joined where they touch
    const spans: [number, number][] = []
    for (const p of [...line.pieces].sort((a, b) => a.from - b.from)) {
      if (p.to < -190) continue
      const from = Math.max(p.from, -190)
      const last = spans.at(-1)
      if (last && from - last[1] < 0.6) last[1] = p.to
      else spans.push([from, p.to])
    }
    hot.forEach((v, k) => (spans[k] ? v.set(spans[k][0], Math.min(spans[k][1], 150), 1, 0) : v.set(0, 0, 0, 0)))
  }
  return { group, bars, coils, lead, update, core: CORE }
}
