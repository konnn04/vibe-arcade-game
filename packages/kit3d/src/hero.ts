import * as THREE from 'three'
import { mesh, paint } from './build'
import { mascotParts as P } from './mascot'
import { tint } from './models'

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
  cheer: (t: number): Pose => { const q = abs(sin(t * 7)); return { b: [-0.06, 0, wave(t, 1.1) * 0.08, q * 0.2], h: [-0.2, 0, 0], l: [-0.2, 2.55 + q * 0.2, -0.3], r: [-0.2, 2.55 + q * 0.2, -0.3], ll: [-0.2 * q, 0.12, 0.7 * (1 - q)], rl: [-0.2 * q, 0.12, 0.7 * (1 - q)] } },
  sad: (t: number): Pose => ({ b: [0.35, 0, 0, -0.03], h: [0.45, wave(t, 0.5) * 0.12, 0], l: [-0.1, 0.05, -0.15], r: [-0.1, 0.05, -0.15] }),
}
export type PoseName = keyof typeof POSES

/** Linh vật đủ tay chân, cao khoảng 1.85, chân ở gốc toạ độ, mặt nhìn +z. */
export class Hero {
  root = new THREE.Group()
  /** Thân trên và mọi thứ gắn vào nó, gốc ở hông. */
  body = new THREE.Group()
  head = new THREE.Group()
  tail: THREE.Mesh
  /** Gắn vũ khí hay đồ cầm: hướng -y dọc theo cẳng tay. */
  hand = [new THREE.Group(), new THREE.Group()]
  mat: THREE.MeshStandardMaterial
  private arm: THREE.Group[] = []; private fore: THREE.Group[] = []; private leg: THREE.Group[] = []; private shin: THREE.Group[] = []
  private lid: THREE.Mesh; private blink = Math.random() * 3; private c = new Float32Array(19); private t = new Float32Array(19); private first = true
  constructor(public slot: number, public color: string, o: { shadow?: boolean } = {}) {
    const i = slot % 8, m = (this.mat = paint({ roughness: 0.58 })), part = (n: string) => mesh(tint(P[n], color), m, o.shadow ?? true), G = () => new THREE.Group()
    this.body.position.y = 0.5
    const torso = part('torso_' + i); torso.position.y = 0.53
    this.head.position.y = 0.5; this.head.add(part('head_' + i)); this.lid = part('lid_' + i); this.lid.castShadow = false; this.lid.visible = false; this.head.add(this.lid)
    this.tail = part('tail_' + i); this.tail.position.set(0, 0.1, -0.23); this.tail.rotation.y = 0
    this.body.add(torso, this.head, this.tail)
    for (const s of [0, 1]) {
      const a = G(), f = G(), l = G(), h = G(), x = s ? -1 : 1
      a.position.set(x * 0.3, 0.38, 0); f.position.y = -0.22; this.hand[s].position.y = -0.27; f.add(part('fore_' + i), this.hand[s]); a.add(part('arm'), f); this.body.add(a)
      l.position.set(x * 0.15, 0.5, 0); h.position.y = -0.2; h.add(part('shin_' + i)); l.add(part('leg'), h); this.root.add(l)
      this.arm.push(a); this.fore.push(f); this.leg.push(l); this.shin.push(h)
    }
    this.root.add(this.body)
  }
  /** Chuyển dần sang dáng mới. fast càng lớn càng dứt khoát. */
  set(p: Pose, dt: number, fast = 16) {
    const v = this.t; v.fill(0)
    const put = (o: number, a?: number[]) => a?.forEach((x, i) => (v[o + i] = x))
    put(0, p.b); put(4, p.h); put(7, p.l); put(10, p.r); put(13, p.ll); put(16, p.rl)
    const k = this.first ? 1 : 1 - Math.exp(-fast * dt), c = this.c; this.first = false
    for (let i = 0; i < 19; i++) c[i] += (v[i] - c[i]) * k
    this.body.rotation.set(c[0], c[1], c[2]); this.body.position.y = 0.5 + c[3]
    this.head.rotation.set(c[4], c[5], c[6])
    for (const s of [0, 1]) {
      const x = s ? -1 : 1, a = 7 + s * 3, l = 13 + s * 3
      this.arm[s].rotation.set(c[a], 0, c[a + 1] * x); this.fore[s].rotation.x = c[a + 2]
      this.leg[s].rotation.set(c[l], 0, c[l + 1] * x); this.shin[s].rotation.x = c[l + 2]; this.leg[s].position.y = 0.5 + c[3]
    }
    this.blink -= dt; if (this.blink < -0.12) this.blink = 1.5 + Math.random() * 3.5
    this.tail.rotation.y = sin(performance.now() / 260 + this.slot) * 0.25
  }
  pose(n: PoseName, t: number, dt: number, k?: number, fast?: number) { this.set(POSES[n](t, k as number), dt, fast); this.lid.visible = this.blink < 0 || n === 'hurt' || n === 'flop' || n === 'sad' }
  flash(c: THREE.ColorRepresentation, k: number) { this.mat.emissive.set(c); this.mat.emissiveIntensity = k }
}
