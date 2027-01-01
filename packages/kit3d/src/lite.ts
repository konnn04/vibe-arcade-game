import * as THREE from 'three'

// Ở mức đồ hoạ thấp, mọi chất liệu Standard dùng ánh sáng rẻ: tán xạ Lambert cộng một đốm bóng nhỏ.
// Bộ tính ánh sáng đầy đủ của three vừa nặng mỗi điểm ảnh vừa khiến chip TV biên dịch mất nhiều giây.
const ARGS = 'const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight'
const LITE = `
vec3 liteAlbedo( const in PhysicalMaterial m ) { return RECIPROCAL_PI * m.diffuseColor * ( 1.0 - 0.35 * m.metalness ); }
void RE_Direct_Lite( const in IncidentLight directLight, ${ARGS} ) {
  float nl = saturate( dot( geometryNormal, directLight.direction ) );
  vec3 irradiance = nl * directLight.color;
  reflectedLight.directDiffuse += irradiance * liteAlbedo( material );
  float gloss = 1.0 - material.roughness, h = saturate( dot( geometryNormal, normalize( directLight.direction + geometryViewDir ) ) );
  h *= h; h *= h; h *= h; h *= h;
  reflectedLight.directSpecular += irradiance * h * gloss * gloss * mix( vec3( 0.12 ), material.diffuseColor, material.metalness );
}
void RE_IndirectDiffuse_Lite( const in vec3 irradiance, ${ARGS} ) { reflectedLight.indirectDiffuse += irradiance * liteAlbedo( material ); }
#undef RE_Direct
#define RE_Direct RE_Direct_Lite
#undef RE_IndirectDiffuse
#define RE_IndirectDiffuse RE_IndirectDiffuse_Lite
#undef RE_IndirectSpecular
`
const K = THREE.ShaderChunk as Record<string, string>, full = K.lights_physical_pars_fragment, begin = K.lights_fragment_begin
// Vật trong suốt hai mặt thì three vẽ hai lượt và soạn lại chương trình vẽ ở từng lượt, từng khung hình
let once = false
Object.defineProperty(THREE.Material.prototype, 'forceSinglePass', { configurable: true, get() { return once || !!this.single }, set(v: boolean) { if (v) this.single = v } })
/** Gọi trước khi tạo cảnh: three đọc các đoạn shader này lúc biên dịch. */
export function cheapLight(on: boolean) {
  once = on
  K.lights_physical_pars_fragment = on ? full + LITE : full
  K.lights_fragment_begin = on ? begin.replace(/material\.dfg = textureLod\([^;]*;/, 'material.dfg = vec2( 0.9, 0.05 );') : begin
}
const mix = (l: [string, number][]) => l.reduce((c, [h, k]) => c.add(new THREE.Color(h).multiplyScalar(k)), new THREE.Color(0, 0, 0))
/** Đèn trời thay cho ảnh phản chiếu, sáng gần bằng. */
export function skyLight(top: string, mid: string, low: string, ground: string, k: number) {
  return new THREE.HemisphereLight(mix([[top, 0.5], [mid, 0.35], [low, 0.15], ['#fff3e0', 0.07]]), mix([[ground, 0.65], [low, 0.35]]), Math.PI * k * 1.1)
}

/** Gộp đỉnh trùng rồi rút gọn lưới, trả null nếu không đáng. */
function slim(g: THREE.BufferGeometry, S: any, keep: number) {
  const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, ix = g.index, n = ix ? ix.count : P.count
  if (!N || g.groups.length > 1 || Object.keys(g.morphAttributes).length || Object.values(g.attributes).some((a: any) => a.isInstancedBufferAttribute || a.isInterleavedBufferAttribute)) return null
  const ids = new Map<string, number>(), from: number[] = [], idx = new Uint32Array(n), q = (v: number, k: number) => Math.round(v * k)
  for (let i = 0; i < n; i++) {
    const v = ix ? ix.getX(i) : i, k = `${q(P.getX(v), 2000)},${q(P.getY(v), 2000)},${q(P.getZ(v), 2000)},${q(N.getX(v), 3)},${q(N.getY(v), 3)},${q(N.getZ(v), 3)}${C ? ',' + q(C.getX(v), 60) + ',' + q(C.getY(v), 60) + ',' + q(C.getZ(v), 60) : ''}`
    let id = ids.get(k); if (id === undefined) { id = from.length; ids.set(k, id); from.push(v) } idx[i] = id
  }
  const pos = new Float32Array(from.length * 3); from.forEach((v, i) => { pos[i * 3] = P.getX(v); pos[i * 3 + 1] = P.getY(v); pos[i * 3 + 2] = P.getZ(v) })
  const [out] = S.simplify(idx, pos, 3, Math.max(60, Math.floor(n * keep / 3) * 3), 0.06, ['Permissive', 'Prune']) as [Uint32Array, number]
  if (!out.length) return null
  const o = new THREE.BufferGeometry(); o.setIndex(new THREE.BufferAttribute(from.length < 65536 ? Uint16Array.from(out) : out, 1))
  for (const [k, a] of Object.entries(g.attributes) as [string, THREE.BufferAttribute][]) {
    const s = a.itemSize, A = new (a.array.constructor as any)(from.length * s), src = a.array; from.forEach((v, i) => { for (let j = 0; j < s; j++) A[i * s + j] = src[v * s + j] })
    o.setAttribute(k, new THREE.BufferAttribute(A, s, a.normalized))
  }
  return o
}
/** Rút gọn dần các mẫu đặt hàng loạt (cây, nhà, hàng rào), mỗi khung hình một mẫu để không khựng. */
export class Slim {
  private S: any = null
  private todo: THREE.InstancedMesh[] | null = null
  private done = new Map<THREE.BufferGeometry, THREE.BufferGeometry | null>()
  // @ts-ignore three không kèm kiểu cho tệp này
  constructor() { import('three/examples/jsm/libs/meshopt_simplifier.module.js').then(async ({ MeshoptSimplifier: S }: any) => { if (!S.supported) return; await S.ready; this.S = S }).catch(() => {}) }
  step(sc: THREE.Scene) {
    if (!this.S) return
    if (!this.todo) { this.todo = []; sc.traverse((o: any) => { if (o.isInstancedMesh && !o.morphTexture) this.todo!.push(o) }) }
    const t = performance.now()
    while (this.todo.length && performance.now() - t < 25) {
      const o = this.todo.pop()!, g = o.geometry, tri = (g.index ?? g.attributes.position).count / 3, many = o.instanceMatrix.count
      if (tri < 90 || tri * many < 9000) continue
      if (!this.done.has(g)) this.done.set(g, slim(g, this.S, tri > 1200 ? 0.22 : tri > 400 ? 0.32 : 0.45))
      const n = this.done.get(g); if (n) { o.geometry = n; g.dispose() }
    }
  }
}
