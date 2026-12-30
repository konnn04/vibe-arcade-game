import { clamp, wrapAngle, type Rng } from '@arcade/sdk'
import { FISH, FIST, GRILL, HOLD, open, TOOLS, WARES, WNO } from './data'
import type { AnglerSim, Man, Self } from './sim'
import { ELDER, EYE, GRILLS, HORN, POTS, SHOP } from './world'

const { hypot, atan2, sin, cos, abs, min, max } = Math
/** Máy chơi: câu, bắn, nướng, bán, tự mua đồ khi không có người thật giữ tiền. */
export class Bot {
  private t = 0; private wait = 0; private err = 0; private eT = 0; private stuck = 0; private side = 1; private lx = 0; private lz = 0; private react = 0; private spot = 0; private spotT = 0; private fire = 0; private hang = 0
  constructor(private k: number, private r: Rng) { this.spot = r() * 6.283 }
  reset() { this.wait = 0.5 + this.r(); this.react = 0; this.spotT = 0; this.stuck = 0 }
  think(g: AnglerSim, m: Man, q: Self, dt: number) {
    const n = q.inp, s = g.state; this.t += dt; n.mx = n.my = 0; n.f = false; n.u = false; n.z = false; if (m.dn) return; if ((this.wait -= dt) > 0) return
    if ((this.eT -= dt) <= 0) { this.eT = 0.5 + this.r() * 0.5; this.err = (this.r() - 0.5) * (0.17 - this.k * 0.13) } if ((this.spotT -= dt) <= 0) { this.spotT = 45; this.spot = (m.i / s.men.length) * 5 + this.r() * 1.2 + 0.7 }
    // Cá còn treo trên cần: quay vào đất liền rồi thả
    if (m.hg) { n.tl = 0; const d = hypot(m.x, m.z); if (d > g.W.shore(atan2(m.x, m.z)) - 3.4) this.go(g, m, q, 0, 0, dt); else { this.hang += dt; if (this.hang > 0.7 - this.k * 0.4) { n.f = !q.last.f; if (n.f) this.hang = 0 } } return }
    if (q.line) { n.tl = 0; const L = q.line; n.f = L.ten < (L.sg ? 0.45 + this.k * 0.2 : 0.8); this.face(m, q, m.bob?.[0] ?? 0, 0, m.bob?.[2] ?? 0, dt); return }
    const B = s.boss; if (B) { const risk = B.st === 1 || B.st === 2, d = hypot(m.x - (risk ? B.tx : B.x), m.z - (risk ? B.tz : B.z)); if (d < 6.5) { const a = atan2(m.x - (risk ? B.tx : B.x), m.z - (risk ? B.tz : B.z)), x = m.x + sin(a) * 4, z = m.z + cos(a) * 4, l = hypot(x, z) > 11 ? 0.75 : 1; this.go(g, m, q, x * l, z * l, dt) } this.shoot(g, m, q, B.x, B.y, B.z, dt, 60); const e = s.men.find((o) => o.dn > 0 && hypot(o.x - m.x, o.z - m.z) < 12); if (e && !risk) { this.go(g, m, q, e.x, e.z, dt); if (hypot(e.x - m.x, e.z - m.z) < 1.7) n.u = true } return }
    const pal = s.men.find((o) => o.dn > 0 && o !== m && !g.duo); if (pal) { this.go(g, m, q, pal.x, pal.z, dt); if (hypot(pal.x - m.x, pal.z - m.z) < 1.7) { n.mx = n.my = 0; n.u = true } return }
    // Vật của trùm: đem nộp Ông Tư, có người thật thì nhường họ trước
    const V = s.relic; if (V.st === 2 && V.a === m.i) { this.at(g, m, q, ELDER, dt, 'nop'); return } if (V.st === 1 && (s.left < 50 || !s.men.some((e) => !g.bot(e.i))) && !s.men.some((e) => e !== m && !e.dn && g.bot(e.i) && hypot(e.x - V.x, e.z - V.z) < hypot(m.x - V.x, m.z - V.z))) { this.at(g, m, q, V, dt, 'vat'); return }
    // Cá trên bãi: bắn, con sắp nổ thì đứng xa
    let f = null as null | (typeof g.beasts)[number], fd = 17; for (const b of g.beasts) if (b.st === 3) { const d = hypot(b.x - m.x, b.z - m.z) - (b.by === m.i ? 4 : 0); if (d < fd) { fd = d; f = b } }
    if (f) { const d = hypot(f.x - m.x, f.z - m.z), arm = this.arm(g, m, d), near = !!TOOLS[arm].hand, keep = near ? (FISH[f.k].mood === 'no' && f.w > 0.6 ? 4.5 : 0) : FISH[f.k].mood === 'no' ? 5 : FISH[f.k].dmg ? 3.6 : 2; if (near && d > TOOLS[arm].far * 0.8 && !keep) this.go(g, m, q, f.x, f.z, dt); if (d < keep) { const a = atan2(m.x - f.x, m.z - f.z), x = m.x + sin(a) * 3, z = m.z + cos(a) * 3, l = hypot(x, z) > g.W.shore(atan2(x, z)) - 1 ? 0.7 : 1; this.go(g, m, q, x * l, z * l, dt) } else if (d > 12) this.go(g, m, q, f.x, f.z, dt); this.shoot(g, m, q, f.x, f.y + 0.15, f.z, dt, d); return }
    if (m.bag.length < HOLD) { const d = g.loose.filter((o) => o.it.c < 4 && !s.men.some((e) => e !== m && !e.dn && e.bag.length < HOLD && hypot(e.x - o.x, e.z - o.z) < hypot(m.x - o.x, m.z - o.z))).sort((a, b) => hypot(a.x - m.x, a.z - m.z) - hypot(b.x - m.x, b.z - m.z))[0]; if (d && hypot(d.x - m.x, d.z - m.z) < 26) { this.go(g, m, q, d.x, d.z, dt); if (hypot(d.x - m.x, d.z - m.z) < 1.8) n.u = !q.used || g.useAt(m).u === 'nhat'; return } }
    const raw = m.bag.some((b) => b.c === 0), held = m.bag[m.hd]
    if (raw || (m.ck && held)) { const P = s.pots.findIndex((p, i) => g.lvl(m.i, 'bep') > i && p.ks.length < 3); if (P >= 0 && s.pots[P].ks.length + m.bag.filter((b) => b.c === 0).length >= 3) { this.at(g, m, q, POTS[P], dt, 'nau'); return }
      if (open(s.reg, 'lo') && (s.left > 14 || s.phase !== 'fish')) { n.tl = FIST; const G = GRILLS[m.i % GRILLS.length], done = held && held.c < 2 && held.t > GRILL.t1 + 0.4 + (1 - this.k) * 2; if (!m.ck) { if (!g.W.hot(m.x, m.z)) this.go(g, m, q, G.x + 1.1, G.z, dt) } else if (!done) return; if (done && raw) { if (!q.used && g.useAt(m).u === 'doi') n.u = true; return } if (!done) return } }
    const P = s.pots.findIndex((p, i) => p.ks.length === 3 && (p.t >= 11 ? m.bag.length < HOLD : p.w <= 0) && hypot(POTS[i].x - m.x, POTS[i].z - m.z) < 14); if (P >= 0) { this.at(g, m, q, POTS[P], dt, s.pots[P].t >= 11 ? 'muc' : 'khuay'); return }
    if (m.bag.length) { this.at(g, m, q, SHOP, dt, 'ban', 2.4); return }
    // Chưa có cần: nhặt sò bán gom vốn, đủ tiền thì mua cái cần tre
    if (!g.has(m.i, 0)) { const c = g.price(m.i, WNO.can); if (g.purse(m.i) >= c * (s.men.some((e) => !g.bot(e.i) && !g.has(e.i, 0)) && !g.duo ? 2 : 1)) { if (hypot(SHOP.x - m.x, SHOP.z - m.z) > 2.6) this.go(g, m, q, SHOP.x, SHOP.z, dt); else g.buy(m, WNO.can); return } if (m.sc[1] >= c * 1.2 || m.sc[0] > 9) { this.at(g, m, q, SHOP, dt, 'ban', 2.4); return } const d = g.loose.filter((o) => o.it.c === 4).sort((a, b) => hypot(a.x - m.x, a.z - m.z) - hypot(b.x - m.x, b.z - m.z))[m.i % 2 ? 1 : 0] ?? g.loose.find((o) => o.it.c === 4); if (d) { this.go(g, m, q, d.x, d.z, dt); if (hypot(d.x - m.x, d.z - m.z) < 1.9) n.u = true } else if (m.sc[0]) this.at(g, m, q, SHOP, dt, 'ban', 2.4); return }
    if (g.purse(m.i) >= 45 && !q.gear.some((t) => t) && !s.men.some((e) => !g.bot(e.i) && !g.duo)) { if (this.shop(g, m, q, dt)) return }
    // Tiền chung thì để người thật tiêu
    if ((g.duo || !s.men.some((e) => !g.bot(e.i))) && this.shop(g, m, q, dt)) return
    if (s.mode === 'trip' && !s.men.some((e) => !g.bot(e.i)) && ((s.phase === 'fish' && s.ok && s.left < 40) || (s.phase === 'rest' && s.relic.st === 3))) { this.at(g, m, q, HORN, dt, 'goi'); if (g.useAt(m).u) n.u = true; return }
    // Đi câu
    n.tl = 0; const a = this.spot, R = g.W.shore(a) - 0.9, x = sin(a) * R, z = cos(a) * R; if (!m.bob && hypot(x - m.x, z - m.z) > 1.3) { this.go(g, m, q, x, z, dt); return } if (m.tl !== 0) return
    if (!m.bob) { this.react = 0; this.face(m, q, x * 2, EYE, z * 2, dt); n.p = 0; if (abs(wrapAngle(a - m.yaw)) < 0.3) n.f = m.ca < 0.3 + this.k * 0.2 } else if (m.bob[3] === 2) { this.react += dt; n.f = this.react > 0.65 - this.k * 0.5 } else this.react = 0
  }
  private at(g: AnglerSim, m: Man, q: Self, p: { x: number; z: number }, dt: number, u: string, r = 1.5) { if (hypot(p.x - m.x, p.z - m.z) > r) this.go(g, m, q, p.x, p.z, dt); if (!q.used && g.useAt(m).u === u) q.inp.u = true }
  private shop(g: AnglerSim, m: Man, q: Self, dt: number) { const want = [0, 12, 11, 2, 0, 6, 1, 9, 13, 3, 4, 8, 10, 7, 5].find((w) => { const c = g.price(m.i, w), t = WARES[w].tool; return c > 0 && !g.lock(m.i, w) && (c <= g.purse(m.i) * 0.7 || (w > 10 && c <= g.purse(m.i))) && (t === undefined || g.has(m.i, t) || q.gear.length < g.slots(m.i)) }); if (want === undefined || WARES[want] === undefined) return false; if (hypot(SHOP.x - m.x, SHOP.z - m.z) > 2.6) { this.go(g, m, q, SHOP.x, SHOP.z, dt); return true } g.buy(m, want); this.wait = 0.5; return true }
  private face(m: Man, q: Self, x: number, y: number, z: number, dt: number) { const dx = x - m.x, dz = z - m.z, d = hypot(dx, dz) || 1, w = 1 - Math.exp(-(4 + this.k * 5) * dt); q.inp.y = wrapAngle(m.yaw + clamp(wrapAngle(atan2(dx, dz) + this.err - m.yaw) * w, -6 * dt, 6 * dt)); q.inp.p = clamp(m.pitch + (atan2(y - m.y - EYE, d) + this.err * 0.4 - m.pitch) * w, -1.2, 1.3) }
  private shoot(g: AnglerSim, m: Man, q: Self, x: number, y: number, z: number, dt: number, d: number) {
    const n = q.inp; n.tl = this.arm(g, m, d); if (n.mx || n.my) { const a = atan2(x - m.x, z - m.z) - m.yaw, w = n.mx, v = -n.my; void a; void w; void v } const wy = m.yaw; this.face(m, q, x, y, z, dt); const da = wrapAngle(q.inp.y - wy), mx = n.mx, my = n.my; n.mx = mx * cos(da) - my * sin(da); n.my = mx * sin(da) + my * cos(da)
    const T = TOOLS[m.tl]; n.z = !!T.zoom; if (T.hand) { n.f = d < T.far + 0.7; return } const off = abs(wrapAngle(atan2(x - m.x, z - m.z) - m.yaw)), up = abs(atan2(y - m.y - EYE, max(0.5, d)) - m.pitch); this.fire -= dt; if (m.tl && off < 0.07 + 0.35 / max(1, d) && up < 0.16 && this.fire <= 0) { n.f = true; if (!T.auto) this.fire = 1 / T.rate + (1 - this.k) * 0.3 }
  }
  private arm(g: AnglerSim, m: Man, d: number) { return (d < 9 ? [3, 2, 1, 6] : [4, 3, 1, 6]).find((t) => g.has(m.i, t)) ?? FIST }
  private go(g: AnglerSim, m: Man, q: Self, x: number, z: number, dt: number) {
    let a = atan2(x - m.x, z - m.z); const d = hypot(x - m.x, z - m.z); if (d < 0.25) return; for (const o of g.W.rocks) { const ox = o.x - m.x, oz = o.z - m.z, l = hypot(ox, oz), e = wrapAngle(atan2(ox, oz) - a); if (l < o.r + 1.5 && l < d && abs(e) < 0.9) { a += e > 0 ? -0.95 : 0.95; break } }
    if (hypot(m.x - this.lx, m.z - this.lz) < dt * 1.2) this.stuck += dt; else this.stuck = max(0, this.stuck - dt * 2); this.lx = m.x; this.lz = m.z; if (this.stuck > 0.6) { this.side = this.r() < 0.5 ? -1 : 1; this.stuck = -0.7; q.inp.j++ } if (this.stuck < 0) { a += this.side * 1.4; this.stuck += dt * 2 }
    q.inp.y = wrapAngle(m.yaw + clamp(wrapAngle(a - m.yaw), -7 * dt, 7 * dt)); q.inp.p = m.pitch * (1 - min(1, dt * 5)); const e = wrapAngle(a - q.inp.y); q.inp.mx = -sin(e); q.inp.my = -cos(e)
  }
}
