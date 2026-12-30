import { Builder, loadParts, tint } from '@arcade/kit3d'
import type { BufferGeometry } from 'three'
import type { Item, Prop } from './campaign'
import url from './assets/models.glb?url'
import arms from '../fps/assets/models.glb?url'
import own from '../survival/assets/models.glb?url'
import { GUNS } from '../fps/kit'
/** Gói game chỉ sẵn sàng khi mẫu 3D đã tải xong, nên màn hình chờ hiện đúng. */
export const [parts, gear, kit] = await Promise.all([loadParts(url), loadParts(arms), loadParts(own)])
const X: [number, number, number] = [Math.PI / 2, 0, 0]
parts.flame ??= new Builder().cyl(0.09, 0.09, 0.45, '#d8452f', [0, -0.1, -0.1], X, 12).cyl(0.035, 0.035, 0.7, '#6a6678', [0, 0.04, 0.35], X, 8).cone(0.09, 0.16, '#39364a', [0, 0.04, 0.72], [-Math.PI / 2, 0, 0], 10).box(0.06, 0.08, 0.5, '#39364a', [0, 0.02, 0]).ball(0.03, '#ffb61e', [0, -0.02, 0.76]).build()

export function itemGeo(k: Item): BufferGeometry {
  const b = new Builder()
  if (k === 'can') b.bevel(0.55, 0.7, 0.28, 0.06, '#e8452f').box(0.3, 0.08, 0.08, '#b02f20', [0, 0.42, 0]).cyl(0.06, 0.06, 0.2, '#ffb61e', [0.18, 0.44, 0], [0, 0, -0.5]).box(0.5, 0.07, 0.3, '#b02f20', [0, 0, 0], [0, 0, 0.8]).box(0.5, 0.07, 0.3, '#b02f20', [0, 0, 0], [0, 0, -0.8])
  if (k === 'med') b.bevel(0.75, 0.5, 0.3, 0.07, '#fff4dc').box(0.32, 0.1, 0.32, '#ff4b3e').box(0.1, 0.32, 0.32, '#ff4b3e').torus(0.13, 0.035, '#b8453f', [0, 0.28, 0])
  if (k === 'key') b.bevel(0.6, 0.4, 0.06, 0.025, '#2f8cff').box(0.6, 0.08, 0.07, '#1b1530', [0, 0.1, 0]).box(0.14, 0.12, 0.08, '#ffd23f', [-0.16, -0.06, 0]).torus(0.09, 0.025, '#e8e4f0', [0.22, 0.24, 0])
  if (k === 'part') { b.cyl(0.24, 0.24, 0.14, '#c9a23a', [0, 0, 0], X, 16).cyl(0.09, 0.09, 0.18, '#39364a', [0, 0, 0], X, 12); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; b.box(0.11, 0.11, 0.13, '#c9a23a', [Math.cos(a) * 0.28, Math.sin(a) * 0.28, 0], [0, 0, a]) } }
  return b.build()
}
/** Đồ nhiệm vụ đặt cố định trong màn. */
export function propGeo(k: Prop): BufferGeometry {
  const b = new Builder(), I = '#2c2a3c'
  if (k === 'gen') { b.bevel(2, 1.1, 1.3, 0.08, '#e0a020', [0, 0.72, 0]).box(2.1, 0.16, 1.4, I, [0, 0.12, 0]).cyl(0.1, 0.1, 0.8, I, [0.7, 1.6, 0.3]).box(0.7, 0.5, 0.06, I, [-0.45, 0.85, 0.66]).ball(0.08, '#22e37b', [-0.62, 0.95, 0.7]).ball(0.08, '#ff4b3e', [-0.36, 0.95, 0.7]); for (let i = 0; i < 5; i++) b.box(0.05, 0.6, 0.05, I, [0.3 + i * 0.13, 0.75, 0.66]) }
  if (k === 'radio') { for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.box(0.1, 5, 0.1, '#c2452f', [x * 0.42, 2.5, z * 0.42], [z * -0.1, 0, x * 0.1]); for (let i = 0; i < 5; i++) b.box(1.3 - i * 0.2, 0.08, 0.08, '#fff4dc', [0, 0.6 + i, 0.4 - i * 0.06]).box(0.08, 0.08, 1.3 - i * 0.2, '#fff4dc', [0.4 - i * 0.06, 0.6 + i, 0]); b.cone(0.7, 0.4, '#e8e4f0', [0, 4.6, 0.5], [-1.9, 0, 0], 16).ball(0.12, '#ff4b3e', [0, 5.2, 0]).bevel(1.1, 0.9, 0.6, 0.06, '#4a6a7a', [0, 0.5, 0]) }
  if (k === 'truck') { b.bevel(2.4, 1.9, 4, 0.1, '#e8e4da', [0, 1.6, -0.9]).bevel(2.3, 1.5, 1.7, 0.18, '#c2452f', [0, 1.25, 2.05]).box(2, 0.6, 0.08, '#8fc6d8', [0, 1.6, 2.88]).box(2.44, 0.35, 3.2, '#c2452f', [0, 1.7, -0.9]).box(2.5, 0.3, 5.8, I, [0, 0.5, 0]).box(0.9, 0.18, 0.3, '#2f8cff', [-0.45, 2.15, 1.9]).box(0.9, 0.18, 0.3, '#ff4b3e', [0.45, 2.15, 1.9]); for (const x of [-1.1, 1.1]) for (const z of [-1.9, 1.9]) b.cyl(0.52, 0.52, 0.4, '#17142a', [x, 0.52, z], [0, 0, Math.PI / 2]).cyl(0.24, 0.24, 0.44, '#aab2c0', [x, 0.52, z], [0, 0, Math.PI / 2]) }
  if (k === 'boat') b.bevel(2.8, 1.1, 5.6, 0.3, '#2f7f8f', [0, 0.7, -0.5]).cone(1.35, 2.2, '#2f7f8f', [0, 0.72, 3], [Math.PI / 2, Math.PI / 4, 0], 4).box(2.9, 0.18, 5.6, '#fff4dc', [0, 1.28, -0.5]).bevel(1.7, 1.4, 2, 0.12, '#fff4dc', [0, 2, -1]).box(1.5, 0.6, 0.06, '#8fc6d8', [0, 2.2, 0.03]).cyl(0.05, 0.05, 2, I, [0, 3.4, -1.4]).ball(0.1, '#ffb61e', [0, 4.4, -1.4])
  if (k === 'heli') b.ball(1.2, '#e0a020', [0, 1.6, 0.6], [1, 0.95, 1.45]).ball(1, '#8fc6d8', [0, 1.7, 1.35], [0.95, 0.85, 1.05]).box(0.4, 0.45, 3.4, '#e0a020', [0, 1.9, -2.3]).box(0.1, 1.1, 0.7, '#c2452f', [0, 2.4, -3.9]).cyl(0.12, 0.12, 0.6, I, [0, 2.9, 0.4]).box(8, 0.06, 0.32, I, [0, 3.2, 0.4], [0, 0.5, 0]).box(8, 0.06, 0.32, I, [0, 3.2, 0.4], [0, 2.07, 0]).box(0.12, 0.12, 3.6, I, [-0.9, 0.12, 0.4]).box(0.12, 0.12, 3.6, I, [0.9, 0.12, 0.4]).box(0.1, 0.7, 0.1, I, [-0.8, 0.45, 1.2]).box(0.1, 0.7, 0.1, I, [0.8, 0.45, 1.2]).box(0.1, 0.7, 0.1, I, [-0.8, 0.45, -0.4]).box(0.1, 0.7, 0.1, I, [0.8, 0.45, -0.4])
  if (k === 'seal') b.cyl(0.8, 0.95, 0.5, '#6f787c', [0, 0.25, 0], undefined, 8).cyl(0.45, 0.6, 1.1, '#9aa3a8', [0, 0.95, 0], undefined, 8).ball(0.34, '#b06cf0', [0, 1.75, 0]).torus(0.55, 0.07, '#c9a23a', [0, 1.4, 0], X)
  if (k === 'core') { b.cyl(1.3, 1.5, 0.6, I, [0, 0.3, 0], undefined, 20).cyl(1.3, 1.3, 0.4, I, [0, 3.8, 0], undefined, 20).cyl(0.62, 0.62, 3, '#ff6a3a', [0, 2, 0], undefined, 20); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; b.cyl(0.09, 0.09, 3.2, '#aab2c0', [Math.cos(a) * 1.15, 2, Math.sin(a) * 1.15]) } for (const y of [1.2, 2, 2.8]) b.torus(0.85, 0.07, '#ffb61e', [0, y, 0], X) }
  return b.build()
}
/** Ổ thây ma: khối thịt phập phồng bám dưới sàn. */
export const nestGeo = () => { const b = new Builder().ball(0.9, '#8a3f5c', [0, 0.35, 0], [1, 0.6, 1], 18).ball(0.55, '#b0567a', [0, 0.8, 0], [1, 1, 1], 16); for (let i = 0; i < 7; i++) { const a = i * 0.9; b.ball(0.26 + (i % 3) * 0.05, i % 2 ? '#c8e04a' : '#a04a6a', [Math.cos(a) * 0.72, 0.42 + (i % 2) * 0.2, Math.sin(a) * 0.72], undefined, 10).cyl(0.05, 0.16, 0.9, '#6a2f48', [Math.cos(a + 0.4) * 1.05, 0.1, Math.sin(a + 0.4) * 1.05], [Math.sin(a + 0.4) * 1.2, 0, -Math.cos(a + 0.4) * 1.2], 7) } return b.build() }
/** Hình khẩu súng, nòng hướng +z. 11 là súng phun lửa. */
export const gunGeo = (g: number, c = '#ff8a3a') => (g === 11 ? parts.flame : tint(gear[GUNS[g].geo], c))
/** Tay trái đỡ ở đâu và đầu nòng ở đâu, dọc theo nòng. */
export const HOLD = [0.24, 0.36, 0.36, 0.36, 0.3, 0.03, 0.18, 0.36, 0.2, 0.31, 0.03, 0.2], TIP = [0.42, 0.72, 0.65, 1, 0.76, 0.24, 0.42, 0.79, 0.45, 0.53, 0.36, 0.78]
export const bombGeo = (k: number) => tint(k === 1 ? gear.molo : k === 2 ? gear.fog : gear.nade, k === 1 ? '#d8452e' : k === 2 ? '#5a8f6a' : '#5a7a45')
export const lootGeo = { ammo: tint(kit.dan1), med: tint(gear.med ?? kit.quat), drink: tint(kit.lon), crate: tint(kit.thung) }
