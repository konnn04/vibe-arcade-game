import { clamp } from '@arcade/sdk'
import { Hero, mesh, paint, POSES, type Pose } from '@arcade/kit3d'
import * as THREE from 'three'
import type { Sport } from './data'
import { geo } from './models'
import { rsOf, sdOf, type Man, type NetGame, type Swing } from './sim'

/** Hoạt cảnh: vợt nằm trong bàn tay phải thật (IK), quỹ đạo vung luôn đi qua đúng điểm chạm bóng vào đúng lúc chạm. */
const { sin, abs, max, min, hypot, exp, PI } = Math
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), X = V(), Z = V()
const ease = (a: number, b: number, t: number) => { const k = min(1, max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k) }
const ready = (t: number): Pose => ({ b: [0.26, 0, 0, -0.09 + sin(t * 7) * 0.018], h: [-0.18, 0, 0], l: [-0.75, 0.5, -0.9], r: [-0.7, 0.4, -0.9], ll: [-0.55, 0.24, 0.85], rl: [-0.42, 0.24, 0.8] }), lungeP: Pose = { b: [0.55, 0.1, 0, -0.2], h: [-0.4, 0, 0], l: [0.5, 1.2, -0.3], r: [-1.2, 0.3, -0.3], ll: [-1.25, 0.1, 1], rl: [0.85, 0.1, 0.25] }, air: Pose = { b: [-0.12, 0, 0, 0], h: [-0.2, 0, 0], l: [-0.6, 1.2, -0.4], r: [-0.4, 1.4, -0.6], ll: [0.35, 0.12, 1.3], rl: [0.15, 0.12, 0.9] }
export class Player {
  h: Hero; tool: THREE.Object3D | null = null; ring: THREE.Mesh; key: string
  private ph = Math.random() * 6; private lx = 0; private ly = 0; private hand = V(); private dir = V(0, 1, 0); private nor = V(0, 0, 1); private off = V(); private yaw = 0; private last: Swing | null = null; private first = true; private lean = 0; spd = 0
  constructor(m: Man, public color: string, private sport: Sport, isYou: boolean) {
    this.key = m.id + m.slot; this.h = new Hero(m.slot, color); this.ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.52, 36).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: isYou ? 0.95 : 0.35, depthWrite: false })); this.ring.renderOrder = 2
    if (sport !== 'vol') { this.tool = new THREE.Group(); this.tool.add(mesh(geo(sport === 'bad' ? 'racket' : 'paddle', color), paint({ roughness: 0.4, metalness: 0.15 }))); this.tool.children[0].position.y = 0.05; this.tool.scale.setScalar(sport === 'bad' ? 1.12 : 1.3); this.h.hand[1].add(this.tool) } else { const kp = new Map<number, string>([[14, '#f4f0e6'], [16, '#f4f0e6']]); for (const [b, c] of kp) { const q = mesh(new THREE.TorusGeometry(0.105, 0.032, 8, 16).rotateX(PI / 2), new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 })); q.position.set(b === 14 ? 0.14 : -0.14, 0.33, 0); this.h.attach(b, q) } }
  }
  /** Đưa tay phải cùng vợt tới chỗ: tay ở H, vợt chĩa theo d, mặt vợt nhìn theo n. */
  private hold(H: THREE.Vector3, d: THREE.Vector3, n: THREE.Vector3, w = 1) {
    this.h.reach(1, H, w); const t = this.tool; if (!t) return; const p = t.parent!; p.updateWorldMatrix(true, false); const y = X.copy(d).negate().normalize(), z = Z.copy(n).addScaledVector(y, -n.dot(y)); if (z.lengthSq() < 1e-5) z.set(y.z, y.x, y.y); z.normalize(); const x = V().crossVectors(y, z); Q.setFromRotationMatrix(M.makeBasis(x, y, z)); t.quaternion.copy(p.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(Q))
  }
  update(m: Man, s: { now: number; phase: string; won: number; t: number; b: NetGame['b']; sv: NetGame['sv']; re: boolean; turn: number }, time: number, dt: number) {
    const h = this.h, r = h.root, f = -sdOf(m.t), rs = rsOf(m.t); if (this.first) { this.lx = m.x; this.ly = m.y; this.first = false } const vx = (m.x - this.lx) / max(dt, 1e-3), vy = (m.y - this.ly) / max(dt, 1e-3); this.lx = m.x; this.ly = m.y; const v = min(8, hypot(vx, vy)); this.spd += (v - this.spd) * min(1, dt * 14); const fwd = vx * f
    this.ph += dt * (3 + this.spd * 2.1) * (fwd < -0.6 ? -1 : 1); if (m.sw) this.last = m.sw; const w = this.last, u = w ? s.now - w.tc : 9, sw = w && u < 0.34 && (m.sw || m.act === 1 || m.act === 2) ? w : null; if (w && u > 0.4) this.last = null
    // Hướng thân: luôn nhìn về lưới, xoay một phần theo hướng chạy
    const back = fwd < -1.2 && abs(vx) > abs(vy) * 0.7; let to = this.spd > 1.2 && !sw ? clamp(Math.atan2(-vy * rs * 1, max(0.8, abs(fwd))) * 0.65, -0.95, 0.95) * (back ? -0.5 : 1) : 0; if (m.act === 2) to = Math.atan2(-(w && u < 0.1 ? w.y - m.y : m.vy) * rs, max(0.2, (w && u < 0.1 ? (w.x - m.x) * f : m.vx * f))); this.yaw += (to - this.yaw) * min(1, dt * 11)
    r.position.set(m.x, m.z, m.y); r.rotation.set(0, (f * PI) / 2 + this.yaw, 0, 'YXZ'); this.ring.position.set(m.x, 0.025, m.y); const live = s.phase === 'rally' || s.phase === 'serve', cheer = !live && s.won === m.t && !s.re && s.t > 0.35, sad = !live && s.won === 1 - m.t && !s.re && s.t > 0.5
    this.lean += ((m.act === 2 ? 1 : 0) - this.lean) * min(1, dt * (m.act === 2 ? 16 : 7))
    if (cheer && !sw) { if (s.phase === 'over' || (m.i + Math.floor(s.t * 0.1)) % 2 || this.spd < 0.5) h.pose('cheer', time + m.i * 0.23, dt); else h.set(POSES.run(this.ph, clamp(this.spd / 6, 0.2, 1)), dt) } else if (sad && this.spd < 0.5) h.pose('sad', time, dt); else if (m.act === 3) h.pose('dizzy', time, dt)
    else if (this.lean > 0.35) { if (this.sport === 'vol') { h.set(POSES.dive(), dt, 20); r.position.y = 0.02 - this.lean * 0.3 } else h.set(lungeP, dt, 18) }
    else if (m.z > 0.12 || m.act === 4) h.set(m.at < 0.12 && m.act === 4 ? POSES.crouch() : air, dt, 20)
    else if (this.spd > 0.7) { const p = POSES.run(this.ph, clamp(this.spd / 6, 0.3, 1)); if (back) p.b![0] = -0.05; if (sw) { p.l = [-0.6, 0.9, -0.5]; p.b![1] = 0 } h.set(p, dt, 18) } else if (live) h.set(ready(time + m.i), dt, 12); else h.pose('idle', time + m.i, dt)
    if (sw && m.act !== 2) { const k = u < 0 ? -ease(-0.36, -0.1, u) * (1 - ease(-0.1, 0, u)) : ease(0, 0.1, u) * (1 - ease(0.18, 0.34, u)); h.body.rotation.y += k * -0.75; h.body.rotation.x += (w!.z > 1.6 ? k * 0.4 : 0) }
    // Đập bóng chuyền: nhấc người thêm chút để bàn tay chạm đúng bóng dù tay thú ngắn
    if (sw && this.sport === 'vol' && (sw.k === 'spike' || sw.k === 'tip')) r.position.y += clamp(sw.z - m.z - 1.72, 0, 0.55) * ease(-0.3, -0.06, u) * (1 - ease(0.02, 0.32, u))
    r.updateWorldMatrix(true, true); const F = V(f, 0, 0), R = V(0, 0, rs), S = V(m.x, r.position.y + 0.95, m.y).addScaledVector(R, 0.24), base = V(m.x, m.z, m.y)
    if (this.sport === 'vol') return this.arms(m, s, sw, u, F, R, S, base, time, dt, cheer || (sad && this.spd < 0.5) || m.act === 3)
    if ((cheer && !sw) || (sad && this.spd < 0.5) || m.act === 3) { if (this.tool) this.tool.quaternion.slerp(Q.identity(), min(1, dt * 8)); this.off.copy(this.hand.setFromMatrixPosition(h.hand[1].matrixWorld)).sub(base); return }
    const L = (this.sport === 'bad' ? 0.62 : 0.34); let H: THREE.Vector3, d: THREE.Vector3, n = F, hard = 14
    const over = sw ? sw.z - m.z > 1.55 : m.ck === 'smash' || (m.ck && s.b.z > 1.9)
    const path = (c: THREE.Vector3, ov: boolean | '' | 0, phi: number) => {
      const a = c.clone().sub(S), nn = a.clone().normalize(), d0 = nn.multiplyScalar(0.75).addScaledVector(UP, ov ? 0.45 : -0.05).normalize(), H0 = c.clone().addScaledVector(d0, -L), ax = V().crossVectors(d0, F); if (ax.lengthSq() < 0.02) ax.copy(R).negate(); ax.normalize(); const q1 = new THREE.Quaternion().setFromAxisAngle(ax, phi), q2 = new THREE.Quaternion().setFromAxisAngle(ax, phi * 0.42)
      return { H: S.clone().add(H0.sub(S).applyQuaternion(q2)), d: d0.applyQuaternion(q1), n: F.clone().applyQuaternion(q1) }
    }
    if (sw) {
      const c = V(sw.x, sw.z, sw.y), wind = sw.k === 'drop' ? -1.1 : -2.2, thru = sw.k === 'drop' ? 0.7 : sw.k === 'smash' ? 2.2 : 1.7, phi = u < 0 ? wind * (u < -0.13 ? 1 : 1 - (1 - (-u / 0.13)) ** 1.6) : thru * (1 - exp(-u * 16)); const q = path(c, over, phi); H = q.H; d = q.d; n = q.n; hard = u < -0.16 ? 22 : 90
      // Nối sang tư thế chờ khi vung xong
      if (u > 0.2) hard = 16
      if (over && u < -0.02) h.reach(0, V(m.x, m.z + 1.62, m.y).addScaledVector(F, 0.35).addScaledVector(R, -0.12), ease(-0.4, -0.2, u) * (1 - ease(-0.12, -0.02, u)))
    } else if (m.ck) { const q = path(over ? S.clone().addScaledVector(UP, 1.15).addScaledVector(F, 0.3) : S.clone().addScaledVector(R, 0.6).addScaledVector(F, 0.35).addScaledVector(UP, -0.25), over, -1.7 - m.ch * 0.35); H = q.H; d = q.d; n = q.n; if (m.ch > 0.6) H.x += sin(time * 60) * 0.008 }
    else if (m.act === 5 || (s.phase === 'serve' && s.sv.m === m.i)) { H = S.clone().addScaledVector(F, -0.12).addScaledVector(UP, -0.38).addScaledVector(R, 0.12); d = V(0, -0.75, 0).addScaledVector(F, -0.55).addScaledVector(R, 0.2).normalize() }
    else { H = S.clone().addScaledVector(F, 0.36).addScaledVector(R, -0.1).addScaledVector(UP, -0.12 + sin(time * 5 + m.i) * 0.015); d = V(0, 0.72, 0).addScaledVector(F, 0.62).addScaledVector(R, -0.18).normalize() }
    const k = 1 - exp(-hard * dt), rel = H.clone().sub(base); this.off.lerp(rel, k); this.dir.lerp(d, k).normalize(); this.nor.lerp(n, k); this.hold(this.hand.copy(this.off).add(base), this.dir, this.nor)
    if (s.b.hold === m.i) h.reach(0, V(s.b.x, s.b.z - 0.03, s.b.y), 1)
  }
  /** Bóng chuyền: đỡ bằng hai cẳng tay, chuyền bằng hai bàn tay trên trán, đập một tay, chắn hai tay. */
  private arms(m: Man, s: { b: NetGame['b']; now: number }, sw: Swing | null, u: number, F: THREE.Vector3, R: THREE.Vector3, S: THREE.Vector3, base: THREE.Vector3, time: number, dt: number, free: boolean) {
    const h = this.h, two = (c: THREE.Vector3, g: number, w: number) => { h.reach(1, c.clone().addScaledVector(R, g), w); h.reach(0, c.clone().addScaledVector(R, -g), w) }; void time; void dt
    if (sw) {
      const c = V(sw.x, sw.z, sw.y), w = ease(-0.34, -0.12, u) * (1 - ease(0.14, 0.34, u))
      if (sw.k === 'pass' || (sw.k === 'over' && sw.z < 1.35)) return two(c.addScaledVector(UP, -0.16 - max(0, -u) * 0.9 + max(0, u) * 0.8), 0.055, w)
      if (sw.k === 'set' || sw.k === 'over') return two(c.addScaledVector(UP, -0.14 - max(0, min(0.2, -u)) * 0.7 + max(0, u) * 1.2).addScaledVector(F, max(0, u) * 0.6), 0.1, w)
      const a = c.sub(S), ax = V().crossVectors(a.clone().normalize(), F).normalize(), soft = sw.k === 'tip' ? 0.35 : 1, phi = (u < 0 ? -2.3 * (u < -0.12 ? 1 : 1 - (1 + u / 0.12) ** 1.7) : 2.3 * (1 - exp(-u * 15))) * soft; h.reach(1, S.clone().add(a.multiplyScalar(u < -0.1 ? 0.62 : 0.93).applyAxisAngle(ax, phi)), w); h.reach(0, S.clone().addScaledVector(R, -0.45).addScaledVector(UP, 0.75).addScaledVector(F, 0.3), ease(-0.4, -0.2, u) * (1 - ease(-0.13, 0, u))); return
    }
    if (free) return; if (m.act === 4) { const k = ease(0.05, 0.22, m.at) * (1 - ease(0.52, 0.64, m.at)); two(base.clone().addScaledVector(UP, 1.72).addScaledVector(F, 0.3), 0.2, k); return }
    if (s.b.hold === m.i) { two(V(s.b.x, s.b.z - 0.06, s.b.y), 0.13, 1); return } if (m.ck === 'spike') h.reach(1, S.clone().addScaledVector(F, -0.25).addScaledVector(UP, 0.45), 0.9)
    else if (m.ck === 'pass' || m.ck === 'over') two(base.clone().addScaledVector(F, 0.42).addScaledVector(UP, 0.62), 0.06, 0.9)
  }
  dispose(sc: THREE.Scene) { sc.remove(this.h.root, this.ring) }
}
/** Trọng tài thú ngồi ghế cao, ra dấu theo kiểu lỗi. */
export class Umpire {
  h: Hero; private t = 9; private k = ''; private w = 0
  constructor(slot: number, private z: number) { this.h = new Hero(slot, '#f4f4f0'); this.h.root.position.set(0, 1.42, z + 0.05); const c = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.1, 8).rotateX(PI / 2), new THREE.MeshStandardMaterial({ color: '#ffcf3a', metalness: 0.6, roughness: 0.3 })); c.position.set(0, 0.16, 0.42); this.h.head.add(c) }
  call(k: string, won: number) { this.k = k; this.w = won; this.t = 0 }
  update(time: number, dt: number, bx: number) {
    const h = this.h; this.t += dt; h.root.rotation.y = clamp(bx * 0.09, -0.7, 0.7) * (this.t < 2 ? 0.2 : 1); h.set(POSES.sit(time), dt); h.root.updateWorldMatrix(true, true); const t = this.t, w = ease(0.1, 0.32, t) * (1 - ease(1.8, 2.1, t)), P = (x: number, y: number, z: number) => V(x, 1.42 + y, this.z + z); if (w <= 0) return; const s = this.w ? 1 : -1
    // Ra ngoài: hai tay giơ cao; chạm lưới: chỉ xuống lưới; còn lại: chỉ tay về đội được điểm
    if ((this.k === 'out' || this.k === 'tool') && t < 1) { h.reach(0, P(0.42, 1.5, 0.1), w); h.reach(1, P(-0.42, 1.5, 0.1), w) } else if (this.k === 'net' && t < 1) h.reach(s > 0 ? 0 : 1, P(s * 0.12, 0.55, 0.62), w); else if ((this.k === 'kitchen' || this.k === 'fault' || this.k === 'shortserve') && t < 1) { h.reach(0, P(0.1, 1.05 + sin(t * 18) * 0.06, 0.45), w); h.reach(1, P(-0.1, 1.05 - sin(t * 18) * 0.06, 0.45), w) } else h.reach(s > 0 ? 0 : 1, P(s * 0.85, 1.02, 0.18), w)
  }
}
