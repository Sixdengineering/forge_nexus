import {works} from './works.ts'
import { random } from './textures.ts'

type Vec = [number, number, number]
type Parts = { p: Vec; s: Vec; r?: Vec }[]

// A continuous industrial estate. Leave the central parcel clear for the
// interactive mill, utilities, rolling stock and the opening roof.
export function district() {
  const next = random(902)
  const steel: Parts = [], siding: Parts = [], roofs: Parts = [], pipes: Parts = []
  const rail: Parts = [], warm: Parts = [], drums: Parts = [], paving: Parts = [], oxide: Parts = []
  const box = (list: Parts, x:number,y:number,z:number,w:number,h:number,d:number) =>
    list.push({ p:[x,y,z],s:[w,h,d] })
  function shed(x:number,z:number,w:number,d:number,h:number) {
    box(siding,x,h/2,z,w,h,d)
    box(roofs,x,h,z,w+.55,.36,d+.6)
    box(steel,x,h+.48,z,w*.89,.84,d*.16)
    box(roofs,x,h+.96,z,w*.91,.16,d*.18)
    for(let i=-w/2+1;i<w/2;i+=3.4) {
      box(steel,x+i,h/2,z+d/2,.12,h,.24)
      box(next()>.45?warm:steel,x+i+1.25,h-.85,z+d/2+.035,2.25,.38,.1)
      box(steel,x+i,h+.21,z,.09,.16,d)
    }
    for(let j=-1;j<=1;j++) {
      box(steel,x+j*w*.27,1.05,z+d/2+.13,2.4,2.1,.14)
      box(roofs,x+j*w*.27,2.26,z+d/2+.45,2.9,.11,1.1)
    }
  }
  for(const z of [-61,-91,-123,-158,-191,-225]) {
    box(paving,0,.012,z+12,530,.03,5)
    for(let x=-230;x<230;) {
      const width=23+next()*46
      const h=4+next()*9
      if(next()<.73) shed(x+width/2,z,width,12+next()*8,h)
      else for(let i=4;i<width-2;i+=6) {
        const height=7+next()*11
        box(drums,x+i,height/2,z,2.63,height,2.63)
        for(const y of [.5,height*.7,height]) box(pipes,x+i,y,z,2.71,.19,2.71)
        box(steel,x+i,height+.35,z,.54,.8,.54)
      }
      x+=width+5
    }
  }
  for(const side of [-1,1]) {
    for(const x of [103,161,218]) for(const z of [-33,-7,54,78]) {
      shed(side*x,z,39+next()*10,16,4+next()*6)
    }
    for(const z of [27.5,32]) for(const delta of [-.79,.79])
      box(rail,side*160,.12,z+delta,180,.13,.105)
    for(let i=0;i<15;i++) {
      const x=side*(78+i*5.5)
      box(oxide,x,.9,32,5.2,1.42,2.08)
      box(steel,x,1.61,32,4.92,.05,1.83)
      for(const dx of [-1.8,1.8]) box(steel,x+dx,.31,32,1,.5,1.82)
    }
  }
  // Continuous yard tracks, loading gantries and slab stacks in the foreground.
  box(paving,0,.01,20,540,.04,6)
  for(const z of [37,41,61,65]) {
    for(const dz of [-.75,.75]) box(rail,0,.1,z+dz,470,.16,.11)
    for(let x=-100;x<110;x+=1.18) box(steel,x,.05,z,.22,.09,2.35)
  }
  for(let x=-82;x<=82;x+=8) {
    for(const z of [46,50,54]) {
      const layers=2+Math.floor(next()*6)
      for(let j=0;j<layers;j++) box(j%3===0?oxide:steel,x,.21+j*.28,z,6.5,.24,2.3)
    }
  }
  for(const z of [44,57]) {
    box(steel,0,6,z,178,.42,.41)
    for(let x=-88;x<=88;x+=8) box(steel,x,3,z,.36,6,.36)
  }
  for(const x of [-62,-18,29,71]) {
    for(const dx of [-1,1]) box(oxide,x+dx,6.68,50.5,.8,.94,15)
    box(steel,x,7.41,49,3,.63,2)
    for(const dx of [-.45,.45]) box(rail,x+dx,5.6,49,.065,3.5,.065)
    box(oxide,x,3.88,49,2.2,.32,.6)
  }
  // Elevated pipe bridges and the distant process plant.
  for(const z of [-46,-76,-106,70]) {
    for(let i=0;i<4;i++) pipes.push({p:[0,4.3+i*.44,z],s:[.19,380,.19],r:[0,0,Math.PI/2]})
    for(let x=-175;x<175;x+=6) {
      box(steel,x,2.98,z-.3,.21,6,.22)
      box(steel,x,4,z,.23,.2,1.5)
      box(warm,x,6.07,z,.19,.12,.19)
    }
  }
  for(const [cx,z] of [[-70,-49],[4,-78],[79,-46],[122,-105],[-132,-105],[12,-143]]) {
    for(let i=0;i<5;i++) {
      const x=cx+i*4.6, h=12+next()*26
      box(drums,x,h*.5,z,.64,h,.64)
      for(let j=4;j<h;j+=4) box(steel,x,j,z,2,.17,2)
      box(oxide,x,h-1,z,.67,1.6,.67)
      box(warm,x,h+.18,z,.24,.26,.24)
      for(const dx of [-1,1]) box(steel,x+dx,h*.46,z+.77,.11,h*.92,.11)
      box(steel,x,h*.32,z,4.6,.35,2.4)
    }
  }
  const markings: Parts = []
  const parts = {steel,siding,roofs,pipes,rail,warm,drums,paving,oxide,markings}
  works(parts)
  return parts
}
