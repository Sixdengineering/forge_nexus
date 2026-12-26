import { useFrame } from '@react-three/fiber'
import { useMemo, useRef, type RefObject } from 'react'
import { AdditiveBlending, BufferAttribute, CylinderGeometry, Group, ShaderMaterial } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { random } from '../campus/textures'
import { ramp } from '../campus/timeline'
import { simStore } from '../sim/store'
import { PASS_LINE } from './assets'
import { HALL } from './hall'

const ignore = () => {}
const ceiling = HALL.height - 1.56
// A single batch of open cones behind the production aisle. Fade along the
// view tangent and at both ends, with a soft core below each high-bay light.
function shafts() {
  const cones = Array.from({ length: 15 }, (_, i) => {
    const x = ((i - 7) * (HALL.halfLength - 0.2)) / 7
    const cone = new CylinderGeometry(0.28, 3.6, ceiling, 24, 1, true)
    return cone.translate(x, ceiling / 2, -3.2)
  })
  const geometry = mergeGeometries(cones)
  cones.forEach((g) => g.dispose())
  const material = new ShaderMaterial({
    uniforms: { level: { value: 1 } },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false,
    vertexShader: `
    varying vec3 N; varying vec3 V; varying float y;
    void main(){
      vec4 mv=modelViewMatrix*vec4(position,1.);
      V=-mv.xyz; N=normalMatrix*normal;
      y=uv.y;
      gl_Position=projectionMatrix*mv;
    }`,
    fragmentShader: `
    varying vec3 N; varying vec3 V; varying float y;
    uniform float level;
    void main(){
      float edge=max(0.,dot(normalize(V),normalize(N)));
      float column=smoothstep(.02,.56,y)*(.044+.14*y*y*y);
      float a=column*edge*edge*smoothstep(0.,.15,1.-y)*level;
      gl_FragColor=vec4(.79,.89,1.,a);
    }`,
  })
  return { geometry, material }
}

// Glowing oxide flakes at the exit of the rougher and the first finishing
// stands. Each streak represents a short segment of a ballistic trajectory.
function spray() {
  const next = random(6401)
  return [-6.96, -2.72, -0.72].flatMap((x, bank) =>
    Array.from({ length: bank ? 11 : 20 }, (_, i) => ({
      x: x + next() * 0.11,
      side: i % 2 ? 1 : -1,
      speed: 1.6 + next() * 2.7,
      up: 0.48 + next() * 1.45,
      out: 0.23 + next() * 0.64,
      phase: next(),
      period: 0.52 + next() * 0.76,
    })),
  )
}

export function ShopAir({ animate, studio }: { animate: boolean; studio?: RefObject<number> }) {
  const lights = useMemo(shafts, [])
  const flakes = useMemo(spray, [])
  const positions = useMemo(() => new BufferAttribute(new Float32Array(flakes.length * 6), 3), [flakes])
  const colors = useMemo(() => new BufferAttribute(new Float32Array(flakes.length * 6), 3), [flakes])
  const effects = useRef<Group>(null)
  const clock = useRef(0.5)
  useFrame((_, delta) => {
    const { current, paused } = simStore.getState()
    const level = studio ? ramp(0.24, 0.95, studio.current) : 1
    lights.material.uniforms.level.value = level
    effects.current!.visible = animate && current.lineRunning && level > 0
    if (!effects.current!.visible) return
    if (!paused) clock.current += Math.min(delta, 0.06)
    flakes.forEach((f, i) => {
      const t = (clock.current + f.phase) % f.period
      const strength = level * (1 - ramp(0.09, 0.34, t))
      for (let j = 0; j < 2; j++) {
        const age = Math.max(0, t - (1 - j) * 0.023)
        const v = 2 * i + j
        positions.setXYZ(
          v,
          f.x + f.speed * age,
          PASS_LINE + 0.045 + age * (f.up - 4.905 * age),
          f.side * (0.65 + age * f.out),
        )
        colors.setXYZ(v, strength * (j ? 1 : 0.21), strength * (j ? 0.45 : 0.038), strength * 0.025)
      }
    })
    positions.needsUpdate = colors.needsUpdate = true
  })
  return (
    <>
      <mesh geometry={lights.geometry} material={lights.material} raycast={ignore} renderOrder={2} />
      <group ref={effects}>
        <lineSegments frustumCulled={false} raycast={ignore} renderOrder={4}>
          <bufferGeometry>
            <primitive object={positions} attach="attributes-position" />
            <primitive object={colors} attach="attributes-color" />
          </bufferGeometry>
          <lineBasicMaterial
            vertexColors
            transparent
            depthWrite={false}
            blending={AdditiveBlending}
            fog={false}
            toneMapped={false}
          />
        </lineSegments>
      </group>
    </>
  )
}
