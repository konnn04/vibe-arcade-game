import * as T from 'three'

// A tileable height field. The mip chain filters the pores before they become
// smaller than a pixel. No new textures or random values are needed per frame.
function grain() {
  const n = 256, pixels = new Uint8Array(n * n * 4)
  let seed = 9341
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const layers = [4, 8, 16, 32, 64, 128].map(size => {
    const grid = Float32Array.from({ length: size * size }, random)
    const value = (x: number, y: number) => grid[(x % size) + size * (y % size)]
    const fade = (t: number) => t*t*(3-2*t)
    return (x: number, y: number) => {
      x *= size/n; y *= size/n
      const i = Math.floor(x), j = Math.floor(y), a = fade(x-i), b = fade(y-j)
      return ((1-a)*value(i,j)+a*value(i+1,j))*(1-b) + ((1-a)*value(i,j+1)+a*value(i+1,j+1))*b
    }
  })
  const field = new Float32Array(n*n)
  for (let y=0; y<n; y++) for (let x=0; x<n; x++) {
    const i = y*n+x
    field[i] = .5*random() + .3*layers[5](x,y) + .2*layers[4](x,y)
    pixels[4*i+2] = 255 * (.48*layers[0](x,y) + .32*layers[1](x,y) + .2*layers[2](x,y))
    pixels[4*i+3] = 255 * (.5*layers[3](x,y) + .5*field[i])
  }
  for (let y=0; y<n; y++) for (let x=0; x<n; x++) {
    const i = y*n+x
    pixels[4*i] = 128 + 126*(field[y*n+(x+1)%n]-field[i])
    pixels[4*i+1] = 128 + 126*(field[(y+1)%n*n+x]-field[i])
  }
  const tex = new T.DataTexture(pixels,n,n)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.magFilter = T.LinearFilter
  tex.generateMipmaps = true
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

const varying = 'varying vec3 detailPos, detailNormal;'
// Triplanar mapping in rest space keeps the surface locked to moving props.
// Use a second, rotated octave for broad variations across tiled ground.
const surface = `
  vec3 weights = pow(abs(normalize(detailNormal)), vec3(5.));
  weights /= max(.001, dot(weights,vec3(1.)));
  vec3 pDetail = detailPos * .34;
  vec4 pores = texture2D(surfaceGrain,pDetail.zy) * weights.x
             + texture2D(surfaceGrain,pDetail.xz) * weights.y
             + texture2D(surfaceGrain,pDetail.xy) * weights.z;
  vec2 wideUV = mat2(.8,.6,-.6,.8) * (detailPos.xz + detailPos.y * vec2(.43,.78)) * .044;
  float patches = texture2D(surfaceGrain,wideUV).b - .5;
  float tooth = pores.a - .5;
  float matte = 1.;
  #ifdef STANDARD
    matte = smoothstep(.15,.78,roughness);
  #endif
  #ifdef USE_MAP
    matte *= .36;
  #endif
  diffuseColor.rgb *= 1. + matte * (.25*patches + .19*(pores.b-.5) + .32*tooth);
`
const normalDetail = `
  vec2 slope = (pores.rg - vec2(128./255.)) * (.08 + .30*matte);
  vec3 perturb = weights.x * vec3(0.,slope.y,slope.x)
               + weights.y * vec3(slope.x,0.,slope.y)
               + weights.z * vec3(slope,0.);
  normal = normalize(normal + normalMatrix * perturb / max(length(normalMatrix*normalize(detailNormal)),.001));
`
// On the grazing side, cool skylight catches the silhouette. Scale it by
// the light actually received so dark rooms and unlit props remain dark.
const sheen = `
  float grazing = pow(1. - clamp(dot(normal, normalize(vViewPosition)),0.,1.),3.);
  float bounce = min(dot(outgoingLight,vec3(.23,.65,.12)),.65);
  outgoingLight += grazing * bounce * (vec3(.16,.24,.32) + .09*diffuseColor.rgb);
`

/** Only ordinary lit surfaces take the extra detail. Leave authored shaders,
 * labels, decals, transparent objects and screen-space effects untouched. */
export class SceneDetail {
  private texture = grain()
  private touched = new Set<T.Material>()
  private apply = (shader: T.WebGLProgramParametersWithUniforms) => {
    shader.uniforms.surfaceGrain = { value: this.texture }
    shader.vertexShader = varying + '\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n detailPos = position; detailNormal = normal;')
    shader.fragmentShader = varying + '\nuniform sampler2D surfaceGrain;\n#ifndef USE_NORMALMAP_OBJECTSPACE\nuniform mat3 normalMatrix;\n#endif\n' + shader.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + surface)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor + tooth*.28*matte, .04, 1.);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + normalDetail)
      .replace('#include <opaque_fragment>', sheen + '\n#include <opaque_fragment>')
  }
  private detach = (e: { target: T.Material }) => {
    const m = e.target
    if (m.onBeforeCompile === this.apply) m.onBeforeCompile = T.Material.prototype.onBeforeCompile
    m.removeEventListener('dispose',this.detach)
    this.touched.delete(m)
  }
  visit(o: T.Object3D) {
    if (!(o instanceof T.Mesh)) return
    const m = o.material
    if (Array.isArray(m)) m.forEach(v => this.prepare(v))
    else this.prepare(m)
  }
  private prepare(m: T.Material) {
    if (!m || m.transparent || m.onBeforeCompile !== T.Material.prototype.onBeforeCompile ||
      !(m instanceof T.MeshStandardMaterial || m instanceof T.MeshLambertMaterial || m instanceof T.MeshPhongMaterial)) return
    if (m instanceof T.MeshStandardMaterial && (m.normalMap || m.roughnessMap || m.roughness < .18)) return
    m.onBeforeCompile = this.apply
    m.addEventListener('dispose',this.detach)
    m.needsUpdate = true
    this.touched.add(m)
  }
  dispose() {
    for (const m of this.touched) this.detach({ target: m })
    this.texture.dispose()
  }
}

/** Tile seams and corrugations get relief in the close-up street scenes. */
export function masonry(map: T.Texture, kind: string, roughness: number, metalness: number, rich: boolean) {
  const material = new T.MeshStandardMaterial({map, vertexColors:true, roughness, metalness})
  if (rich) {
    material.bumpMap = map
    material.bumpScale = kind === 'ton' ? .048 : ['gach','lat','ngoi','thung'].includes(kind) ? .023 : .009
    if (kind === 'ton') {
      material.metalness = .42
      material.roughness = .39
    }
  }
  return material
}
