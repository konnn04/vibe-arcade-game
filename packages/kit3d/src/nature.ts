import { getGfx } from '@arcade/sdk'
import type { IUniform, Material } from 'three'

/** Waves in world space. Fade the smallest ripples out at distance. The
 * shoreline is supplied by each game's own bathymetry, never screen space. */
export function waterLight(position: string, sun: string, shallow: string, foam: string) {
  if (!getGfx().detail) return ''
  return `{
    vec3 waterPos = ${position};
    vec3 eye = normalize(cameraPosition-waterPos);
    float closeWave = 1. - smoothstep(24.,140.,length(cameraPosition-waterPos));
    vec2 uvWave = waterPos.xz;
    float footprint = length(fwidth(uvWave));
    float waveMask = 1.-smoothstep(.32,1.35,footprint);
    closeWave *= 1.-smoothstep(.09,.38,footprint);
    vec2 swell = vec2(
      sin(dot(uvWave,vec2(.83,1.16)) + t*1.24) + .48*cos(uvWave.y*3.4-t*1.6),
      sin(dot(uvWave,vec2(-1.4,.65)) - t*1.02) + .38*sin(uvWave.x*4.2+t*1.9));
    swell *= waveMask;
    vec2 ripple = sin(uvWave.yx*10.8 + swell*2. + vec2(t*2.2,-t*2.67));
    vec3 waterNormal = normalize(vec3(.09*swell.x,1.,.09*swell.y) + .052*closeWave*vec3(ripple.x,0.,ripple.y));
    float grazing = pow(1.-clamp(dot(waterNormal,eye),0.,1.),4.);
    float sparkle = waveMask * pow(max(dot(reflect(-normalize(${sun}),waterNormal),eye),0.),135.);
    float thin = clamp(${shallow},0.,1.);
    float froth = clamp(${foam},0.,1.) * smoothstep(-.48,.7,swell.y+.47*ripple.x);
    float caustic = 1.-smoothstep(.02,.23,abs(swell.x + .4*swell.y));
    c *= 1. + .082*swell.x + .28*thin*caustic*closeWave;
    c += vec3(.19,.27,.32)*grazing + vec3(1.,.93,.8)*sparkle*(.52+.5*closeWave);
    c = mix(c,vec3(.85,.96,1.),froth*.57);
  }`
}

/** One gust field for the whole meadow. Only the tips move, not the roots. */
export function swayGrass(shader: Parameters<Material['onBeforeCompile']>[0], time: IUniform<number>) {
  shader.uniforms.windClock = time
  shader.vertexShader = 'uniform float windClock;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
    #include <begin_vertex>
    vec2 anchor = instanceMatrix[3].xz;
    float gust = sin(dot(anchor,vec2(.41,.76)) - windClock*1.8)
               + .42*sin(dot(anchor,vec2(-1.2,.68)) - windClock*3.1);
    transformed.xz += vec2(.18,.09) * gust * pow(clamp(position.y,0.,1.),2.);
  `)
}
