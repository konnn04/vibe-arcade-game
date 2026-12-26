import { Builder, merge, tint } from '@arcade/kit3d'
import { parts } from './parts'
import type { Buff, Kind } from './sim'

const X: [number, number, number] = [Math.PI / 2, 0, 0]
export const FOE: Record<Kind, string> = { hero: '#ffffff', gray: '#8f8a9c', sniper: '#3f9a5c', rush: '#e0b03a', miner: '#b05ac0', heavy: '#4a4658', mortar: '#c26a3a', split: '#3a9ab0', bit: '#6ac4d4', ghost: '#7a86c8', medic: '#e8e4da', siege: '#5a4a2a', hive: '#3a5a4a', boss: '#7a2430' }

/** Thân xe, mặt trước là +z. */
export const hull = (c: string, k: Kind) => merge([tint(parts.hull, c), ...(k === 'heavy' || k === 'boss' || k === 'siege' || k === 'hive' || k === 'split' || k === 'rush' ? [tint(parts.armor, c)] : []), ...(k === 'miner' || k === 'hive' ? [tint(parts.minerack, c)] : [])])
const GUN: Partial<Record<Kind, string>> = { sniper: 'gun_long', heavy: 'gun_fat', boss: 'gun_fan', siege: 'gun_fat', hive: 'gun_fan', ghost: 'gun_long' }
/** Tháp pháo: xe người chơi có cửa cho linh vật ngồi, xe địch có mặt cau có. */
/** Phù hiệu riêng trên nóc để nhận ra từng loại từ xa. */
const badge = (k: Kind) => {
  const b = new Builder()
  if (k === 'mortar' || k === 'siege') for (const x of k === 'siege' ? [-0.34, 0.34] : [0]) b.cyl(0.2, 0.26, 0.75, '#2a2636', [x, 0.62, -0.2], [0.5, 0, 0], 16).torus(0.21, 0.05, '#ffb61e', [x, 0.95, -0.02], [Math.PI / 2 + 0.5, 0, 0])
  if (k === 'medic') b.bevel(0.62, 0.12, 0.2, 0.04, '#e8352a', [0, 0.5, -0.15]).bevel(0.2, 0.12, 0.62, 0.04, '#e8352a', [0, 0.5, -0.15])
  if (k === 'split') for (const x of [-0.24, 0.24]) b.ball(0.22, '#ffd23f', [x, 0.48, -0.2], undefined, 12)
  if (k === 'ghost') b.cone(0.16, 0.5, '#cfd6ff', [0, 0.65, -0.25], undefined, 10).ball(0.1, '#7af0ff', [0, 0.95, -0.25], undefined, 10)
  if (k === 'hive') for (const [x, z] of [[-0.3, 0], [0.3, 0], [0, -0.42]]) b.cyl(0.22, 0.22, 0.4, '#ffb61e', [x, 0.5, z], undefined, 6).cyl(0.13, 0.13, 0.06, '#2a2636', [x, 0.72, z], undefined, 6)
  return b
}
const HAS: Kind[] = ['mortar', 'siege', 'medic', 'split', 'ghost', 'hive']
export const turret = (c: string, k: Kind) => merge([...(HAS.includes(k) ? [badge(k).build()] : []), tint(k === 'hero' ? parts.turret : parts.turret_foe, c), tint(parts[GUN[k] ?? 'gun_std'], c)])
export function buffGeo(k: Buff) {
  const b = new Builder()
  if (k === 'tri') for (const a of [-0.4, 0, 0.4]) b.cyl(0.09, 0.09, 0.4, '#ffd23f', [a * 0.7, 0, 0], [0, 0, -a], 12).cone(0.09, 0.18, '#e8352a', [a * 0.7 + Math.sin(a) * 0.29, Math.cos(a) * 0.29, 0], [0, 0, -a], 12)
  if (k === 'rico') b.torus(0.26, 0.07, '#12b5a6').ball(0.12, '#fff4dc')
  if (k === 'rocket') b.cyl(0.13, 0.13, 0.5, '#e8352a').cone(0.13, 0.24, '#fff4dc', [0, 0.36, 0]).box(0.44, 0.16, 0.05, '#2a2636', [0, -0.2, 0]).box(0.05, 0.16, 0.44, '#2a2636', [0, -0.2, 0])
  if (k === 'shield') b.cyl(0.32, 0.32, 0.1, '#2f8cff', [0, 0.04, 0], X, 6).cyl(0.2, 0.2, 0.13, '#cfe6ff', [0, 0.04, 0], X, 6)
  if (k === 'speed') for (const y of [-0.12, 0.12]) b.box(0.32, 0.1, 0.12, '#ffb61e', [-0.1, y + 0.1, 0], [0, 0, 0.7]).box(0.32, 0.1, 0.12, '#ffb61e', [0.1, y + 0.1, 0], [0, 0, -0.7])
  if (k === 'mine') b.cyl(0.3, 0.34, 0.16, '#2a2636', [0, 0, 0], undefined, 18).cyl(0.13, 0.13, 0.1, '#ff4b3e', [0, 0.12, 0])
  if (k === 'heal') b.box(0.5, 0.18, 0.18, '#22c36b').box(0.18, 0.5, 0.18, '#22c36b')
  return b.build()
}
