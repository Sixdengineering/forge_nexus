// The hall's floor: poured slabs, fitted steel plates with their gaps and lifting holes near the
// line, and the green walkways with yellow edges painted across all of it and worn by use.
// Everything is worked out per pixel from the plan (paths.ts); there is no extra geometry.
import { DataTexture, LinearFilter, MeshStandardMaterial, RedFormat, UnsignedByteType, type DataTexture as Tile, type Texture } from 'three'
import { HALL } from './layout.ts'
import { offPath } from './paths.ts'

const CELL = 0.5
const REACH = 3

/** Signed distance to the edge of the painted paths, for the whole floor. */
function pathMap() {
  const w = Math.round((HALL.to - HALL.from) / CELL)
  const h = Math.round((HALL.front - HALL.back) / CELL)
  const data = new Uint8Array(w * h).fill(255)
  for (let j = 0; j < h; j++) {
    const z = HALL.back + (j + 0.5) * CELL
    // no path comes near the drive side beyond the crossing
    if (z < 5) continue
    for (let i = 0; i < w; i++) data[j * w + i] = Math.round(255 * Math.min(1, Math.max(0, offPath(HALL.from + (i + 0.5) * CELL, z) / (2 * REACH) + 0.5)))
  }
  const map = new DataTexture(data, w, h, RedFormat, UnsignedByteType)
  map.magFilter = map.minFilter = LinearFilter
  map.unpackAlignment = 1
  map.needsUpdate = true
  return map
}

export function floorMaterial(map: Texture, detail: Tile) {
  const material = new MeshStandardMaterial({ map, color: '#706d67', roughness: 0.76, metalness: 0.06, bumpMap: map, bumpScale: 1.1 })
  const paths = pathMap()
  material.customProgramCacheKey = () => 'hallFloor'
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { floorPaths: { value: paths }, floorDetail: { value: detail } })
    shader.vertexShader = 'varying vec2 vFloor;\n' + shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n      vFloor = (modelMatrix * vec4(transformed, 1.)).xz;')
    shader.fragmentShader = `varying vec2 vFloor; uniform sampler2D floorPaths; uniform sampler2D floorDetail;
      float fRough; float fMetal;
      float fHash(vec2 p) { p = fract(p * vec2(.1031, .1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.y * 17.3); }
      // a dark line of half-width w at distance d, fading before it gets finer than a pixel
      float fLine(float d, float w, float px) { return (1. - smoothstep(w, w + px, d)) * clamp(w * 2.4 / px, 0., 1.); }
      ` + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec2 p = vFloor;
          float px = max(length(fwidth(p)) * .7, 1e-4);
          vec4 broad = texture2D(floorDetail, p * .037);
          vec4 mid = texture2D(floorDetail, p * .17 + .3);
          vec4 fine = texture2D(floorDetail, p * .71 + .6);
          fRough = roughness + (mid.g - .5) * .3;
          fMetal = metalness;
          // years of dust, scale and trodden dirt
          diffuseColor.rgb *= .74 + broad.r * .34 + (mid.r - .5) * .34 + (fine.b - .5) * .16;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.085, .056, .038), smoothstep(.55, .75, mid.a * .55 + broad.a * .45) * .4);

          // ---- fitted plates: thick beside the machines, single ones elsewhere ----
          float gap = 0.;
          float zone = smoothstep(7.2, 7.8, p.y) * (1. - smoothstep(19., 19.6, p.y));
          float busy = max(1. - smoothstep(34., 38., abs(p.x - 26.)), max(1. - smoothstep(16., 20., abs(p.x + 115.)), 1. - smoothstep(18., 22., abs(p.x - 197.))));
          vec2 size = vec2(5.4, 3.9);
          vec2 q = vec2(p.x, p.y - 7.4) / size;
          q.x += fHash(vec2(floor(q.y), 7.)) * .8;
          vec2 id = floor(q);
          float pick = fHash(id + 3.1);
          if (zone > .5 && pick < .16 + .52 * busy) {
            vec2 f = fract(q) * size;
            float cut = fHash(id + 9.7);
            // some plates are cut in two, either way
            float part = 0.;
            if (cut > .45) {
              float at = size.x * (.32 + .36 * fHash(id + 5.3));
              part = step(at, f.x);
              gap = max(gap, fLine(abs(f.x - at), .014, px));
            } else if (cut > .2) {
              part = step(size.y * .5, f.y);
              gap = max(gap, fLine(abs(f.y - size.y * .5), .014, px));
            }
            float edge = min(min(f.x, size.x - f.x), min(f.y, size.y - f.y));
            gap = max(gap, fLine(edge, .02, px));
            // an inspection hatch, and keyhole slots for lifting the plate out
            vec2 h = abs(f - size * vec2(.5 + .22 * (cut - .5), .36));
            if (fHash(id + 1.9) < .5) gap = max(gap, fLine(abs(max(h.x - .62, h.y - .42)), .012, px));
            vec2 k = abs(abs(f - size * .5) - (size * .5 - vec2(.5, .42)));
            float slot = min(length(k), max(k.y - .02, abs(k.x - .06) - .06));
            gap = max(gap, (1. - smoothstep(.045, .045 + px, slot)) * clamp(.12 / px, 0., 1.));
            float tint = fHash(id + part * 11. + 4.4);
            float steel = step(.35, tint);
            vec3 plate = mix(vec3(.098, .090, .081), vec3(.068, .062, .058), tint) * (.62 + mid.r * .5 + fine.r * .3);
            plate = mix(plate, vec3(.115, .062, .036), smoothstep(.5, .7, fine.a * .5 + broad.a * .5) * .55);
            // chequered tread, seen only from close by
            vec2 tread = fract(mat2(.707, .707, -.707, .707) * p * 11.);
            float stud = (1. - smoothstep(.1, .2, abs(tread.x - .5))) * (1. - smoothstep(.3, .42, abs(tread.y - .5)));
            plate *= 1. + (stud - .2) * .3 * (1. - smoothstep(.01, .035, px)) * steel;
            diffuseColor.rgb = mix(diffuseColor.rgb, plate, .55 + .45 * steel);
            fMetal = .5 * steel;
            fRough = mix(fRough, .54 + (mid.g - .5) * .4, steel);
          }

          // ---- the painted ways ----
          vec2 st = (p - vec2(${HALL.from}., ${HALL.back}.)) / vec2(${HALL.to - HALL.from}., ${HALL.front - HALL.back}.);
          float d = (texture2D(floorPaths, st).r - .5) * ${(2 * REACH).toFixed(1)};
          float use = mid.a * .5 + fine.a * .32 + broad.a * .18;
          // paint is lost where slabs meet, along its edges, and in patches where people cross
          vec2 joint = abs(fract(p / 6. + .5) - .5) * 6.;
          float seam = min(joint.x, joint.y);
          float lost = smoothstep(.585, .625, use + .045 * smoothstep(.45, 0., abs(d + .12)) + .13 * (1. - smoothstep(.0, .22, seam)));
          float bare = max(lost, 1. - smoothstep(.02, .02 + px, seam));
          float inPath = 1. - smoothstep(-px * .5, px * .5, d);
          float border = inPath * smoothstep(-.17 - px * .5, -.17 + px * .5, d);
          // two thin yellow lines keep people off the machines' side and the drive side
          float guard = max(fLine(abs(p.y - 13.2), .055, px) * step(.3, d), fLine(abs(p.y + 21.5), .06, px));
          vec3 green = vec3(.044, .112, .083) * (.78 + mid.r * .34 + (fine.r - .5) * .22);
          // trodden paler down the middle
          green = mix(green, vec3(.098, .138, .114), smoothstep(.42, .68, fine.g * .5 + mid.g * .5) * .32);
          vec3 yellow = vec3(.50, .285, .016) * (.8 + mid.r * .35);
          float cover = max(inPath, guard) * (1. - bare) * (1. - gap);
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(green, yellow, max(border, guard)), cover * .95);
          fRough = mix(fRough, .56 + (mid.g - .5) * .25, cover);
          fMetal *= 1. - cover;
          diffuseColor.rgb *= 1. - gap * .9;
          fRough = clamp(mix(fRough, 1., gap), .2, 1.);
        }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = fRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = fMetal;')
  }
  return material
}
