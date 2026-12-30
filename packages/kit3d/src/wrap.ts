import * as THREE from 'three'
import { mesh } from './build'
import type { Hero } from './hero'
import { petNo, pets, type Pet } from './pet'
import { canvasTex } from './stage'

/** Băng gạc ôm sát thân từng con thú: bắn tia từ ngoài vào để lấy đúng mặt da, rồi trải dải vải lên đó. */
type V3 = THREE.Vector3
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
/** Tam giác thuộc các xương cho trước. */
function tris(p: Pet, bones: number[]) {
  const ix = p.geo.index!.array, si = p.geo.attributes.skinIndex, P = p.geo.attributes.position, o: number[] = []
  for (let i = 0; i < ix.length; i += 3) if ([0, 1, 2].filter((k) => bones.includes(si.getX(ix[i + k]))).length > 1) for (let k = 0; k < 3; k++) o.push(P.getX(ix[i + k]), P.getY(ix[i + k]), P.getZ(ix[i + k]))
  return new Float32Array(o)
}
/** Khoảng cách tới mặt gần nhất theo tia, hoặc -1. */
function ray(T: Float32Array, o: V3, d: V3) {
  let best = -1
  for (let i = 0; i < T.length; i += 9) {
    const ax = T[i], ay = T[i + 1], az = T[i + 2], e1x = T[i + 3] - ax, e1y = T[i + 4] - ay, e1z = T[i + 5] - az, e2x = T[i + 6] - ax, e2y = T[i + 7] - ay, e2z = T[i + 8] - az
    const px = d.y * e2z - d.z * e2y, py = d.z * e2x - d.x * e2z, pz = d.x * e2y - d.y * e2x, det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-12) continue
    const tx = o.x - ax, ty = o.y - ay, tz = o.z - az, u = (tx * px + ty * py + tz * pz) / det; if (u < -0.001 || u > 1.001) continue
    const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, w = (d.x * qx + d.y * qy + d.z * qz) / det; if (w < -0.001 || u + w > 1.001) continue
    const t = (e2x * qx + e2y * qy + e2z * qz) / det; if (t > 0 && (best < 0 || t < best)) best = t
  }
  return best
}
const geo = (pos: number[], uv: number[], ix: number[]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g }

/** Một vòng băng quanh trục `ax` qua điểm `c`, rộng w. front: phần nới thêm ở phía trước mặt. */
function band(T: Float32Array, c: V3, ax: V3, w: number, fat = 0.012, front = 0) {
  const N = 30, M = 4, a = ax.clone().normalize(), u = (Math.abs(a.y) > 0.9 ? v(1, 0, 0) : v(0, 1, 0)).cross(a).normalize(), q = a.clone().cross(u), R = 1.2, rows: number[][] = []
  for (let j = 0; j <= M; j++) {
    const at = c.clone().addScaledVector(a, (j / M - 0.5) * w), r: number[] = []
    for (let i = 0; i < N; i++) { const t = (i / N) * Math.PI * 2, d = u.clone().multiplyScalar(Math.cos(t)).addScaledVector(q, Math.sin(t)), h = ray(T, at.clone().addScaledVector(d, R), d.clone().negate()); r.push(h < 0 ? NaN : R - h) }
    const good = r.filter((x) => !Number.isNaN(x)), mid = good.reduce((x, y) => x + y, 0) / (good.length || 1)
    let s = r.map((x) => (Number.isNaN(x) ? mid : x)); for (let k = 0; k < 2; k++) s = s.map((x, i) => Math.max(x, (s[(i + 1) % N] + s[(i + N - 1) % N]) / 2)); rows.push(s)
  }
  const pos: number[] = [], uv: number[] = [], ix: number[] = []
  // Xếp chỉ số theo chiều quấn, để vẽ dần từng đoạn được
  for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) {
    const t = (i / N) * Math.PI * 2, d = u.clone().multiplyScalar(Math.cos(t)).addScaledVector(q, Math.sin(t)), edge = j === 0 || j === M, r = rows[j][i % N] + (edge ? -0.004 : fat + (j % 2 ? 0.003 : 0)) + front * Math.max(0, d.z), p = c.clone().addScaledVector(a, (j / M - 0.5) * w).addScaledVector(d, r)
    pos.push(p.x, p.y, p.z); uv.push((i / N) * Math.max(2, Math.round(r * 24)), j / M)
    if (i < N && j < M) { const k = i * (M + 1) + j; ix.push(k, k + M + 1, k + 1, k + 1, k + M + 1, k + M + 2) }
  }
  return geo(pos, uv, ix)
}
/** Miếng dán phẳng úp lên mặt, chiếu theo trục z từ phía trước. */
function patch(T: Float32Array, x: number, y: number, w: number, h: number, rot: number, fat = 0.01) {
  const A = 6, B = 3, pos: number[] = [], uv: number[] = [], ix: number[] = [], C = Math.cos(rot), S = Math.sin(rot); let last = 0.4
  for (let i = 0; i <= A; i++) for (let j = 0; j <= B; j++) {
    const a = (i / A - 0.5) * w, b = (j / B - 0.5) * h, px = x + a * C - b * S, py = y + a * S + b * C, d = ray(T, v(px, py, 1.5), v(0, 0, -1)), z = d < 0 ? last : 1.5 - d; last = z
    pos.push(px, py, z + (i % A && j % B ? fat : fat * 0.4)); uv.push((i / A) * 2, j / B); if (i < A && j < B) { const k = i * (B + 1) + j; ix.push(k, k + B + 1, k + 1, k + 1, k + B + 1, k + B + 2) }
  }
  return geo(pos, uv, ix)
}
const S = Math.sin(0.85), C = Math.cos(0.85), arm = (q: number, t: number) => v(q * (0.235 + S * t), 0.9 - C * t, 0)
const memo = new Map<number, { bone: number; g: THREE.BufferGeometry }[]>()
/** Thứ tự băng: càng mất máu càng thêm từ trên xuống. */
function wraps(slot: number) {
  const id = petNo(slot); let l = memo.get(id); if (l) return l
  const p = pets[id], [ex, , , ry] = p.info.eye, ey = p.info.at[1], head = tris(p, [2]), body = tris(p, [0, 1]), limb = (b: number) => tris(p, [b, b === 7 || b === 10 ? b + 1 : b - 1]), dir = (q: number) => v(q * S, -C, 0)
  l = [
    { bone: 2, g: band(head, v(0, ey + ry + 0.07, 0), v(0.1, 1, -0.12), 0.1, 0.014) },
    { bone: 11, g: band(limb(11), arm(-1, 0.3), dir(-1), 0.11) },
    { bone: 1, g: band(body, v(0, 0.8, 0), v(0.62, 1, 0), 0.1, 0.014) },
    { bone: 2, g: patch(head, ex * 1.5, ey - ry * 1.25, 0.17, 0.055, 0.5) },
    { bone: 7, g: band(limb(7), arm(1, 0.12), dir(1), 0.09) },
    { bone: 8, g: band(limb(8), arm(1, 0.3), dir(1), 0.11) },
    { bone: 1, g: band(body, v(0, 0.63, 0), v(-0.12, 1, 0), 0.12, 0.014) },
    { bone: 2, g: band(head, v(0, ey, 0), v(-0.62, 1, -0.05), 0.12, 0.016, 0.03) },
  ]
  memo.set(id, l); return l
}
let gauze: THREE.MeshStandardMaterial | null = null
const cloth = () => (gauze ??= new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.95, map: canvasTex(64, 64, (g) => {
  g.fillStyle = '#f4ecd9'; g.fillRect(0, 0, 64, 64); g.strokeStyle = 'rgba(150,130,96,.28)'; g.lineWidth = 1
  for (let i = 0; i < 64; i += 4) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 64); g.moveTo(0, i); g.lineTo(64, i); g.stroke() }
  g.fillStyle = 'rgba(140,118,84,.5)'; g.fillRect(0, 0, 64, 3); g.fillRect(0, 61, 64, 3); g.fillStyle = 'rgba(140,118,84,.3)'; g.fillRect(0, 22, 64, 2); g.fillRect(0, 42, 64, 2)
}, true) }))
export const WRAPS = 8
/** Bộ băng trên một nhân vật. show(n): hiện n món đầu, món mới bung ra cho dễ thấy. Trả về những món vừa tuột. */
export class Bandages {
  list: THREE.Mesh[]; private n = 0; private pop = new Float32Array(WRAPS)
  constructor(hero: Hero) { this.list = wraps(hero.slot).map(({ bone, g }) => { const m = mesh(g.clone(), cloth()), o = new THREE.Group(); o.add(m); hero.attach(bone, o); m.visible = false; return m }) }
  show(n: number) { const off = this.list.filter((m, i) => m.visible && i >= n); this.list.forEach((m, i) => { if (i < n && i >= this.n) this.pop[i] = 1; m.visible = i < n; m.geometry.setDrawRange(0, Infinity) }); this.n = n; return off }
  /** Quấn dần một món theo tiến độ k. */
  wind(i: number, k: number) { const m = this.list[i]; m.visible = k > 0.01; m.geometry.setDrawRange(0, Math.floor((m.geometry.index!.count * Math.min(1, k)) / 24) * 24) }
  update(dt: number) { this.pop.forEach((k, i) => { if (k <= 0) return; this.pop[i] = Math.max(0, k - dt * 2.5); const m = (this.list[i].material = this.pop[i] > 0 ? glow : cloth()); if (m === glow) glow.map = cloth().map }) }
}
const glow = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9, emissive: '#fff4dc', emissiveIntensity: 0.35 })
