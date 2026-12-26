import {EndBays} from './EndBays'
import {atlas} from '../daylight/Bake'
import { HALL } from './hall.ts'
// The shop continues past the process line. Batch static details by finish and
// keep them out of picking, shadow casting and the campus exterior.
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, type RefObject } from 'react'
import {
  BoxGeometry, CanvasTexture, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  PlaneGeometry, RingGeometry, SRGBColorSpace, type Group, type Material,
} from 'three'
import { batch } from './machineParts'
import { mat } from './materials'
import { wetConcrete } from './surfaces'
import { ramp } from '../campus/timeline.ts'

function bayBoards() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const g = canvas.getContext('2d')!
  const titles = ['01   REHEAT','02   ROUGHING','03   FINISHING','04   COOLING','05   DISPATCH','MILL   01','SERVICE','ROLL SHOP']
  titles.forEach((label, i) => {
    const x = (i % 2) * 512, y = Math.floor(i / 2) * 128
    g.fillStyle = '#12232e'
    g.fillRect(x,y,512,128)
    g.fillStyle = '#efaa39'
    g.fillRect(x+8,y+9,12,110)
    g.fillStyle = '#e9efef'
    g.font = 'bold 56px sans-serif'
    g.fillText(label,x+39,y+85,450)
  })
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  return new MeshBasicMaterial({ map, fog: false, toneMapped: false })
}

function shop() {
  const { box, add, cyl, finish } = batch()
  const plate = atlas('plate')
  const dark = new MeshStandardMaterial({ map: plate, color: '#758492', roughness: .68, metalness: .46, fog: false })
  const blue = new MeshStandardMaterial({ map: plate, color: '#a9b4b4', roughness: .49, metalness: .38, fog: false })
  const ivory = new MeshStandardMaterial({ map: plate, color: '#dad8ca', roughness: .62, metalness: .25, fog: false })
  const glass = new MeshStandardMaterial({ map: atlas('glazing'), emissiveMap: atlas('glazing'), emissive: '#cbe3f4', emissiveIntensity: .27, color: '#273940', metalness: .68, roughness: .22, fog: false })
  const white = new MeshBasicMaterial({ color: '#e2f5ff', fog: false, toneMapped: false })
  const shade = new MeshBasicMaterial({ color: '#171f27', fog: false })
  const signs = bayBoards()
  const { black, yellow, steelDull: steel, lamp } = mat
  function sign(i: number, x: number, y: number, z: number, width: number) {
    const p = new PlaneGeometry(width,width/4)
    const uv = p.attributes.uv
    for (let j=0;j<4;j++) uv.setXY(j,(uv.getX(j)+i%2)/2,(uv.getY(j)+3-Math.floor(i/2))/4)
    add(signs,p,[x,y,z])
  }
  function diagonal(x:number,y:number,z:number,w:number,h:number,d:number,m:Material) {
    add(m,new BoxGeometry(Math.hypot(w,h),d,d).rotateZ(Math.atan2(h,w)),[x,y,z])
  }
  function stripe(x:number,z:number,w:number,d:number,m:Material=yellow) {
    box(m,[x,.021,z],[w,.009,d])
  }
  // Soft contact under service equipment, batched into a single draw.
  const tile = document.createElement('canvas')
  tile.width = tile.height = 128
  const ctx = tile.getContext('2d')!
  ctx.filter = 'blur(8px)'
  ctx.fillStyle = 'rgba(0,0,0,.85)'
  ctx.fillRect(22,22,84,84)
  const contact = new MeshBasicMaterial({ map:new CanvasTexture(tile), transparent:true, depthWrite:false, fog:false })
  function shadow(x:number,z:number,w:number,d:number) {
    add(contact,new PlaneGeometry(w*1.56,d*1.62).rotateX(-Math.PI/2),[x,.009,z])
  }
  function footing(x:number,z:number,w:number,d:number) {
    shadow(x,z,w,d)
    box(shade,[x,.032,z],[w+.15,.025,d+.15])
    box(dark,[x,.13,z],[w,.19,d])
  }
  // A full floor below the existing slab and inward facing perimeter surfaces.
  const ground = wetConcrete()
  ground.map.repeat.set(16,16)
  ground.roughness.repeat.copy(ground.map.repeat)
  const floor = new MeshStandardMaterial({ map:ground.map, roughnessMap:ground.roughness, metalness:.09, fog:false })
  add(floor,new PlaneGeometry(268,268).rotateX(-Math.PI/2),[0,-.024,0])
  const rear = HALL.back
  add(dark,new PlaneGeometry(240,90),[0,44,rear-.09])
  for (const s of [-1,1]) add(dark,new PlaneGeometry(150,90).rotateY(-s*Math.PI/2),[s*91,44,55])
  add(dark,new PlaneGeometry(220,138).rotateX(Math.PI/2),[0,HALL.height,51])
  // A second high bay carries the service cranes behind the process aisle.
  for (const z of [rear+1,-7.7]) {
    box(dark,[0,11,z],[104,.66,.48])
    box(steel,[0,11.39,z],[104,.12,.24])
    for(let x=-48;x<=48;x+=8) {
      box(dark,[x,5.45,z],[.42,10.9,.46])
      box(yellow,[x,.85,z],[.46,1.7,.5])
      box(black,[x,.22,z],[.93,.44,.96])
      box(steel,[x,10.4,z],[.6,.4,1.25])
    }
  }
  for(const x of [-31,-9,32]) {
    for(const dx of [-.9,.9]) box(yellow,[x+dx,11.96,-11.86],[.58,.94,9.2])
    box(blue,[x,12.63,-11],[2.7,.53,2.18])
    for(const dx of [-.3,.3]) cyl(black,[x+dx,9.76,-11],.042,5.25,'y',8)
    box(yellow,[x,7.1,-11],[1.05,.61,.56])
  }
  for(let x=-46;x<=46;x+=6.5) {
    footing(x,-11.65,5.9,2.9)
    if(x<0) {
      for(let i=0;i<6;i++) box(i%2?dark:mat.coil,[x,.34+i*.25,-11.65],[5.6,.21,2.5])
    } else {
      for(const dx of [-1.45,1.45]) coil(x+dx,-11.65,.24)
    }
  }
  for(const z of [-9.45,-13.8]) stripe(0,z,103,.1)
  for (let i=-10;i<=10;i++) {
    const x=i*7.2
    box(black,[x,8.9,rear+.25],[.33,17.8,.4])
    for (const y of [14.9,16.55]) box(dark,[x,y,-4.8],[.28,.22,23.6])
    for (let k=0;k<15;k++) {
      add(black,new BoxGeometry(.14,2.23,.14).rotateX((k%2?1:-1)*.76),[x,15.73,-15.64+k*1.55])
    }
    for (const z of [-13.3,-5.6,1.6,3.45]) {
      box(black,[x,13.52,z],[.065,2.8,.065])
      box(dark,[x,12.04,z],[3.78,.19,.45])
      box(white,[x,11.92,z],[3.55,.08,.28])
    }
  }
  for (const z of [-6.9,-3.6,.1,4.4,6.4]) {
    box(black,[0,16.86,z],[155,.38,.28])
    box(blue,[0,16.64,z],[155,.09,.42])
  }
  for (const z of [-3.8,4.35,-14.3]) {
    for (const y of [11.05,12.58]) box(dark,[0,y,z],[150,.21,.32])
    for (let i=-38;i<=38;i++) diagonal(i*1.9,11.82,z,1.9,i%2?1.52:-1.52,.115,black)
  }
  for (let i=0;i<4;i++) {
    cyl(i===2 ? yellow : steel,[0,10.94+i*.32,-7.2],.122,146,'x',10)
    cyl(i===1 ? blue : steel,[0,3.96+i*.21,-8.33],.079,150,'x',10)
  }
  for (let x=-54;x<=54;x+=3) {
    box(black,[x,11.45,-7.2],[.09,1.58,.35])
    box(black,[x,4.28,-8.33],[.065,1.04,.22])
  }
  // Paired exhaust ducts, flanges and risers above the furnace and finishing stands.
  for (const y of [15.72,16.59]) {
    cyl(steel,[0,y,-2.2],.36,112,'x',12)
    for (let x=-48;x<=48;x+=3.6) cyl(black,[x,y,-2.2],.407,.10,'x',12)
  }
  for(const x of [-20,-9.5,-3.35,2.3,17.8,22.65]) {
    cyl(dark,[x,5.24,-6.54],.38,10.4,'y',12)
    for(const y of [.37,2.4,4.35,6.3,8.25,10.2]) cyl(steel,[x,y,-6.54],.42,.095,'y',12)
    box(blue,[x,10.47,-6.54],[1,.74,1])
    cyl(dark,[x,10.46,-4.37],.34,3.6,'z',12)
    cyl(dark,[x,13.14,-2.5],.34,5.42,'y',12)
    for(const y of [10.48,12.78,15.34]) cyl(steel,[x,y,-2.5],.4,.1,'y',12)
  }
  // Slab receiving table and staged charges at the furnace entrance.
  for (const s of [-1,1]) box(dark,[-28.65,.81,s*.99],[11.5,.33,.18])
  for (let i=0;i<20;i++) {
    const x=-23.15-i*.56
    cyl(steel,[x,1.02,0],.16,1.92,'z',12)
    if (i%3===0) for (const z of [-1,1]) box(blue,[x,.37,z],[.25,.74,.24])
  }
  for (const x of [-26.2,-32.4,-38.6]) {
    box(black,[x,1.29,0],[5.5,.22,1.48])
    for (const z of [-3.2,2.46]) {
      footing(x,z,5.35,1.52)
      for (let k=0;k<5;k++) box(k%2?dark:steel,[x+k*.022,.34+k*.215,z],[5.2,.19,1.4])
    }
  }
  // Glazed pulpit, service cabinets, valve blocks and receivers behind the mill.
  function pulpit(x:number,z:number,id:number) {
    for(const dx of [-2.38,2.38]) for(const dz of [-.9,.9]) box(dark,[x+dx,1.26,z+dz],[.24,2.52,.24])
    box(blue,[x,2.55,z],[5.65,.34,2.53])
    box(ivory,[x,3.64,z],[5.3,1.88,2.22])
    box(dark,[x,3.84,z+1.12],[5.11,1.16,.08])
    for(let k=-3;k<=3;k++) {
      box(glass,[x+k*.72,3.85,z+1.17],[.64,.97,.05])
      box(k===1||k===-2?lamp:steel,[x+k*.72,4.22,z+1.205],[.49,.028,.01])
      box(black,[x+k*.72,3.53,z+1.206],[.63,.04,.015])
    }
    for(const s of [-1,1]) box(glass,[x+s*2.665,3.85,z],[.04,1,1.98])
    box(dark,[x,4.69,z],[5.73,.23,2.62])
    box(white,[x,4.53,z+1.22],[4.95,.045,.07])
    sign(id,x,2.67,z+1.29,2.66)
  }
  pulpit(-16.7,-5.65,0)
  pulpit(9.7,-5.75,3)
  pulpit(26,-5.55,4)
  pulpit(-32,-5.7,5)
  for (const x of [-21.4,-11.9,-5.65,4.8,15.1,20.3,33,-39]) {
    footing(x,-5.76,3.23,1.64)
    for (const dx of [-.94,0,.94]) {
      cyl(blue,[x+dx,1.47,-5.76],.429,2.48,'y',16)
      for (const y of [.36,2.42,2.72]) cyl(steel,[x+dx,y,-5.76],.452,.09,'y',16)
      cyl(dark,[x+dx,2.95,-5.76],.115,.42,'y',10)
      cyl(steel,[x+dx,3.19,-6.94],.092,2.48,'z',10)
      box(yellow,[x+dx,1.7,-5.32],[.29,.14,.04])
    }
  }
  // Continuous maintenance aisle, inset rails and transfer bays.
  for(let x=-50;x<=50;x+=10) {
    stripe(x,21.4,8.2,2.5,dark)
    for(const s of [-1,1]) stripe(x+s*3.89,21.4,.12,2.42)
    for(let k=-3;k<=3;k++) stripe(x+k,21.4,.09,2.42,black)
  }
  for (const z of [5.3,8.7,13.7,18.7]) stripe(0,z,155,.104)
  for (const z of [9.54,12.68,19.8,22.95]) {
    stripe(0,z,155,.31,black)
    box(steel,[0,.052,z],[155,.055,.105])
  }
  for (let x=-72;x<=72;x+=3) {
    stripe(x,7,1.48,.085,ivory)
    for (const z of [9.54,12.68]) for(const dx of [0,1,2]) stripe(x+dx,z,.18,.62,dark)
  }
  for(const x of [-23.9,-6.15,6.85,22.9,37,-40]) {
    for(let i=0;i<8;i++) stripe(x,5.64+i*.39,2.25,.18,ivory)
    for(const s of [-1,1]) stripe(x+s*1.23,7,.09,3.35)
  }
  // Coil saddles with a visible bore, steel bands and retaining wedges.
  function coil(x:number,z:number,y:number) {
    if(y<.1) shadow(x,z,2.13,1.67)
    box(dark,[x,y+.12,z],[2.13,.24,1.67])
    for (const s of [-1,1]) box(yellow,[x+s*.72,y+.31,z],[.31,.25,1.6])
    const h=y+1.1
    cyl(mat.coil,[x,h,z],.86,1.46,'z',32)
    for(const dz of [-.51,.51]) cyl(black,[x,h,z+dz],.87,.074,'z',32)
    cyl(shade,[x,h,z+.738],.345,.018,'z',24)
    for(const r of [.37,.72,.85]) add(steel,new RingGeometry(r-.023,r,24),[x,h,z+.75])
    box(ivory,[x+.55,h+.15,z+.76],[.22,.14,.015])
  }
  for(const x of [23.5,26,28.5,31,33.5,36,38.5]) {
    for(const z of (x > 32 ? [-.34] : [-2.95,-.34,2.36])) coil(x,z,.04)
  }
  for(const x of [-27,-13.8,1.2,15,29,43,-41]) {
    footing(x,11.1,7.45,3.5)
    box(blue,[x,.43,11.1],[7.58,.43,3.64])
    for(const dx of [-2.85,2.85]) {
      for(const z of [9.54,12.68]) cyl(black,[x+dx,.31,z],.245,.26,'z',12)
      box(lamp,[x+dx,.46,13.04],[.24,.12,.07])
    }
    box(yellow,[x,.6,12.94],[7.58,.14,.045])
    for(let k=-7;k<=7;k++) diagonal(x+k*.48,.43,12.955,.19,.3,.1,black)
    if(x>2) for(const dx of [-2.42,0,2.42]) coil(x+dx,11.1,.66)
    else for(let k=0;k<(x===1.2?2:4);k++) box(k%2?dark:mat.coil,[x,.76+k*.18,11.1],[6.64,.16,2.33])
  }
  // Roll shop cradles alternate with louvred hydraulic power units.
  for(let x=-39;x<=39;x+=6) {
    footing(x,16.2,5.25,2.82)
    if (x % 18 === 3 || x % 18 === -15) {
      box(blue,[x,.88,16.2],[4.94,1.34,2.4])
      for(const d of [-1.65,0,1.65]) {
        box(black,[x+d,1.56,16.2],[1.48,.055,2.25])
        for(let k=-4;k<=4;k++) box(steel,[x+d,1.6,16.2+k*.213],[1.37,.04,.048])
        box(ivory,[x+d,.89,17.42],[1.53,1.16,.055])
        box(dark,[x+d,1.15,17.46],[.94,.23,.045])
        box(lamp,[x+d+.29,1.15,17.49],[.2,.08,.02])
      }
      continue
    }
    for(const d of [-.75,.75]) {
      cyl(mat.coil,[x,.88,16.2+d],.53,3.56,'x',24)
      for(const dx of [-1.72,-1.56,1.56,1.72]) cyl(steel,[x+dx,.88,16.2+d],.536,.04,'x',24)
      cyl(dark,[x,.88,16.2+d],.24,4.98,'x',12)
      for(const s of [-1,1]) box(blue,[x+s*2.08,.55,16.2+d],[.36,.78,.77])
    }
  }
  // Set the boards on the near face so truss diagonals cannot cut through the type.
  for (const [i,x] of [-18,-8,0,12,23].entries()) {
    box(black,[x,11.72,4.58],[3.48,.94,.1])
    sign(i,x,11.72,4.65,3.4)
  }
  for(let x=-48;x<=48;x+=4) {
    box(black,[x,10.89,4.4],[2.62,.16,.4])
    box(white,[x,10.83,4.62],[2.42,.067,.045])
  }
  return finish('Mill service bays')
}

let template: Group
export function FactoryBays({ studio }: { studio?: RefObject<number> }) {
  const { object, finishes } = useMemo(() => {
    template ??= shop()
    const object = template.clone()
    const finishes: Material[] = []
    object.traverse(node => {
      if (!(node instanceof Mesh)) return
      node.raycast = () => {}
      node.receiveShadow = true
      if (studio) {
        node.material = node.material.clone()
        finishes.push(node.material)
      }
    })
    return { object, finishes }
  }, [studio])
  useEffect(() => () => finishes.forEach(m => m.dispose()), [finishes])
  useFrame(() => {
    if (!studio) return
    const alpha = ramp(.18, .97, studio.current)
    object.visible = alpha > 0
    for (const m of finishes) {
      m.opacity = alpha
      if (!m.depthWrite) continue
      if (m.transparent !== (alpha < 1)) {
        m.transparent = alpha < 1
        m.needsUpdate = true
      }
    }
  })
  return <><primitive object={object} dispose={null} /><EndBays studio={studio} /></>
}
