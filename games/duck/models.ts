import { Builder } from '@arcade/kit3d'
import * as THREE from 'three'
import type { Kind } from './data'

const P = Math.PI, INK = '#1b1530'
interface Look { body: string; belly: string; head: string; ring?: string; tail: string; wing: string; tip: string; bill?: string }
const LOOK: Partial<Record<Kind, Look>> = {
  vit: { body: '#a87848', belly: '#f0dcb8', head: '#1f8a4e', ring: '#ffffff', tail: '#5a3c28', wing: '#8a6038', tip: '#2f6ad8' }, le: { body: '#3f7fc0', belly: '#d8f0ff', head: '#c8542e', ring: '#ffe8a0', tail: '#26507e', wing: '#2f68a8', tip: '#ffffff' },
  vang: { body: '#ffc21a', belly: '#fff0a0', head: '#ffcf3a', tail: '#e89a00', wing: '#ffaa00', tip: '#fff4c0' }, mu: { body: '#8f9a5a', belly: '#e8e4b8', head: '#6a7a3a', ring: '#e8e4b8', tail: '#5a6634', wing: '#75824a', tip: '#404a24' },
  me: { body: '#fff4e0', belly: '#ffffff', head: '#fff4e0', tail: '#f0dcb8', wing: '#ffe8c8', tip: '#ffd0a0' }, con: { body: '#ffe04a', belly: '#fff4a8', head: '#ffe04a', tail: '#f8c828', wing: '#f8c828', tip: '#ffe88a' }, go: { body: '#ff8a3a', belly: '#ffe4b0', head: '#2a9a8a', ring: '#fff4dc', tail: '#c85a1a', wing: '#e8702a', tip: '#fff4dc' },
  vua: { body: '#8a4ae0', belly: '#f0dcff', head: '#6a2ac0', ring: '#ffd23f', tail: '#4a1a90', wing: '#7438d0', tip: '#ffd23f' }, may: { body: '#8a98ac', belly: '#d8e4f0', head: '#6a7890', ring: '#ff5a3a', tail: '#4a5468', wing: '#76849a', tip: '#ff5a3a', bill: '#ffd23f' }, rong: { body: '#d8302a', belly: '#ffd890', head: '#b81e2a', ring: '#ffb01a', tail: '#7a1020', wing: '#a81828', tip: '#ffb01a' },
}
/** Vịt nhìn về +x, thân dài chừng hai đơn vị. */
export function bodyGeo(k: Kind) {
  const b = new Builder()
  if (k === 'dia') return b.cyl(1, 0.8, 0.22, '#ff6a2a').cyl(0.66, 0.66, 0.26, '#ffb03a').cyl(0.3, 0.3, 0.3, '#fff4dc').build()
  if (k === 'trung') return b.ball(1, '#fffaf0', [0, 0, 0], [0.85, 1.1, 0.85], 20).ball(0.2, '#f0d8b0', [0.4, 0.3, 0.62]).ball(0.14, '#f0d8b0', [-0.3, -0.2, 0.76]).build()
  if (k === 'bom') return b.ball(0.82, '#2a2438', [0, 0, 0]).ball(0.24, '#6a6288', [-0.3, 0.36, 0.55]).cyl(0.24, 0.28, 0.26, '#8a94a8', [0, 0.84, 0]).cyl(0.05, 0.05, 0.4, '#e8c88a', [0.08, 1.1, 0], [0, 0, -0.4]).ball(0.14, '#ff7a1a', [0.18, 1.3, 0]).box(1.7, 0.08, 0.26, '#ff4b3e', [0, 1, -0.3]).torus(0.36, 0.07, '#ff4b3e', [0, -0.05, 0.62]).build()
  if (k === 'bong') return b.ball(1, '#ff5a8a', [0, 0.2, 0], [0.86, 1, 0.86], 20).ball(0.2, '#ffd0e0', [-0.34, 0.6, 0.62]).cone(0.16, 0.2, '#d83a68', [0, -0.84, 0]).cyl(0.02, 0.02, 1, '#fff4dc', [0, -1.4, 0]).build()
  if (k === 'qua') { for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * P; b.cyl(0.018, 0.018, 1.55, '#fff4dc', [Math.cos(a) * 0.52, 0.85, Math.sin(a) * 0.52], [Math.sin(a) * 0.52, 0, -Math.cos(a) * 0.52]) } return b.bevel(1.25, 1.05, 1.25, 0.1, '#ffd23f', [0, -0.35, 0]).box(1.3, 1.08, 0.26, '#ff4b3e', [0, -0.35, 0]).box(0.26, 1.08, 1.3, '#ff4b3e', [0, -0.35, 0]).ball(0.22, '#ff4b3e', [0, 0.28, 0]).add(new THREE.SphereGeometry(1.25, 18, 8, 0, 2 * P, 0, P / 2.3), '#4ac8ff', { at: [0, 1, 0], scale: [1, 0.85, 1] }).add(new THREE.SphereGeometry(1.27, 4, 8, 0, P / 4, 0, P / 2.32), '#ffffff', { at: [0, 1, 0], scale: [1, 0.85, 1] }).add(new THREE.SphereGeometry(1.27, 4, 8, P / 2, P / 4, 0, P / 2.32), '#ffffff', { at: [0, 1, 0], scale: [1, 0.85, 1] }).build() }
  if (k === 'ga') return b.ball(0.78, '#fff8ec', [0, -0.1, 0], [1.1, 1, 0.8]).ball(0.36, '#fff8ec', [0.7, 0.62, 0]).cone(0.12, 0.34, '#ffb01a', [1.1, 0.6, 0], [0, 0, -P / 2]).ball(0.14, '#e8302a', [0.62, 1, 0]).ball(0.12, '#e8302a', [0.78, 1.02, 0]).ball(0.1, '#e8302a', [0.96, 0.36, 0]).cone(0.36, 0.9, '#e8c8a0', [-0.9, 0.4, 0], [0, 0, 0.8]).ball(0.08, INK, [0.88, 0.7, 0.29]).ball(0.08, INK, [0.88, 0.7, -0.29]).box(0.9, 0.7, 0.1, '#8a5a30', [0, -0.95, 0]).build()
  const L = LOOK[k]!, big = k === 'vua' || k === 'may' || k === 'rong', bill = L.bill ?? '#ffa01a'
  b.ball(0.72, L.body, [0, 0, 0], [1.28, 0.88, 0.84], 22).ball(0.62, L.belly, [0.16, -0.2, 0], [1.2, 0.76, 0.86], 20).cone(0.32, 0.8, L.tail, [-1.05, 0.2, 0], [0, 0, 1.05]).cone(0.2, 0.6, L.tip, [-1.02, 0.36, 0], [0, 0, 0.8])
  b.cyl(0.2, 0.32, 0.62, L.head, [0.74, 0.4, 0], [0, 0, -0.42]).ball(0.43, L.head, [0.95, 0.76, 0], [1, 0.96, 0.92], 20); if (L.ring) b.torus(0.26, 0.055, L.ring, [0.7, 0.34, 0], [P / 2, 0.42, 0])
  b.ball(0.24, bill, [1.42, 0.7, 0], [1.35, 0.3, 0.95]).ball(0.2, '#e07a10', [1.38, 0.6, 0], [1.2, 0.24, 0.85])
  for (const s of [-1, 1]) { b.ball(0.15, '#ffffff', [1.12, 0.88, s * 0.31]).ball(0.08, INK, [1.2, 0.89, s * 0.4]); if (big) b.box(0.36, 0.1, 0.12, INK, [1.13, 1.05, s * 0.34], [0, 0, -0.45]); if (!big) b.ball(0.13, '#ff9a1a', [-0.45, -0.62, s * 0.24], [1.5, 0.4, 0.9]) }
  if (k === 'mu') b.add(new THREE.SphereGeometry(0.5, 18, 8, 0, 2 * P, 0, P / 2), '#6a7690', { at: [0.93, 0.88, 0] }).cyl(0.56, 0.56, 0.07, '#4a5468', [0.93, 0.88, 0]).cyl(0.06, 0.06, 0.16, '#4a5468', [0.93, 1.42, 0]).box(0.3, 0.07, 0.07, '#4a5468', [1.55, 0.9, 0])
  if (k === 'vang') for (let i = 0; i < 3; i++) b.cone(0.07, 0.36, '#ffffff', [0.82 - i * 0.1, 1.24 - i * 0.04, 0], [0, 0, 0.3 + i * 0.3])
  if (k === 'me') b.cone(0.3, 0.3, '#ff6a9a', [0.88, 1.2, 0.16], [0.9, 0, 0]).cone(0.3, 0.3, '#ff6a9a', [0.88, 1.2, -0.16], [-0.9, 0, 0])
  if (k === 'go') b.cyl(0.06, 0.06, 0.9, '#8a5a30', [0, -0.95, 0]).cyl(0.3, 0.3, 0.06, '#ffffff', [0, 0, 0.62], [P / 2, 0, 0]).cyl(0.18, 0.18, 0.08, '#ff4b3e', [0, 0, 0.63], [P / 2, 0, 0])
  if (k === 'vua') { b.cyl(0.36, 0.3, 0.24, '#ffd23f', [0.9, 1.2, 0]); for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * P; b.cone(0.1, 0.3, '#ffd23f', [0.9 + Math.cos(a) * 0.31, 1.44, Math.sin(a) * 0.31]).ball(0.06, '#ff4b6a', [0.9 + Math.cos(a) * 0.31, 1.62, Math.sin(a) * 0.31]) } b.add(new THREE.ConeGeometry(0.75, 1.5, 14, 1, true), '#d8304a', { at: [-0.35, 0.15, 0], rot: [0, 0, -1.25], scale: [1, 1, 1.05] }) }
  if (k === 'may') { b.cyl(0.03, 0.03, 0.5, '#d8e4f0', [0.85, 1.35, 0]).ball(0.11, '#ff3a2a', [0.85, 1.64, 0]).cyl(0.2, 0.2, 0.12, '#4a5468', [-0.2, 0.68, 0]); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) b.ball(0.05, '#4a5468', [-0.6 + i * 0.24, 0.12, s * 0.58]); for (const s of [-1, 1]) b.cyl(0.2, 0.26, 0.6, '#4a5468', [-0.8, -0.3, s * 0.42], [0, 0, P / 2]).ball(0.2, '#ff8a1a', [-1.1, -0.3, s * 0.42], [1.2, 0.7, 0.7]) }
  if (k === 'rong') { for (const s of [-1, 1]) b.cone(0.11, 0.62, '#fff0c8', [0.72, 1.3, s * 0.22], [s * 0.25, 0, 0.7]).cone(0.05, 0.7, '#ffb01a', [1.5, 0.92, s * 0.26], [s * 0.9, 0, -0.5]); for (let i = 0; i < 6; i++) b.cone(0.13, 0.4 - i * 0.03, '#ffb01a', [0.5 - i * 0.28, 0.72 - Math.abs(i - 2) * 0.06, 0], [0, 0, 0.35]) }
  return b.build()
}
export function wingGeo(k: Kind) {
  const L = LOOK[k]; if (!L || k === 'go') return null; const b = new Builder(), w = k === 'con' ? 0.55 : k === 'rong' ? 1.35 : 1
  // Cánh dang ra theo +z, gốc ở vai
  b.ball(0.5, L.wing, [0, 0, 0.42 * w], [0.95, 0.16, 1 * w]); for (let i = 0; i < 4; i++) b.ball(0.34, i === 3 ? L.tip : L.wing, [-0.12 - i * 0.05, 0, (0.72 + i * 0.2) * w], [0.95 - i * 0.12, 0.13, 0.72]); return b.build()
}
export const propGeo = () => new Builder().box(2.2, 0.05, 0.2, '#d8e4f0').cyl(0.1, 0.1, 0.16, '#ff5a3a').build()
