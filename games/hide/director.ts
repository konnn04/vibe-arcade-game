import { clamp, damp, wrapAngle, type GameEvent } from '@arcade/sdk'
import * as THREE from 'three'
import { KINDS, SHOWT } from './kit'
import type { HideGame, Hunter } from './sim'
import type { World } from './world'

const { hypot, atan2, sin, cos, max, min, abs, PI } = Math, V = new THREE.Vector3()
/** Người quay phim cho màn lớn. Góc thợ săn: đi theo vai một thợ săn, không bao giờ tự nhìn vào đồ giả. Toàn cảnh: tìm cặp sát nhau nhất. */
export class Director {
  cam = new THREE.PerspectiveCamera(52, 1, 0.1, 400); /** Thợ săn đang theo. */ a = -1; /** Người trốn đang quay, chỉ có ở toàn cảnh và lúc lộ mặt. */ b = -1; high = false
  private heat: number[] = []; private hold = 0; private yaw = 0; private at = new THREE.Vector3(); private snap = true; private spin = Math.random() * 6; private pop: { x: number; y: number; z: number; t: number } | null = null; private wide = 0; private ang = 0; private key = ''
  constructor(private W: World) {}
  event(e: GameEvent) { const up = (i: number, v: number) => (this.heat[i] = min(12, (this.heat[i] ?? 0) + v)); if (e.k === 'shot') up(e.a, 0.35); if (e.k === 'hit') up(e.a, 1.6); if (e.k === 'wrong' || e.k === 'fake') up(e.a, 0.6); if (e.k === 'net' || e.k === 'pep') up(e.a, 1.5); if (e.k === 'caught') { up(e.x!, 3); const [x, y, z] = e.b as number[]; this.pop = { x, y, z, t: 2.1 }; this.snap = true; this.ang = Math.random() * 6 } }
  private orbit(x: number, y: number, z: number, a: number, r: number, h: number) { const l = hypot(1, h), t = min(r, this.W.ray(x, y, z, sin(a) / l, h / l, cos(a) / l, r + 0.3).t - 0.3); return new THREE.Vector3(x + (sin(a) / l) * t, y + (h / l) * t, z + (cos(a) / l) * t) }
  /** Đứng sau vai; bị tường ép thì lách sang bên hoặc nhấc cao cho đủ xa. Giữ góc cũ nếu còn dùng được. */
  private behind(m: Hunter, a: number, r: number, h: number) { let bp = this.orbit(m.x, m.y + 1.6, m.z, a + this.side, r, h + this.up), bv = bp.distanceTo(V.set(m.x, m.y + 1.6, m.z)); if (bv > r * 0.72) return bp; bv *= 1.15; for (const [o, u] of [[0, 0], [0.45, 0], [-0.45, 0], [0.9, 0.1], [-0.9, 0.1], [0, 0.6], [1.4, 0.2], [-1.4, 0.2], [0.6, 0.7], [-0.6, 0.7]]) { const p = this.orbit(m.x, m.y + 1.6, m.z, a + o, r, h + u), v = p.distanceTo(V) - abs(o) * 0.35 - u * 0.4; if (v > bv + 0.15) { bv = v; bp = p; this.side = o; this.up = u } } return bp }
  private side = 0; private up = 0
  /** Góc thoáng nhất quanh một điểm. */
  private open(x: number, y: number, z: number, r: number) { let b = this.ang, bv = -1; for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2, t = min(r, this.W.ray(x, y, z, sin(a) * 0.92, 0.38, cos(a) * 0.92, r).t); if (t > bv + 0.05) { bv = t; b = a } } this.ang = b }
  update(s: HideGame, dt: number) {
    const c = this.cam, T = new THREE.Vector3(), P = new THREE.Vector3(); let fov = 52, fast = 8; this.spin += dt * 0.07; this.hold += dt; for (let i = 0; i < 8; i++) this.heat[i] = (this.heat[i] ?? 0) * Math.exp(-0.6 * dt); this.high = false; this.b = -1; const key = s.phase + s.rd; if (key !== this.key) { this.key = key; this.snap = true; this.pop = null; this.a = -1 }
    if (this.pop && (this.pop.t -= dt) <= 0) { this.pop = null; this.snap = true }
    if (this.pop) { const p = this.pop; if (this.snap) this.open(p.x, p.y + 0.8, p.z, 3.4); this.ang += dt * 0.35; P.copy(this.orbit(p.x, p.y + 0.8, p.z, this.ang, 3.1, 0.42)); T.set(p.x, p.y + 0.8, p.z); fov = 46 }
    else if (s.phase === 'over') { this.over(P, T); this.high = true }
    else if (s.phase === 'show') { const n = s.rv.length; if (!n) { this.over(P, T); this.high = true } else { const each = min(3, (SHOWT - 0.4) / n), i = min(n - 1, Math.floor(max(0, s.t - 0.4) / each)), v = s.rv[i]; if (this.hold < 0 || this.key2 !== i) { this.key2 = i; this.snap = true; const o = s.objs?.find((e) => e.id === v.id); if (o && this.W.ray(v.x, v.y + 0.9, v.z, sin(o.r + 0.5), 0.3, cos(o.r + 0.5), 3).t > 2.2) this.ang = o.r + 0.5; else this.open(v.x, v.y + 0.7, v.z, 3) } this.b = v.i; this.ang += dt * 0.3; const h = KINDS[v.k].h; P.copy(this.orbit(v.x, v.y + h * 0.6 + 0.15, v.z, this.ang, 2.3 + h, 0.62)); T.set(v.x, v.y + h * 0.55, v.z); fov = 44 } }
    else if (s.phase === 'hide') { if (s.all) { this.over(P, T); this.high = true } else { const h = s.h[0]; if (!h) this.over(P, T); else { if (this.snap) this.open(h.x, h.y + 1, h.z, 4.6); this.ang += dt * 0.13; P.copy(this.orbit(h.x, h.y + 1, h.z, this.ang, 4.2, 0.3)); T.set(h.x, h.y + 0.95, h.z); fov = 48 } } }
    else {
      const near = (h: Hunter) => { let o = -1, bd = 99; for (const f of s.sec?.f ?? []) { const d = hypot(f.x - h.x, f.z - h.z) + Math.abs(f.y - h.y) * 2; if (d < bd) { bd = d; o = f.i } } return { o, bd } }, val = (h: Hunter) => (h.st ? -2 : (this.heat[h.i] ?? 0) + (s.all ? max(0, 6 - near(h).bd * 0.6) : 0)), l = [...s.h].sort((x, y) => val(y) - val(x)), A = s.h.find((h) => h.i === this.a)
      if (!A || (A.st && this.hold > 1.2) || (this.hold > 3.5 && l[0] !== A && val(l[0]) > val(A) * 1.5 + 1.4) || this.hold > 13) { const o = this.hold > 13 && l.length > 1 && l[0] === A ? l[1] : l[0]; if (o) { this.a = o.i; this.yaw = o.yaw; this.snap = true; if (s.all && this.hold > 13) this.wide = 5 } this.hold = 0 } this.wide -= dt
      const m = s.h.find((h) => h.i === this.a); if (!m || (s.all && this.wide > 0)) { this.over(P, T); this.high = true; fast = 3 } else {
        this.yaw += wrapAngle(m.yaw - this.yaw) * (this.snap ? 1 : 1 - Math.exp(-4 * dt)); const q = s.all ? near(m) : null, f = q && q.bd < 9 ? s.sec!.f.find((e) => e.i === q.o) : null
        if (f && this.W.sees(m.x, m.y + 1.5, m.z, f.x, f.y + 0.5, f.z)) { this.b = f.i; const a = atan2(f.x - m.x, f.z - m.z) + PI - 0.42, d = hypot(f.x - m.x, f.z - m.z); P.copy(this.behind(m, a, 2.7, 0.28)); T.set(m.x + (f.x - m.x) * 0.6, m.y * 0.4 + f.y * 0.6 + 0.6, m.z + (f.z - m.z) * 0.6); fov = clamp(64 - d * 2.4, 44, 62) } else { const a = this.yaw, bx = -sin(a) + cos(a) * -0.3, bz = -cos(a) - sin(a) * -0.3; P.copy(this.behind(m, atan2(bx, bz), 2.8, 0.18)); T.set(m.x + sin(a) * 5, m.y + 1.15 + Math.tan(m.pitch) * 3, m.z + cos(a) * 5); fov = 56 }
      }
    }
    if (this.snap) { c.position.copy(P); this.at.copy(T); c.fov = fov; this.snap = false } else { const k = 1 - Math.exp(-fast * dt); c.position.lerp(P, k); this.at.lerp(T, 1 - Math.exp(-6 * dt)); c.fov = damp(c.fov, fov, 3, dt) } c.lookAt(this.at)
  }
  private key2 = -1
  private over(P: THREE.Vector3, T: THREE.Vector3) { const a = sin(this.spin * 1.7) * 0.5, m = this.W.map; P.set(sin(a) * m.H * 1.5, 23, cos(a) * m.H * 1.5 + 1.5); T.set(0, 0, 0.6) }
}
