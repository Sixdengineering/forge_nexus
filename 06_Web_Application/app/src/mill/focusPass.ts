import {
  FramebufferTexture, LinearFilter, Mesh, MeshBasicMaterial, OrthographicCamera,
  PlaneGeometry, Scene, ShaderMaterial, Vector2, type WebGLRenderer,
} from 'three'

/** Soften the existing colour buffer, leaving depth intact for the sharp F4 pass.
 * Never allocate the copy on small screens or above 8 MiB of RGBA8. */
export function createFocusPass() {
  const scene = new Scene()
  const camera = new OrthographicCamera(-1, 1, 1, -1, -1, 1)
  const size = new Vector2()
  const settings = { depthTest: false, depthWrite: false, toneMapped: false, fog: false }
  const dim = new MeshBasicMaterial({ ...settings, color: '#04070c', transparent: true })
  const soft = new ShaderMaterial({
    ...settings,
    uniforms: { frame: { value: null }, stepUV: { value: new Vector2() }, strength: { value: 0 } },
    vertexShader: `
      varying vec2 coord;
      void main() { coord = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
    // The framebuffer already holds display colours. Preserve the bright strip
    // and lamps while reducing contrast in the adjacent machinery.
    fragmentShader: `
      uniform sampler2D frame;
      uniform vec2 stepUV;
      uniform float strength;
      varying vec2 coord;
      void main() {
        vec3 base = texture2D(frame, coord).rgb;
        vec3 sum = vec3(0.);
        for (int x = -1; x <= 1; ++x)
          for (int y = -1; y <= 1; ++y)
            sum += texture2D(frame, coord + vec2(float(x), float(y)) * stepUV).rgb;
        vec3 c = sum / 9.;
        float heat = smoothstep(.68, 1., c.r);
        vec3 lit = c * mix(vec3(.31,.36,.45), vec3(1.,.78,.62), heat);
        gl_FragColor = vec4(mix(base, lit, strength), 1.);
      }`,
  })
  const quad = new Mesh<PlaneGeometry, MeshBasicMaterial | ShaderMaterial>(new PlaneGeometry(2, 2), dim)
  scene.add(quad)
  let copy: FramebufferTexture | null = null
  function release() {
    copy?.dispose()
    copy = null
    soft.uniforms.frame.value = null
  }
  return {
    release,
    render(gl: WebGLRenderer, strength: number, desktop: boolean) {
      gl.getDrawingBufferSize(size)
      if (copy && (copy.image.width !== size.x || copy.image.height !== size.y || !desktop)) release()
      if (desktop && size.x * size.y <= 2048 * 1024 && size.x > 0 && size.y > 0) {
        if (!copy) {
          copy = new FramebufferTexture(size.x, size.y)
          copy.minFilter = copy.magFilter = LinearFilter
          soft.uniforms.frame.value = copy
        }
        gl.copyFramebufferToTexture(copy)
        const radius = 1.55 * gl.getPixelRatio() * strength
        soft.uniforms.stepUV.value.set(radius / size.x, radius / size.y)
        soft.uniforms.strength.value = strength
        quad.material = soft
      } else {
        dim.opacity = 0.51 * strength
        quad.material = dim
      }
      gl.render(scene, camera)
    },
    dispose() {
      release()
      quad.geometry.dispose()
      soft.dispose()
      dim.dispose()
    },
  }
}
