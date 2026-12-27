// Thin cyan silhouette around the selected equipment. The selection is redrawn flat white into a
// one-channel mask at CSS resolution, then one full-screen pass paints the pixels just outside it.
// Nothing is drawn without a selection, and materials of the machines are never touched.
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  DoubleSide, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, OrthographicCamera, Plane, PlaneGeometry, RedFormat, Scene,
  ShaderMaterial, Vector2, Vector3, WebGLRenderTarget, type Object3D,
} from 'three'
import { isStand, type EquipmentId } from './assets.ts'
import { useF4Model } from './f4.ts'

// A stand is outlined up to the top of its housing: the service walkway above it is shared.
const HOUSING = [new Plane(new Vector3(0, -1, 0), 11.45)]

/** The objects that make up a piece of equipment, each with the transform that places it. */
function sources(scene: Object3D, id: EquipmentId): { root: Object3D; place: Matrix4 | null }[] {
  const direct = scene.getObjectByName(isStand(id) ? `stand-${id}` : id)
  if (direct) return [{ root: direct, place: null }]
  // Batched neighbour stands keep an off-scene copy that carries each part's pose.
  let found: { root: Object3D; place: Matrix4 } | undefined
  scene.traverse((node) => {
    const copy = (node.userData.copies as Record<string, Object3D> | undefined)?.[id]
    if (copy) found = { root: copy, place: node.matrixWorld }
  })
  return found ? [found] : []
}

export function Outline({ target }: { target: EquipmentId }) {
  const gl = useThree((state) => state.gl)
  const scene = useThree((state) => state.scene)
  const size = useThree((state) => state.size)
  const invalidate = useThree((state) => state.invalidate)
  const model = useF4Model()
  const pass = useMemo(() => {
    const mask = new WebGLRenderTarget(1, 1, { format: RedFormat, depthBuffer: false, samples: 4 })
    const white = new MeshBasicMaterial({ color: '#ffffff', side: DoubleSide, fog: false, toneMapped: false })
    const edge = new ShaderMaterial({
      depthTest: false, depthWrite: false, transparent: true, toneMapped: false,
      uniforms: { mask: { value: mask.texture }, step: { value: new Vector2() } },
      vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `
        uniform sampler2D mask;
        uniform vec2 step;
        varying vec2 at;
        void main() {
          float inside = texture2D(mask, at).r;
          float near = 0.;
          for (int i = 0; i < 8; i++) {
            float a = float(i) * .785398;
            near = max(near, texture2D(mask, at + vec2(cos(a), sin(a)) * step).r);
          }
          float line = clamp(near - inside, 0., 1.);
          if (line < .02) discard;
          gl_FragColor = vec4(0., .875, .96, line * .92);
        }`,
    })
    const screen = new Scene()
    const quad = new Mesh(new PlaneGeometry(2, 2), edge)
    quad.frustumCulled = false
    screen.add(quad)
    return { mask, white, edge, screen, quad, camera: new OrthographicCamera(-1, 1, 1, -1, -1, 1) }
  }, [])
  useEffect(
    () => () => {
      pass.mask.dispose()
      pass.white.dispose()
      pass.edge.dispose()
      pass.quad.geometry.dispose()
    },
    [pass],
  )

  // Proxies share the machine's geometry; only the flat material is their own.
  const proxies = useRef<Scene | null>(null)
  const stale = useRef(true)
  useEffect(() => {
    stale.current = true
    invalidate()
  }, [target, model, invalidate])
  useEffect(() => () => void proxies.current?.traverse((node) => node instanceof InstancedMesh && node.dispose()), [])

  const collect = () => {
    gl.localClippingEnabled = true
    pass.white.clippingPlanes = isStand(target) ? HOUSING : null
    pass.white.needsUpdate = true
    proxies.current?.traverse((node) => node instanceof InstancedMesh && node.dispose())
    const next = new Scene()
    scene.updateMatrixWorld()
    for (const { root, place } of sources(scene, target)) {
      root.updateMatrixWorld()
      root.traverse((node) => {
        if (!(node instanceof Mesh) || !node.visible || node.parent?.userData.noOutline || (node.material as MeshBasicMaterial).visible === false) return
        let proxy: Mesh
        if (node instanceof InstancedMesh) {
          const many = new InstancedMesh(node.geometry, pass.white, node.count)
          many.instanceMatrix.copy(node.instanceMatrix)
          many.instanceMatrix.needsUpdate = true
          proxy = many
        } else proxy = new Mesh(node.geometry, pass.white)
        proxy.matrixAutoUpdate = false
        proxy.matrixWorldAutoUpdate = false
        proxy.matrixWorld.copy(node.matrixWorld)
        if (place) proxy.matrixWorld.premultiply(place)
        proxy.frustumCulled = false
        next.add(proxy)
      })
    }
    proxies.current = next
    // wait for the next frame if the machine is not in the scene yet
    stale.current = next.children.length === 0
  }

  // After the scene (priority 1), before the presentation grade (priority 2).
  useFrame(({ gl, camera }) => {
    if (stale.current) collect()
    const flat = proxies.current
    if (!flat?.children.length) return
    const { mask, edge, screen } = pass
    if (mask.width !== size.width || mask.height !== size.height) mask.setSize(size.width, size.height)
    edge.uniforms.step.value.set(2 / size.width, 2 / size.height)
    const autoClear = gl.autoClear
    const autoReset = gl.info.autoReset
    // count these two draws with the frame instead of replacing its figures
    gl.info.autoReset = false
    try {
      gl.autoClear = true
      gl.setRenderTarget(mask)
      gl.render(flat, camera)
      gl.setRenderTarget(null)
      gl.autoClear = false
      gl.render(screen, pass.camera)
    } finally {
      gl.setRenderTarget(null)
      gl.autoClear = autoClear
      gl.info.autoReset = autoReset
    }
  }, 1.5)

  useEffect(() => invalidate(), [gl, size, invalidate])
  return null
}
