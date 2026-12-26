import type { MeshStandardMaterial } from 'three'

// Extend the baked slab with daylight coming through the high side lights.
// Reconstruct the reflection from the view vector in hall coordinates. No
// extra scene render, no screen capture and no dependency on the strip heat.
export function shopFloor(material: MeshStandardMaterial) {
  const bake = material.onBeforeCompile
  material.onBeforeCompile = function (shader, renderer) {
    bake.call(this, shader, renderer)
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
 vec2 slab=vec2((floorUV.x-.5)*96.,5.-(floorUV.y-.5)*48.);
 vec3 eye=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
 float slope=max(.065,abs(eye.y));
 vec2 strike=slab-eye.xz*(11.9/slope);
 float lampWidth=abs(mod(strike.x+3.6,7.2)-3.6);
 float lampDepth=min(abs(strike.y+5.6),min(abs(strike.y-1.6),abs(strike.y-3.45)));
 float light=(1.-smoothstep(.36,2.9,lampWidth))*(1.-smoothstep(.1,2.7,lampDepth));
 float distanceToGlass=(slab.y+16.99)/max(.01,eye.z);
 float h=distanceToGlass*slope;
 float bands=min(abs(h-8.2),min(abs(h-12.4),abs(h-15.7)));
 float mullion=abs(mod(slab.x-eye.x*distanceToGlass+3.6,7.2)-3.6);
 float windows=(1.-smoothstep(.1,1.55,bands))*(1.-smoothstep(2.5,3.6,mullion))*smoothstep(.02,.4,eye.z);
 float polished=1.-smoothstep(.36,.92,roughnessFactor);
 float rail=min(abs(slab.y-9.54),abs(slab.y-12.68));
 float track=abs(abs(slab.y-7.)-.86);
 outgoingLight*=1.-.37*exp(-rail*4.)-.21*exp(-track*6.);
 float sun=abs(mod(slab.x+.47*slab.y+4.8,14.4)-7.2);
 float beam=(1.-smoothstep(.9,2.25,sun))*smoothstep(1.5,5.8,slab.y);
 float grid=smoothstep(.015,.14,abs(mod(slab.x+.47*slab.y,.81)-.405));
 outgoingLight*=.88+beam*(.33+.71*grid);
 outgoingLight+=vec3(.65,.83,1.)*(.035+.18*polished)*(windows+.85*light)*pow(1.-slope,1.4);
 #include <opaque_fragment>`,
    )
  }
  material.customProgramCacheKey = () => 'm3mShopFloor'
  return material
}
