import * as THREE from 'three'
import { petNo, rig } from './pet'

/** Góc khớp, radian. Tay chân: x âm là đưa ra trước; z dương là dang ra ngoài (hai bên tự đối xứng). */
export interface Pose {
  /** Thân: nghiêng trước, xoay, nghiêng bên, nhấc cao. */ b?: [number, number, number, number]
  /** Đầu: gật, quay, nghiêng. */ h?: [number, number, number]
  /** Tay trái/phải: vai x, vai z, khuỷu. */ l?: [number, number, number]; r?: [number, number, number]
  /** Chân trái/phải: háng x, háng z, gối. */ ll?: [number, number, number]; rl?: [number, number, number]
}
const { sin, cos, max, abs, min } = Math, TAU = Math.PI * 2
const wave = (t: number, hz = 1) => sin(t * TAU * hz)
/** Vung đòn: 0..0.3 lấy đà, tới đích ở 0.45, sau đó thu về. Trả về -1 (đà) tới 1 (đánh). */
export const swing = (k: number) => (k < 0.3 ? -sin((k / 0.3) * 1.57) * 0.55 : k < 0.45 ? -0.55 + ((k - 0.3) / 0.15) * 1.55 : max(0, 1 - ((k - 0.45) / 0.55) ** 2))

/** Các dáng có sẵn. t: giây; k: tiến độ 0..1 của đòn hoặc tốc độ 0..1 khi chạy. */
export const POSES = {
  idle: (t: number): Pose => ({ b: [0.02, 0, 0, wave(t, 0.45) * 0.012], h: [wave(t, 0.45) * 0.03, wave(t, 0.13) * 0.18, 0], l: [0.05, 0.28 + wave(t, 0.45) * 0.03, -0.35], r: [0.05, 0.28 + wave(t, 0.45) * 0.03, -0.35] }),
  run: (t: number, k = 1): Pose => { const s = sin(t), c = cos(t); return { b: [0.12 + k * 0.2, s * 0.14 * k, 0, abs(c) * 0.09 * k], h: [-0.1 * k, -s * 0.1 * k, 0], l: [s * 1.1 * k, 0.2, -0.5 - k * 0.8], r: [-s * 1.1 * k, 0.2, -0.5 - k * 0.8], ll: [-s * 0.95 * k, 0, max(0, c) * 1.35 * k], rl: [s * 0.95 * k, 0, max(0, -c) * 1.35 * k] } },
  jump: (): Pose => ({ b: [-0.08, 0, 0, 0], h: [-0.12, 0, 0], l: [-0.5, 1.7, -0.3], r: [-0.5, 1.7, -0.3], ll: [-0.95, 0.1, 1.2], rl: [0.2, 0.1, 0.7] }),
  fall: (t: number): Pose => ({ b: [0.14, 0, 0, 0], l: [0, 2.1 + wave(t, 5) * 0.3, -0.2], r: [0, 2.1 - wave(t, 5) * 0.3, -0.2], ll: [-0.3, 0.25, 0.5], rl: [0.2, 0.25, 0.4] }),
  crouch: (): Pose => ({ b: [0.4, 0, 0, -0.17], h: [-0.35, 0, 0], l: [-1.1, 0.35, -1.5], r: [-1.1, 0.35, -1.5], ll: [-1.25, 0.25, 1.55], rl: [-1.25, 0.25, 1.55] }),
  guard: (t: number): Pose => ({ b: [0.1, 0.35, 0, -0.03 + wave(t, 1.3) * 0.012], h: [0.05, -0.3, 0], l: [-1.05, 0.25, -1.75], r: [-0.85, 0.3, -1.95], ll: [-0.45, 0.16, 0.45], rl: [0.35, 0.16, 0.45] }),
  block: (): Pose => ({ b: [0.18, 0, 0, -0.08], h: [0.25, 0, 0], l: [-1.65, -0.25, -1.5], r: [-1.65, -0.25, -1.5], ll: [-0.6, 0.2, 0.8], rl: [0.2, 0.2, 0.6] }),
  jab: (_: number, k = 0): Pose => { const s = swing(k); return { b: [0.12, -0.6 * s, 0, -0.03], h: [0, 0.5 * s, 0], l: [-1.5 * max(s, 0.55), 0.1, -1.7 * (1 - max(0, s))], r: [-0.8, 0.3, -1.9], ll: [-0.55, 0.15, 0.4], rl: [0.4, 0.15, 0.35] } },
  cross: (_: number, k = 0): Pose => { const s = swing(k); return { b: [0.2, 0.85 * s, 0, -0.04], h: [0, -0.7 * s, 0], r: [-1.55 * max(s, 0.5), 0.1, -1.8 * (1 - max(0, s))], l: [-0.8, 0.3, -1.9], ll: [-0.6, 0.15, 0.5], rl: [0.55, 0.15, 0.25] } },
  upper: (_: number, k = 0): Pose => { const s = swing(k); return { b: [-0.25 * s, 0.7 * s, 0, -0.16 + max(0, s) * 0.24], h: [-0.3 * max(0, s), 0, 0], r: [-2.7 * max(0, s) + 0.5 * max(0, -s), 0.1, -1.1], l: [-0.6, 0.3, -1.8], ll: [-0.3, 0.15, 0.6 - s * 0.4], rl: [0.2, 0.15, 0.7 - s * 0.5] } },
  kick: (_: number, k = 0): Pose => { const s = swing(k), q = max(0, s); return { b: [-0.45 * q, 0.7 * s, 0.15 * q, 0], h: [0.3 * q, -0.4 * s, 0], l: [-0.6, 0.9, -1.2], r: [0.4 * q, 0.9, -1], rl: [-1.7 * q + 0.5 * max(0, -s), 0.2, 1.3 * (1 - q)], ll: [0.15, 0.05, 0.15] } },
  sweep: (_: number, k = 0): Pose => { const s = swing(k), q = max(0, s); return { b: [0.35, 1.1 * s, 0, -0.24], h: [-0.2, -0.8 * s, 0], l: [0.6, 0.7, -0.4], r: [-0.9, 0.6, -1.2], rl: [-1.35 * q, 0.5 * q, 0.15], ll: [-1.2, 0.2, 1.9] } },
  smash: (_: number, k = 0): Pose => { const s = swing(k); return { b: [0.55 * s, 0, 0, s > 0 ? -0.1 * s : 0.06], h: [-0.3 * s, 0, 0], l: [-1.3 - 1.6 * max(0, -s * 1.6) + max(0, s) * 0.4, 0.05, -0.5], r: [-1.3 - 1.6 * max(0, -s * 1.6) + max(0, s) * 0.4, 0.05, -0.5], ll: [-0.6, 0.2, 0.7], rl: [0.35, 0.2, 0.5] } },
  throwIt: (_: number, k = 0): Pose => { const s = swing(k); return { b: [0.35 * s, 0.6 * s, 0, 0], r: [-1.6 - 1.3 * max(0, -s * 1.8) + max(0, s) * 0.5, 0.2, -1.4 * (1 - max(0, s))], l: [-0.9, 0.5, -0.6], ll: [-0.5, 0.1, 0.4], rl: [0.4, 0.1, 0.3] } },
  aim: (): Pose => ({ b: [0.06, 0.12, 0, 0], h: [0.02, -0.1, 0], r: [-1.32, 0.02, -0.28], l: [-1.4, -0.42, -0.5] }),
  hurt: (_: number, k = 0): Pose => { const q = sin(min(1, k) * Math.PI); return { b: [-0.45 * q, 0.2 * q, 0, -0.04], h: [-0.35 * q, 0, 0.2 * q], l: [-0.5, 0.9 * q + 0.2, -0.6], r: [0.4, 0.9 * q + 0.2, -0.6], ll: [-0.35, 0.15, 0.5], rl: [0.3, 0.15, 0.4] } },
  dizzy: (t: number): Pose => ({ b: [0.15 + wave(t, 0.8) * 0.12, 0, cos(t * 5) * 0.14, -0.03], h: [cos(t * 6) * 0.25, 0, sin(t * 6) * 0.3], l: [0.1, 0.35, -0.2], r: [0.1, 0.35, -0.2], ll: [-0.15, 0.2, 0.3], rl: [0.1, 0.2, 0.3] }),
  flop: (t: number): Pose => ({ b: [0, 0, 0, 0], h: [0.3 + wave(t, 2.3) * 0.2, 0, wave(t, 1.7) * 0.3], l: [wave(t, 2.1) * 0.8 - 0.5, 1.3, -0.5], r: [wave(t, 1.9) * 0.8 - 0.3, 1.3, -0.5], ll: [wave(t, 2) * 0.7, 0.3, 0.6], rl: [-wave(t, 2.2) * 0.7, 0.3, 0.6] }),
  hang: (t: number): Pose => ({ b: [0.1, 0, wave(t, 0.7) * 0.06, 0], h: [-0.4, 0, 0], l: [-2.9, 0.15, -0.2], r: [-2.9, 0.15, -0.2], ll: [-0.2 + wave(t, 0.7) * 0.2, 0.08, 0.5], rl: [0.1 - wave(t, 0.7) * 0.2, 0.08, 0.6] }),
  dive: (): Pose => ({ b: [1.35, 0, 0, -0.1], h: [-1, 0, 0], l: [-2.9, 0.2, -0.1], r: [-2.9, 0.2, -0.1], ll: [0.15, 0.12, 0.2], rl: [0.3, 0.12, 0.3] }),
  sit: (t: number): Pose => ({ b: [0.03, 0, 0, -0.34], h: [0, wave(t, 0.12) * 0.2, 0], l: [-0.75, 0.22, -0.7], r: [-0.75, 0.22, -0.7], ll: [-1.5, 0.12, 1.4], rl: [-1.5, 0.12, 1.4] }),
  /** Ngồi bàn, hai tay đặt phía trước. k: tay nhấc lên. */
  table: (t: number, k = 0): Pose => ({ b: [0.04, 0, wave(t, 0.2) * 0.015, -0.34], h: [0.06, 0, 0], l: [-1.0 - k * 0.5, 0.12, -0.75], r: [-1.0 - k * 0.5, 0.12, -0.75], ll: [-1.45, 0.14, 1.35], rl: [-1.45, 0.14, 1.35] }),
  /** Bị hất ngã: tay chân văng loạn. */
  flail: (t: number): Pose => ({ b: [-0.25, 0, 0, -0.34], h: [-0.35, wave(t, 2) * 0.3, 0], l: [-0.6 + wave(t, 2.6) * 0.7, 1.9, -0.3], r: [-0.4 - wave(t, 2.9) * 0.7, 1.9, -0.3], ll: [-1.9 + wave(t, 2.2) * 0.5, 0.35, 0.5], rl: [-1.6 - wave(t, 2.4) * 0.5, 0.35, 0.6] }),
  /** Nằm bất động. */
  limp: (): Pose => ({ b: [0, 0, 0, -0.34], h: [0.05, 0.75, 0.2], l: [0.15, 1.75, -0.35], r: [0.25, 1.15, -0.6], ll: [-0.35, 0.42, 0.7], rl: [-0.1, 0.3, 0.15] }),
  cheer: (t: number): Pose => { const q = abs(sin(t * 7)); return { b: [-0.06, 0, wave(t, 1.1) * 0.08, q * 0.2], h: [-0.2, 0, 0], l: [-0.2, 2.55 + q * 0.2, -0.3], r: [-0.2, 2.55 + q * 0.2, -0.3], ll: [-0.2 * q, 0.12, 0.7 * (1 - q)], rl: [-0.2 * q, 0.12, 0.7 * (1 - q)] } },
  sad: (t: number): Pose => ({ b: [0.35, 0, 0, -0.03], h: [0.45, wave(t, 0.5) * 0.12, 0], l: [-0.1, 0.05, -0.15], r: [-0.1, 0.05, -0.15] }),
}
export type PoseName = keyof typeof POSES

const V = new THREE.Vector3(), R = new THREE.Vector3(), P = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion()
/** Con thú có xương, chân ở gốc toạ độ, mặt nhìn +z, đỉnh đầu cao khoảng 1.8. Tai và đuôi tự đung đưa theo chuyển động. */
export class Hero {
  root: THREE.Group
  /** Thân trên và mọi thứ gắn vào nó, gốc ở hông. */
  body: THREE.Bone
  head: THREE.Bone
  tail: THREE.Bone
  /** Gắn vũ khí hay đồ cầm: hướng -y dọc theo cẳng tay. */
  hand = [new THREE.Group(), new THREE.Group()]
  mat: THREE.MeshStandardMaterial
  /** Ma trận đưa hình ở tư thế dựng về hệ của từng xương. */
  private inv: THREE.Matrix4[]
  private b: THREE.Bone[]; private eyes: THREE.Mesh; private blink = Math.random() * 3; private shut = 0; private t0 = Math.random() * 9
  private c = new Float32Array(19); private t = new Float32Array(19); private first = true
  /** Lò xo cho tai, đuôi: [góc, vận tốc] theo chiều trước sau và hai bên. */
  private sx = 0; private vx = 0; private sz = 0; private vz = 0; private last = new THREE.Vector3(); private lv = new THREE.Vector3(); private ly = 0
  constructor(public slot: number, public color: string, o: { shadow?: boolean } = {}) {
    const r = rig(slot, color, o.shadow ?? true), b = (this.b = r.bones); this.root = r.root; this.root.name = 'hero'; this.mat = r.mat; this.inv = r.inv; this.eyes = r.eyes; this.body = b[0]; this.head = b[2]; this.tail = b[5]
    for (const s of [0, 1]) { this.hand[s].position.y = -0.26; b[s ? 11 : 8].add(this.hand[s]) }
  }
  /** Chuyển dần sang dáng mới. fast càng lớn càng dứt khoát. */
  set(p: Pose, dt: number, fast = 16) {
    const v = this.t; v.fill(0)
    const put = (o: number, a?: number[]) => a?.forEach((x, i) => (v[o + i] = x))
    put(0, p.b); put(4, p.h); put(7, p.l); put(10, p.r); put(13, p.ll); put(16, p.rl)
    const k = this.first ? 1 : 1 - Math.exp(-fast * dt), c = this.c, b = this.b
    for (let i = 0; i < 19; i++) c[i] += (v[i] - c[i]) * k
    // Hông và ngực chia nhau độ cong để lưng uốn mềm
    b[0].rotation.set(c[0] * 0.55, c[1] * 0.5, c[2] * 0.55); b[0].position.y = 0.5 + c[3]; b[1].rotation.set(c[0] * 0.45, c[1] * 0.5, c[2] * 0.45); b[2].rotation.set(c[4], c[5], c[6])
    for (const s of [0, 1]) {
      const q = s ? -1 : 1, a = 7 + s * 3, l = 13 + s * 3, lo = 0.44 * max(0, cos(c[a])) ** 2, z = c[a + 1] < lo ? lo + (c[a + 1] - lo) * 0.25 : c[a + 1]
      b[7 + s * 3].rotation.set(c[a], 0, z * q); b[8 + s * 3].rotation.x = c[a + 2]; b[9 + s * 3].rotation.x = c[a + 2] * 0.12
      b[13 + s * 2].rotation.set(c[l], 0, c[l + 1] * q); b[14 + s * 2].rotation.x = c[l + 2]; b[13 + s * 2].position.y = 0.5 + c[3]
    }
    this.sway(dt); this.first = false
    this.blink -= dt; if (this.blink < -0.12) this.blink = 1.5 + Math.random() * 3.5
    this.eye(this.blink < 0)
  }
  /** Gắn một hình dựng ở tư thế gốc (băng gạc, áo...) vào xương để nó đi theo cơ thể. */
  attach(bone: number, m: THREE.Object3D) { m.matrixAutoUpdate = true; this.inv[bone].decompose(m.position, m.quaternion, m.scale); this.b[bone].add(m) }
  /** Đưa bàn tay (0 trái, 1 phải) tới một điểm trong thế giới, khuỷu chĩa xuống và ra ngoài. Gọi sau set(). w: mức bám 0..1. Trả về khoảng còn hụt. */
  reach(s: 0 | 1, at: THREE.Vector3, w = 1, flare = 0.55) {
    const b = this.b, up = b[7 + s * 3], lo = b[8 + s * 3], q = s ? -1 : 1, L1 = 0.215, L2 = 0.26
    lo.position.y = -L1; lo.scale.y = 1; if (w <= 0.001) return 9
    b[1].updateWorldMatrix(true, false); const n = R.copy(at); b[1].worldToLocal(n).sub(up.position); const d0 = n.length() || 1e-4; n.divideScalar(d0)
    // Với quá tầm thì tay dài ra chút, kiểu hoạt hình
    const k = 1 + (min(1.35, max(1, d0 / ((L1 + L2) * 0.985))) - 1) * w, a = L1 * k, c = L2 * k, d = max(abs(a - c) + 0.02, min(d0, (a + c) * 0.999))
    const cu = (a * a + d * d - c * c) / (2 * a * d), su = Math.sqrt(max(0, 1 - cu * cu)), pole = P.set(q * flare, -1, -0.35); pole.addScaledVector(n, -pole.dot(n)).normalize()
    const y = Y.copy(n).multiplyScalar(-cu).addScaledVector(pole, -su), z = Z.copy(n).addScaledVector(y, -n.dot(y)); if (z.lengthSq() < 1e-6) z.copy(pole).negate(); z.normalize(); M.makeBasis(X.crossVectors(y, z), y, z); Q.setFromRotationMatrix(M)
    const ce = max(-1, min(1, (a * a + c * c - d * d) / (2 * a * c))), bend = -(Math.PI - Math.acos(ce))
    up.quaternion.slerp(Q, w); lo.rotation.x += (bend - lo.rotation.x) * w; lo.position.y = -a; lo.scale.y = k; b[9 + s * 3].rotation.x *= 1 - w
    return max(0, d0 - a - c)
  }
  /** Nhắm hoặc mở mắt; gọi sau set() để giữ mắt nhắm. */
  eye(shut: boolean) { this.shut += ((shut ? 1 : 0) - this.shut) * 0.55; this.eyes.scale.y = max(0.1, 1 - this.shut) }
  private sway(dt: number) {
    if (dt <= 0) return
    const b = this.b, d = min(dt, 1 / 30), w = V.setFromMatrixPosition(this.root.matrixWorld), jump = this.first || w.distanceToSquared(this.last) > 9, vx = jump ? 0 : (w.x - this.last.x) / dt, vy = jump ? 0 : (w.y - this.last.y) / dt, vz = jump ? 0 : (w.z - this.last.z) / dt, e = this.root.matrixWorld.elements
    this.last.copy(w); const A = 1 - Math.exp(-12 * dt); this.lv.x += (vx - this.lv.x) * A; this.lv.y += (vy - this.lv.y) * A; this.lv.z += (vz - this.lv.z) * A
    const s = Math.hypot(e[8], e[9], e[10]) || 1, fw = (this.lv.x * e[8] + this.lv.z * e[10]) / s, side = (this.lv.x * e[0] + this.lv.z * e[2]) / s, y = b[0].position.y, up = (y - this.ly) / dt; this.ly = y
    const tx = max(-0.75, min(0.75, -fw * 0.055 + (this.lv.y + (jump ? 0 : up * 0.6)) * 0.07 - this.c[4] * 0.3)), tz = max(-0.5, min(0.5, side * 0.05 - this.c[6] * 0.4))
    this.vx += ((tx - this.sx) * 150 - this.vx * 9) * d; this.sx += this.vx * d; this.vz += ((tz - this.sz) * 150 - this.vz * 9) * d; this.sz += this.vz * d
    const t = (this.t0 += dt), i = petNo(this.slot), twitch = sin(t * 1.3 + i) > 0.985 ? sin(t * 40) * 0.2 : 0, wag = i === 4 ? sin(t * 9) * 0.32 : sin(t * 2.2 + i) * 0.24, flap = i === 6 ? sin(t * 1.7) * 0.16 : 0
    b[3].rotation.set(this.sx, flap, this.sz + twitch); b[4].rotation.set(this.sx, -flap, this.sz); b[5].rotation.set(-this.sx * 0.5 + sin(t * 1.4) * 0.05, wag * 0.6, 0); b[6].rotation.set(-this.sx * 0.7, wag, 0)
  }
  pose(n: PoseName, t: number, dt: number, k?: number, fast?: number) { this.set(POSES[n](t, k as number), dt, fast); if (n === 'hurt' || n === 'flop' || n === 'sad') this.eye(true) }
  flash(c: THREE.ColorRepresentation, k: number) { this.mat.emissive.set(c); this.mat.emissiveIntensity = k }
}
