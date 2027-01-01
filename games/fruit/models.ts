import { Builder } from '@arcade/kit3d'
import * as THREE from 'three'
import { FRUIT, type Kind } from './data'

const P = Math.PI, { sin, cos } = Math, LEAF = '#4aa83a', DARK = '#26222e'
type V = [number, number, number]
/** Xoay khối vốn đứng theo trục y cho nó chĩa theo hướng d. */
const E = new THREE.Euler(), Q = new THREE.Quaternion(), A = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), aim = (d: V): V => { E.setFromQuaternion(Q.setFromUnitVectors(UP, A.set(...d).normalize())); return [E.x, E.y, E.z] }
/** Các điểm rải đều trên mặt cầu, chỉ lấy nửa trên (1), nửa dưới (-1) hoặc cả hai (0). */
const dots = (n: number, side: number) => Array.from({ length: n }, (_, i): V => { const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [cos(a) * r, y, sin(a) * r] }).filter((d) => !side || d[1] * side > 0.12)

/** Một nửa trái cây, bán kính 1, cắt ngang ở y = 0. Ghép hai nửa là ra trái nguyên. */
function half(b: Builder, k: Kind, s: 1 | -1, open: boolean) {
  const D = FRUIT[k], sh = D.shape ?? [1, 1, 1], top = s > 0, th: [number, number] = top ? [0, P / 2] : [P / 2, P / 2], on = (d: V, q = 1): V => [d[0] * sh[0] * q, d[1] * sh[1] * q, d[2] * sh[2] * q]
  const wedge = (n: number, c: (i: number) => string) => { for (let i = 0; i < n; i++) b.add(new THREE.SphereGeometry(1, 2, 8, (i * 2 * P) / n, (2 * P) / n, ...th), c(i), { scale: sh }) }
  if (k === 'dh') wedge(16, (i) => (i % 2 ? D.skin : D.skin2!)); else if (k === 'phao') wedge(10, (i) => (i % 2 ? D.skin : D.skin2!)); else b.add(new THREE.SphereGeometry(1, 20, 8, 0, 2 * P, ...th), D.skin, { scale: sh })
  const stem = (c = '#6a4a26', h = 0.36) => { b.cyl(0.05, 0.08, h, c, [0.03, sh[1] + h / 2 - 0.08, 0], [0, 0, -0.15], 7) }, leaf = (a: number, l = 0.5) => b.ball(1, LEAF, [cos(a) * l * 0.8, sh[1] + 0.14, sin(a) * l * 0.8], [l * (0.35 + Math.abs(cos(a)) * 0.65), 0.07, l * (0.35 + Math.abs(sin(a)) * 0.65)], 8)
  if (k === 'tao' && top) { b.ball(0.34, '#a81a20', [0, 0.84, 0], [1, 0.5, 1], 10); stem(); leaf(0.3) }
  if ((k === 'cam' || k === 'vang') && top) { b.cyl(0.13, 0.16, 0.1, LEAF, [0, 0.99, 0], undefined, 6); leaf(0.5, 0.42) }
  if (k === 'xoai' || k === 'da') { if (top) { stem(k === 'da' ? '#3a7ab0' : '#6a4a26', 0.24); if (k === 'xoai') b.ball(0.62, '#f06a3a', [0.3, 0.62, 0.2], [0.86, 0.9, 0.86], 12) } if (k === 'da') for (const d of dots(16, s)) b.cone(0.17, 0.42, '#e8fbff', on(d, 1.06), aim(d), 5) }
  if (k === 'long') for (const d of dots(20, s)) b.cone(0.2, 0.55, d[1] > 0.4 ? '#8ad04a' : '#f2609a', on(d, 1.08), aim([d[0], d[1] + 0.9, d[2]]), 4)
  if (k === 'dua') { for (const d of dots(34, s)) b.cone(0.09, 0.3, D.skin2!, on(d, 0.99), aim([d[0], d[1] + 1.2, d[2]]), 4); if (top) for (const a of [0, 2.1, 4.2]) b.ball(0.13, '#2a1810', [cos(a) * 0.3, 0.94, sin(a) * 0.3], [1, 0.5, 1], 8) }
  if (k === 'thom') { for (const d of dots(46, s)) b.cone(0.15, 0.17, D.skin2!, on(d, 1.01), aim(d), 4); if (top) for (let i = 0; i < 15; i++) { const r = Math.floor(i / 5), a = i * 1.26 + r * 0.5, t = 0.75 - r * 0.28, d: V = [cos(a) * t, 1, sin(a) * t]; b.cone(0.16, 0.85, r % 2 ? '#3a8a34' : '#58b04a', [d[0] * 0.42, sh[1] + 0.22 + r * 0.14, d[2] * 0.42], aim(d), 4) } }
  if (k === 'chanh') { b.cone(0.2, 0.3, '#4aa026', [0, s * (sh[1] + 0.02), 0], top ? undefined : [P, 0, 0], 8); if (top) leaf(1, 0.4) }
  if (k === 'dh' && top) stem('#5a7a2a', 0.3)
  if (k === 'sr' || k === 'vua') { const big = k === 'vua'; for (const d of dots(big ? 120 : 60, s)) b.cone(big ? 0.13 : 0.17, big ? 0.22 : 0.28, big ? '#c8b83a' : '#a4b244', on(d, 1.05), aim(d), 4); if (top && !big) stem('#8a6a3a', 0.5) }
  if (k === 'vua' && top) { b.cyl(0.52, 0.46, 0.2, '#ffc81e', [0, 1.12, 0], undefined, 16); for (let i = 0; i < 7; i++) { const a = (i * 2 * P) / 7; b.cone(0.13, 0.36, '#ffd84a', [cos(a) * 0.46, 1.36, sin(a) * 0.46], undefined, 5); b.ball(0.07, '#ff3a5a', [cos(a) * 0.47, 1.56, sin(a) * 0.47], undefined, 7) }
    for (const q of [-1, 1]) { b.ball(0.2, '#ffffff', [q * 0.32, 0.26, 0.86], [1, 1.1, 0.6], 12); b.ball(0.1, DARK, [q * 0.28, 0.24, 0.98], [1, 1.2, 0.5], 10); b.box(0.42, 0.1, 0.12, '#4a5218', [q * 0.34, 0.52, 0.93], [0, 0, q * 0.4]) } }
  if (k === 'vua' && !top) b.ball(0.3, '#5a1a20', [0, -0.28, 0.84], [1.2, 0.5, 0.5], 12)
  if (k === 'phao' && top) { b.cyl(0.05, 0.05, 0.5, '#e8dcc0', [0.06, 1.2, 0], [0, 0, -0.3], 6) }
  if (!open) return
  // Mặt cắt: các vòng thịt chồng lên nhau, hột rải quanh tâm
  D.flesh.forEach(([r, c], i) => b.cyl(r, r, 0.03, c, [0, -s * (0.01 + i * 0.012), 0], undefined, 24)); const S = D.seeds
  if (S) for (let i = 0; i < S[0]; i++) { const many = S[0] > 20, a = many ? i * 2.4 : (i * 2 * P) / S[0], r = many ? S[2] * 1.25 * Math.sqrt((i + 0.5) / S[0]) : S[2]; b.ball(S[0] === 8 ? 0.05 : 0.055, S[1], [cos(a) * r, -s * 0.05, sin(a) * r], [cos(a) ** 2 * 1.3 + 0.8, 0.5, sin(a) ** 2 * 1.3 + 0.8], 6) }
  if (k === 'cam' || k === 'chanh' || k === 'vang') for (let i = 0; i < 4; i++) b.box(1.66 * 0.96, 0.02, 0.05, D.flesh[1][1], [0, -s * 0.05, 0], [0, (i * P) / 4, 0])
}
function bomb(b: Builder) { b.ball(1, FRUIT.bom.skin, undefined, undefined, 20); b.torus(1, 0.09, '#ff3a2a', [0, 0, 0], [P / 2, 0, 0]); b.cyl(0.3, 0.34, 0.3, '#5a5468', [0, 1.02, 0]); b.cyl(0.05, 0.05, 0.46, '#e8dcc0', [0.08, 1.32, 0], [0, 0, -0.4], 6); for (const z of [1, -1]) for (const r of [P / 4, -P / 4]) b.box(0.84, 0.17, 0.12, '#ff3a2a', [0, 0.42, z * 0.88], [-z * 0.45, 0, r]) }
/** s = 0 là trái nguyên. */
export function fruitGeo(k: Kind, s: 0 | 1 | -1) { const b = new Builder(); if (k === 'bom') bomb(b); else if (s) half(b, k, s, true); else { half(b, k, 1, false); half(b, k, -1, false) } return b.build() }

/** Vách gỗ quầy trái cây ban đêm, đèn lồng và tàu lá hai bên. */
export function wallGeo() {
  const b = new Builder(), C = ['#6a3f2a', '#74462e', '#5f3826', '#7a4a30']
  for (let r = 0; r < 9; r++) for (let c = -3; c < 4; c++) { const x = c * 6.2 + (r % 2 ? 3.1 : 0); b.soft(6.1, 1.82, 0.4, 0.08, C[(r * 3 + c + 9) % 4], [x, -7.6 + r * 1.9, 0]); for (const q of [-2.8, 2.8]) b.ball(0.07, '#3a2218', [x + q, -7.6 + r * 1.9, 0.2], [1, 1, 0.5], 6) }
  for (const q of [-1, 1]) for (let i = 0; i < 6; i++) { const a = -0.5 + i * 0.36, l = 3.6 - Math.abs(i - 2.5) * 0.4; b.add(new THREE.SphereGeometry(1, 10, 6), i % 2 ? '#2f7a3a' : '#3f9a44', { at: [q * (11.9 - cos(a) * l * 0.7), 5.9 - sin(a) * l * 0.8, 0.9 + i * 0.08], scale: [l * 0.8, 0.36, 0.1], rot: [0, 0, q * a] }) }
  return b.build()
}
export function lampGeo() { const b = new Builder(); b.cyl(0.03, 0.03, 3, '#2a1a14', [0, 1.9, 0], undefined, 5); b.ball(0.62, '#ff4a2a', undefined, [1, 0.8, 1], 14); for (const y of [0.48, -0.48]) b.cyl(0.3, 0.3, 0.14, '#ffc83a', [0, y, 0]); b.cyl(0.03, 0.09, 0.6, '#ffc83a', [0, -0.82, 0], undefined, 6); return b.build() }
