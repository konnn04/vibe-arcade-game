/** Người chơi trên sân: con thú màu mình, vòng màu dưới chân, mũ hội và đồ cầm trên đầu. */
import { Hero, type PoseName as Hp } from '@arcade/kit3d'
import * as THREE from 'three'
import { solid, sprite } from './props'
import type { Actor } from './sim'

const PI = Math.PI
function hat(i: number, color: string): THREE.Object3D | null {
  if (i === 1) return solid('h1', (B) => { B.cone(0.62, 0.34, '#f0d890', [0, 0.14, 0], undefined, 18); B.torus(0.6, 0.025, '#c09a42', [0, -0.02, 0], [PI / 2, 0, 0]) })
  if (i === 2) return solid('h2' + color, (B) => { B.torus(0.3, 0.11, '#2a2030', [0, 0, 0], [PI / 2, 0, 0]); B.torus(0.29, 0.09, color, [0, 0.12, 0], [PI / 2, 0, 0]) })
  if (i === 3) return solid('h3', (B) => { B.torus(0.34, 0.06, '#5ac04a', [0, 0, 0], [PI / 2, 0, 0]); for (let k = 0; k < 7; k++) B.ball(0.11, k % 2 ? '#ff8ab0' : '#ffd0e0', [Math.cos(k * 0.9) * 0.34, 0.05, Math.sin(k * 0.9) * 0.34]) })
  if (i === 4) return solid('h4', (B) => { B.ball(0.4, '#e8402e', [0, 0.14, -0.05], [1, 0.8, 1]); for (const s of [-1, 1]) { B.ball(0.13, '#ffffff', [s * 0.17, 0.3, 0.3]); B.ball(0.06, '#1b1530', [s * 0.17, 0.3, 0.42]); B.cone(0.1, 0.24, '#ffd23f', [s * 0.3, 0.45, -0.05], [0, 0, -s * 0.5]) } B.ball(0.09, '#ffd23f', [0, 0.45, 0.22]); for (let k = -3; k <= 3; k++) B.ball(0.09, '#fff4dc', [k * 0.12, -0.02, 0.36 - Math.abs(k) * 0.04]) })
  if (i === 5) return solid('h5', (B) => { B.cyl(0.27, 0.31, 0.26, '#2a4a9a', [0, 0.1, 0]); B.box(1.15, 0.07, 0.13, '#2a4a9a', [0, 0.06, -0.14]); B.ball(0.08, '#ffd23f', [0, 0.14, 0.3]) })
  if (i === 6) return solid('h6', (B) => { B.cyl(0.29, 0.25, 0.2, '#ffc12e', [0, 0.06, 0]); for (let k = 0; k < 6; k++) B.cone(0.08, 0.22, '#ffd860', [Math.cos(k * PI / 3) * 0.26, 0.24, Math.sin(k * PI / 3) * 0.26]); B.ball(0.07, '#e8402e', [0, 0.08, 0.29]) }, true)
  return null
}
const carried: Record<string, () => THREE.Object3D> = {
  blind: () => solid('blind', (B) => { B.torus(0.43, 0.085, '#e8402e', [0, -0.34, 0], [PI / 2, 0, 0]) }),
  flag: () => solid('cflag', (B) => { B.box(0.55, 0.38, 0.05, '#ffd23f', [0, 0.6, 0]); B.cyl(0.03, 0.03, 0.8, '#d8c060', [-0.3, 0.45, 0]) }, true),
  wood: () => solid('cwood', (B) => { for (const s of [-1, 0, 1]) B.cyl(0.13, 0.13, 0.9, '#a86a3a', [0, 0.45 + (s ? 0 : 0.18), s * 0.16], [0, 0, PI / 2]) }),
  water: () => solid('cwater', (B) => { B.cyl(0.32, 0.25, 0.4, '#8a6a2c', [0, 0.5, 0]); B.cyl(0.28, 0.28, 0.42, '#4ab0ff', [0, 0.51, 0]) }),
  ball: () => solid('cball', (B) => { B.ball(0.2, '#ffd23f', [0, 0.6, 0]) }, true),
}
export interface View { h: Hero; g: THREE.Group; tag: HTMLElement; hat: number; car: string; hatO: THREE.Object3D | null; carO: THREE.Object3D | null; ph: number; px: number; pz: number; html: string; dz: THREE.Sprite }
export function makeActor(a: Actor, tags: HTMLElement): View {
  const h = new Hero(a.slot % 8, a.c), g = new THREE.Group(), tag = document.createElement('div'); tag.className = 'hv-tag'; tag.style.setProperty('--c', a.c); tags.append(tag)
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.68, 32).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: a.c, toneMapped: false, depthWrite: false, transparent: true, opacity: 0.95 })); ring.position.y = 0.07; ring.renderOrder = 3
  const dz = sprite('💫', 0.7); dz.position.y = 2.2; dz.visible = false
  h.root.scale.setScalar(0.9); g.add(h.root, ring, dz)
  return { h, g, tag, hat: -1, car: '', hatO: null, carO: null, ph: 0, px: a.x, pz: a.z, html: '', dz }
}
/** Cập nhật dáng và vị trí; vx, vz suy ra từ hai khung hình nên máy xem lại cũng chạy chân đúng. */
export function moveActor(v: View, a: Actor, t: number, dt: number, k?: number) {
  const sp = Math.hypot(a.x - v.px, a.z - v.pz) / Math.max(dt, 1e-3); v.px = a.x; v.pz = a.z
  v.g.position.set(a.x, a.y, a.z); v.h.root.rotation.y += Math.atan2(Math.sin(a.ry - v.h.root.rotation.y), Math.cos(a.ry - v.h.root.rotation.y)) * Math.min(1, dt * 14)
  v.ph += dt * (6 + Math.min(8, sp * 1.6))
  const p = a.pose as Hp
  if (p === 'run') v.h.pose('run', v.ph, dt, Math.min(1, Math.max(0.35, sp / 5)))
  else if (p === 'jab' || p === 'cross' || p === 'smash' || p === 'throwIt') v.h.pose(p, t, dt, k ?? (t * 2.2) % 1)
  else v.h.pose(p, t + a.slot, dt, k ?? 0.5)
  v.dz.visible = p === 'dizzy'; if (v.dz.visible) v.dz.position.x = Math.sin(t * 8) * 0.3
  if (v.hat !== a.hat) { v.hat = a.hat; v.hatO?.removeFromParent(); v.hatO = hat(a.hat, a.c); if (v.hatO) { v.hatO.position.y = 0.74; v.h.head.add(v.hatO) } }
  if (v.car !== a.car) { v.car = a.car; v.carO?.removeFromParent(); v.carO = carried[a.car]?.() ?? null; if (v.carO) { v.carO.position.y = a.car === 'blind' ? 0.74 : 0.9; v.h.head.add(v.carO) } }
}
