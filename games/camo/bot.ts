import { clamp, wrapAngle, type Rng } from '@arcade/sdk'
import { Legs } from '../hide/bot'
import type { Box } from '../hide/maps'
import { encode, fill, STANCE, UPMAX } from './kit'
import type { CamoSim, Hunter, Self } from './sim'

const { hypot, atan2, sin, cos, abs, min, max } = Math
/** Máy đi tìm: chỉ thấy cái gì nằm trong tầm mắt, tô càng giống thì càng lâu mới sinh nghi. */
export class Seeker {
  private legs = new Legs(); private sus = new Map<number, number>(); private aim = -1; private ear: { x: number; y: number; z: number; t: number } | null = null; private look = 0; private itch = 9; private ex = 0; private ey = 0; private et = 0; private seen = 0; private walked = new Map<number, number>()
  constructor(private sk: number, private r: Rng) {}
  reset() { this.sus.clear(); this.legs.path = []; this.aim = -1; this.ear = null; this.look = 0; this.itch = 8 + this.r() * 8; this.walked.clear() }
  hear(h: Hunter, x: number, y: number, z: number) { const d = hypot(x - h.x, z - h.z); if (d > 13 + this.sk * 9) return; const e = d * (0.14 - this.sk * 0.08); this.ear = { x: x + (this.r() - 0.5) * 2 * e, y, z: z + (this.r() - 0.5) * 2 * e, t: 0 }; if (this.aim < 0) this.legs.path = [] }
  think(S: CamoSim, h: Hunter, q: Self, dt: number) {
    const N = S.N, W = S.W, n = q.inp, r = this.r, sk = this.sk, s = S.state, hunt = s.phase === 'hunt', ey = h.y + 1.42; n.f = false; n.zm = false; n.mx = n.my = 0; this.itch -= dt; if (this.ear && (this.ear.t += dt) > 7) this.ear = null
    let wy: number | null = null, wp = -0.08
    if (hunt) for (const w of s.who) {
      if (!w.ro || w.st) continue; const e = S.me[w.i], y = e.y + e.up + 0.7, d = hypot(e.x - h.x, e.z - h.z), v = this.sus.get(w.i) ?? 0; const see = d < 17 && abs(wrapAngle(atan2(e.x - h.x, e.z - h.z) - h.yaw)) < 0.85 && W.sees(h.x, ey, h.z, e.x, y, e.z)
      if (!see) { this.sus.set(w.i, max(0, v - dt * 0.12)); continue }
      const run = e.mv > 0.5, bad = max(0.05, 1.12 - max(0, e.match) / 100), rate = run ? min(3.5, 0.9 + e.mv * 0.6) : bad ** 1.7 * clamp(5 / max(1, d), 0.25, 1.8) * (0.2 + sk * 0.34) * (this.ear && hypot(this.ear.x - e.x, this.ear.z - e.z) < 3 ? 1.9 : 1); this.sus.set(w.i, min(2, v + rate * dt)); if (v > 1 && this.aim < 0) { this.aim = w.i; this.seen = 0 }
    }
    const a = this.aim >= 0 ? s.who[this.aim] : null; if (a && (!a.ro || a.st)) this.aim = -1
    const [bx, bz] = S.map.base
    if (hunt && q.am <= 0) { this.aim = -1; const d = hypot(bx - h.x, bz - h.z); if (d > 1.6) { if (!this.legs.path.length) this.legs.go(N, q, bx, h.y, bz, S.block, r); wy = this.legs.step(N, q, h.yaw, dt, r) } else this.look = 1.5 } else if (this.aim >= 0) {
      const e = S.me[this.aim], B = S.balls(this.aim)[1], d = hypot(B[0] - h.x, B[2] - h.z), see = W.sees(h.x, ey, h.z, B[0], B[1], B[2]); this.seen = see ? 0 : this.seen + dt; if (this.seen > 3) { this.sus.set(this.aim, 0.5); this.aim = -1 } else if (see) {
        this.et -= dt; if (this.et <= 0) { this.et = 0.3 + r() * 0.3; const j = (0.07 - sk * 0.045) * (e.lk ? 0.7 : 1.7); this.ex = (r() - 0.5) * 2 * j; this.ey = (r() - 0.5) * j } wy = atan2(B[0] - h.x, B[2] - h.z) + this.ex; wp = atan2(B[1] - ey, max(0.4, d)) + this.ey; if (abs(wrapAngle(wy - h.yaw)) < 0.05 + 0.12 / max(1, d) && abs(wp - h.pitch) < 0.12 && d < 15) n.f = r() < 0.12 + sk * 0.2; if (d > 5) n.my = -0.85; else if (d < 2) n.my = 0.5; if (d < 4 && q.bk <= 0 && !e.lk && r() < 0.03) n.b++; this.legs.path = []
      } else { if (!this.legs.path.length) this.legs.go(N, q, e.x, e.y, e.z, S.block, r); wy = this.legs.step(N, q, h.yaw, dt, r) }
    } else {
      if (!this.legs.path.length && this.look <= 0) {
        const key = (x: number, z: number) => Math.round(x / 4) * 99 + Math.round(z / 4); this.walked.set(key(h.x, h.z), s.t)
        if (this.ear && hypot(this.ear.x - h.x, this.ear.z - h.z) > 3) this.legs.go(N, q, this.ear.x, this.ear.y, this.ear.z, S.block, r); else { let b = N.main[0], bv = -1e9; for (let i = 0; i < 9; i++) { const c = N.main[Math.floor(r() * N.main.length)], v = min(40, s.t - (this.walked.get(key(N.x[c], N.z[c])) ?? -40)) - hypot(N.x[c] - h.x, N.z[c] - h.z) * 0.5 + r() * 8 - (S.block.has(c) ? 30 : 0); if (v > bv) { bv = v; b = c } } this.legs.go(N, q, N.x[b], N.y[b], N.z[b], S.block, r) } if (r() < 0.5) this.look = 1.2 + r()
      }
      this.look -= dt; if (this.look > 0) { wy = h.yaw + (sin(s.t * 1.1 + h.i) > 0 ? 0.8 : -0.8); wp = sin(s.t * 0.9) * 0.2 } else { wy = this.legs.step(N, q, h.yaw, dt, r); if (wy !== null) wy += sin(s.t * 1.1 + h.i * 2) * 0.4 }
      // Lâu lâu nghi bậy một chỗ
      if (hunt && this.itch < 0 && q.am > 2) { this.itch = 10 + r() * 10; n.f = true } if (hunt && this.ear && q.bk <= 0 && hypot(this.ear.x - h.x, this.ear.z - h.z) < 3.4) { n.b++; this.ear = null }
    }
    const cap = (2.6 + sk * 2.6) * dt, y = wy ?? h.yaw; h.yaw = q.yaw = wrapAngle(h.yaw + clamp(wrapAngle(y - h.yaw) * min(1, 8 * dt), -cap, cap)); h.pitch = q.pitch = clamp(h.pitch + clamp((wp - h.pitch) * min(1, 8 * dt), -cap, cap), -1.2, 1.2)
  }
}

const rgb = (c: string) => { const v = parseInt((c || '#b9ab93').slice(1), 16); return [v >> 16, (v >> 8) & 255, v & 255] as const }
/** Máy trốn: chọn góc tường, nép vào rồi pha màu theo đúng bức tường và nền gạch sau lưng. */
export class Hider {
  private legs = new Legs(); private goal: { x: number; y: number; z: number; yaw: number; ps: number; up: number; wall: Box | null } | null = null; private t = 0; private tries = 0; private done = false; private dabs: string[] = []; private wait = 0; scare = 0
  constructor(private sk: number, private r: Rng) {}
  reset() { this.goal = null; this.legs.path = []; this.done = false; this.dabs = []; this.scare = 0; this.tries = 0; this.wait = 0 }
  private choose(S: CamoSim, q: Self, flee: boolean) {
    const N = S.N, r = this.r, [bx, bz] = S.map.base; let bv = -1e9; this.goal = null
    for (let k = 0; k < 36; k++) {
      const c = N.main[Math.floor(r() * N.main.length)], x = N.x[c], y = N.y[c], z = N.z[c]; if (S.block.has(c) || S.wade(x, y, z)) continue; const w = S.wall(x, y, z); if (!w && r() < 0.8) continue
      let v = r() * 5 + (w ? 3 : 0) + min(14, hypot(x - bx, z - bz)) * 0.18 - (hypot(x - bx, z - bz) < 4 ? 6 : 0); for (const e of S.me) if (e !== q && e.lk) { const d = hypot(e.x - x, e.z - z); if (d < 4) v -= (4 - d) * 1.5 } if (flee) { for (const h of S.state.h) v += min(14, hypot(h.x - x, h.z - z)) * 0.4; v -= hypot(q.x - x, q.z - z) * 0.15 }
      if (v > bv) { bv = v; const tall = w && w.box.y1 - y > 2.2, ps = !w ? 4 : tall ? [1, 1, 2, 0][Math.floor(r() * 4)] : [2, 3, 5][Math.floor(r() * 3)], m = w ? w.d - (ps === 1 ? 0.2 : 0.34) : 0, yaw = w ? w.yaw : r() * 6; this.goal = { x: x - sin(yaw) * m, y, z: z - cos(yaw) * m, yaw, ps, up: ps === 1 && w!.box.y1 - y > 2.9 && r() < 0.6 ? r() * min(UPMAX, w!.box.y1 - y - 1.7) : 0, wall: w?.box ?? null } }
    }
    if (this.goal) this.legs.go(N, q, this.goal.x, this.goal.y, this.goal.z, S.block, r)
  }
  private mix(c: string, j: number) { const o = rgb(c), f = 0.9 + (this.r() - 0.5) * j, n = (v: number) => clamp(Math.round(v * f + (this.r() - 0.5) * 60 * j), 0, 255); return (n(o[0]) << 16) | (n(o[1]) << 8) | n(o[2]) }
  /** Lên danh sách nét sơn. */
  private plan(S: CamoSim, q: Self) {
    const g = this.goal, f = S.rayBox(q.x, q.y + 0.5, q.z, 0, -1, 0, 2)?.box, wall = g?.wall?.c ?? f?.c ?? '', floor = f?.c ?? wall, j = 0.5 - this.sk * 0.42, d: string[] = [fill(this.mix(wall, j))], P = STANCE[q.ps], low = P.rx || P.rz ? 0 : q.up > 0.3 ? 0 : 3
    for (let k = 0; k < low * 6; k++) { const a = (k / (low * 6)) * 6.283; d.push(encode({ x: sin(a) * 0.24, y: 0.05 + (k % 3) * 0.09, z: cos(a) * 0.22, r: 0.16, c: this.mix(floor, j * 0.6), g: 0, dot: false })) }
    for (let k = 0; k < 26 + this.sk * 50; k++) { const y = 0.1 + this.r() * 1.6, a = this.r() * 6.283; d.push(encode({ x: sin(a) * 0.34, y, z: cos(a) * 0.32, r: 0.05 + this.r() * 0.09, c: this.mix(y < 0.3 && low ? floor : wall, j + 0.14), g: 0, dot: this.r() < 0.6 })) } this.dabs = d; q.match = clamp(Math.round(34 + this.sk * 42 + (this.r() - 0.5) * 22 + (g?.wall ? 6 : -6)), 8, 93)
  }
  /** Hết giờ trốn: đứng đâu nép đó, sơn cho xong. */
  settle(S: CamoSim, q: Self) { if (!q.lk) { const w = S.wall(q.x, q.y, q.z, 1.4); this.goal = { x: q.x, y: q.y, z: q.z, yaw: w?.yaw ?? q.yaw, ps: w ? 0 : 3, up: 0, wall: w?.box ?? null }; q.inp.lk = true; q.inp.fa = this.goal.yaw; q.inp.ps = this.goal.ps; q.lk = true; q.ps = q.inp.ps } if (!q.paint && !this.dabs.length) this.plan(S, q); if (this.dabs.length) { S.stain(q, this.dabs.join('')); this.dabs = [] } this.done = true }
  think(S: CamoSim, q: Self, dt: number) {
    const n = q.inp, r = this.r, hunt = S.state.phase === 'hunt'; n.mx = n.my = 0; this.t -= dt
    if (this.scare) { this.scare = 0; if (q.hp < 2 && hunt) { n.lk = false; this.done = false; this.dabs = []; this.tries = 0; this.choose(S, q, true); this.wait = 0 } }
    if (this.done) { if (hunt && q.tc <= 0 && r() < 0.0009) n.t++; return }
    if (!this.goal) { if (this.t <= 0) { this.t = 0.5; this.choose(S, q, hunt) } return } const g = this.goal
    if (q.lk || n.lk) { n.lk = true; n.fa = g.yaw; n.ps = g.ps; n.up = g.up; if (!this.dabs.length && !this.wait) { if (!q.paint) this.plan(S, q); this.wait = 1 } if (this.dabs.length) { if (this.t <= 0) { this.t = 0.18; S.stain(q, this.dabs.splice(0, 2).join('')) } } else this.done = true; return }
    const y = this.legs.step(S.N, q, q.yaw, dt, r); if (y !== null) { q.yaw += clamp(wrapAngle(y - q.yaw), -6 * dt, 6 * dt); return }
    const d = hypot(g.x - q.x, g.z - q.z); if (d > 0.12 && d < 2 && this.tries++ < 90) { const k = wrapAngle(atan2(g.x - q.x, g.z - q.z) - q.yaw), v = clamp(d * 1.6, 0.15, 1); n.mx = -sin(k) * v; n.my = -cos(k) * v } else if (d < 0.6 || this.tries > 150) { n.lk = true; n.fa = g.yaw; n.ps = g.ps; this.wait = 0 } else { this.tries += 30; this.legs.go(S.N, q, g.x, g.y, g.z, S.block, r) }
  }
}
