import { Builder } from '@arcade/kit3d'
import * as THREE from 'three'
import type { Buff, Kind } from './sim'

const X: [number, number, number] = [Math.PI / 2, 0, 0], Z: [number, number, number] = [0, 0, Math.PI / 2]
const mix = (c: string, d: string, t: number) => new THREE.Color(c).lerp(new THREE.Color(d), t)
export const FOE: Record<Kind, string> = { hero: '#ffffff', gray: '#8f8a9c', sniper: '#3f9a5c', rush: '#e0b03a', miner: '#b05ac0', heavy: '#4a4658', boss: '#7a2430' }

/** Thân xe, mặt trước là +z. */
export function hull(c: string, k: Kind) {
  const b = new Builder(), d = mix(c, '#1b1530', 0.35), l = mix(c, '#fff4dc', 0.35)
  b.bevel(1.05, 0.42, 1.72, 0.1, c, [0, 0.5, 0]).bevel(0.98, 0.2, 1.1, 0.07, l, [0, 0.76, -0.12]).bevel(1.02, 0.3, 0.3, 0.08, d, [0, 0.52, 0.8], [-0.5, 0, 0])
  for (const s of [-1, 1]) {
    b.bevel(0.34, 0.44, 1.9, 0.14, '#2a2636', [s * 0.62, 0.3, 0])
    for (let i = -4; i <= 4; i++) b.box(0.37, 0.05, 0.1, '#17141f', [s * 0.62, 0.525, i * 0.19]).box(0.37, 0.05, 0.1, '#17141f', [s * 0.62, 0.07, i * 0.19])
    for (let i = -1; i <= 1; i++) b.cyl(0.17, 0.17, 0.36, l, [s * 0.63, 0.28, i * 0.55], Z, 14).cyl(0.07, 0.07, 0.4, d, [s * 0.63, 0.28, i * 0.55], Z, 10)
    b.bevel(0.4, 0.07, 1.8, 0.03, d, [s * 0.62, 0.6, 0]).cyl(0.08, 0.08, 0.06, '#fff0b0', [s * 0.36, 0.6, 0.93], X, 12).cyl(0.07, 0.07, 0.3, '#4a4658', [s * 0.3, 0.62, -0.95], X, 10)
  }
  b.box(0.5, 0.12, 0.26, '#a8733f', [0, 0.78, -0.72])
  if (k === 'heavy' || k === 'boss') for (const s of [-1, 1]) b.bevel(0.12, 0.36, 1.5, 0.04, '#aab2c0', [s * 0.86, 0.42, 0])
  if (k === 'miner') b.cyl(0.24, 0.28, 0.14, '#ff4b3e', [0, 0.86, -0.7])
  return b.build()
}
/** Tháp pháo. */
export function turret(c: string, k: Kind) {
  const b = new Builder(), d = mix(c, '#1b1530', 0.35), l = mix(c, '#fff4dc', 0.35)
  b.cyl(0.4, 0.5, 0.34, c, [0, 0.17, 0], undefined, 20).torus(0.44, 0.05, d, [0, 0.04, 0], X).cyl(0.26, 0.26, 0.07, d, [0, 0.36, -0.04], undefined, 18)
  const L = k === 'sniper' ? 1.35 : k === 'heavy' ? 0.85 : 0.95, r = k === 'heavy' ? 0.15 : k === 'sniper' ? 0.075 : 0.11
  if (k === 'boss') for (const a of [-0.5, -0.25, 0, 0.25, 0.5]) b.cyl(0.09, 0.11, 0.9, l, [Math.sin(a) * 0.75, 0.2, Math.cos(a) * 0.75], [Math.PI / 2, 0, -a], 12)
  else b.bevel(0.34, 0.26, 0.24, 0.06, d, [0, 0.19, 0.42]).cyl(r, r, L, l, [0, 0.2, 0.42 + L / 2], X, 14).cyl(r * 1.45, r * 1.45, 0.2, d, [0, 0.2, 0.42 + L], X, 14)
  if (k !== 'hero') { b.ball(0.23, c, [0, 0.42, -0.04], [1, 0.8, 1]); for (const s of [-1, 1]) b.ball(0.09, '#fff4dc', [s * 0.12, 0.46, 0.16], undefined, 10).ball(0.05, '#e8352a', [s * 0.12, 0.45, 0.235], undefined, 8).box(0.16, 0.04, 0.06, '#1b1530', [s * 0.12, 0.57, 0.17], [0, 0, s * 0.45]) }
  return b.build()
}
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
