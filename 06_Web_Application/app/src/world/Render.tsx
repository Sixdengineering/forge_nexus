// Draws a frame: shadow maps that are out of date, then only what can be seen from here, then
// the picture finish. Also prepares the interior behind the closed doors, a little per frame, so
// that nothing stalls when they open.
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { Frustum, Matrix4, Mesh, PerspectiveCamera, Sphere, Vector3, WebGLRenderTarget, type WebGLRenderer } from 'three'
import { createFocusPass } from '../mill/focusPass.ts'
import { createPost } from '../plant/post.ts'
import { QUALITY, type Quality } from '../plant/quality.ts'
import { simStore } from '../sim/store.ts'
import { underRoof, world } from './shared.ts'

const PER_FRAME = 36

export function Render({ quality, animate, warm, onWarm }: { quality: Quality; animate: boolean; warm: boolean; onWarm: () => void }) {
  const post = useMemo(createPost, [])
  const pass = useMemo(createFocusPass, [])
  useEffect(() => () => (post.dispose(), pass.dispose()), [post, pass])
  const gl = useThree((state) => state.gl)
  useEffect(() => {
    if (!QUALITY[quality].post) return
    // a tick later: an effect undone at once would throw away programs just begun
    const timer = setTimeout(() => post.compile(gl))
    return () => clearTimeout(timer)
  }, [post, gl, quality])
  const time = useRef(0)
  const since = useRef(0)
  const point = useMemo(() => new Vector3(), [])
  const scene = useThree((state) => state.scene)
  const invalidate = useThree((state) => state.invalidate)
  // a camera that sees nothing: used to bring shadow maps up to date
  const blind = useMemo(() => {
    const camera = new PerspectiveCamera(1, 1, 0.01, 0.02)
    camera.position.set(0, -4000, 0)
    camera.lookAt(0, -5000, 0)
    camera.updateMatrixWorld()
    return { camera, target: new WebGLRenderTarget(4, 4) }
  }, [])
  useEffect(() => () => blind.target.dispose(), [blind])
  const queue = useRef<{ parts: Mesh[]; at: number; small: WebGLRenderTarget | null } | null>(null)

  useEffect(() => {
    if (!warm) return
    queue.current = { parts: world.sight.interior(), at: 0, small: QUALITY[quality].post ? post.probe() : null }
    return () => {
      queue.current?.small?.dispose()
      queue.current = null
    }
    // the preset at the moment the interior arrives is the one to prepare for
  }, [warm]) // eslint-disable-line react-hooks/exhaustive-deps

  /** Sends the next few interior meshes through the card, out of sight. */
  const prepare = (gl: WebGLRenderer, eye: PerspectiveCamera) => {
    const q = queue.current!
    const batch = q.parts.slice(q.at, q.at + PER_FRAME)
    q.at += PER_FRAME
    world.sight.all(false, false)
    // people, cranes and steam go through with the first few
    if (q.at === PER_FRAME) world.sight.groups()
    for (const mesh of batch) {
      mesh.visible = true
      mesh.frustumCulled = false
    }
    gl.setRenderTarget(q.small ?? blind.target)
    gl.render(scene, eye)
    gl.setRenderTarget(null)
    for (const mesh of batch) mesh.frustumCulled = true
    if (q.at < q.parts.length) return
    q.small?.dispose()
    queue.current = null
    onWarm()
  }

  useFrame(({ gl, scene, camera: any }, delta) => {
    const camera = any as PerspectiveCamera
    const look = QUALITY[quality]
    const inside = underRoof(camera.position)
    camera.updateMatrixWorld()
    // one frame's figures cover every pass drawn for it
    gl.info.autoReset = false
    gl.info.reset()
    const running = animate && !simStore.getState().paused
    if (running) time.current += Math.min(delta, 0.05)
    if (queue.current) {
      prepare(gl, camera)
      invalidate()
    }

    // ---- shadows ----
    since.current += delta
    if (world.moving && running && look.moving > 0 && inside && since.current > 1 / look.moving) world.stale.near = true
    if (world.stale.near || world.stale.far) {
      for (const which of ['far', 'near'] as const) {
        const light = which === 'far' ? world.far : world.sun
        if (!world.stale[which] || !light) continue
        world.stale[which] = false
        light.shadow.needsUpdate = true
        world.sight.all(which === 'near' && inside, which === 'far' || !inside || world.cut, look.moving > 0 && which === 'near')
        gl.setRenderTarget(blind.target)
        gl.render(scene, blind.camera)
      }
      gl.setRenderTarget(null)
      since.current = 0
    }

    world.sight.apply(camera, camera.position, inside, world.doors, world.cut, look.reach)
    const focus = world.focus
    if (look.post) {
      if (focus.point) point.copy(focus.point).project(camera)
      post.render(gl, scene, camera, time.current, look.shimmer && animate && inside, [(point.x + 1) / 2, (point.y + 1) / 2, focus.strength, focus.radius], world.exposure, { sun: world.sun, inside: look.air === 'none' ? 0 : world.inside, vapour: world.vapour, fine: look.air === 'fine' })
      pass.release()
      return
    }
    post.release()
    gl.setRenderTarget(null)
    gl.render(scene, camera)
    if (focus.level === 0) return pass.release()
    const mask = camera.layers.mask
    const autoClear = gl.autoClear
    const background = scene.background
    try {
      gl.autoClear = false
      pass.render(gl, focus.level * 0.7, gl.domElement.clientWidth >= 720 && window.innerWidth > 900)
      camera.layers.set(1)
      scene.background = null
      gl.render(scene, camera)
    } finally {
      scene.background = background
      camera.layers.mask = mask
      gl.autoClear = autoClear
    }
  }, 1)
  return null
}

/** Read-only figures for local QA, and a free camera for making stills. */
export function Probe({ renders }: { renders: RefObject<number> }) {
  const gl = useThree((state) => state.gl)
  const camera = useThree((state) => state.camera) as PerspectiveCamera
  const invalidate = useThree((state) => state.invalidate)
  const get = useThree((state) => state.get)
  const scene = useThree((state) => state.scene)
  useEffect(() => {
    const target = window as unknown as { __mill?: unknown }
    target.__mill = {
      info: () => ({ frame: gl.info.render.frame, calls: gl.info.render.calls, triangles: gl.info.render.triangles, geometries: gl.info.memory.geometries, textures: gl.info.memory.textures, programs: gl.info.programs?.length }),
      camera: () => camera.position.toArray(),
      fov: () => camera.fov,
      // where a world point lands on the page, for the continuity checks
      project: (p: [number, number, number]) => {
        const at = new Vector3(...p).project(camera)
        const box = gl.domElement.getBoundingClientRect()
        return [box.left + ((at.x + 1) / 2) * box.width, box.top + ((1 - at.y) / 2) * box.height]
      },
      sceneRenders: () => renders.current,
      /** doors, adaptation and how many parts of each side are drawn */
      world: () => ({ inside: +world.inside.toFixed(3), doors: +world.doors.toFixed(3), time: +world.time.toFixed(2), air: +world.air.toFixed(2), inner: world.sight.count.inner, outer: world.sight.count.outer }),
      // local tooling only
      ...(import.meta.env.DEV && {
        scene,
        /** whether a sphere is within the view */
        sees: (at: [number, number, number], radius: number) => new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)).intersectsSphere(new Sphere(new Vector3(...at), radius)),
        scale: async () => {
          const [{ scaleReference }, { PLACES }] = await Promise.all([import('../plant/scaleReference.ts'), import('../plant/layout.ts')])
          const shown = scene.getObjectByName('scale-reference')
          if (shown) scene.remove(shown)
          else scene.add(scaleReference())
          invalidate()
          const f4 = PLACES['HSM-FM-F4']
          return { cameraHeight: +camera.position.y.toFixed(2), floorDistanceToF4: +Math.hypot(camera.position.x - f4.x, camera.position.z - f4.z).toFixed(1) }
        },
        look: (position: [number, number, number], at: [number, number, number], fov: number) => {
          const orbit = get().controls as unknown as { target: Vector3; minDistance: number; maxDistance: number; maxPolarAngle: number; minPolarAngle: number; update: () => void }
          Object.assign(orbit, { minDistance: 0, maxDistance: Infinity, maxPolarAngle: Math.PI, minPolarAngle: 0 })
          camera.fov = fov
          camera.updateProjectionMatrix()
          camera.position.set(...position)
          orbit.target.set(...at)
          orbit.update()
          invalidate()
        },
      }),
    }
    return () => {
      delete target.__mill
    }
  }, [gl, camera, scene, renders, get, invalidate])
  return null
}
