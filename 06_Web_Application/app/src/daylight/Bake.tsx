import { siteShade } from './siteShade'
import { simStore } from '../sim/store'
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { useFrame, useThree, useLoader } from '@react-three/fiber'
import {
  BufferAttribute,
  FileLoader,
  Group,
  LinearFilter,
  Mesh,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  TextureLoader,
  Texture,
  Sprite,
  Points,
  Line,
  Vector2,
  WebGLRenderer,
} from 'three'
import { MILL_SCALE } from '../mill/hall'
import { LINE_LIFT } from '../campus/timeline'
import { useF4Model } from '../mill/f4'
import cladding from './atlas-0.webp'
import glazing from './atlas-1.webp'
import floor from './atlas-2.webp'
import plate from './atlas-3.webp'
import contacts from './contact.bin?url'
import yardVolume from './yard-volume.webp'
import millVolume from './mill-volume.webp'
import bay from './bay.webp'
import yard from './yard.webp'
import sun from './sun.webp'

const loader = new TextureLoader()
const maps = { cladding, glazing, floor, plate }
export function atlas(key: keyof typeof maps) {
  const texture = loader.load(maps[key])
  texture.colorSpace = SRGBColorSpace
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.anisotropy = 8
  return texture
}
const spans: Record<string, [number, number]> = {
  'FUR-01_0': [0, 324],
  'FUR-01_1': [324, 8136],
  'FUR-01_2': [8460, 1872],
  'FUR-01_3': [10332, 2088],
  'FUR-01_4': [12420, 4140],
  'FUR-01_5': [16560, 576],
  'FUR-01_6': [17136, 324],
  'FUR-01_7': [17460, 4524],
  'FUR-01_8': [21984, 5616],
  'FUR-01_9': [27600, 6],
  'DSC-01_0': [27606, 4596],
  'DSC-01_1': [32202, 3036],
  'DSC-01_2': [35238, 324],
  'DSC-01_3': [35562, 7080],
  'DSC-01_4': [42642, 1944],
  'DSC-01_5': [44586, 4536],
  'DSC-01_6': [49122, 1728],
  'DSC-01_7': [50850, 1152],
  'DSC-01_8': [52002, 3600],
  'DSC-01_9': [55602, 1296],
  'DSC-01_10': [56898, 6],
  'DSC-01_11': [56904, 1104],
  'R1-Housing_0': [58008, 15240],
  'R1-Housing_1': [73248, 4788],
  'R1-Housing_2': [78036, 3240],
  'R1-Housing_3': [81276, 3888],
  'R1-Housing_4': [85164, 6984],
  'R1-Housing_5': [92148, 17088],
  'R1-Housing_6': [109236, 1728],
  'R1-Housing_7': [110964, 6],
  'R1-Housing_8': [110970, 1800],
  'R1-Housing_9': [112770, 1512],
  'COL-01_0': [114282, 16956],
  'COL-01_1': [131238, 5652],
  'COL-01_2': [136890, 3096],
  'COL-01_3': [139986, 3888],
  'COL-01_4': [143874, 9936],
  'COL-01_5': [153810, 5616],
  'COL-01_6': [159426, 2376],
  'COL-01_7': [161802, 1728],
  'COL-01_8': [163530, 6],
  'COL-01_9': [163536, 6],
  'COL-01_10': [163542, 6],
  'COL-01_11': [163548, 6],
  'COL-01_12': [163554, 6],
  'COL-01_13': [163560, 6],
  'DC-01_0': [163566, 324],
  'DC-01_1': [163890, 5088],
  'DC-01_2': [168978, 3744],
  'DC-01_3': [172722, 2448],
  'DC-01_4': [175170, 3600],
  'DC-01_5': [178770, 1668],
  'DC-01_6': [180438, 144],
  'DC-01_7': [180582, 684],
  'DC-01_8': [181266, 6],
  'Mill service bays_0': [181272, 6],
  'Mill service bays_1': [181278, 31020],
  'Mill service bays_2': [212298, 72900],
  'Mill service bays_3': [285198, 6672],
  'Mill service bays_4': [291870, 78216],
  'Mill service bays_5': [370086, 7608],
  'Mill service bays_8': [377694, 20892],
  'Mill service bays_9': [398586, 5544],
  'Mill service bays_11': [404130, 1296],
}
const volumes = [millVolume, yardVolume].map((url) => {
  const tex = loader.load(url)
  tex.flipY = false
  tex.minFilter = tex.magFilter = LinearFilter
  tex.generateMipmaps = false
  return tex
})
const patina = atlas('plate')
// Glow the hot strip casts on the machinery. It dims with the strip on a line hold.
const stripHeat = { value: 1 }
const applied = new WeakSet<MeshStandardMaterial>()
const coordinates = new WeakMap<WebGLRenderer, Vector2>()

function light(material: MeshStandardMaterial, site: boolean) {
  if (applied.has(material)) return
  applied.add(material)
  const before = material.onBeforeCompile,
    key = material.customProgramCacheKey()
  material.customProgramCacheKey = () => key + (site ? 'districtGI' : 'shopGI')
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer)
    shader.uniforms.factoryBake = { value: volumes[Number(site)] }
    shader.uniforms.patina = { value: patina }
    shader.uniforms.stripHeat = stripHeat
    shader.uniforms.fromWorld = { value: site ? new Vector2(0, 1) : (coordinates.get(renderer) ?? new Vector2(0, 1)) }
    shader.vertexShader =
      `attribute float forgeCavity; varying float cavity; uniform vec2 fromWorld; varying vec3 plantP;
` +
      shader.vertexShader.replace(
        `#include <project_vertex>`,
        `
      #include <project_vertex>
      cavity=forgeCavity;
      vec4 pp=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        pp=instanceMatrix*pp;
      #endif
      plantP=((modelMatrix*pp).xyz-vec3(0.,fromWorld.x,0.))*fromWorld.y;
    `,
      )
    shader.fragmentShader =
      `
      varying vec3 plantP;
      varying float cavity;
      uniform sampler2D factoryBake;
      uniform sampler2D patina;
      uniform float stripHeat;
      vec3 probeSlice(vec2 st,float slice){
        vec2 tile=vec2(mod(slice,8.),floor(slice/8.));
        vec2 dims=vec2(192.,${site ? `128.` : `80.`});
        vec2 inset=(st*(dims-1.)+.5)/dims;
        return texture2D(factoryBake,(tile+inset)/vec2(8.,${site ? `3.` : `4.`})).rgb;
      }
    ` +
      shader.fragmentShader.replace(
        `#include <opaque_fragment>`,
        `
      vec3 point=plantP;
      // Invert the wider probe spacing beyond the main building and rail yard.
      ${
        site
          ? `
        point.x-=sign(point.x)*max(0.,abs(point.x)-84.)*(1.-1./3.5);
        point.z+=max(0.,-point.z-60.)*(1.-1./3.1)-max(0.,point.z-51.)*(1.-1./2.5);
        vec3 coords=(point+vec3(144.,0.,121.))/vec3(288.,40.,192.);
      `
          : `
        point.x-=sign(point.x)*max(0.,abs(point.x)-46.)*(1.-1./3.6);
        point.z-=max(0.,point.z-24.)*(1.-1./16.);
        vec3 coords=(point+vec3(60.,0.,20.))/vec3(120.,20.,50.);
      `
      }
      vec3 uvw=clamp(coords,0.,1.);
      float layer=uvw.y*${site ? `23.` : `31.`};
      vec3 bakedLight=mix(probeSlice(uvw.xz,floor(layer)),probeSlice(uvw.xz,ceil(layer)),fract(layer));
      vec3 spill=max(abs(coords-.5)-.5,0.);
      float fade=1.-smoothstep(.0,.08,max(spill.x,max(spill.y,spill.z)));
      float ambient=.43+.61*bakedLight.r;
      ${site ? `bakedLight.b*=.06; ambient+=.13;` : ``}
      vec3 reflected=vec3(.36,.62,1.)*bakedLight.g+vec3(1.32,.53,.16)*bakedLight.b;
      vec2 sheetUV=(plantP.xz+vec2(.32,.81)*plantP.y)*${site ? `.105` : `.32`};
      float grit=texture2D(patina,sheetUV).g;
      float wear=mix(1.,clamp(.83+grit*1.48,.78,1.23),.78);
      vec3 body=max(vec3(0.),outgoingLight-totalEmissiveRadiance);
      vec3 shaded=body*(vec3(ambient)+reflected*.88)*wear+diffuseColor.rgb*reflected*.26;
      shaded*=1.-.64*cavity;
      ${site ? `
      // Broad patches of light passing through the high cloud layer.
      float cover=texture2D(patina,plantP.xz*.0031).r;
      float sunlit=smoothstep(.022,.076,cover);
      float runoff=texture2D(patina,vec2((plantP.x+plantP.z)*.16,plantP.y*.022)).r;
      float baseDirt=exp(-max(plantP.y,0.)*.92);
      shaded*=mix(.74,1.11,sunlit)*mix(.86,1.06,smoothstep(.023,.081,runoff));
      shaded*=mix(vec3(1.),vec3(.68,.61,.54),baseDirt*.69);
      ` : `
      // Overhead light through regularly spaced skylight panels.
      float panel=abs(mod(plantP.x+.33*plantP.y-.16*plantP.z+6.,12.)-6.);
      float lit=1.-smoothstep(.82,2.12,panel);
      float aisle=1.-smoothstep(8.,15.,abs(plantP.z));
      float streak=texture2D(patina,plantP.xz*vec2(.11,.27)+plantP.y*.018).r;
      shaded*=mix(.92,1.12,smoothstep(.024,.087,streak));
      shaded*=vec3(.89,.92,.97)+vec3(.66,.72,.76)*lit*aisle;
      shaded+=vec3(1.,.19,.018)*exp(-abs(plantP.z)*1.27-abs(plantP.y-1.25)*1.7)
        *smoothstep(-21.,-14.,plantP.x)*(1.-smoothstep(6.,18.,plantP.x))*.19*stripHeat;
      `}

      // Subtle height-dependent airlight keeps the far trusses and
      // illuminated clerestories separated from close machinery.
      float distanceToCamera=length(vViewPosition);
      float dust=smoothstep(8.,68.,distanceToCamera)*(.27+.73*smoothstep(1.,12.,plantP.y));
      shaded+=dust*(vec3(.012,.021,.032)+.042*reflected);
      outgoingLight=mix(outgoingLight,shaded+totalEmissiveRadiance,fade);
      #include <opaque_fragment>
    `,
      )
  }
  material.needsUpdate = true
}

export function Bake({
  children,
  site = false,
  landing = false,
}: {
  children: ReactNode
  site?: boolean
  landing?: boolean
}) {
  const root = useRef<Group>(null)
  const gl = useThree((s) => s.gl)
  const model = useF4Model()
  const data = useLoader(FileLoader, contacts, (l) => l.setResponseType('arraybuffer'))
  useFrame(() => {
    if (!site) stripHeat.value = simStore.getState().current.lineRunning ? 1 : 0.24
  })
  useLayoutEffect(() => {
    if (!site) coordinates.set(gl, landing ? new Vector2(LINE_LIFT, 1 / MILL_SCALE) : new Vector2(0, 1))
    root.current!.traverse((mesh) => {
      if (!(mesh instanceof Mesh)) return
      const parent = mesh.parent,
        geo = mesh.geometry
      if (!site && parent && data instanceof ArrayBuffer && !geo.hasAttribute('forgeCavity')) {
        const span = spans[parent.name.split(' •')[0] + '_' + parent.children.indexOf(mesh)]
        if (span && span[1] === geo.attributes.position.count && span[0] + span[1] <= data.byteLength) {
          const occlusion = new Uint8Array(data, ...span).map((v) => 255 - v)
          geo.setAttribute('forgeCavity', new BufferAttribute(occlusion, 1, true))
        }
      }
      for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material])
        if (m instanceof MeshStandardMaterial) light(m, site)
    })
  }, [gl, landing, site, model, data])
  return <group ref={root}>{children}</group>
}

const mask = loader.load(sun)
let footprint: Texture | undefined
const ground = { yard: loader.load(yard), bay: loader.load(bay) }
export function floorBake(material: MeshStandardMaterial, site: boolean) {
  const map = site ? ground.yard : ground.bay
  if (site) footprint ??= siteShade()
  map.colorSpace = SRGBColorSpace
  material.onBeforeCompile = (shader) => {
    shader.uniforms.baked = { value: map }
    shader.uniforms.sunMask = { value: mask }
    if (site) shader.uniforms.footprint = { value: footprint }
    shader.vertexShader =
      `varying vec2 floorUV;
` +
      shader.vertexShader.replace(
        `#include <begin_vertex>`,
        `#include <begin_vertex>
    vec4 basePoint=vec4(position,1.);
    #ifdef USE_INSTANCING
      basePoint=instanceMatrix*basePoint;
    #endif
    vec2 xz=${site ? `(modelMatrix*basePoint).xz` : `position.xz*vec2(106.26,30.42)+vec2(0.,-1.8)`};
    floorUV=vec2(.5)+vec2(xz.x,${site ? `10.` : `5.`}-xz.y)/${site ? `vec2(144.,72.)` : `vec2(96.,48.)`};`,
      )
    shader.fragmentShader =
      `varying vec2 floorUV; uniform sampler2D baked; uniform sampler2D sunMask; uniform sampler2D footprint;
` +
      shader.fragmentShader.replace(
        `#include <opaque_fragment>`,
        `
    vec2 margin=min(floorUV,1.-floorUV);
    float weight=smoothstep(0.,.085,min(margin.x,margin.y));
    vec3 lightMapSample=texture2D(baked,floorUV).rgb;
    ${site ? `lightMapSample=vec3(.29,.30,.31)*smoothstep(0.,.04,lightMapSample.g);` : ``}
    outgoingLight=mix(outgoingLight,outgoingLight*(.23+lightMapSample*2.5)+lightMapSample*${site ? `.16` : `.048`},weight);
    ${
      site
        ? `
    vec2 groundXZ=vec2((floorUV.x-.5)*144.,10.-(floorUV.y-.5)*72.);
    vec2 maskUV=(groundXZ+vec2(192.,220.))/vec2(384.,320.);
    vec2 edge=min(maskUV,1.-maskUV);
    float shade=mix(1.,texture2D(sunMask,maskUV).r,smoothstep(0.,.04,min(edge.x,edge.y)));
    outgoingLight*=mix(vec3(.53,.64,.73),vec3(1.04,.98,.89),shade)*.82;
    vec2 estateUV=(groundXZ+vec2(256.,256.))/vec2(512.,384.);
    float contact=texture2D(footprint,estateUV).r;
    outgoingLight*=mix(vec3(.14,.20,.28),vec3(1.),contact);
    float bed=min(abs(groundXZ.y-37.),min(abs(groundXZ.y-41.),min(abs(groundXZ.y-61.),abs(groundXZ.y-65.))));
    outgoingLight*=.53+.47*smoothstep(1.04,1.56,bed);
    float lane=abs(groundXZ.y-20.);
    float tyres=exp(-24.*pow(abs(abs(lane-1.42)-.65),2.));
    outgoingLight*=1.-.26*tyres;
    float ballast=1.-smoothstep(1.6,2.15,abs(mod(groundXZ.y-25.25,4.5)-2.25));
    if(groundXZ.y>25.25 && groundXZ.y<34.25)outgoingLight*=1.-ballast*.47;
    `
        : ``
    }
    #include <opaque_fragment>`,
      )
  }
  material.customProgramCacheKey = () => (site ? 'yardBake' : 'millBake')
  return material
}

// Geometry caches survive route changes. Three attaches disposal listeners to
// these objects per renderer, including the single shared Sprite quad.
// Collect once after mount and again when the asynchronous stand bank arrives.
// Retain CPU-side data, releasing only renderer allocations on canvas teardown.
export function CanvasResources() {
  const scene = useThree((s) => s.scene)
  const gl = useThree((s) => s.gl)
  const model = useF4Model()
  const resources = useRef(new Set<{ dispose(): void }>())
  useLayoutEffect(() => {
    const owned = resources.current
    return () => {
      for (const item of owned) item.dispose()
      owned.clear()
      coordinates.delete(gl)
    }
  }, [gl])
  useLayoutEffect(() => {
    const owned = resources.current
    if (footprint) owned.add(footprint)
    for (const texture of [...volumes, patina, mask, ground.yard, ground.bay]) owned.add(texture)
    scene.traverse((node) => {
      if (!(node instanceof Mesh || node instanceof Sprite || node instanceof Points || node instanceof Line)) return
      owned.add(node.geometry)
      for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
        if (owned.has(material)) continue
        owned.add(material)
        for (const value of Object.values(material))
          if (value instanceof Texture && !value.isRenderTargetTexture) owned.add(value)
      }
    })
  }, [scene, model])
  return null
}
