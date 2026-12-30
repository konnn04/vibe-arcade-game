import { clamp, damp, wrapAngle, type GameEvent } from '@arcade/sdk'
import * as THREE from 'three'
import { GUNS } from './kit'
import { eyeOf, type FpsGame, type Man } from './sim'
import type { World } from './world'

const { hypot, atan2, sin, cos, abs, max, min, PI } = Math
/** Đạo diễn hình: chấm điểm độ nóng từng người, chọn cặp đang đánh nhau, tìm góc máy nhìn thấy cả hai rồi tự kéo ống kính. */
export class Director {
  a = -1; b = -1; kind: 'duel' | 'chase' | 'wide' = 'wide'; cam = new THREE.PerspectiveCamera(48, 1, 0.1, 1200)
  private heat: number[] = []; private vs: { i: number; t: number }[] = []; private hold = 0; private pos = new THREE.Vector3(0, 20, 26); private at = new THREE.Vector3(); private blind = 0; private dead = 0; private fov = 48; private punch = 0; private spin = Math.random() * 6; private yaw = 0
  /** Đang nhìn qua ống ngắm của người này, -1 là không. */
  eye = -1; private aim = 0; private who = -1
  constructor(private W: World) {}
  event(e: GameEvent, s: FpsGame) {
    const up = (i: number, v: number, o: number) => { if (!s.m[i]) return; this.heat[i] = min(14, (this.heat[i] ?? 0) + v); if (o >= 0 && o !== i) this.vs[i] = { i: o, t: s.t } }
    if (e.k === 'go') { this.vs = []; this.heat = [] }
    if (e.k === 'plant' || e.k === 'carry') up(e.a, 8, -1)
    if (e.k === 'shot') up(e.x!, 0.22, -1); if (e.k === 'hit') { up(e.x!, 1.3, e.y!); up(e.y!, 0.9, e.x!); if (e.x === this.a || e.y === this.a) this.punch = 1 } if (e.k === 'kill') { up(e.x!, 2.4, e.y!) } if (e.k === 'multi') up(e.a, 3.5, -1); if (e.k === 'boom' && e.a !== undefined) up(e.a, 0.8, -1)
  }
  private near(s: FpsGame, m: Man) { let o = -1, bd = 1e9; for (const q of s.m) { if (q === m || q.st || (s.mode !== 'ffa' && q.t === m.t)) continue; const l = hypot(q.x - m.x, q.z - m.z) + (this.W.sees(m.x, m.y + 1.4, m.z, q.x, q.y + 1.2, q.z) ? 0 : 14); if (l < bd) { bd = l; o = q.i } } return { o, bd } }
  private frame(s: FpsGame): boolean {
    const A = s.m[this.a], B = s.m[this.b]; if (!A || !B) return false; const W = this.W, mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2, my = (A.y + B.y) / 2 + 1, D = hypot(A.x - B.x, A.z - B.z), line = atan2(B.x - A.x, B.z - A.z); if (D > 24) return false; let best = 0, bp: THREE.Vector3 | null = null
    for (let i = 0; i < 16; i++) for (const h of [1.1, 2.6, 5.5]) for (const f of [0.75, 1.15]) {
      const a = (i / 16) * PI * 2, r = 3.2 + D * f, x = mx + sin(a) * r, z = mz + cos(a) * r, y = my + h, m = W.map; if (abs(x) > m.W - 0.5 || abs(z) > m.H - 0.5 || W.hit(x, y - 0.3, z, 0.6)) continue
      const sa = W.sees(x, y, z, A.x, A.y + 1.3, A.z), sb = W.sees(x, y, z, B.x, B.y + 1.3, B.z); if (!sa) continue; const off = abs(wrapAngle(a - line)), back = PI - off
      // Ưu tiên thấy cả hai, đứng sau vai hoặc ngang hông, thấp và gần
      const v = 4 + (sb ? 7 : 0) + max(0, 1.6 - abs(back - 0.45) * 2.2) * 1.6 + max(0, 1 - abs(off - PI / 2)) * 1.6 - h * 0.28 - r * 0.07 - (s.m.some((o) => o !== A && o !== B && !o.st && hypot(o.x - x, o.z - z) < 2.2) ? 3 : 0) - [-0.45, 0.45].reduce((n, q) => n + (W.ray(x, y, z, -sin(a + q), -h / r, -cos(a + q), 3).t < 2.6 ? 1.6 : 0), 0) + Math.random() * 0.9; if (v > best) { best = v; bp = new THREE.Vector3(x, y, z) }
    }
    if (!bp || best < 8) return false; this.pos.copy(bp); this.kind = 'duel'; return true
  }
  private cut(s: FpsGame, a: number) {
    this.a = a; this.hold = 0; this.blind = 0; this.dead = 0; const m = s.m[a]; if (!m) { this.kind = 'wide'; return } const v = this.vs[a], n = this.near(s, m); this.b = v && s.t - v.t < 2.5 && s.m[v.i] && !s.m[v.i].st ? v.i : n.bd < 24 ? n.o : -1
    if (this.b < 0 || !this.frame(s)) { this.kind = 'chase'; this.yaw = m.yaw } this.snap = true
  }
  private snap = true
  update(s: FpsGame, dt: number) {
    this.hold += dt; this.spin += dt * 0.07; this.punch = max(0, this.punch - dt * 1.6); s.m.forEach((m, i) => { this.heat[i] = (this.heat[i] ?? 0) * Math.exp(-0.75 * dt) })
    const c = this.cam, T = new THREE.Vector3(); this.eye = -1
    if (s.phase !== 'play') {
      const w = s.phase === 'over' && s.win >= 0 ? s.m.filter((m) => !m.st && (s.mode === 'ffa' ? m.i === s.win : m.t === s.win))[0] : null
      if (w) { this.a = w.i; const a = w.yaw + sin(this.spin * 6) * 0.5, r = 4.2, h = this.W.ray(w.x, w.y + 1.5, w.z, sin(a), 0.18, cos(a), r).t - 0.3; c.position.set(w.x + sin(a) * h, w.y + 1.5 + h * 0.18, w.z + cos(a) * h); c.lookAt(w.x, w.y + 1, w.z); this.fov = 46 } else { this.a = -1; const a = this.spin * 1.6; c.position.set(sin(a) * 46, 31, cos(a) * 41); c.lookAt(0, 0, 0); this.fov = 50 }
      this.kind = 'wide'; this.snap = true; c.fov = this.fov; return
    }
    const bomb = s.bomb
    if (bomb && bomb.actor >= 0 && bomb.actor !== this.a) this.cut(s, bomb.actor)
    const interest = (m: Man) => !bomb ? 0 : m.i === bomb.actor ? 24 : m.i === bomb.carrier ? 3 :
      bomb.site >= 0 ? max(0, 6 - hypot(m.x - bomb.x, m.z - bomb.z)) : 0
    const val = (m: Man) => (m.st ? -1 : interest(m) + (this.heat[m.i] ?? 0) + max(0, 5 - this.near(s, m).bd * 0.28) + (s.zone && hypot(m.x - this.W.map.zone[s.zone.k].x, m.z - this.W.map.zone[s.zone.k].z) < 4 ? 1.2 : 0)), A = s.m[this.a]
    if (!A || this.kind === 'wide') { const o = [...s.m].sort((x, y) => val(y) - val(x))[0]; if (o) this.cut(s, o.i) }
    else {
      if (A.st) this.dead += dt; const cur = val(A)
      if (this.dead > 1.1 || this.hold > 9 || (this.hold > 2.6 && (this.tick = !this.tick))) { let o = -1, bv = -1; for (const m of s.m) { const v = val(m) * (m.i === this.a ? (this.hold > 9 ? 0.7 : 1) : 1); if (v > bv) { bv = v; o = m.i } } if (this.dead > 1.1 || this.hold > 9 || (o !== this.a && bv > cur * 1.7 + 1.6)) this.cut(s, o) }
      const B = s.m[this.b]
      if (this.kind === 'duel') { const p = this.pos, sees = this.W.sees(p.x, p.y, p.z, A.x, A.y + 1.2, A.z) && (!B || B.st || this.W.sees(p.x, p.y, p.z, B.x, B.y + 1.2, B.z)); this.blind = sees || A.st ? 0 : this.blind + dt; if ((this.blind > 0.35 && this.hold > 0.6) || (B?.st && this.hold > 2.2)) this.cut(s, this.a) }
      else if (this.hold > 2.4 && !A.st) { const n = this.near(s, A); if (n.bd < 13 && (this.heat[A.i] ?? 0) > 0.7) this.cut(s, this.a) }
    }
    const m = s.m[this.a]; if (!m) return; const B = s.m[this.b]; let want = 46
    // Người đang xem mở ống ngắm thì vào hẳn mắt người đó, thu ống một nhịp mới ra
    const g = GUNS[m.w], glass = !!g.scope && !!m.ads && !m.st; if (this.who !== m.i) { this.who = m.i; this.aim = 0 }
    this.aim = !g.scope || m.st ? 0 : clamp(this.aim + (glass ? dt * 5 : -dt * 2.2), 0, 1)
    if (this.aim > 0.55) {
      const le = this.W.lean(m.x, m.y + eyeOf(m), m.z, m.yaw, m.ln); this.eye = m.i; this.snap = true
      c.position.set(m.x - cos(m.yaw) * le, m.y + eyeOf(m), m.z + sin(m.yaw) * le); c.rotation.order = 'YXZ'; c.rotation.set(m.pitch, m.yaw + PI, -m.ln * 0.2)
      c.fov = this.fov = (Math.atan(Math.tan((61 * PI) / 360) / (1 + (g.zoom - 1) * min(1, this.aim * 1.2))) * 360) / PI; return
    }
    if (this.kind === 'duel' && B) {
      const p = this.pos; T.set((m.x * 1.15 + B.x * 0.85) / 2, (m.y + B.y) / 2 + 1, (m.z * 1.15 + B.z * 0.85) / 2); const u = atan2(m.x - p.x, m.z - p.z), v = atan2(B.x - p.x, B.z - p.z), w = abs(wrapAngle(u - v)), l = hypot(T.x - p.x, T.z - p.z)
      want = clamp(((w * 180) / PI / max(1, c.aspect)) * 1.7 + 200 / max(4, l), 15, 62) - this.punch * 4; c.position.x = p.x + sin(this.hold * 0.5) * 0.25; c.position.y = p.y; c.position.z = p.z
    } else {
      this.yaw += wrapAngle(m.yaw - this.yaw) * (this.snap ? 1 : 1 - Math.exp(-3.5 * dt)); const a = this.yaw, bx = -sin(a) - cos(a) * -0.28, bz = -cos(a) + sin(a) * -0.28, l = hypot(bx, bz), r = min(3.4, this.W.ray(m.x, m.y + 1.7, m.z, bx / l, 0.12, bz / l, 3.7).t - 0.3), P = new THREE.Vector3(m.x + (bx / l) * r, m.y + 1.75 + r * 0.14, m.z + (bz / l) * r)
      this.snap ? c.position.copy(P) : c.position.lerp(P, 1 - Math.exp(-9 * dt)); T.set(m.x + sin(a) * 5, m.y + 1.25 + Math.tan(m.pitch) * 3, m.z + cos(a) * 5); want = m.ads ? 34 : 52
    }
    this.snap ? this.at.copy(T) : this.at.lerp(T, 1 - Math.exp(-6 * dt)); this.fov = this.snap ? want + (this.kind === 'duel' ? 9 : 0) : damp(this.fov, want, 2.6, dt); this.snap = false; c.fov = this.fov; c.lookAt(this.at)
  }
  private tick = false
}
