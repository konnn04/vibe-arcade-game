// Máy chơi phụ: xây hợp lý theo đợt sắp tới, cứu người, né vùng đỏ, chia nhau đạp bệ và đánh giặc gần làng nhất.
import * as C from './data'
import type { TowerSim } from './sim'
import { along } from './stages'
import type { Hero } from './types'

const { hypot, min, max, abs } = Math
export interface Brain { t: number; x: number; z: number; want: 'idle' | 'revive' | 'build' | 'up' | 'fix' | 'fight' | 'plate' | 'rice' | 'trap' | 'gate'; slot: number; what: number; still: boolean }

/** Loại tháp đáng xây nhất lúc này. */
export function pickTower(s: TowerSim, h: Hero) {
  const mine = s.towers.filter((w) => w.team === h.team), count = (t: number) => mine.filter((w) => w.t === t).length
  const tags = new Set<C.Tag>(s.state.next.flatMap(([k]) => C.FOES[k].tags))
  if (s.state.nextBoss >= 0) { const B = C.BOSSES[s.state.nextBoss]; if (B.fly) tags.add('fly'); if (B.armor > 0.3) tags.add('armor') }
  const base = [1.25, 0.95, 0.75, 1.1, 0.55, 0.85, 0.6, 0.75, 0.7, 0.45, 0.55, 0.3]
  let best = -1, bv = 0
  for (const t of s.unlocked) {
    let v = base[t]
    if (tags.has('fly') && [0, 3, 7, 9].includes(t)) v *= 1.6
    if (tags.has('stealth') && t === C.T_LANTERN) v *= count(t) ? 1 : 4
    if (tags.has('armor') && [3, 4, 0].includes(t)) v *= 1.35
    if (tags.has('swarm') && [1, 3, 5].includes(t)) v *= 1.4
    if (tags.has('tunnel') && t === C.T_ROOT) v *= 2
    if (t === C.T_DRUM && (mine.length < 3 || count(t) >= 1 + mine.length / 8)) v *= 0.05
    if (t === C.T_BARN && (s.state.wave > 4 || count(t) >= 2 || mine.length < 2)) v = 0
    if (t === C.T_MEN && count(t) >= 3) v *= 0.3
    // Sét mạnh nhờ nước, lửa mạnh nhờ dầu
    if (t === 2 && count(3) > count(2)) v *= 1.7
    if (t === 4 && count(5) > count(4)) v *= 1.6
    v = (v / (1 + count(t) * 0.75)) * (0.85 + s.r() * 0.3)
    if (v > bv) { bv = v; best = t }
  }
  return best
}

function plan(s: TowerSim, h: Hero, b: Brain) {
  const S = s.state, team = s.heroes.filter((o) => o.team === h.team), bots = team.filter((o) => o.bot || !o.online), rank = bots.indexOf(h)
  b.still = false
  const go = (want: Brain['want'], x: number, z: number) => { b.want = want; b.x = x; b.z = z }
  // Cứu người gục gần đó
  const down = team.find((o) => o !== h && o.st !== 'up' && hypot(o.x - h.x, o.z - h.z) < (h.cls === 5 ? 30 : 13))
  if (down && h.hp > h.mhp * 0.25) return go('revive', down.x, down.z)
  if (S.plates.length) {
    const free = S.plates.filter((p) => !team.some((o) => !o.bot && o.online && hypot(o.x - p.x, o.z - p.z) < 1.5) && p.k < 0.98)
    if (rank >= 0 && rank < free.length) return go('plate', free[rank].x, free[rank].z)
    if (rank === 0 && free.length) return go('plate', free[0].x, free[0].z)
  }
  if (h.rice) { const g = s.shrine(); return go('rice', g.x, g.z) }
  if (S.pots.length && rank >= 0 && rank < S.pots.length + 1) { const p = S.pots[rank % S.pots.length]; return go('rice', p[0], p[1]) }
  if (s.A.gate && !S.gate && rank === 0 && S.wave >= 1) return go('gate', s.A.gate.x, s.A.gate.z)
  // Xây, nâng, sửa
  const money = s.money(h), mine = s.towers.filter((w) => w.team === h.team)
  const hurt = mine.filter((w) => w.hp < w.mhp * 0.6).sort((x, y) => hypot(x.x - h.x, x.z - h.z) - hypot(y.x - h.x, y.z - h.z))[0]
  if (hurt && (h.cls === 2 || money > hurt.spent * 0.3) && hypot(hurt.x - h.x, hurt.z - h.z) < 20) { b.slot = hurt.slot; return go('fix', hurt.x, hurt.z) }
  const claimed = new Set([...s.brains].filter(([i]) => i !== h.i && s.heroes[i].team === h.team && (s.heroes[i].bot || !s.heroes[i].online)).map(([, o]) => (o.want === 'build' || o.want === 'up' ? o.slot : -1)))
  const open = s.A.slots.map((q, i) => ({ q, i })).filter(({ q, i }) => !claimed.has(i) && !mine.some((w) => w.slot === i) && (s.mode !== 'versus' || (q.z < 0) === (h.team === 0)))
  // Người chơi thật vẫn còn đó thì máy chừa lại nửa số chỗ cho họ
  const humans = team.length - bots.length
  const cap = min(3 + S.wave * 1.4 + team.length * 0.4, (s.A.slots.length / (s.mode === 'versus' ? 2 : 1)) * (humans ? 0.8 : 0.92))
  const ups = mine.filter((w) => w.lv < 5 && !claimed.has(w.slot) && s.upPrice(h, w) <= money).sort((x, y) => (x.own === h.i ? 0 : 1) - (y.own === h.i ? 0 : 1) || x.lv - y.lv || x.slot - y.slot)
  if (open.length && mine.length < cap) {
    const t = pickTower(s, h)
    if (t >= 0 && s.cost(h, t) <= money) {
      // Chỗ tốt (đứng đầu danh sách) trước, nhưng đừng chạy quá xa
      const q = open.slice(0, 5).sort((x, y) => hypot(x.q.x - h.x, x.q.z - h.z) + x.i * 0.8 - (hypot(y.q.x - h.x, y.q.z - h.z) + y.i * 0.8))[0]
      b.slot = q.i; b.what = t
      return go('build', q.q.x, q.q.z)
    }
  }
  if (ups.length) { const w = ups[0]; b.slot = w.slot; return go('up', w.x, w.z) }
  // Đánh: con gần làng nhất, ưu tiên đường của mình
  let best = null, bv = -1e9
  const D = C.HEROES[h.cls]
  for (const f of s.foes) {
    if (f.dead || f.team !== h.team || f.under || (f.fly > 0.5 && !D.air)) continue
    const L = s.A.lanes[f.lane].len, v = (f.s / L) * 40 - hypot(f.x - h.x, f.z - h.z) * 0.5 + (f.lane === h.i % s.A.lanes.length ? 7 : 0) + (f.boss >= 0 ? 6 : 0)
    if (v > bv) { bv = v; best = f }
  }
  if (best) {
    // Rải bẫy chặn trước mặt khi dư tiền
    if (best.s < s.A.lanes[best.lane].len * 0.6 && s.trapsOpen.length && s.r() < (h.cls === 4 ? 0.25 : 0.04) && money > 120) {
      const q = along(s.A.lanes[best.lane], best.s + 6 + s.r() * 4)
      b.what = s.trapsOpen[Math.floor(s.r() * s.trapsOpen.length)]
      return go('trap', q.x, q.z)
    }
    const keep = D.range > 3 ? D.range * 0.75 : 1.3, q = along(s.A.lanes[best.lane], best.s + keep)
    return go('fight', q.x, q.z)
  }
  const l = s.A.lanes[h.i % s.A.lanes.length], q = along(l, l.len * 0.55, ((h.i % 3) - 1) * 1.2)
  go('idle', q.x, q.z)
}

export function think(s: TowerSim, h: Hero, b: Brain, dt: number) {
  const S = s.state
  const out = { mx: 0, mz: 0, a: true }
  if (S.phase === 'pick' || h.st !== 'up') return out
  b.t -= dt
  if (b.t <= 0) {
    b.t = 0.35 + s.r() * 0.15
    plan(s, h, b)
    // Chiêu: đủ đông mới tung, chiêu cuối để dành cho đám lớn hoặc chúa trùm
    const close = s.near(h.x, h.z, h.cls === 1 || h.cls === 3 ? 9 : 5, h.team), boss = close.some((f) => f.boss >= 0)
    const need = [2, 2, 8]
    for (let i = 0; i < 3; i++) {
      if (h.cd[i] > 0) continue
      const heal = h.cls === 5 && (i === 0 ? s.heroes.some((o) => o.team === h.team && o.st === 'up' && o.hp < o.mhp * 0.6 && hypot(o.x - h.x, o.z - h.z) < 6) : i === 2 && s.heroes.filter((o) => o.team === h.team && (o.st !== 'up' || o.hp < o.mhp * 0.35)).length >= max(1, min(2, s.teamSize(h.team))))
      const smith = h.cls === 2 && i > 0 && s.towers.filter((w) => w.team === h.team).length >= 3 && s.foes.length >= (i === 2 ? 12 : 6)
      const sweep = h.cls === 1 && i === 2 && s.foes.length >= 18
      if (heal || smith || sweep || (!(h.cls === 2 && i > 0) && !(h.cls === 5 && i !== 1) && (close.length >= need[i] || (boss && close.length)))) { s.command(h, 'skill', i); break }
    }
  }
  // Máy chủ mua quân gửi sang khi đã đủ thủ
  if (s.mode === 'versus' && S.wave >= 2 && s.money(h) > 420 && s.r() < dt * 0.3) s.command(h, 'send', Math.floor(s.r() * min(8, 2 + S.wave / 2)))
  const d = hypot(b.x - h.x, b.z - h.z)
  if (b.want === 'build' && d < 1.6) { if (s.slotNear(h) === b.slot) s.command(h, 'build', b.what); b.want = 'idle'; b.t = 0.1 }
  else if (b.want === 'up' && d < 1.8) { if (s.slotNear(h) === b.slot) { const w = s.towerNear(h); if (w) s.command(h, 'up', w.lv === 3 ? 1 + ((w.slot + h.i) % 2) : 0) } b.want = 'idle'; b.t = 0.1 }
  else if (b.want === 'fix' && d < 1.8) { s.command(h, 'fix', 0); b.want = 'idle' }
  else if (b.want === 'trap' && d < 0.9) { s.command(h, 'trap', b.what); b.want = 'idle'; b.t = 0.1 }
  else if (b.want === 'gate' && d < 2) { s.command(h, 'gate', 0); b.want = 'idle' }
  if (d > (b.want === 'revive' || b.want === 'plate' ? 0.8 : 0.7)) { out.mx = (b.x - h.x) / d; out.mz = (b.z - h.z) / d }
  // Né vùng đỏ
  for (const q of S.zones) {
    if (q.k === 'rain' || q.k === 'smoke' || (q.k === 'fire' && q.own >= 0)) continue
    let cx = q.x, cz = q.z
    if (q.k === 'wave') { if (abs(h.x - q.x) < q.r + 0.8) { out.mx = h.x < q.x ? -1 : 1; out.mz = 0 } continue }
    if (q.k === 'charge' || q.k === 'breath') { const t = max(0, min(q.len, (h.x - q.x) * q.dx + (h.z - q.z) * q.dz)); cx += q.dx * t; cz += q.dz * t }
    const dd = hypot(h.x - cx, h.z - cz)
    if (dd < q.r + 0.7) { if (q.k === 'charge' || q.k === 'breath') { const side = (h.x - cx) * -q.dz + (h.z - cz) * q.dx >= 0 ? 1 : -1; out.mx = -q.dz * side; out.mz = q.dx * side } else { out.mx = (h.x - cx) / (dd || 1) + (dd < 0.1 ? 1 : 0); out.mz = (h.z - cz) / (dd || 1) } }
  }
  return out
}
