/** Mẫu dựng bằng code cho các bài mới và tủ đồ. Màu nằm ở đỉnh, dùng chung một vật liệu. */
import { CylinderGeometry } from 'three'
import { Builder } from '@arcade/kit3d'
import { rng } from '@arcade/sdk'
import type { BufferGeometry } from 'three'
import { FRUITS } from './arenas'
import { parts } from './wardrobe'

const { PI, sin, cos } = Math
const memo = new Map<string, BufferGeometry>()
const keep = (k: string, f: (b: Builder) => void) => { let g = memo.get(k); if (!g) { const b = new Builder(); f(b); memo.set(k, (g = b.build())) } return g }
const tube = (a: number, b: number, h: number) => new CylinderGeometry(a, b, h, 20, 1, true)
const around = (n: number, f: (a: number, i: number) => void) => { for (let i = 0; i < n; i++) f((i / n) * PI * 2, i) }
export const TEAM = ['#e8402e', '#2f8be8']

/** Trái cây làm biển sạp và để rơi. */
export const fruit = (i: number) => keep('fr' + i, (b) => {
  const c = FRUITS[i].color
  if (i === 0) b.ball(0.42, c, [0, 0.36, 0], [1, 0.82, 1.3]).ball(0.2, '#ff9a2a', [0.1, 0.46, 0.2]).cyl(0.04, 0.04, 0.22, '#6a4a2a', [0, 0.74, -0.2]).ball(0.2, '#4a9a3a', [0.2, 0.76, -0.2], [1.2, 0.25, 0.6])
  else if (i === 1) { b.ball(0.5, c, [0, 0.45, 0]); around(8, (a) => b.torus(0.49, 0.03, '#1f5a2a', [0, 0.45, 0], [0, a / 2, 0])) }
  else if (i === 2) { b.ball(0.4, c, [0, 0.46, 0], [1, 1.2, 1]); around(12, (a, k) => b.cone(0.09, 0.3, '#8ad04a', [cos(a) * 0.38, 0.35 + (k % 3) * 0.2, sin(a) * 0.38], [sin(a) * 0.7, 0, -cos(a) * 0.7], 6)) }
  else { b.ball(0.46, c, [0, 0.42, 0]); for (const [x, z] of [[-0.13, 0.05], [0.13, 0.05], [0, -0.16]]) b.ball(0.07, '#3a2414', [x, 0.84, z]) }
})
export const durian = () => keep('sau', (b) => { b.ball(0.45, '#9aab34', [0, 0, 0], [1, 1.15, 1]); for (let i = 0; i < 44; i++) { const y = 1 - (i + 0.5) / 22, r = Math.sqrt(1 - y * y), a = i * 2.4; b.cone(0.09, 0.2, '#748426', [cos(a) * r * 0.47, y * 0.53, sin(a) * r * 0.47], [sin(a) * Math.acos(y), 0, -cos(a) * Math.acos(y)], 5) } b.cyl(0.06, 0.07, 0.26, '#7a5a2a', [0, 0.62, 0]) })
export const duck = (gold: boolean) => keep('vit' + gold, (b) => {
  const c = gold ? '#ffc21e' : '#fff6e8'
  b.ball(0.42, c, [0, 0.42, 0], [0.9, 0.78, 1.2]).ball(0.25, c, [0, 0.86, 0.38]).cone(0.16, 0.34, '#ff8a2a', [0, 0.82, 0.68], [PI / 2, 0, 0]).cone(0.2, 0.34, c, [0, 0.55, -0.55], [-PI / 2 - 0.5, 0, 0])
  for (const s of [-1, 1]) b.ball(0.05, '#2a2438', [s * 0.13, 0.94, 0.58]).ball(0.22, gold ? '#e89a10' : '#e8dcc4', [s * 0.34, 0.46, -0.06], [0.35, 0.7, 1.2]).box(0.16, 0.08, 0.26, '#ff8a2a', [s * 0.17, 0.05, 0.08])
})
export const pumpkin = (r: number) => keep('bi' + r, (b) => { around(10, (a) => b.ball(r * 0.62, '#f08a22', [cos(a) * r * 0.42, 0, sin(a) * r * 0.42], [1, 1.42, 1])); b.ball(r * 0.8, '#e07818', [0, 0, 0], [1, 1.1, 1]).cyl(0.12, 0.2, 0.5, '#4a7a2a', [0, r, 0]).ball(0.4, '#5a9a34', [0.35, r + 0.05, 0], [1.2, 0.18, 0.7]) })
export const goal = (t: number) => keep('goal' + t, (b) => {
  const s = t ? 1 : -1, c = TEAM[t]
  for (const z of [-4, 4]) b.cyl(0.2, 0.24, 3, c, [s * 11.3, 1.5, z]).ball(0.3, '#ffc12e', [s * 11.3, 3.1, z])
  b.cyl(0.14, 0.14, 8, c, [s * 11.3, 3, 0], [PI / 2, 0, 0])
  for (let z = -3.5; z <= 3.5; z += 0.7) b.box(0.05, 2.9, 0.05, '#f6ecd8', [s * 12.1, 1.45, z]); for (let y = 0.4; y < 3; y += 0.6) b.box(0.05, 0.05, 7.9, '#f6ecd8', [s * 12.1, y, 0])
  for (let z = -4; z <= 4; z += 1.3) b.box(0.85, 0.04, 0.04, '#f6ecd8', [s * 11.7, 3, z])
  b.box(0.3, 0.03, 15, c, [s * 10.9, 0.02, 0])
})
export const well = () => keep('gieng', (b) => {
  around(14, (a, i) => b.bevel(0.52, 0.75, 0.3, 0.06, i % 2 ? '#c8b4a4' : '#a8948a', [cos(a) * 1.15, 0.37, sin(a) * 1.15], [0, -a + PI / 2, 0]))
  b.cyl(1.05, 1.05, 0.1, '#2f9cd8', [0, 0.5, 0], undefined, 24)
  for (const x of [-1.25, 1.25]) b.cyl(0.11, 0.11, 2.6, '#8a5a34', [x, 1.3, 0]); b.cyl(0.08, 0.08, 2.7, '#8a5a34', [0, 2.5, 0], [0, 0, PI / 2])
  b.cyl(0.02, 0.02, 0.8, '#e8dcc0', [0, 2.1, 0]).cyl(0.28, 0.22, 0.4, '#7a5230', [0, 1.55, 0])
})
export const jar = (t: number) => keep('lu' + t, (b) => { b.ball(1.05, '#a86a3a', [0, 1, 0], [1, 1.1, 1], 24).cyl(0.72, 0.62, 0.35, '#8a5230', [0, 2.1, 0], undefined, 24).torus(0.72, 0.12, TEAM[t], [0, 2.28, 0], [PI / 2, 0, 0]).torus(1.06, 0.08, TEAM[t], [0, 1.05, 0], [PI / 2, 0, 0]) })
export const water = () => keep('nuoc', (b) => b.cyl(0.64, 0.64, 0.06, '#4ac0f0', [0, 0, 0], undefined, 24))
/** Đôi thùng gánh trên vai. */
export const yoke = () => keep('ganh', (b) => { b.cyl(0.05, 0.05, 1.5, '#dcb95e', [0, 1.08, -0.05], [0, 0, PI / 2]); for (const s of [-1, 1]) b.cyl(0.24, 0.19, 0.4, '#a8743e', [s * 0.72, 0.68, -0.05]).torus(0.23, 0.035, '#5a3a20', [s * 0.72, 0.84, -0.05], [PI / 2, 0, 0]).cyl(0.012, 0.012, 0.32, '#e8dcc0', [s * 0.72, 0.96, -0.05]) })
export const sack = () => keep('bao', (b) => { b.cyl(0.46, 0.38, 0.7, '#c8a468', [0, 0.36, 0], undefined, 16).torus(0.46, 0.06, '#8a6a3a', [0, 0.72, 0], [PI / 2, 0, 0]).ball(0.38, '#b8945a', [0, 0.06, 0], [1, 0.4, 1]); around(5, (a) => b.box(0.05, 0.55, 0.03, '#a07e48', [cos(a) * 0.43, 0.36, sin(a) * 0.43], [0, -a + PI / 2, 0])) })
/** Ghe ngo dài, mũi cong, gốc ở giữa thân, mặt ghế ở y = 0.35. */
export const longboat = (t: number) => keep('ghe' + t, (b) => {
  const c = TEAM[t]
  b.bevel(1.7, 0.5, 8, 0.18, c, [0, 0.05, 0]).box(1.3, 0.1, 7.6, '#c89058', [0, 0.32, 0])
  for (const s of [-1, 1]) { b.box(0.14, 0.3, 8, '#ffc12e', [s * 0.82, 0.36, 0]); for (let k = 0; k < 6; k++) b.box(0.04, 0.16, 0.5, '#fff4dc', [s * 0.87, 0.06, -3 + k * 1.2]) }
  for (const [e, h] of [[-1, 1.7], [1, 1.1]]) for (let k = 0; k < 5; k++) b.bevel(1.4 - k * 0.24, 0.42, 0.7, 0.12, k % 2 ? '#ffc12e' : c, [0, 0.1 + (k / 4) ** 2 * h, e * (4.1 + k * 0.42)], [-e * k * 0.2, 0, 0])
  b.ball(0.24, '#fff4dc', [0, 1.95, -5.8]); for (const s of [-1, 1]) b.ball(0.09, '#2a2438', [s * 0.17, 2, -5.98])
})
export const paddle = () => keep('dam', (b) => b.cyl(0.04, 0.04, 1.1, '#8a5a34', [0, 0, 0]).box(0.22, 0.45, 0.05, '#e4b47a', [0, -0.7, 0]))
export const log = () => keep('cay', (b) => { b.cyl(0.38, 0.42, 2.2, '#7a5230', [0, 0.1, 0], [0, 0, PI / 2], 12); for (const s of [-1, 1]) b.cyl(0.36, 0.36, 0.06, '#e8c890', [s * 1.12, 0.1, 0], [0, 0, PI / 2], 12); b.cyl(0.09, 0.14, 0.7, '#6a4428', [0.35, 0.55, 0], [0, 0, -0.6]).ball(0.3, '#4a9a3a', [0.62, 0.85, 0], [1.4, 0.5, 1]) })
export const balloon = () => keep('bom', (b) => b.ball(0.42, '#3ac0f0', [0, 0, 0], [1, 1.15, 1]).cone(0.12, 0.2, '#2a8ac0', [0, 0.54, 0]))
export const crown = () => keep('vm', (b) => { b.cyl(0.55, 0.5, 0.34, '#ffc21e', [0, 0, 0], undefined, 20).torus(0.53, 0.07, '#fff0a0', [0, -0.15, 0], [PI / 2, 0, 0]); around(7, (a) => b.cone(0.14, 0.5, '#ffc21e', [cos(a) * 0.48, 0.38, sin(a) * 0.48]).ball(0.09, '#e8305a', [cos(a) * 0.48, 0.66, sin(a) * 0.48])); around(7, (a) => b.ball(0.09, '#40c8e8', [cos(a + 0.45) * 0.55, 0, sin(a + 0.45) * 0.55])) })
export const pen = (color: string) => keep('chuong' + color, (b) => { b.cyl(1.55, 1.55, 0.06, color, [0, 0.02, 0], undefined, 28).cyl(1.25, 1.25, 0.08, '#e8d090', [0, 0.03, 0], undefined, 28); around(16, (a, i) => { if (i > 1 && i < 15) b.cyl(0.08, 0.09, 0.45, '#dcb95e', [cos(a) * 1.6, 0.22, sin(a) * 1.6]) }) })
export const star = () => keep('sao', (b) => b.ball(0.11, '#ffe23a', [0, 0, 0], [1.6, 0.45, 0.45], 8).ball(0.11, '#ffe23a', [0, 0, 0], [0.45, 1.6, 0.45], 8))
/** Phao đứng đèn của bài Một Hai Ba. */
export const stand = () => keep('bet', (b) => { b.bevel(5, 0.6, 3, 0.15, '#a86a3a', [0, -0.3, 0]).box(5.2, 0.1, 3.2, '#e8c890', [0, 0.02, 0]); for (const s of [-1, 1]) b.cyl(0.14, 0.14, 5, '#e8402e', [s * 2.3, 2.5, -1]).ball(0.3, '#ffc12e', [s * 2.3, 5.1, -1]) })

/** Mũ: toạ độ theo tư thế dựng, đỉnh đầu khoảng y = 1.74. */
export const hat = (i: number) => (i < 1 || i > 6 ? null : keep('mu' + i, (b) => {
  if (i === 1) b.cone(0.5, 0.3, '#f0dc9a', [0, 1.84, 0], undefined, 24).torus(0.48, 0.022, '#b89a50', [0, 1.695, 0], [PI / 2, 0, 0]).torus(0.29, 0.015, '#b89a50', [0, 1.775, 0], [PI / 2, 0, 0]).ball(0.055, '#b89a50', [0, 1.99, 0])
  else if (i === 2) { b.ball(0.45, '#d8382c', [0, 1.6, -0.02], [1, 0.52, 1]); around(10, (a) => b.ball(0.05, '#fff4dc', [cos(a) * 0.43, 1.63, sin(a) * 0.43 - 0.02])); b.cone(0.14, 0.42, '#d8382c', [0.14, 1.52, -0.48], [-2.2, 0, -0.4]).cone(0.14, 0.42, '#b82c24', [-0.1, 1.5, -0.48], [-2.3, 0, 0.4]) }
  else if (i === 3) around(9, (a, k) => { b.ball(0.11, k % 2 ? '#ff8ab4' : '#ffd0e0', [cos(a) * 0.4, 1.72, sin(a) * 0.4]).ball(0.05, '#ffd23f', [cos(a) * 0.42, 1.8, sin(a) * 0.42]).ball(0.12, '#4a9a3a', [cos(a + 0.35) * 0.42, 1.67, sin(a + 0.35) * 0.42], [1, 0.3, 1]) })
  else if (i === 4) { b.cyl(0.62, 0.62, 0.08, '#d8b060', [0, 1.8, 0], undefined, 28).cyl(0.58, 0.58, 0.02, '#f0d890', [0, 1.85, 0], undefined, 28).torus(0.6, 0.045, '#8a6a2c', [0, 1.8, 0], [PI / 2, 0, 0]).cyl(0.34, 0.4, 0.14, '#b89048', [0, 1.71, 0]); for (const s of [-1, 1]) b.box(0.09, 0.75, 0.03, '#e8305a', [s * 0.62, 1.38, 0.05], [0, 0, s * 0.12]).ball(0.09, '#e8305a', [s * 0.66, 0.98, 0.05]) }
  else if (i === 5) { b.ball(0.5, '#e8382c', [0, 1.72, -0.04], [1.05, 0.75, 1]).torus(0.47, 0.07, '#ffd23f', [0, 1.62, -0.02], [PI / 2, 0, 0]).cone(0.11, 0.42, '#ffd23f', [0, 2.16, 0.08], [0.35, 0, 0]); for (const s of [-1, 1]) b.ball(0.16, '#fff8ee', [s * 0.21, 1.86, 0.38]).ball(0.08, '#1d1218', [s * 0.21, 1.86, 0.52]).ball(0.12, '#4ac06a', [s * 0.46, 1.95, -0.05], [0.7, 1.3, 0.7]); around(11, (a) => { if (sin(a) < 0.5) b.ball(0.12, '#fff8ee', [cos(a) * 0.52, 1.58, sin(a) * 0.5 - 0.02]) }) }
  else { b.cyl(0.3, 0.27, 0.2, '#ffc21e', [0, 1.82, 0], undefined, 18); around(6, (a) => b.cone(0.085, 0.3, '#ffc21e', [cos(a) * 0.27, 2.04, sin(a) * 0.27]).ball(0.055, '#e8305a', [cos(a) * 0.27, 2.2, sin(a) * 0.27])); b.ball(0.07, '#40c8e8', [0, 1.83, 0.3]) }
}))
/** Áo (khoác quanh thân, y 0.56 tới 0.98) cùng hoạ tiết. */
export const suit = (wr: number) => {
  const [, s, t] = parts(wr); if (!s && !t) return null
  return keep('ao' + s + '.' + t, (b) => {
    const base = ['#8a4ad0', '#ff8a22', '#3a2e6a', '#e8305a', '#b81e3a'][s], trim = ['#ffd23f', '#fff4dc', '#e8d8b0', '#ffd23f', '#ffc21e'][s]
    const R = (y: number) => 0.335 - (y - 0.6) * 0.16
    if (!s) b.cyl(R(0.72), R(0.6), 0.14, base, [0, 0.66, 0], undefined, 20)
    else { b.add(tube(R(0.96), R(0.58), 0.38), base, { at: [0, 0.77, 0] }).torus(R(0.96), 0.035, trim, [0, 0.96, 0], [PI / 2, 0, 0]).torus(R(0.58), 0.035, trim, [0, 0.58, 0], [PI / 2, 0, 0]) }
    if (s === 1) for (const x of [-0.14, 0.14]) b.box(0.1, 0.36, 0.06, '#fff4dc', [x, 0.77, 0.29])
    if (s === 2) for (const y of [0.66, 0.77, 0.88]) b.ball(0.035, '#fff4dc', [0, y, R(y)])
    if (s === 3) b.box(0.3, 0.3, 0.05, '#ffd23f', [0, 0.8, 0.29], [0, 0, PI / 4])
    if (s === 4) { b.box(0.62, 0.72, 0.06, '#d8243a', [0, 0.62, -0.38], [0.28, 0, 0]).box(0.64, 0.07, 0.08, '#ffc21e', [0, 0.27, -0.48], [0.28, 0, 0]); for (const x of [-0.26, 0.26]) b.ball(0.09, '#ffc21e', [x, 0.95, 0.2]) }
    const ys = s ? [0.67, 0.77, 0.87] : [0.66]
    if (t === 1) for (const y of ys) b.torus(R(y) + 0.008, 0.018, trim, [0, y, 0], [PI / 2, 0, 0])
    else if (t) { const r = rng(3); ys.forEach((y, j) => around(t === 4 ? 14 : 9, (a, i) => { const q = a + j * 0.33, at: [number, number, number] = [sin(q) * (R(y) + 0.01), y, cos(q) * (R(y) + 0.01)]; if (t === 2) b.ball(0.038, '#fff4dc', at); else if (t === 3) { if ((i + j) % 2) b.box(0.13, 0.095, 0.03, trim, at, [0, q, 0]) } else b.cone(0.055, 0.1, r() < 0.5 ? '#ffc21e' : '#ffe27a', at, [PI, q, 0], 5) })) }
  })
}
/** Cái mẹt úp che trái cây khi đã gọi tên. */
export const lid = () => keep('met', (b) => { b.cyl(0.95, 1.02, 0.12, '#d8b060', [0, 0.07, 0], undefined, 24).torus(0.96, 0.06, '#8a6a2c', [0, 0.13, 0], [PI / 2, 0, 0]).torus(0.6, 0.025, '#a8823c', [0, 0.14, 0], [PI / 2, 0, 0]).torus(0.28, 0.025, '#a8823c', [0, 0.14, 0], [PI / 2, 0, 0]); around(4, (a) => b.box(1.8, 0.015, 0.05, '#a8823c', [0, 0.135, 0], [0, a / 2, 0])); b.ball(0.12, '#e8402e', [0, 0.15, 0], [1, 0.5, 1]) })
