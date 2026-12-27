// The one sun and the one body of air shared by the steelworks and the mill hall. Three.js builds
// every lit shader from named chunks; three of them are adjusted here, once, before any
// material is compiled:
//  - the sun has two shadow maps, one following the view and one still map of the whole site;
//  - exterior surfaces skip the lamps that stand inside the hall;
//  - haze takes its colour from the direction looked in, so distance fades into the drawn sky.
import { ShaderChunk, Vector3 } from 'three'

/** Direction towards the late-afternoon sun: low, from upstream and a little to the front. */
export const SUN = new Vector3(-0.62, 0.45, 0.64).normalize()
export const SUN_COLOR = '#ffd3a0'
const v = (n: number) => n.toFixed(5)
const SUN_GLSL = `vec3(${v(SUN.x)}, ${v(SUN.y)}, ${v(SUN.z)})`

/** Linear radiance of the haze near the horizon, seen along d. */
export const AIR = `
  vec3 airlight(vec3 d) {
    float s = max(dot(normalize(vec3(d.x, .12, d.z)), normalize(vec3(${v(SUN.x)}, .12, ${v(SUN.z)}))), 0.);
    return mix(vec3(.27, .40, .60), vec3(.70, .60, .48), pow(s, 5.) * .55 + s * .10);
  }`

/** Fog density out of doors and inside the hall; the shader reads which one applies from it. */
export const HAZE = { outside: 0.00015, inside: 0.0033 }

let done = false
export function installShade() {
  if (done) return
  done = true
  ShaderChunk.fog_pars_vertex = ShaderChunk.fog_pars_vertex.replace('varying float vFogDepth;', 'varying float vFogDepth; varying vec3 vFogWay;')
  ShaderChunk.fog_vertex = ShaderChunk.fog_vertex.replace('vFogDepth = - mvPosition.z;', 'vFogDepth = - mvPosition.z; vFogWay = mvPosition.xyz * mat3(viewMatrix);')
  ShaderChunk.fog_pars_fragment = ShaderChunk.fog_pars_fragment.replace('varying float vFogDepth;', `varying float vFogDepth; varying vec3 vFogWay;${AIR}`)
  // the hall's thicker air stays in the hall
  ShaderChunk.fog_fragment = ShaderChunk.fog_fragment.replace('float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );', `
    #ifdef SITE
      float airDensity = min(fogDensity, .00030);
    #else
      float airDensity = fogDensity;
    #endif
    float fogFactor = 1.0 - exp( - airDensity * airDensity * vFogDepth * vFogDepth );`).replace(
    'gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );',
    `// out of doors the air is bluer away from the sun and golden towards it
     #ifdef SITE
       float outdoors = 1.;
     #else
       float outdoors = 1. - smoothstep(.0007, .0026, fogDensity);
     #endif
     gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(fogColor, airlight(normalize(vFogWay)), outdoors), fogFactor);`,
  )
  ShaderChunk.shadowmap_pars_fragment += `
    #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
      // near map where it reaches, the still map of the site beyond it
      float sunShadow() {
        vec3 c = vDirectionalShadowCoord[0].xyz;
        vec2 e = abs(c.xy - .5);
        float k = c.z > 1. ? 1. : smoothstep(.43, .49, max(e.x, e.y));
        float lit = 0.;
        if (k < 1.) lit += (1. - k) * getShadow(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize, directionalLightShadows[0].shadowIntensity, directionalLightShadows[0].shadowBias, directionalLightShadows[0].shadowRadius, vDirectionalShadowCoord[0]);
        if (k > 0.) lit += k * getShadow(directionalShadowMap[1], directionalLightShadows[1].shadowMapSize, directionalLightShadows[1].shadowIntensity, directionalLightShadows[1].shadowBias, directionalLightShadows[1].shadowRadius, vDirectionalShadowCoord[1]);
        return lit;
      }
    #endif`
  const chunk = ShaderChunk.lights_fragment_begin
  const from = chunk.indexOf('for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {')
  const to = chunk.indexOf('#pragma unroll_loop_end', from)
  const loop = `for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {

		#if UNROLLED_LOOP_INDEX != 1 && !( defined( SITE ) && UNROLLED_LOOP_INDEX > 1 )
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1 && UNROLLED_LOOP_INDEX == 0
		directLight.color *= ( directLight.visible && receiveShadow ) ? sunShadow() : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
		#endif

	}
	`
  ShaderChunk.lights_fragment_begin = (chunk.slice(0, from) + loop + chunk.slice(to))
    .replace('#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )', '#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct ) && !defined( SITE )')
}

/** The sky as a function of direction, shared by the visible dome and the reflections. */
export const SKY = `
  uniform sampler2D grain; uniform float drift;
  ${AIR}
  float cloudAt(vec2 p) {
    // the whole layer moves with the wind while its edges slowly change
    p -= drift * vec2(.0125, .005);
    vec4 a = texture2D(grain, p * .16);
    vec4 b = texture2D(grain, p * .53 + .37 + drift * vec2(.0009, -.0005));
    vec4 c = texture2D(grain, p * 1.9 + .11 - drift * .0013);
    return a.r * .58 + b.a * .27 + c.r * .15;
  }
  vec3 skyAt(vec3 d) {
    float up = max(d.y, 0.);
    float sun = max(dot(d, ${SUN_GLSL}), 0.);
    vec3 zenith = vec3(.028, .085, .30);
    vec3 col = mix(airlight(d), mix(vec3(.13, .28, .56), zenith, smoothstep(.08, .6, up)), 1. - exp(-up * 6.5));
    col += vec3(1.1, .68, .34) * (pow(sun, 9.) * .12 + pow(sun, 90.) * .45);
    // scattered cumulus on a flat layer, thinned out towards the horizon
    if (d.y > .015) {
      vec2 p = d.xz / (d.y + .10);
      float n = cloudAt(p);
      float body = smoothstep(.53, .63, n);
      // brighter on the side that faces the sun
      float lee = cloudAt(p + ${SUN_GLSL}.xz * .10);
      float lit = clamp(.45 + (n - lee) * 7.5, 0., 1.);
      // thick middles are shaded from below; thin edges catch the sun
      float thick = smoothstep(.56, .72, n);
      vec3 cloud = mix(vec3(.19, .24, .36), vec3(.98, .86, .72), lit) * mix(1.12, .78, thick);
      col = mix(col, cloud, body * smoothstep(.02, .16, d.y) * .9);
    }
    return col;
  }`
