import { getGfx } from '@arcade/sdk'
import * as THREE from 'three'
import { mesh } from './build'
import { canvasTex } from './stage'
const bins = import.meta.glob('../assets/pet_*.bin', { eager: true, query: '?url', import: 'default' }) as Record<string, string>, skins = import.meta.glob('../assets/pet_*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
/** Các con thú dựng từ assets/pets.py. Tên bản địa hoá nằm ở sdk (PETS). */
interface Info { eye: [number, number, number, number]; iris: string; at: number[]; nrm: number[]; n: number; f: number; slit?: number; whisk?: number; lash?: number; tilt?: number }
export interface Pet { info: Info; geo: THREE.BufferGeometry; map: THREE.Texture; head: THREE.BufferGeometry; torso: THREE.BufferGeometry; eyes: THREE.BufferGeometry; eyeM: THREE.MeshStandardMaterial; whisk: THREE.BufferGeometry | null }
export const TH = 0.85
/** Xương: cha và vị trí gốc trong tư thế dựng. Tay dang chéo TH; trục -y của xương tay chạy dọc cánh tay. */
const S = Math.sin(TH), C = Math.cos(TH), arm = (q: number, t: number): [number, number, number] => [q * (0.235 + S * t), 0.9 - C * t, 0]
export const BIND: [string, number, [number, number, number]][] = [
  ['hip', -1, [0, 0.5, 0]], ['chest', 0, [0, 0.74, 0]], ['head', 1, [0, 1.06, 0]], ['earL', 2, [0.24, 1.62, -0.02]], ['earR', 2, [-0.24, 1.62, -0.02]], ['tail1', 0, [0, 0.6, -0.2]], ['tail2', 5, [0.08, 0.7, -0.52]],
  ['armL', 1, arm(1, 0)], ['foreL', 7, arm(1, 0.215)], ['handL', 8, arm(1, 0.41)], ['armR', 1, arm(-1, 0)], ['foreR', 10, arm(-1, 0.215)], ['handR', 11, arm(-1, 0.41)],
  ['legL', -1, [0.135, 0.5, 0]], ['shinL', 13, [0.145, 0.3, 0]], ['legR', -1, [-0.135, 0.5, 0]], ['shinR', 15, [-0.145, 0.3, 0]],
]
const NECK = 1.0
/** Cắt lấy những tam giác thuộc các xương cho trước, dời gốc về cổ. */
function cut(g: THREE.BufferGeometry, want: (b: number) => boolean) {
  const ix = g.index!.array, si = g.attributes.skinIndex, keep: number[] = [], at = new Map<number, number>(), src: number[] = []
  for (let i = 0; i < ix.length; i += 3) { let k = 0; for (let j = 0; j < 3; j++) k += want(si.getX(ix[i + j])) ? 1 : 0; if (k > 1) for (let j = 0; j < 3; j++) { const v = ix[i + j]; if (!at.has(v)) { at.set(v, src.length); src.push(v) } keep.push(at.get(v)!) } }
  const o = new THREE.BufferGeometry(), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, p = new Float32Array(src.length * 3), n = new Float32Array(src.length * 3), u = new Float32Array(src.length * 2)
  src.forEach((v, i) => { p.set([P.getX(v), P.getY(v) - NECK, P.getZ(v)], i * 3); n.set([N.getX(v), N.getY(v), N.getZ(v)], i * 3); u.set([U.getX(v), U.getY(v)], i * 2) })
  return o.setAttribute('position', new THREE.BufferAttribute(p, 3)).setAttribute('normal', new THREE.BufferAttribute(n, 3)).setAttribute('uv', new THREE.BufferAttribute(u, 2)).setIndex(keep)
}
/** Hai mắt: vòm bóng nằm sát mặt, gốc toạ độ ở tâm mắt trái phải tính từ cổ. */
function eyeGeo(I: Info) {
  const [, , rx, ry] = I.eye, parts = [1, -1].map((q) => { const g = new THREE.SphereGeometry(1, 22, 9, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) * 0.5 * q + 0.5, p.getY(i) * 0.5 + 0.5); const n = new THREE.Vector3(I.nrm[0] * q * 0.8, I.nrm[1] * 0.5, I.nrm[2]).normalize(), Q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n); g.scale(rx * 1.06, ry * 1.06, 0.034); g.rotateZ(-q * (I.tilt ?? 0)); g.applyQuaternion(Q); g.translate(I.at[0] * q - n.x * 0.008, 0, I.at[2] - n.z * 0.008); return g })
  const o = new THREE.BufferGeometry(), c = parts[0].attributes.position.count
  for (const k of ['position', 'normal', 'uv']) { const a = parts.map((g) => g.attributes[k].array as Float32Array), v = new Float32Array(a[0].length * 2); v.set(a[0]); v.set(a[1], a[0].length); o.setAttribute(k, new THREE.BufferAttribute(v, k === 'uv' ? 2 : 3)) }
  return o.setIndex([...parts[0].index!.array, ...Array.from(parts[1].index!.array, (i) => i + c)])
}
const eyeTex = (I: Info) => canvasTex(256, 256, (g) => {
  const e = (x: number, y: number, a: number, b: number, c: string | CanvasGradient) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill() }
  g.fillStyle = '#1d1218'; g.fillRect(0, 0, 256, 256); e(128, 136, 112, 112, '#fffaf4'); e(124, 132, 98, 108, '#1d1218')
  const c = new THREE.Color(I.iris), G = g.createRadialGradient(124, 170, 10, 124, 140, 98); G.addColorStop(0, '#' + c.clone().lerp(new THREE.Color('#fff2c0'), 0.45).getHexString()); G.addColorStop(0.55, I.iris); G.addColorStop(1, '#' + c.clone().multiplyScalar(0.28).getHexString()); e(124, 134, 90, 100, G)
  if (I.slit) e(124, 134, 30, 80, '#120a0e'); else e(124, 128, 50, 60, '#120a0e')
  e(92, 88, 27, 31, '#ffffff'); e(158, 176, 13, 14, 'rgba(255,255,255,.85)'); g.fillStyle = 'rgba(29,18,24,.55)'; g.beginPath(); g.ellipse(128, 8, 130, 40, 0, 0, 7); g.fill()
})
async function load(i: number, bin: string, img: string): Promise<Pet> {
  const [buf, map] = await Promise.all([fetch(bin).then((r) => r.arrayBuffer()), new THREE.TextureLoader().loadAsync(img)]), hl = new DataView(buf).getUint32(0, true), info = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))) as Info
  let o = 4 + hl; const take = (b: number) => { const s = buf.slice(o, o + b); o += b; return s }, n = info.n, P = new Int16Array(take(n * 6)), N = new Int8Array(take(n * 3)), U = new Uint16Array(take(n * 4)), J = new Uint8Array(take(n * 4)), W = new Uint8Array(take(n * 4)), X = new Uint16Array(take(info.f * 6))
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(P, (v) => v / 10000), 3)); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(N, (v) => v / 127), 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(J, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4, true)); g.setIndex(new THREE.BufferAttribute(X, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.7)
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4
  let whisk: THREE.BufferGeometry | null = null
  if (info.whisk) { const p: number[] = []; for (const q of [1, -1]) for (const k of [-1, 0, 1]) { const a = [q * 0.13, 1.285 + k * 0.022, 0.4], b = [q * 0.4, 1.3 + k * 0.075, 0.33], w = 0.0045; p.push(a[0], a[1] + w - NECK, a[2], a[0], a[1] - w - NECK, a[2], b[0], b[1] - NECK, b[2]) } whisk = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)) }
  return { info, geo: g, map, head: cut(g, (b) => b >= 2 && b <= 4), torso: cut(g, (b) => b < 2), eyes: eyeGeo(info), eyeM: new THREE.MeshStandardMaterial({ map: eyeTex(info), roughness: 0.12, envMapIntensity: 1.2 }), whisk }
}
export const pets = await Promise.all(Object.keys(bins).map((_, i) => load(i, bins[`../assets/pet_${i}.bin`], skins[`../assets/pet_${i}.webp`])))
/** Con thú ứng với một số bất kỳ. */
export const petNo = (slot: number) => slot % pets.length
const whiskM = new THREE.MeshBasicMaterial({ color: '#fff8ee', side: THREE.DoubleSide })

/** Màu lông và màu vải theo màu người chơi: lông dịu hơn, vải đậm hơn để phần áo tách khỏi thân. */
export function furOf(color: THREE.ColorRepresentation) {
  const c = new THREE.Color(color), h = { h: 0, s: 0, l: 0 }; c.getHSL(h, THREE.SRGBColorSpace)
  return { fur: new THREE.Color().setHSL(h.h, Math.min(0.88, h.s * 0.9), h.l > 0.8 ? 0.93 : Math.min(0.68, h.l * 0.55 + 0.34), THREE.SRGBColorSpace), cloth: new THREE.Color().setHSL(h.s < 0.45 ? 0.6 : (h.h + 0.53) % 1, h.s < 0.45 ? 0.35 : Math.min(0.62, h.s), 0.36, THREE.SRGBColorSpace) }
}
/** Vật liệu lông: ảnh của con thú, kênh alpha cho biết chỗ nào ăn theo màu nào; viền sáng cho lông mềm. */
export function petMat(slot: number, color: THREE.ColorRepresentation) {
  const m = new THREE.MeshStandardMaterial({ map: pets[petNo(slot)].map, roughness: 0.82 }), { fur, cloth } = furOf(color), U = { uFur: { value: fur }, uCloth: { value: cloth } }; m.userData = U
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uFur, uCloth; vec3 petC;').replace('#include <map_fragment>', `vec4 px = texture2D(map, vMapUv); float wf = px.a > 0.5 ? 1.0 - (px.a - 0.5) * 2.0 : clamp((px.a - 0.12) / 0.38, 0.0, 1.0), wc = px.a < 0.5 ? 1.0 - wf : 0.0; petC = px.rgb * (uFur * wf + uCloth * wc + vec3(1.0 - wf - wc)); diffuseColor.rgb = petC;`).replace('#include <opaque_fragment>', 'float rim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0); outgoingLight += (petC * 0.55 + 0.05) * rim;\n#include <opaque_fragment>') }
  m.customProgramCacheKey = () => 'pet'; return m
}
// Share the clear coat between characters of the same species.
const lenses = new WeakMap<Pet, THREE.MeshPhysicalMaterial>()
function cornea(p: Pet) {
  let material = lenses.get(p)
  if (!material) {
    material = new THREE.MeshPhysicalMaterial({ map:p.eyeM.map, roughness:.17, clearcoat:.78,
      clearcoatRoughness:.09, envMapIntensity:1.35 })
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        vec2 uvEye = (vMapUv - vec2(.484,.523))*vec2(1.1,1.);
        float radial = length(uvEye);
        float theta = atan(uvEye.y,uvEye.x);
        float iris = smoothstep(.18,.26,radial)*(1.-smoothstep(.345,.392,radial));
        float fibres = sin(88.*theta+sin(21.*theta)+radial*16.)*sin(47.*theta+radial*6.);
        diffuseColor.rgb *= 1.+iris*fibres*.30*(1.-smoothstep(.001,.005,fwidth(radial)));
      `)
    }
    lenses.set(p,material)
  }
  return material
}
const face = (p: Pet) => { const e = mesh(p.eyes, getGfx().detail ? cornea(p) : p.eyeM, false), g = new THREE.Group(); e.position.y = p.info.at[1] - NECK; g.add(e); if (p.whisk) g.add(new THREE.Mesh(p.whisk, whiskM)); return { g, e } }
/** Đầu rời, gốc ở cổ, mặt nhìn +z: cho xe, bàn chơi, quân cờ. */
export function headMesh(slot: number, color: THREE.ColorRepresentation, m = petMat(slot, color), shadow = true) { const p = pets[petNo(slot)], h = mesh(p.head, m, shadow); h.name = 'head'; h.add(face(p).g); return h }
/** Thân rời không tay chân, cổ ở gốc. */
export const torsoMesh = (slot: number, color: THREE.ColorRepresentation, m = petMat(slot, color), shadow = true) => mesh(pets[petNo(slot)].torso, m, shadow)

/** Thân có xương để Hero điều khiển. */
export function rig(slot: number, color: THREE.ColorRepresentation, shadow: boolean) {
  const p = pets[petNo(slot)], root = new THREE.Group(), bones = BIND.map(([n]) => { const b = new THREE.Bone(); b.name = n; return b }), W = BIND.map(([n, , at]) => new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), /^(arm|fore|hand)/.test(n) ? (n.endsWith('L') ? TH : -TH) : 0), new THREE.Vector3(1, 1, 1)))
  BIND.forEach(([, up], i) => { const l = up < 0 ? W[i].clone() : W[up].clone().invert().multiply(W[i]); l.decompose(bones[i].position, bones[i].quaternion, bones[i].scale); (up < 0 ? root : bones[up]).add(bones[i]) })
  const mat = petMat(slot, color), sk = new THREE.SkinnedMesh(p.geo, mat); sk.boundingSphere = p.geo.boundingSphere!.clone(); sk.castShadow = shadow; sk.receiveShadow = true; sk.bind(new THREE.Skeleton(bones, W.map((w) => w.clone().invert())), new THREE.Matrix4()); root.add(sk)
  const f = face(p); f.g.position.y = NECK - 1.06; bones[2].add(f.g)
  return { root, bones, mat, eyes: f.e, eyeY: f.e.scale, inv: sk.skeleton.boneInverses }
}
