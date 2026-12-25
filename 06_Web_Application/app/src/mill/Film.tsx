import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { FramebufferTexture, LinearFilter, Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2 } from 'three'

// Inspection draws the scene at priority 1. Grade that image in display space
// only in presentation mode. No second geometry pass or external LUT.
export function Film() {
  const pass = useMemo(() => {
    const scene = new Scene()
    const camera = new OrthographicCamera(-1, 1, 1, -1, -1, 1)
    const size = new Vector2()
    const material = new ShaderMaterial({
      depthTest: false, depthWrite: false, toneMapped: false,
      uniforms: { frame: { value: null as FramebufferTexture | null }, pixel: { value: new Vector2() } },
      vertexShader: `
        varying vec2 v;
        void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }`,
      fragmentShader: `
        varying vec2 v;
        uniform sampler2D frame;
        uniform vec2 pixel;
        void main(){
          vec3 c = texture2D(frame,v).rgb;
          float l = dot(c,vec3(.2126,.7152,.0722));
          vec3 bloom = vec3(0.);
          for(int i=0;i<16;i++){
            float a=float(i)*2.4;
            vec2 offset=vec2(cos(a),sin(a))*pixel*(1.+float(i)*.96);
            vec3 s=texture2D(frame,v+offset).rgb;
            bloom+=s*smoothstep(.78,1.,s.r);
          }
          c=mix(vec3(l),c,.64+.32*smoothstep(.7,1.,c.r));
          c=(c-.29)*1.13+.274+vec3(.005,.017,.024);
          c+=bloom*.024;
          c*=1.-.36*dot(v-.5,v-.5);
          float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
          gl_FragColor=vec4(max(c,vec3(.015,.023,.032))+(grain-.5)*.018,1.);
        }`,
    })
    const quad = new Mesh(new PlaneGeometry(2, 2), material)
    scene.add(quad)
    return { scene, camera, size, material, quad }
  }, [])
  useEffect(() => () => {
    pass.material.uniforms.frame.value?.dispose()
    pass.material.uniforms.frame.value = null
    pass.material.dispose()
    pass.quad.geometry.dispose()
  }, [pass])
  useFrame(({ gl }) => {
    const { scene, camera, size, material } = pass
    gl.getDrawingBufferSize(size)
    const { frame, pixel } = material.uniforms
    if (frame.value && (frame.value.image.width !== size.x || frame.value.image.height !== size.y)) {
      frame.value.dispose()
      frame.value = null
    }
    if (!size.x || !size.y || size.x * size.y > 9000000) return
    if (!frame.value) {
      frame.value = new FramebufferTexture(size.x, size.y)
      frame.value.minFilter = frame.value.magFilter = LinearFilter
    }
    pixel.value.set(1 / size.x, 1 / size.y).multiplyScalar(gl.getPixelRatio())
    gl.copyFramebufferToTexture(frame.value)
    gl.render(scene, camera)
  }, 2)
  return null
}
