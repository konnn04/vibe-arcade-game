import { clamp, wrapAngle, type Rng } from '@arcade/sdk'
import { KINDS } from './kit'
import type { Obj } from './maps'
import type { HideSim, Hunter, Self } from './sim'
import type { Nav } from './world'

const { hypot, atan2, sin, cos, abs, min, max } = Math
/** Đi theo đường đã tìm, bằng đúng cần gạt và nút nhảy của người. */
export interface Walker { x: number; y: number; z: number; gr: boolean; inp: { mx: number; my: number; j: number } }
export class Legs {
  path: number[] = []; stuck = 0; private px = 0; private pz = 0
  go(N: Nav, q: Walker, x: number, y: number, z: number, block: Set<number>, r: Rng) { const a = N.near(q.x, q.y, q.z), b = N.near(x, y, z), w = r() * 9; this.path = N.path(a, b, (n) => (block.has(n) ? 4 : 0) + abs(sin(n * 0.013 + w)) * 0.35); this.stuck = 0 }
  /** Trả về hướng nên quay mặt; null khi đã tới. */
  step(N: Nav, q: Walker, yaw: number, dt: number, r: Rng): number | null {
    const n = q.inp; n.mx = n.my = 0; while (this.path.length && hypot(N.x[this.path[0]] - q.x, N.z[this.path[0]] - q.z) < 0.4) this.path.shift(); if (!this.path.length) return null
    const a = this.path[0], want = atan2(N.x[a] - q.x, N.z[a] - q.z), k = wrapAngle(want - yaw); n.mx = -sin(k); n.my = -cos(k); if (N.y[a] > q.y + 0.4 && q.gr && hypot(N.x[a] - q.x, N.z[a] - q.z) < 1.2) n.j++
    this.stuck = hypot(q.x - this.px, q.z - this.pz) < 1.1 * dt ? this.stuck + dt : max(0, this.stuck - dt * 2); this.px = q.x; this.pz = q.z
    if (this.stuck > 0.45) { if (q.gr && r() < 0.15) n.j++; n.mx += sin(this.stuck * 9) * 0.9 } if (this.stuck > 1.6) { this.path = []; this.stuck = 0; return null }
    const f = this.path[min(this.path.length - 1, 5)]; return atan2(N.x[f] - q.x, N.z[f] - q.z)
  }
}

interface Mem { x: number; z: number; k: number; s: number; t: number }
/** Máy săn chỉ biết những gì người săn biết: món nào nằm trong tầm mắt, món nào vừa xê dịch, tiếng huýt vọng từ đâu. */
export class Seeker {
  private mem = new Map<number, Mem>(); private legs = new Legs(); private t = 0; private aim = -1; private hold = 0; private blind = 0; private ex = 0; private ey = 0; private et = 0; private ear: { x: number; y: number; z: number; t: number } | null = null; private itch = 9; private walked = new Map<number, number>(); private gap = 0; private look = 0; private shots = 0; private toss = 0; private det = 6
  constructor(private sk: number, private r: Rng) { this.itch = 8 + r() * 8 }
  reset() { this.mem.clear(); this.legs.path = []; this.aim = -1; this.ear = null; this.hold = 0; this.itch = 8 + this.r() * 8 }
  /** Nghe tiếng: càng xa càng lơ mơ. */
  hear(m: Hunter, x: number, y: number, z: number) { const d = hypot(x - m.x, z - m.z) + abs(y - m.y) * 1.5; if (d > 12 + this.sk * 9) return; const e = d * (0.16 - this.sk * 0.09); this.ear = { x: x + (this.r() - 0.5) * 2 * e, y, z: z + (this.r() - 0.5) * 2 * e, t: 0 }; if (this.aim < 0) this.legs.path = [] }
  /** Kết quả ai cũng thấy: đồ thật kêu cộc, đồ giả la oái, đồ hắt xì. */
  learn(id: number, v: number) { const m = this.mem.get(id); if (m) m.s = v < 0 ? v : max(m.s, v); else if (v > 0) this.mem.set(id, { x: 0, z: 0, k: 0, s: v, t: 0 }); if (v < 0 && this.aim === id) { this.aim = -1; this.shots = 0 } }
  private odd(o: Obj, all: Obj[]) { let n = 0; for (const e of all) if (e !== o && e.k === o.k && hypot(e.x - o.x, e.z - o.z) < 3.4) n++; return this.r() * 0.3 + (n ? 0 : 0.22) }
  think(S: HideSim, m: Hunter, q: Self, dt: number) {
    const N = S.N, W = S.W, n = q.inp, sk = this.sk, r = this.r, all = S.state.objs, ey = m.y + 1.42; n.f = false; this.t -= dt; this.itch -= dt; this.toss -= dt; this.det -= dt; if (this.ear && (this.ear.t += dt) > 7) this.ear = null
    if (this.t <= 0 && q.bl <= 0) {
      this.t = 0.34 - sk * 0.14; const now = S.state.t; this.walked.set(Math.round(m.x / 4) * 99 + Math.round(m.z / 4) + (m.y > 2 ? 5000 : 0), now)
      for (const o of all) {
        const d = hypot(o.x - m.x, o.z - m.z); if (d > 16 || (d > 2 && abs(wrapAngle(atan2(o.x - m.x, o.z - m.z) - m.yaw)) > 0.95) || abs(o.y - m.y) > 3.2 || !W.sees(m.x, ey, m.z, o.x, o.y + KINDS[o.k].h * 0.7, o.z)) continue
        const e = this.mem.get(o.id); if (!e || !e.t) { this.mem.set(o.id, { x: o.x, z: o.z, k: o.k, s: max(e?.s ?? 0, this.odd(o, all)), t: now }); continue }
        const mv = hypot(e.x - o.x, e.z - o.z); if (mv > 0.1 || e.k !== o.k) { const live = now - e.t < 1.2; if (r() < (live ? 0.5 + sk * 0.5 : 0.25 + sk * 0.6)) e.s = max(e.s, 0) + (live ? 3 : 1.1); if (live && mv > 0.2 && this.aim < 0) this.aim = o.id } e.x = o.x; e.z = o.z; e.k = o.k; e.t = now
        if (this.ear && e.s > -1) { const l = hypot(o.x - this.ear.x, o.z - this.ear.z); if (l < 3) e.s = min(1.6, e.s + (1 - l / 3) * (0.1 + sk * 0.14)) }
        if (q.det > 0 && q.lv >= 3 && d < 4 && e.s > -1) e.s = min(1.5, e.s + 0.05)
      }
      // Chọn món đáng ngờ nhất; càng về cuối giờ càng liều
      const late = 1 - clamp(S.state.left / S.time, 0, 1), dare = 1.12 - late * 0.3 - (m.hp > 70 ? 0.08 : 0), cur = this.mem.get(this.aim); if (this.aim >= 0 && (!cur || cur.s < -1 || !all.some((o) => o.id === this.aim))) { this.aim = -1; this.shots = 0 }
      if (this.aim < 0) { let bv = this.itch < 0 && m.hp > 45 ? 0.24 : dare, b = -1; for (const o of all) { const e = this.mem.get(o.id); if (!e || !e.t || now - e.t > 4 || e.s < bv) continue; const v = e.s - hypot(o.x - m.x, o.z - m.z) * 0.03; if (v > bv - 0.2 && (b < 0 || v > bv)) { bv = v; b = o.id } } if (b >= 0) { this.aim = b; this.hold = 0; this.shots = 0; if (this.itch < 0) this.itch = 9 + r() * 9 - sk * 2 } }
    }
    const o = this.aim >= 0 ? all.find((e) => e.id === this.aim) : null, e = o && this.mem.get(o.id); let wy: number | null = null, wp = 0; n.mx = n.my = 0
    if (o && e) {
      const K = KINDS[o.k], oy = o.y + K.h * 0.55, d = hypot(o.x - m.x, o.z - m.z), see = d < 20 && W.sees(m.x, ey, m.z, o.x, o.y + K.h * 0.8, o.z); this.hold += dt; this.blind = see ? 0 : this.blind + dt
      if (this.blind > 3.5 || (this.hold > 9 && e.s < 2)) { e.s -= 0.8; this.aim = -1; this.blind = 0 } else if (see) {
        this.et -= dt; if (this.et <= 0) { this.et = 0.25 + r() * 0.3; const b = (0.075 - sk * 0.05) * (e.s > 2 ? 1.2 : 0.8); this.ex = (r() - 0.5) * 2 * b; this.ey = (r() - 0.5) * b } wy = atan2(o.x - m.x, o.z - m.z) + this.ex; wp = atan2(oy - ey, max(0.3, d)) + this.ey
        const on = abs(wrapAngle(atan2(o.x - m.x, o.z - m.z) - m.yaw)) < 0.05 + 0.12 / max(1, d), hot = e.s > 2
        this.gap -= dt; if (on && this.hold > 0.5 - sk * 0.25 && d < 13 && q.lock <= 0 && m.ht < 0.8 && this.gap <= 0) { n.f = true; this.gap = hot ? 0.24 + (1 - sk) * 0.2 : 0.7 + r() * 0.5; if (!hot && ++this.shots > 5) { e.s = -0.5; this.aim = -1 } }
        if (d > (hot ? 4.5 : 8)) { n.my = -0.9; n.mx = sin(S.state.t * 2 + m.i) * 0.25 } else if (d < 2) n.my = 0.6; if (hot && d < 6.5 && d > 1.5 && q.net > 0 && this.toss <= 0 && on) { n.n++; this.toss = 4 }
        this.legs.path = []
      } else { if (!this.legs.path.length) this.legs.go(N, q, o.x, o.y, o.z, S.block, r); wy = this.legs.step(N, q, m.yaw, dt, r) }
    } else {
      if (!this.legs.path.length) {
        if (this.ear) { const d = hypot(this.ear.x - m.x, this.ear.z - m.z); if (d > 2.6) this.legs.go(N, q, this.ear.x, this.ear.y, this.ear.z, S.block, r); else this.look = 1.6 }
        if (!this.legs.path.length && this.look <= 0) { let b = N.main[0], bv = -1e9; for (let i = 0; i < 9; i++) { const c = N.main[Math.floor(r() * N.main.length)], last = this.walked.get(Math.round(N.x[c] / 4) * 99 + Math.round(N.z[c] / 4) + (N.y[c] > 2 ? 5000 : 0)) ?? -40, v = min(40, S.state.t - last) - hypot(N.x[c] - m.x, N.z[c] - m.z) * 0.55 + r() * 8 - (S.block.has(c) ? 30 : 0); if (v > bv) { bv = v; b = c } } this.legs.go(N, q, N.x[b], N.y[b], N.z[b], S.block, r); if (r() < 0.45) this.look = 1 + r() }
      }
      this.look -= dt; wy = this.look > 0 && !this.ear ? m.yaw + (sin(S.state.t * 1.3 + m.i) > 0 ? 1.4 : -1.4) * 0.6 : this.legs.step(N, q, m.yaw, dt, r); if (wy !== null) wy += sin(S.state.t * 1.1 + m.i * 2) * 0.35; else if (this.look <= 0) this.look = 0.6; wp = -0.14
      if (this.ear && q.pep > 0 && this.toss <= 0) { const d = hypot(this.ear.x - m.x, this.ear.z - m.z); if (d > 3.5 && d < 10 && W.sees(m.x, ey, m.z, this.ear.x, this.ear.y + 0.8, this.ear.z) && r() < 0.03 + sk * 0.03) { m.yaw = atan2(this.ear.x - m.x, this.ear.z - m.z); m.pitch = clamp(d * 0.028 - 0.1, -0.3, 0.4); n.g++; this.toss = 8 } }
      if (this.det <= 0 && q.det <= 0 && q.dcd <= 0) { n.e++; this.det = 12 + r() * 12 }
    }
    if (q.det > 0 && q.lv >= 3) { n.mx *= 0.6; n.my *= 0.6 }
    const cap = (3 + sk * 4) * dt, y = wy ?? m.yaw; m.yaw = wrapAngle(m.yaw + clamp(wrapAngle(y - m.yaw) * min(1, 8 * dt), -cap, cap)); m.pitch = clamp(m.pitch + clamp((wp - m.pitch) * min(1, 8 * dt), -cap, cap), -1.3, 1.3)
  }
}

/** Máy trốn: chọn chỗ có nhiều đồ cùng loại, đứng khớp vào hàng, nín thở, bị lộ thì tung bột mà chạy. */
export class Hider {
  private legs = new Legs(); private st: 'go' | 'fit' | 'still' = 'go'; private goal: { x: number; y: number; z: number; r: number; k: number; c: number } | null = null; private t = 0; private fit = 0; private stare = 0; private calm = 0; private want = 0; hurt = 0; private seen = 0
  constructor(private sk: number, private r: Rng) {}
  reset() { this.st = 'go'; this.goal = null; this.legs.path = []; this.hurt = 0; this.stare = 0; this.calm = 0; this.want = 14 + this.r() * 26 }
  private choose(S: HideSim, q: Self, flee: boolean) {
    const N = S.N, r = this.r, W = S.W, base = S.map.base; let bv = -1e9, g: Hider['goal'] = null; const list = S.all.filter((o) => !S.fakeId(o.id))
    for (let i = 0; i < 26 && list.length; i++) {
      const o = list[Math.floor(r() * list.length)], K = KINDS[o.k], kin = list.filter((e) => e !== o && e.k === o.k && hypot(e.x - o.x, e.z - o.z) < 3 && abs(e.y - o.y) < 0.3), a = o.r + Math.floor(r() * 4) * 1.571, R = K.r * 2 + 0.05 + r() * 0.12, x = o.x + cos(a) * R, z = o.z - sin(a) * R, f = W.floor(x, o.y + 0.1, z, K.r * 0.8); if (abs(f - o.y) > 0.06 || W.hit(x, f + 0.02, z, K.h * 0.9, K.r)) continue
      const nn = N.near(x, f, z), dn = hypot(N.x[nn] - x, N.z[nn] - z) + abs(N.y[nn] - f); if (dn > 1.7) continue
      let v = min(3, kin.length) * (1 + this.sk) + r() * 4 - dn * 1.2 - (K.h > 1.1 ? 1 : 0) + min(12, hypot(x - base[0], z - base[1])) * 0.14 - (N.main.includes(nn) ? 0 : 50); for (const e of S.me) if (e !== q && e.o) { const l = hypot(e.o.x - x, e.o.z - z); if (l < 4) v -= (4 - l) * 1.2 } if (flee) { for (const h of S.state.h) v += min(16, hypot(h.x - x, h.z - z)) * 0.35; v -= hypot(q.x - x, q.z - z) * 0.12 }
      if (v > bv) { bv = v; g = { x, y: f, z, r: o.r + (r() - 0.5) * 0.2, k: o.k, c: o.c } }
    }
    this.goal = g; if (g) this.legs.go(N, q, g.x, g.y, g.z, S.block, r); this.st = 'go'; this.fit = 0
  }
  think(S: HideSim, q: Self, dt: number) {
    const n = q.inp, r = this.r, s = S.state, hunt = s.phase === 'hunt', o = q.o; n.mx = n.my = 0; this.t -= dt; this.hurt -= dt
    // Chỉ để ý thợ săn mình trông thấy hoặc nghe bước chân gần
    let near = 99, hx = 0, hz = 0, eye = false; if (hunt) for (const h of s.h) { if (h.st) continue; const d = hypot(h.x - q.x, h.z - q.z) + abs(h.y - q.y) * 1.5; if (d < near) { near = d; hx = h.x; hz = h.z; eye = d < 9 && abs(wrapAngle(atan2(q.x - h.x, q.z - h.z) - h.yaw)) < 0.16 && S.W.sees(h.x, h.y + 1.4, h.z, q.x, q.y + 0.3, q.z) } }
    this.stare = eye ? this.stare + dt : max(0, this.stare - dt * 0.5); this.seen = near < 12 ? 0 : this.seen + dt
    if (this.st === 'still') {
      n.l = true; this.want -= dt; const panic = this.hurt > 0 || q.net > 0
      if (panic || (this.stare > 2.6 + this.sk && near < 4.5 && r() < 0.02)) { if (q.flour > 0 && near < 5.4 && r() < 0.5) n.b++; if (q.dec > 0 && !panic) n.d++; n.l = false; this.stare = 0; this.choose(S, q, true); return }
      if (hunt && q.tc <= 0 && near > 6 && near < 17 && r() < 0.0011 + (s.left < 30 ? 0.0012 : 0)) n.t++
      if (hunt && this.want < 0 && this.seen > 4) { this.want = 26 + r() * 30; if (r() < 0.55) { if (q.dec > 0) n.d++; n.l = false; this.choose(S, q, true) } }
      return
    }
    n.l = false; if (!this.goal) { if (this.t <= 0) { this.t = 0.5; this.choose(S, q, hunt) } if (!this.goal) return } const g = this.goal!
    if (this.st === 'go') {
      // Khoác hình ngay từ đầu, đỡ bị bắt gặp dạng thú
      if (!o && r() < 0.03) { n.m++; n.mk = g.k * 8 + g.c } const y = this.legs.step(S.N, q, q.yaw, dt, r); if (y !== null) q.yaw += clamp(wrapAngle(y - q.yaw), -6 * dt, 6 * dt); else { if (hypot(g.x - q.x, g.z - q.z) < 2.4) { this.st = 'fit'; this.fit = 0 } else if (this.t <= 0) { this.t = 1; this.legs.go(S.N, q, g.x, g.y, g.z, S.block, r); if (++this.fit > 3) this.choose(S, q, hunt) } } if (o) n.r = q.yaw; return
    }
    this.fit += dt; if (!o || (o.k !== g.k && (hunt ? q.morph > 0 && near > 7 : true) && this.fit < 0.4)) { n.m++; n.mk = g.k * 8 + g.c }
    const d = hypot(g.x - q.x, g.z - q.z); if (d > 0.06 && this.fit < 2.6) { const k = wrapAngle(atan2(g.x - q.x, g.z - q.z) - q.yaw), v = clamp(d * 1.6, 0.12, 1); n.mx = -sin(k) * v; n.my = -cos(k) * v; if (g.y > q.y + 0.4 && q.gr && r() < 0.1) n.j++ } else if (q.gr) { n.r = g.r; n.l = true; this.st = 'still'; this.calm = 0 } else if (this.fit > 4) { n.r = g.r; n.l = true; this.st = 'still' } void hx; void hz
  }
}
