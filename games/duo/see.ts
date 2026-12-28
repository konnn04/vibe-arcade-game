/** Nhìn xuyên tường: tường nào chắn giữa máy quay và người, nút, sao thì bị khoét lỗ lấm tấm;
 *  còn thứ gì vẫn khuất (sau bậc cao, sau thang) thì hiện viền màu, chỉ đúng ở phần bị khuất. */
import * as THREE from 'three'
import { HOLE, type V } from './cam'

export const FOCI = 24
const uFoci = { value: Array.from({ length: FOCI }, () => new THREE.Vector4()) }
/** Đặt các điểm cần thấy của khung hình này. */
export function focusOn(list: (V & { r?: number })[]) { uFoci.value.forEach((v, i) => { const q = list[i]; q ? v.set(q.x, q.y, q.z, q.r ?? HOLE) : v.set(0, 0, 0, 0) }) }

export function seeThrough<T extends THREE.Material>(m: T) {
  m.onBeforeCompile = (s) => {
    s.uniforms.uFoci = uFoci
    s.vertexShader = 'varying vec3 vSee;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vSee = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    s.fragmentShader = `varying vec3 vSee; uniform vec4 uFoci[${FOCI}];\n` + s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      for (int i = 0; i < ${FOCI}; i++) {
        vec4 f = uFoci[i]; if (f.w <= 0.0) break;
        vec3 d = f.xyz - cameraPosition; float t = dot(vSee - cameraPosition, d) / dot(d, d);
        if (t > 0.0 && t < 0.985 && vSee.y > f.y - 0.15) {
          float k = distance(vSee, cameraPosition + d * t) / f.w;
          if (k < 1.0 && (k < 0.75 ? mod(floor(gl_FragCoord.x) + 2.0 * floor(gl_FragCoord.y), 5.0) > 0.5 : mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) > 0.5)) discard;
        }
      }`)
  }
  m.customProgramCacheKey = () => 'see'
  return m
}

/** Bản sao chỉ vẽ ở chỗ bị vật khác che. */
export function ghostly(geo: THREE.BufferGeometry, color: string) {
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, depthFunc: THREE.GreaterDepth, depthWrite: false, toneMapped: false, fog: false }))
  m.renderOrder = 1
  return m
}
