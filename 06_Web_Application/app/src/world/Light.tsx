// One late-afternoon sun for the works and the hall, the sky's soft light, the haze, and the
// eye's slow adjustment from daylight to the inside of the mill.
import { Environment, Lightformer } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { Box3, Color, FogExp2, MathUtils, Matrix4, PMREMGenerator, Vector3, type DirectionalLight, type HemisphereLight, type MeshStandardMaterial, type PerspectiveCamera } from 'three'
import { QUALITY, type Quality } from '../plant/quality.ts'
import { probeScene } from './air.ts'
import { HAZE, SUN, SUN_COLOR } from './shade.ts'
import { SITE } from './site.ts'
import { adaptation, underRoof, world } from './shared.ts'
import { siteMaterials } from './surfaces.ts'

const INDOOR_FOG = new Color('#2f363e')
const [SKY_OUT, SKY_IN] = [new Color('#a6bbd6'), new Color('#c3cbd4')]
const lookAt = new Matrix4()
const corner = new Vector3()

/** Turns a directional light's shadow camera to cover a box of the world, snapped to whole
 * texels so that shadow edges do not crawl while the view moves. */
function cover(light: DirectionalLight, box: Box3, towardsSun: number) {
  const centre = box.getCenter(new Vector3())
  lookAt.lookAt(SUN, new Vector3(), new Vector3(0, 1, 0))
  const back = lookAt.clone().invert()
  const bounds = new Box3()
  for (let i = 0; i < 8; i++) {
    corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(centre).applyMatrix4(back)
    bounds.expandByPoint(corner)
  }
  const w = (bounds.max.x - bounds.min.x) / 2
  const h = (bounds.max.y - bounds.min.y) / 2
  const size = light.shadow.mapSize
  // snap the centre to the texel grid of the map
  const at = centre.clone().applyMatrix4(back)
  const [tx, ty] = [(2 * w) / size.x, (2 * h) / size.y]
  at.x = Math.round(at.x / tx) * tx
  at.y = Math.round(at.y / ty) * ty
  centre.copy(at.applyMatrix4(lookAt))
  const camera = light.shadow.camera
  const reach = 900
  Object.assign(camera, { left: -w, right: w, top: h, bottom: -h, near: Math.max(1, reach - bounds.max.z - towardsSun), far: reach - bounds.min.z + 4 })
  camera.updateProjectionMatrix()
  light.target.position.copy(centre)
  light.position.copy(centre).addScaledVector(SUN, reach)
  light.target.updateMatrixWorld()
  light.updateMatrixWorld()
}

export function Light({ quality }: { quality: Quality }) {
  const sun = useRef<DirectionalLight>(null)
  const still = useRef<DirectionalLight>(null)
  const hemi = useRef<HemisphereLight>(null)
  const gl = useThree((state) => state.gl)
  const scene = useThree((state) => state.scene)
  const fog = useMemo(() => new FogExp2('#465a72', HAZE.outside), [])
  const placed = useRef({ x: 1e9, z: 0, reach: 0 })
  const first = useRef(true)
  const sizes = QUALITY[quality]

  useLayoutEffect(() => {
    scene.fog = fog
    // what the hall's steel mirrors is darker than the open sky, which has its own
    scene.environmentIntensity = 0.66
    // the sky as every outdoor surface mirrors it
    const probe = probeScene()
    const generator = new PMREMGenerator(gl)
    const sky = generator.fromScene(probe.scene, 0, 0.1, 10)
    generator.dispose()
    probe.dispose()
    for (const material of Object.values(siteMaterials())) if ('envMap' in material) (material as MeshStandardMaterial).envMap = sky.texture
    world.skyLight = sky.texture
    return () => sky.dispose()
  }, [gl, scene, fog])

  useLayoutEffect(() => {
    const [a, b] = [sun.current!, still.current!]
    world.sun = a
    world.far = b
    for (const [light, size] of [[a, sizes.shadow], [b, sizes.siteShadow]] as const) {
      light.shadow.map?.dispose()
      light.shadow.map = null
      light.shadow.mapSize.set(size, size)
      light.shadow.autoUpdate = false
    }
    cover(b, new Box3(new Vector3(SITE.x0, 0, SITE.z0), new Vector3(SITE.x1, 90, SITE.z1)), 0)
    placed.current.x = 1e9
    world.stale.near = world.stale.far = true
  }, [sizes.shadow, sizes.siteShadow])

  useFrame(({ camera: any, controls, frameloop, invalidate }, delta) => {
    const camera = any as PerspectiveCamera
    const eye = camera.position
    // ---- adaptation ----
    const goal = world.cut ? 0 : adaptation(eye)
    // stills have no frames to adapt over
    const k = first.current || frameloop === 'demand' ? 1 : 1 - Math.exp(-Math.min(delta, 0.1) * 5)
    first.current = false
    world.inside += (goal - world.inside) * k
    if (Math.abs(goal - world.inside) < 0.002) world.inside = goal
    else invalidate()
    const w = world.inside
    fog.density = Math.exp(MathUtils.lerp(Math.log(HAZE.outside), Math.log(HAZE.inside), w))
    fog.color.copy(INDOOR_FOG)
    // the pupil: out of doors the picture is stopped down a little
    world.exposure = MathUtils.lerp(0.92, 1.24, w)
    gl.toneMappingExposure = world.exposure
    hemi.current!.intensity = MathUtils.lerp(0.7, 0.5, w)
    // out of doors nothing stands between the sun and what it lights
    sun.current!.intensity = MathUtils.lerp(7.2, 2.5, w)
    hemi.current!.color.copy(SKY_OUT).lerp(SKY_IN, w)
    // ---- depth range: a near plane as far out as the view allows keeps distant depths apart ----
    // on foot things come closer than anywhere else
    const near = underRoof(eye) && eye.y < 9 ? 0.22 : underRoof(eye, 6) || eye.y < 12 ? 0.4 : MathUtils.clamp((eye.y - 10) * 0.09, 0.4, 14)
    if (Math.abs(near - camera.near) > 0.05 * camera.near) {
      camera.near = near
      camera.updateProjectionMatrix()
    }
    // ---- the near shadow map follows the view ----
    const target = (controls as unknown as { target?: Vector3 } | null)?.target
    if (!target) return
    const box = new Box3()
    const last = placed.current
    let [x, z, reach] = [0, 0, 0]
    if (world.cut) reach = 320
    else if (underRoof(eye)) {
      reach = 74
      x = target.x
    } else {
      const flat = corner.copy(target).sub(eye).setY(0)
      const distance = flat.length()
      flat.normalize()
      reach = [80, 130, 220, 380, 560].find((r) => eye.y * 1.35 < r) ?? 560
      const ahead = Math.min(distance, reach * 0.86)
      x = eye.x + flat.x * ahead
      z = eye.z + flat.z * ahead
    }
    if (last.reach === reach && Math.hypot(x - last.x, z - last.z) < reach * 0.19) return
    Object.assign(last, { x, z, reach })
    if (world.cut) box.set(new Vector3(-reach, 0, -60), new Vector3(reach, 34, 70))
    else if (underRoof(eye)) box.set(new Vector3(x - reach, 0, -34), new Vector3(x + reach, 34, 50))
    else box.set(new Vector3(x - reach, 0, z - reach), new Vector3(x + reach, 40, z + reach))
    cover(sun.current!, box, underRoof(eye) ? 60 : 240)
    sun.current!.shadow.normalBias = reach > 100 ? reach / 700 : 0.09
    world.stale.near = true
  }, -0.7)

  return (
    <>
      <hemisphereLight ref={hemi} args={['#9ab8de', '#4a4036', 0.95]} />
      <directionalLight ref={sun} intensity={5.4} color={SUN_COLOR} castShadow shadow-bias={-0.0004} shadow-normalBias={0.09} />
      {/* never lights anything itself: it carries the still shadow map of the whole site */}
      <directionalLight ref={still} intensity={0} castShadow shadow-bias={-0.0008} shadow-normalBias={0.9} />
      {/* cool daylight from the back windows, without shadows: it draws the steel's highlights */}
      <directionalLight intensity={0.55} color="#bcd0e8" position={[20, 34, -60]} />
      {/* warm spill of the hot material and local work lights */}
      {[[-190, 5, 2, '#ff7a1c', 420], [-115, 4.5, 4, '#ff8424', 260], [-2, 4, 3, '#ff8424', 240], [48, 4, 3.5, '#ff7a1c', 300], [30, 13, 14, '#ffe2bc', 340], [196, 8, 10, '#ffe2bc', 200]].map(([x, y, z, color, intensity]) => (
        <pointLight key={`${x}`} position={[x as number, y as number, z as number]} color={color as string} intensity={intensity as number} distance={52} decay={2} />
      ))}
      {/* lights the F4 bearing for its inspection; present from the start so nothing recompiles */}
      <pointLight ref={(light) => void (world.bearing = light)} color="#e4efff" intensity={0} distance={22} />
      <Environment resolution={128} frames={1}>
        <color attach="background" args={['#1c2025']} />
        <Lightformer intensity={2.6} color="#e2ebf5" position={[0, 9, 0]} rotation-x={Math.PI / 2} scale={[40, 5, 1]} />
        <Lightformer intensity={2.4} color="#dfe8f2" position={[0, 4, -12]} scale={[40, 5, 1]} />
        <Lightformer intensity={2.4} color="#ffe2bc" position={[1, 4, 12]} scale={[30, 3, 1]} />
        <Lightformer intensity={1.5} color="#ffb06a" position={[0, -3, 4]} rotation-x={-Math.PI / 2} scale={[30, 3, 1]} />
        <Lightformer intensity={1.2} color="#ffd2a0" position={[-12, 3, 3]} rotation-y={Math.PI / 2} scale={[10, 4, 1]} />
      </Environment>
      <color attach="background" args={['#44566b']} />
    </>
  )
}
