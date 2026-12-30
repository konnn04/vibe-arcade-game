/** Máy đánh. Chỉ "nhìn thấy" đòn của đối thủ sau một khoảng phản xạ như người, rồi mới chọn cách đỡ, né, trừng phạt. */
import { COMBOS, FIGHTERS, moveOf, type MoveId } from './moves'
import type { FightSim, In, X } from './sim'

/** Thời gian phản xạ, giây: Dễ khoảng nửa giây, Khó cỡ một người chơi giỏi. */
export const react = (lv: number) => 0.46 - lv * 0.27

export function think(sim: FightSim, i: number, dt: number) {
  const s = sim.state, f = s.f[i], o = s.f[1 - i], x: X = sim.xs[i], p: In = x.plan, lv = x.lv, r = sim.r
  // Mắt: ghi lại lúc đối thủ đổi đòn, chưa đủ thời gian phản xạ thì coi như chưa thấy
  const key = o.st + o.mv
  if (key !== x.eye) { x.eye = key; x.eyeT = 0; x.noticed = false } else x.eyeT += dt
  const fresh = !x.noticed && x.eyeT >= x.lag
  if ((x.think -= dt) > 0 && !(fresh && o.st === 'move')) return
  if (fresh) x.noticed = true
  x.think = 0.27 - lv * 0.12 + r() * 0.12
  x.lag = react(lv) * (0.8 + r() * 0.5)
  const d = Math.abs(o.x - f.x), to = o.x > f.x ? 1 : -1, F = FIGHTERS[f.c], M = F.moves, seen = x.noticed
  const zoner = M.a.kind === 'bolt' || M.a.kind === 'fan'
  p.g = false; p.my = 0; p.mx = 0; p.sh = false
  const tap = (k: 'l' | 'h' | 's' | 't', mx = 0, my = 0, g = false) => { p[k]++; p.mx = mx * to; p.my = my; p.g = g }
  const special = (id: 'a' | 'b' | 'c' | 'sup', ex = false) => tap('s', id === 'b' ? 1 : id === 'c' ? -1 : 0, id === 'sup' ? 1 : 0, ex)

  // Bị đánh dính chuỗi dài: bỏ nộ thoát ra
  if (f.st === 'stun') { if (x.taken >= 3 && f.en >= 50 && r() < lv * 0.3) tap('s'); return }
  if (f.st === 'down') { if (r() < 0.3 + lv * 0.3) p.mx = r() < 0.6 ? -to : to; return }

  // Đang trúng đòn: nối tiếp theo bài đã thuộc, máy dễ thì hay quên tay
  if (f.st === 'move') {
    if (x.hits > 0) {
      x.think = 0.09
      if (r() > 0.3 + lv * 0.65) return
      const route = COMBOS[f.c][x.route], at = route.indexOf(f.mv as MoveId), next = at >= 0 ? route[at + 1] : undefined
      if (next === 'sup') { if (f.en >= 100) special('sup'); else tap('l'); return }
      if (next === 'a' || next === 'b' || next === 'c') { if (f.en >= 25) return special(next, f.en >= 75 && r() < lv * 0.3); return tap('l') }
      if (next === 'low') return tap('h', 0, 1)
      if (next === 'heavy') return tap('h')
      if (next) return tap('l')
      if (f.en >= 100 && r() < lv) return special('sup')
      if (f.en >= 25 && r() < 0.45) return special(r() < 0.5 ? 'a' : 'b')
      return tap('l')
    }
    if (moveOf(f.c, f.mv as MoveId).hold) p.sh = r() < 0.6 && d > 3
    return
  }
  x.route = Math.floor(r() * 4)

  // Đồng đội: đau quá thì đổi, có dịp thì gọi hỗ trợ
  if (s.team && f.st === 'free') {
    const t = s.team[i], me = f.hp / f.max, fit = t.some((q, k) => k !== s.act[i] && q.hp / q.max > me + 0.25)
    if (s.cd[i] <= 0 && fit && me < 0.6 && d > 2 && r() < 0.15 + lv * 0.3) return tap('t')
    if (s.as[i] <= 0 && d > 1.5 && d < 6 && (o.st === 'move' || o.st === 'free') && r() < 0.03 + lv * 0.12) return tap('t', 0, 1)
  }

  const shot = s.bolts.find((b) => sim.bx.get(b.id)!.own !== i && !b.t && Math.abs(b.x - f.x) < 4.2 && (b.x - f.x) * to > -0.5 && sim.bx.get(b.id)!.age > x.lag * 0.7)
  if (shot && r() < 0.35 + lv * 0.55) {
    if (f.c === 3 && d > 1.5 && Math.abs(shot.x - f.x) < 2 && r() < lv) return tap('h')
    if (r() < 0.3) { p.my = -1; p.mx = to; return }
    p.g = true; return
  }
  const om = o.mv ? moveOf(o.c, o.mv) : null
  if (om && o.st === 'move' && seen) {
    const k = o.k * om.dur, coming = k < om.off && d < om.range + 1.6 + (om.vx ?? 0) * 0.12
    if (coming && om.kind !== 'counter') {
      const q = r()
      if (om.lv === 'grab') { if (q < lv * 0.8) { if (q < lv * 0.4) p.my = -1; else tap('l') } return }
      if (M.c.kind === 'counter' && f.en >= 25 && q < lv * 0.3) return special('c')
      if (q < 0.18 + lv * 0.66) { p.g = true; p.my = om.lv === 'low' ? 1 : 0; x.think = Math.max(0.1, om.off - k); return }
      return
    }
    // Đối thủ đánh hụt đang thu chân: trừng phạt
    if (!coming && k >= om.off && d < 2.4 && r() < 0.25 + lv * 0.65) { if (f.en >= 100 && r() < lv) return special('sup'); return d < 1.6 ? tap('l') : f.en >= 25 ? special('a') : tap('h') }
    if (om.kind === 'counter' && d < 2) return tap('l', 0, 0, true)
  }
  if (o.st === 'down' || o.dz > 0) {
    if (M.c.kind === 'trap' && f.en >= 50 && d > 1.5 && r() < 0.4) return special('c')
    p.mx = d < 2.2 ? -to : d > 4 ? to : 0; return
  }
  // Đối thủ ở trên không: đón bằng đòn hất
  if (o.y > 1.2 && d < 3) { if (r() < lv * 0.7) return M.b.kind === 'rise' && f.en >= 25 ? special('b') : tap('h'); p.mx = -to; return }
  // Đối thủ thủ thế: vật, quét, bổ, hoặc chiêu phá đỡ
  if (o.gd && d < 2.2 && r() < 0.35 + lv * 0.45) {
    const q = r()
    if ((f.c === 1 || f.c === 5 || f.c === 9) && f.en >= 25 && q < 0.35) return special('c')
    if (d < 1.3 && q < 0.6) return tap('l', 0, 0, true)
    if (d < 1.8) return tap('h', o.cr ? 1 : 0, o.cr ? 0 : 1)
  }
  if (f.en >= 100 && d < 3 && r() < 0.12 + lv * 0.3) return special('sup')
  if (f.st === 'air') { if (d < 2.2 && r() < 0.8) return tap('h'); if (F.trait === 'double' && r() < lv * 0.3) p.my = -1; p.mx = to; return }
  if (d > 4.5) {
    if (f.en >= 25 && r() < 0.22 + lv * 0.25) { if (zoner) { p.sh = M.a.hold === true && r() < 0.5; const keep = p.sh; special('a'); p.sh = keep; return } if (M.c.kind === 'carrot' || M.c.kind === 'pillar' || M.c.kind === 'trap') return special('c') }
    if (r() < lv * 0.3) return sim.dashPlan(i, to)
    p.mx = to; if (r() < 0.12) p.my = -1; return
  }
  if (d > 1.75) {
    const q = r()
    if (f.en >= 25 && q < 0.12 + lv * 0.18) {
      const c = M.c.kind
      if (c === 'pillar' || (c === 'carrot' && d > 2.5)) return special(r() < 0.5 ? 'c' : 'a')
      if (c === 'trap' && d > 3) return special('c')
      if (M.c.name && f.c === 3 && d < 3) return special('c')
      if (M.c.under && d < 3.5 && r() < 0.5) return special('c')
      if (f.c === 1 && d < 2.6 && r() < 0.5) return special('c')
      return special(M.b.kind === 'rise' || r() < 0.55 ? 'a' : 'b')
    }
    if (q < 0.42) { p.my = -1; p.mx = to; return }
    if (d < 2.2 && q < 0.6) return tap('h')
    p.mx = r() < (zoner ? 0.6 : 0.82) ? to : -to
    return
  }
  const q = r()
  if (q < 0.42) tap('l'); else if (q < 0.55) tap('h', 0, 1); else if (q < 0.65) tap('h', 1); else if (q < 0.73) tap('h'); else if (q < 0.73 + lv * 0.1) tap('l', 0, 0, true); else if (q < 0.9) { p.g = true; p.my = r() < 0.5 ? 1 : 0 } else p.mx = -to
}
