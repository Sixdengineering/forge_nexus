// Shader programs are made in the background: new parts stay out of the picture until the
// graphics driver has them ready, so that nothing freezes when they first appear.
import { useThree } from '@react-three/fiber'
import { useEffect, useState } from 'react'
import { HalfFloatType, WebGLRenderTarget, type Camera, type Material, type Scene, type WebGLRenderer } from 'three'

/** Compiles what is in the scene for the kind of buffer it will be drawn into. */
export async function compile(gl: WebGLRenderer, scene: Scene, camera: Camera, offscreen: boolean, stopped = () => false) {
  const target = offscreen ? new WebGLRenderTarget(4, 4, { type: HalfFloatType }) : null
  const before = gl.getRenderTarget()
  gl.setRenderTarget(target)
  const waiting = gl.compile(scene, camera) as Set<Material>
  gl.setRenderTarget(before)
  const properties = gl.properties as { get: (m: Material) => { currentProgram?: { isReady: () => boolean } } }
  // a material thrown away meanwhile has no program and needs no waiting for
  for (const end = performance.now() + 12000; waiting.size && performance.now() < end && !stopped() && !gl.getContext().isContextLost(); ) {
    for (const material of waiting) if (properties.get(material).currentProgram?.isReady() ?? true) waiting.delete(material)
    await new Promise((resolve) => setTimeout(resolve, 12))
  }
  target?.dispose()
}

/** True once everything in the scene when `wanted` became true can be drawn without a wait. */
export function useCompiled(wanted: boolean, offscreen: boolean) {
  const [ready, setReady] = useState(false)
  const get = useThree((state) => state.get)
  useEffect(() => {
    if (!wanted || ready) return
    let gone = false
    const { gl, scene, camera, invalidate } = get()
    const finish = () => {
      if (gone) return
      setReady(true)
      invalidate()
    }
    // a tick later: an effect undone at once would throw away programs just begun
    const timer = setTimeout(() => compile(gl, scene, camera, offscreen, () => gone).then(finish, finish))
    return () => {
      gone = true
      clearTimeout(timer)
    }
  }, [wanted]) // eslint-disable-line react-hooks/exhaustive-deps
  return ready
}
