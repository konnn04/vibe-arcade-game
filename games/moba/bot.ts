import type { Hero, MobaSim, Unit } from './sim'
import { BAG, HEROES, ITEMS } from './data'

const { hypot, atan2, cos, sin, abs, min, max, sign, PI } = Math
interface Go { x: number; y: number }
/** Máy đánh tướng: đi đường, ăn lính, đánh nhau, lui khi yếu, tụ lại đẩy chòi về cuối trận. */
export class Bot {
  private t = 0; private out = { mx: 0, my: 0, f: false }; private goal: Go = { x: 0, y: 0 }; private castT = 0; private away = false; private wob = 0; private side = 1; private stuck = 0; private lx = 0; private ly = 0; private job = 0; private jobT = 0
  constructor(private S: MobaSim, private h: Hero) {}
  private get lv() { return this.S.skill }
  shop() { const h = this.h; if (h.items.length >= BAG) return; const n = HEROES[h.h].buy.find((i) => !h.items.includes(i)); if (n !== undefined && h.gold >= ITEMS[n].cost) this.S.buy(h, n) }
  wantRank() { const S = this.S, h = this.h; for (const i of [2, 0, 1]) if (S.canRank(h, i) && !(i === 0 && h.sk[0] > h.sk[1] + 1)) return i; return S.canRank(h, 0) ? 0 : 1 }
  private dist(a: Go, b: Go) { return hypot(a.x - b.x, a.y - b.y) }
  /** Đi tới một điểm, lách quanh tảng đá chắn đường. */
  private walk(g: Go, near = 0.6) {
    const h = this.h, dx = g.x - h.x, dy = g.y - h.y, l = hypot(dx, dy); if (l < near) { this.out.mx = this.out.my = 0; return } let a = atan2(dy, dx)
    let best = 9, turnTo = 0; for (const [x, y, r] of [...this.S.A.rocks, ...[...this.S.towers, ...this.S.cores].filter((u) => !u.dead).map((u) => [u.x, u.y, u.r] as const)]) { const ox = x - h.x, oy = y - h.y, f = ox * cos(a) + oy * sin(a), s = -ox * sin(a) + oy * cos(a), R = r + 0.75; if (f > 0 && f < min(l, 5 + r) && abs(s) < R && f < best) { best = f; const d = hypot(ox, oy); turnTo = -sign(s || this.side) * max(0.25, Math.asin(min(1, R / max(R, d))) - abs(Math.asin(min(1, abs(s) / max(R, d))))) } }
    a += turnTo; if (this.stuck > 0.5) a += this.side * 1.3; this.out.mx = cos(a); this.out.my = sin(a)
  }
  /** Điểm trên đường, tính theo x, cho phe này. */
  private lane(k: number, x: number): Go { const L = this.S.A.lanes[k]; x = max(L[0].x, min(L[L.length - 1].x, x)); for (let i = 1; i < L.length; i++) if (x <= L[i].x) { const a = L[i - 1], b = L[i], f = (x - a.x) / (b.x - a.x || 1); return { x, y: a.y + (b.y - a.y) * f } } return L[L.length - 1] }
  private laneNo() {
    const S = this.S, h = this.h, n = S.A.lanes.length; if (n < 2) return 0; const T = S.heroes.filter((q) => q.t === h.t), i = T.indexOf(h)
    // Một chọi một thì bám cùng đường với đối thủ, không thì hai người chẳng gặp nhau
    if (T.length === 1) { const e = S.heroes.find((q) => q.t !== h.t)!; return !S.auto(e) && !e.dead && abs(e.y) > 8 && e.y > 0 ? 1 : 0 }
    // Trống thúc hoặc đường nào hở chòi thì tụ lại đẩy một đường
    if (S.clock > S.A.rally * 0.62) { const gap = [0, 1].map((l) => S.towers.filter((q) => q.t !== h.t && q.lane === l && !q.dead).reduce((a, q) => a + 1 + q.hp / q.mhp, 0)), own = [0, 1].map((l) => S.towers.filter((q) => q.t === h.t && q.lane === l && !q.dead).length); if (S.clock > S.A.rally * 0.85 || i % 3 !== 2) return gap[0] + own[0] * 0.05 <= gap[1] + own[1] * 0.05 ? 0 : 1 }
    return (i + (h.t ? 1 : 0)) % 2
  }
  private power(u: Hero) { return (u.hp + u.sh) * (1 - u.arm * 0.5) * (u.atk * u.as + 26 * u.lv + (u.cds[2] <= 0 && u.sk[2] ? 60 : 0)) / 1000 }
  think(dt: number) {
    const S = this.S, h = this.h, sk = this.lv; this.t -= dt; this.castT -= dt; this.jobT -= dt; if (hypot(h.x - this.lx, h.y - this.ly) < h.spd * dt * 0.25 && (this.out.mx || this.out.my) && h.hitT > 0.3) this.stuck += dt; else this.stuck = max(0, this.stuck - dt * 0.7); this.lx = h.x; this.ly = h.y; if (this.stuck > 1.6) { this.stuck = 0; this.side *= -1 }
    if (this.t > 0) return this.out; this.t = 0.34 - sk * 0.22 + S.r() * 0.08; const d = h.t ? -1 : 1, out = this.out; out.f = false
    const foes = S.heroes.filter((q) => q.t !== h.t && q.respawn <= 0 && q.seen & (1 << h.t)), pals = S.heroes.filter((q) => q.t === h.t && q.respawn <= 0), R = 10.5, nf = foes.filter((q) => this.dist(q, h) < R), np = pals.filter((q) => this.dist(q, h) < R), hp = h.hp / h.mhp, fp = nf.reduce((a, q) => a + this.power(q), 0), pp = np.reduce((a, q) => a + this.power(q), 0)
    const tw = [...S.towers, ...S.cores].filter((u) => u.t !== h.t && !u.dead).sort((a, b) => this.dist(a, h) - this.dist(b, h))[0], cover = (u: Unit) => S.units.filter((m) => m.kind === 'm' && m.t === h.t && !m.dead && this.dist(m, u) < u.range + 0.5).length, danger = tw && this.dist(tw, h) < tw.range + 1.4 && (cover(tw) < 2 || (tw.tgt === h && hp < 0.75)), home: Go = { x: -d * S.A.home, y: 0 }
    // Máu thấp thì lui về, hồi đủ mới ra
    if (hp < 0.17 + sk * 0.06 || (hp < 0.4 && fp > pp * 1.9)) this.away = true; if (hp > 0.86) this.away = false
    if (hp < 0.36 && nf.length && h.heal <= 0 && S.r() < 0.2 + sk * 0.6) S.quickHeal(h)
    if (this.away) { if (nf.length && this.castT <= 0) this.escape(nf[0]); if (h.rec > 0) { out.mx = out.my = 0; return out } if (!nf.length && h.hurt > 2.5 && this.dist(h, home) > 16 && !danger) { const chase = foes.some((q) => this.dist(q, h) < 15); if (!chase) { S.recall(h); out.mx = out.my = 0; return out } } this.back(home); return out }
    // Giao tranh
    const weak = nf.filter((q) => S.open(q, h.t)).sort((a, b) => a.hp + this.dist(a, h) * 40 - b.hp - this.dist(b, h) * 40)[0], late = S.clock > S.A.rally
    if (weak) {
      const l = this.dist(weak, h), under = tw && this.dist(weak, tw) < tw.range + 0.5 && cover(tw) < 2, kill = weak.hp < (h.atk * 3 + 90 * h.lv) * (0.5 + sk * 0.5) && l < h.range + 5, brave = pp > fp * (0.98 - sk * 0.1) || kill || (late && pp > fp * 0.75)
      if (this.castT <= 0 && (brave || l < h.range + 1)) this.magic(weak, np, nf)
      if (brave && (!under || (kill && hp > 0.5))) { out.f = true; const want = max(0.6, h.range - 0.6); if (l > h.range + weak.r) this.walk(weak); else if (h.range > 3 && l < want - 2.2) this.walk({ x: h.x + (h.x - weak.x), y: h.y + (h.y - weak.y) }); else this.strafe(weak); return out }
      if (fp > pp * 1.5 && l < weak.range + 3) { out.f = l < h.range; this.back(home); return out }
    }
    if (danger) { this.back(home); out.f = true; return out }
    // Đồng đội đang đánh nhau gần đó thì chạy tới
    const call = hp > 0.55 && pals.find((q) => q !== h && q.hurt < 1.5 && this.dist(q, h) < 27 && foes.some((e) => this.dist(e, q) < 8)); if (call && this.jobT > -1) { this.walk(call, 2); out.f = true; return out }
    // Rừng và Thuồng Luồng
    if (this.jobT <= 0) { this.jobT = 5 + S.r() * 4; this.job = 0; const T = S.heroes.filter((q) => q.t === h.t), i = T.indexOf(h), boss = S.camps.find((c) => c.k === 2)?.u; if (boss && pals.length >= min(2, T.length) && S.clock > 140 && pals.length >= S.heroes.filter((q) => q.t !== h.t && q.respawn <= 0).length && sk > 0.3) this.job = 2; else if (S.A.lanes.length > 1 ? T.length > 2 && i === 2 && S.clock < S.A.rally : S.r() < 0.3) this.job = 1; if (hp < 0.6) this.job = 0 }
    if (this.job) { const c = S.camps.filter((c) => c.u && (this.job === 2 ? c.k === 2 : c.k !== 2 && c.x * d < 2)).sort((a, b) => this.dist(a, h) - this.dist(b, h))[0]; if (c?.u) { const u = c.u, l = this.dist(u, h) - u.r; out.f = true; if (l < h.range && this.castT <= 0 && u.tgt) this.farm(u); if (l > h.range) this.walk(u); else out.mx = out.my = 0; return out } this.job = 0 }
    // Đi đường: đứng sau lính tiền đạo của mình
    const k = this.laneNo(), near = (y: number) => abs(y - this.lane(k, h.x).y) < 9, ally = S.units.filter((m) => m.kind === 'm' && m.t === h.t && m.lane === k && !m.dead), foeM = S.units.filter((m) => m.kind === 'm' && m.t !== h.t && m.lane === k && !m.dead), own = S.towers.filter((q) => q.t === h.t && q.lane === k && !q.dead).sort((a, b) => a.step - b.step)[0], front = ally.length ? max(...ally.map((m) => m.x * d)) : (own ? own.x * d + 1 : -S.A.core + 5), foeFront = foeM.length ? min(...foeM.map((m) => m.x * d)) : 99
    let gx = min(front - (h.range > 3 ? 2.6 : 0.4), foeFront - h.range * 0.7); if (ally.length === 0 && own) gx = min(gx, own.x * d + 3); const T = [...S.towers.filter((q) => q.t !== h.t && q.lane === k && !q.dead), S.cores[1 - h.t]].filter((u) => S.open(u, h.t))[0]
    if (T && cover(T) >= 2 && (!nf.length || pp > fp)) gx = T.x * d - h.range * 0.85 - T.r; else if (T && T.x * d - T.range - 1.5 < gx) gx = T.x * d - T.range - 1.5
    const g = this.lane(k, gx * d); if (T && T.kind === 'c' && cover(T) >= 2 && gx > S.A.core - 9) { g.x = T.x - d * (h.range * 0.8 + T.r); g.y = clampY(h.y, 3) } g.y += (S.heroes.filter((q) => q.t === h.t).indexOf(h) - 1) * 1.3; void near
    const enemyM = foeM.filter((m) => this.dist(m, h) < h.range + 1.5).sort((a, b) => a.hp - b.hp); if (enemyM.length) { const m = enemyM[0]; out.f = m.hp < h.atk * (1.15 + (1 - sk) * 2) || ally.length < 2 || S.clock > S.A.rally * 0.6 || m.hp > h.atk * 2.4; if (enemyM.length > 2 && this.castT <= 0 && S.r() < 0.35 + sk * 0.2) this.farm(enemyM[1]) } else if (T && this.dist(T, h) - T.r < h.range + 0.4 && cover(T) >= 1) out.f = true
    this.walk(g, 0.9); return out
  }
  private back(home: Go) { const S = this.S, h = this.h, d = h.t ? -1 : 1, k = h.y < 0 ? 0 : S.A.lanes.length - 1, own = S.towers.filter((q) => q.t === h.t && !q.dead && q.x * d < h.x * d - 1).sort((a, b) => this.dist(a, h) - this.dist(b, h))[0]; if (abs(h.x) < S.A.core - 8 && (abs(h.y) > 15 || S.A.lanes.length < 2)) this.walk(this.lane(k, h.x - d * 6)); else this.walk(own && this.dist(own, h) > 5 && this.dist(home, h) > 24 ? { x: own.x - d * 2.5, y: own.y } : home) }
  private strafe(t: Unit) { const h = this.h; if (this.lv < 0.3) { this.out.mx = this.out.my = 0; return } if (this.S.r() < 0.25) this.wob = (this.S.r() < 0.5 ? -1 : 1) * PI * 0.5; const a = atan2(t.y - h.y, t.x - h.x) + this.wob; this.out.mx = cos(a) * 0.7; this.out.my = sin(a) * 0.7 }
  /** Bắn đón đầu; máy dễ bắn lệch. */
  private at(i: number, t: Unit, v = 16) { const h = this.h, K = HEROES[h.h].sk[i], l = this.dist(t, h), T = K.aim === 'point' ? 0.5 : l / v, sp = t.mv * t.spd * (1 - t.slow) * T * this.lv * 0.85, e = (1 - this.lv) * 0.28 * (this.S.r() - 0.5) * 2, x = t.x + cos(t.a) * sp - h.x, y = t.y + sin(t.a) * sp - h.y, a = atan2(y, x) + e, m = K.range ? min(1, max(0.12, hypot(x, y) / K.range)) : 1; if (this.S.cast(h, i, cos(a) * m, sin(a) * m)) { this.castT = 0.9 - this.lv * 0.55; return true } return false }
  private ready(i: number) { return this.h.sk[i] > 0 && this.h.cds[i] <= 0 }
  private magic(t: Hero, np: Hero[], nf: Hero[]) {
    const h = this.h, S = this.S, l = this.dist(t, h), K = HEROES[h.h].sk, hurt = np.some((q) => q.hp < q.mhp * 0.62), many = nf.length > 1 || t.hp < t.mhp * 0.6; if (S.r() > 0.35 + this.lv * 0.6) return
    const inn = (i: number, k = 0.94) => l < K[i].range * k + t.r
    switch (h.h) {
      case 0: if (this.ready(2) && inn(2) && t.hp < t.mhp * (0.45 + this.lv * 0.2)) this.at(2, t); else if (this.ready(0) && inn(0)) this.at(0, t, 22); else if (this.ready(1) && l > 2) S.cast(h, 1, 0, 0) && (this.castT = 0.4); break
      case 1: if (this.ready(2) && hurt && np.length + 1 > nf.length) S.cast(h, 2, 0, 0); else if (this.ready(1) && hurt) S.cast(h, 1, 0, 0); else if (this.ready(0) && inn(0)) this.at(0, t); break
      case 2: if (this.ready(1) && inn(1)) this.at(1, t); else if (this.ready(2) && l < 7 && many) S.cast(h, 2, 0, 0); else if (this.ready(0) && inn(0)) this.at(0, t, 15); break
      case 3: if (this.ready(2) && (t.hp < t.mhp * 0.5 || many)) this.at(2, t, 30); else if (this.ready(0) && inn(0, 0.8)) this.at(0, t, 20); else if (this.ready(1) && l < 3.5) this.escape(t); break
      case 4: if (this.ready(0) && inn(0, 0.88) && l > 2.4) this.at(0, t, 17); else if (this.ready(2) && np.length > 1 && l < 7) S.cast(h, 2, 0, 0); else if (this.ready(1) && l < 3.2) S.cast(h, 1, 0, 0); break
      case 5: if (this.ready(2) && l < 4) S.cast(h, 2, 0, 0); else if (this.ready(0) && inn(0, 0.9)) this.at(0, t, 17); else if (this.ready(1) && l < 4) S.cast(h, 1, 0, 0); break
      case 6: if (this.ready(2) && inn(2) && many) this.at(2, t); else if (this.ready(1) && inn(1)) this.at(1, t); else if (this.ready(0) && inn(0, 0.85)) this.at(0, t, 60); break
      case 7: if (this.ready(2) && l < 4 && (many || h.hp < h.mhp * 0.6)) S.cast(h, 2, 0, 0); else if (this.ready(1) && inn(1) && l > 2.2) this.at(1, t); else if (this.ready(0) && l < 3) this.at(0, t, 99); break
      case 8: if (this.ready(2) && l < 9 && many) this.at(2, t, 11); else if (this.ready(0) && inn(0, 0.8)) this.at(0, t); else if (this.ready(1) && l < 3) this.escape(t); break
      case 9: if (this.ready(2) && l < 4.2) S.cast(h, 2, 0, 0); else if (this.ready(0) && inn(0, 0.85)) this.at(0, t, 14); else if (this.ready(1) && l < 5) S.cast(h, 1, 0, 0); break
      case 10: if (this.ready(2) && l < 3) S.cast(h, 2, 0, 0); else if (this.ready(0) && inn(0, 0.9)) this.at(0, t, 60); else if (this.ready(1) && inn(1) && l > 2.6 && (many || h.hp > h.mhp * 0.5)) this.at(1, t); break
      case 11: if (this.ready(2) && l < 13 && (many || t.stun > 0 || t.slow > 0)) this.at(2, t, 22); else if (this.ready(1) && l < 4.4) S.cast(h, 1, 0, 0); else if (this.ready(0) && inn(0)) this.at(0, t); break
    }
  }
  /** Dùng chiêu nhỏ dọn lính, thú. */
  private farm(u: Unit) { const h = this.h, use = [[0], [0], [0, 1], [0], [1], [0], [1, 0], [0], [0], [0], [0, 1], [0, 1]][h.h]; for (const i of use) if (this.ready(i) && this.dist(u, h) < HEROES[h.h].sk[i].range * 0.9 + 0.5) { if (HEROES[h.h].sk[i].aim === 'self') this.S.cast(h, i, 0, 0); else this.at(i, u); return } }
  private escape(t: Hero) { const h = this.h, d = h.t ? -1 : 1, S = this.S; if (S.r() > 0.2 + this.lv * 0.7) return; this.castT = 0.6; if ((h.h === 3 || h.h === 8 || h.h === 10) && this.ready(1)) S.cast(h, 1, -d, 0); else if (h.h === 0 && this.ready(1)) S.cast(h, 1, 0, 0); else if ((h.h === 1 || h.h === 5 || h.h === 4 || h.h === 9 || h.h === 11) && this.ready(1)) S.cast(h, 1, 0, 0); else if (h.h === 6 && this.ready(0) && this.dist(t, h) < 6) this.at(0, t, 60); else if (h.h === 2 && this.ready(1) && this.dist(t, h) < 7) this.at(1, t) }
}
const clampY = (y: number, r: number) => max(-r, min(r, y))
