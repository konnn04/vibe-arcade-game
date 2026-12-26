import type { Block } from './maps'
import type { Pl } from './sim'
/**
 * Người que mềm: mười một khớp nối bằng xương dài cố định, chạy verlet.
 * Lúc khoẻ, khớp bị kéo về dáng mẫu; trúng đòn thì buông lỏng; gục thì rơi tự do.
 */
export const J = { head: 0, neck: 1, hip: 2, elL: 3, haL: 4, elR: 5, haR: 6, knL: 7, foL: 8, knR: 9, foR: 10 }
export const BONES: [number, number, number][] = [[0, 1, 0.3], [1, 2, 0.6], [1, 3, 0.36], [3, 4, 0.36], [1, 5, 0.36], [5, 6, 0.36], [2, 7, 0.42], [7, 8, 0.42], [2, 9, 0.42], [9, 10, 0.42]]
type V = [number, number]
export class Rig {
  q: V[] = []; o: V[] = []; loose = 0; ph = 0; private lx: number; private ly: number
  constructor(x: number, y: number, public big: number) { this.lx = x; this.ly = y; for (let i = 0; i < 11; i++) { this.q.push([x, y + 1 * big]); this.o.push([x, y + 1 * big]) } }
  kick(vx: number, vy: number, at = -1) { for (let i = 0; i < 11; i++) { const k = at < 0 ? 0.6 + Math.random() * 0.8 : i === at || i < 2 ? 1.5 : 0.4; this.o[i][0] -= (vx * k) / 60; this.o[i][1] -= (vy * k) / 60 } }
  /** Dáng mẫu theo việc đang làm, tính quanh bàn chân. */
  private want(p: Pl, t: number): V[] {
    const f = p.f, run = Math.min(1, Math.abs(p.mv) / 7), a = this.ph, s = Math.sin(a), c = Math.cos(a), out: V[] = []
    const bob = p.g ? Math.abs(s) * 0.07 * run + Math.sin(t * 3) * 0.012 : 0, lean = f * (run * 0.16 * (Math.sign(p.mv) === f ? 1 : -1)), hip: V = [0, 0.8 + bob - (p.bl ? 0.12 : 0)], neck: V = [hip[0] + lean + (p.bl ? f * 0.1 : 0), hip[1] + 0.59]; out[J.neck] = neck; out[J.hip] = hip; out[J.head] = [neck[0] + lean * 0.3 + f * 0.03, neck[1] + 0.3]
    const leg = (kn: number, fo: number, k: number) => { if (!p.g) { const up = p.vy > 0 ? 1 : 0; out[kn] = [hip[0] + f * (k ? 0.3 : -0.05), hip[1] - (k ? 0.24 : 0.4)]; out[fo] = [hip[0] + f * (k ? 0.12 : -0.35), hip[1] - (up ? 0.62 : 0.76)] } else if (run > 0.1) { const S = k ? s : -s, C = k ? c : -c, d = Math.sign(p.mv) || 1; out[fo] = [d * S * 0.5 * run, Math.max(0, C) * 0.34 * run]; out[kn] = [hip[0] + d * (S * 0.28 + 0.13) * run, hip[1] - 0.38 + Math.max(0, C) * 0.15] } else { const q = k ? 0.2 : -0.2; out[fo] = [q * (p.bl ? 1.5 : 1), 0]; out[kn] = [q * 0.8 + f * 0.09, 0.42] } }
    leg(J.knL, J.foL, 0); leg(J.knR, J.foR, 1)
    const ax = Math.cos(p.a), ay = Math.sin(p.a), sh: V = [neck[0], neck[1] - 0.06], reach = (r: number, up = 0): V => [sh[0] + ax * r - ay * up, sh[1] + ay * r + ax * up * f]
    if (p.wall) { out[J.haR] = [p.wall * 0.3, sh[1] + 0.35]; out[J.elR] = [p.wall * 0.2, sh[1]]; out[J.haL] = [p.wall * 0.3, sh[1] - 0.15]; out[J.elL] = [p.wall * 0.05, sh[1] - 0.3] }
    else if (p.bl) { out[J.haR] = [sh[0] + f * 0.42, sh[1] + 0.05]; out[J.elR] = [sh[0] + f * 0.28, sh[1] - 0.22]; out[J.haL] = [sh[0] + f * 0.36, sh[1] - 0.12]; out[J.elL] = [sh[0] + f * 0.1, sh[1] - 0.3] }
    else if (p.w === 'fist') { const k = p.swing > 0 ? Math.sin((1 - p.swing / 0.22) * Math.PI) : 0; const G: V = [sh[0] + f * 0.3, sh[1] - 0.06]; out[J.haR] = [G[0] + (ax * 0.72 + sh[0] - G[0]) * k, G[1] + (sh[1] + ay * 0.72 - G[1]) * k]; out[J.elR] = [sh[0] + f * 0.1 + ax * 0.3 * k, sh[1] - 0.26 + (ay * 0.3 + 0.2) * k]; out[J.haL] = [sh[0] + f * 0.2 - k * f * 0.25, sh[1] - 0.12 + run * s * 0.1]; out[J.elL] = [sh[0] - f * 0.12, sh[1] - 0.28] }
    else if (p.w === 'sword' || p.w === 'bat') { const k = p.swing > 0 ? 1 - p.swing / 0.22 : -1, an = k < 0 ? 1.25 : 2.1 - k * 2.9, X = (Math.cos(an) * ax * f - Math.sin(an) * ay) * f, Y = Math.sin(an) * Math.abs(ax) + Math.cos(an) * ay; out[J.haR] = [sh[0] + X * 0.55, sh[1] + Y * 0.55 - (k < 0 ? 0.25 : 0)]; out[J.elR] = [sh[0] + X * 0.25, sh[1] + Y * 0.2 - 0.18]; out[J.haL] = [sh[0] + f * 0.25, sh[1] - 0.2]; out[J.elL] = [sh[0] - f * 0.05, sh[1] - 0.32] }
    else { out[J.haR] = reach(0.5); out[J.elR] = [sh[0] + ax * 0.2, sh[1] + ay * 0.2 - 0.22]; out[J.haL] = reach(0.66, 0.02); out[J.elL] = [sh[0] + ax * 0.32, sh[1] + ay * 0.3 - 0.2] }
    return out
  }
  step(p: Pl, dt: number, t: number, bl: Block[], bs: [number, number, number][]) {
    const n = Math.max(1, Math.min(4, Math.round(dt * 120))), h = dt / n, B = this.big; this.ph += Math.abs(p.mv) * dt * 1.75; this.loose = Math.max(0, this.loose - dt * 2.4)
    // Đi theo cả người trước, phần đuổi theo sau mới tạo cảm giác lắc
    if (p.alive) { const dx = p.x - this.lx, dy = p.y - this.ly, tp = Math.hypot(dx, dy) > 3 ? 1 : 0.86; for (const V of [this.q, this.o]) for (const v of V) { v[0] += dx * tp; v[1] += dy * tp } } this.lx = p.x; this.ly = p.y
    const W = p.alive ? this.want(p, t) : null
    for (let k = 0; k < n; k++) {
      const drag = p.alive ? 0.86 : 0.995
      for (let i = 0; i < 11; i++) { const v = this.q[i], o = this.o[i], vx = (v[0] - o[0]) * drag, vy = (v[1] - o[1]) * drag; o[0] = v[0]; o[1] = v[1]; v[0] += vx; v[1] += vy - (p.alive ? 4 * this.loose : 30) * h * h }
      if (W) { const st = (p.swing > 0 ? 0.6 : 0.36) * (1 - this.loose * 0.86) * (p.st > 0.15 ? 0.25 : 1); for (let i = 0; i < 11; i++) { const s = i === J.hip || i === J.foL || i === J.foR ? Math.max(st, 0.2) : st; this.q[i][0] += (p.x + W[i][0] * B - this.q[i][0]) * s; this.q[i][1] += (p.y + W[i][1] * B - this.q[i][1]) * s } }
      for (let r = 0; r < 5; r++) for (const [a, b, l] of BONES) { const u = this.q[a], v = this.q[b], dx = v[0] - u[0], dy = v[1] - u[1], d = Math.hypot(dx, dy) || 0.001, e = ((d - l * B) / d) * 0.5; u[0] += dx * e; u[1] += dy * e; v[0] -= dx * e; v[1] -= dy * e }
      if (!p.alive) for (let i = 0; i < 11; i++) { const v = this.q[i], o = this.o[i], R = i ? 0.09 : 0.2; bl.forEach((b, j) => { if (!bs[j]?.[2] || b.k === 'lava' || b.k === 'saw') return; const [x, y] = bs[j], L = v[0] - x + b.w / 2 + R, Q = x + b.w / 2 + R - v[0], T = y + R - v[1], D = v[1] - y + b.h + R; if (L <= 0 || Q <= 0 || T <= 0 || D <= 0) return; const m = Math.min(L, Q, T, D); if (m === T) { v[1] += T; o[0] += (v[0] - o[0]) * 0.35; o[1] = v[1] + (v[1] - o[1]) * 0.2 } else if (m === D) v[1] -= D; else if (m === L) v[0] -= L; else v[0] += Q }) }
    }
  }
}
