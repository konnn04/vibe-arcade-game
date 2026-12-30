import { at, H, roomAt, T, W } from './gen'
import { dps, FUSE_COST, fuseOf, GUNS, isMelee } from './guns'
import type { DungeonSim, HP, Item } from './sim'
/** Máy chơi: né đạn bằng cách thử mười ba hướng, giữ tầm theo vũ khí, cứu bạn, nhặt đồ hợp tay, dẫn đường khi không có người. */
const { hypot, min, max, sin, cos, atan2, PI, abs, floor } = Math, TAU = PI * 2
/** Đường đi trên cả tầng, dùng chung cho những con cùng đích. */
const path = { f: new Int16Array(W * H), key: '', q: [] as number[] }
function route(s: DungeonSim, gx: number, gy: number, brave = false): Int16Array {
  const key = `${brave}|${s.brk.length}|${s.spec.seed}|${floor(gx)}|${floor(gy)}|${s.rooms.join('')}|${s.active}`; if (key === path.key) return path.f
  path.key = key; const f = path.f.fill(-1), Q = path.q; Q.length = 0; const g = at(gx, gy); f[g] = 0; Q.push(g)
  for (let n = 0; n < Q.length; n++) { const i = Q[n]; for (const j of [i + 1, i - 1, i + W, i - W]) { if (j < 0 || j >= W * H || f[j] >= 0) continue; const x = j % W, y = (j / W) | 0; if (s.stop(x, y, 0) && !(brave && s.brkAt[j] >= 0)) continue; f[j] = f[i] + 1; Q.push(j) } }
  return f
}
function follow(s: DungeonSim, h: HP, gx: number, gy: number): number | null {
  const L = hypot(gx - h.x, gy - h.y), A = atan2(gy - h.y, gx - h.x); let clear = L < 7
  for (let q = 0.4; clear && q < L; q += 0.4) if (s.hit(h.x + cos(A) * q, h.y + sin(A) * q, 0.38)) clear = false
  if (clear) return A
  const i = at(h.x, h.y); let f = route(s, gx, gy); if (f[i] < 0) f = route(s, gx, gy, true)
  let b = f[i] < 0 ? 9999 : f[i], to = -1
  for (const j of [1, -1, W, -W]) if (f[i + j] >= 0 && f[i + j] < b) { b = f[i + j]; to = i + j }
  if (to < 0) return null
  // Đi chéo khi được để không bị kẹt góc
  for (const j of [1, -1, W, -W]) if (f[to + j] >= 0 && f[to + j] < b && f[i + j] >= 0) { to += j; break }
  return atan2(((to / W) | 0) + 0.5 - h.y, (to % W) + 0.5 - h.x)
}
/** Điểm nguy hiểm nếu đứng ở (x, y) sau q giây. */
function danger(s: DungeonSim, me: number, x: number, y: number, vx: number, vy: number) {
  let v = 0
  for (const b of s.fb) {
    // Cứ năm viên thì lơ là một, cho giống người
    if ((b.v.id * 7 + b.i * 3 + me * 5) % 5 === 0) continue
    const rx = b.x - x, ry = b.y - y; if (rx * rx + ry * ry > 30) continue
    const ux = b.vx - vx, uy = b.vy - vy, uu = ux * ux + uy * uy || 1, q = max(0, min(0.55, -(rx * ux + ry * uy) / uu)), d = hypot(rx + ux * q, ry + uy * q); if (d < 0.85) v += (0.85 - d) * (9 - q * 9)
  }
  const X = x + vx * 0.3, Y = y + vy * 0.3
  for (const z of s.zones) {
    if (z.k === 0) { const l = hypot(z.x - X, z.y - Y); if (l < z.r + 0.5) v += (z.r + 0.5 - l) * 5 * (0.5 + z.t / z.T) }
    else if (z.k === 4) { if (hypot(z.x - X, z.y - Y) < z.r + 0.4) v += 5 }
    else if (z.k === 1 || z.k === 10) { const dx = X - z.x, dy = Y - z.y, c = cos(z.a), q = sin(z.a), l = dx * c + dy * q, e = -dx * q + dy * c; if (l > -0.5 && l < z.r + 0.5) { const side = z.k === 10 ? e * Math.sign(z.cv || 1) : abs(e), w = z.w + (z.k === 10 ? 1.7 : 0.55); if (z.k === 10 ? side > -0.6 && side < w : side < w) v += 7 } }
    else if (z.k === 2) { const dx = X - z.x, dy = Y - z.y, l = hypot(dx, dy); if (l < z.r + 0.4 && abs(((atan2(dy, dx) - z.a + PI * 3) % TAU) - PI) < z.w / 2 + 0.25) v += 7 }
  }
  for (const f of s.foes) if (f.D.d && !f.mad) { const l = hypot(f.x - X, f.y - Y) - f.D.r; if (l < 1) v += (1 - l) * 6 }
  const t = s.F.t[at(X, Y)]; if (t === T.spike) v += 2
  return v
}
/** Tầm đứng hợp với từng món. */
const want = (g: number) => { const G = GUNS[g]; return isMelee(G) ? 1.6 : G.k === 'pulse' ? 2.6 : G.k === 'flame' || G.k === 'wind' || G.id === 'bap' ? 3.6 : G.k === 'lob' ? 6.5 : 6 }

export function drive(s: DungeonSim, h: HP, dt: number) {
  if (h.st === 1) { const p = s.up().sort((a, b) => hypot(a.x - h.x, a.y - h.y) - hypot(b.x - h.x, b.y - h.y))[0]; h.mx = p ? Math.sign(p.x - h.x) * 0.8 : 0; h.my = p ? Math.sign(p.y - h.y) * 0.8 : 0; return }
  if (h.st || s.ph !== 'play') { h.mx = h.my = 0; h.fire = false; return }
  h.ax = h.ay = 0; const fight = s.active >= 0 && s.foes.length > 0
  if ((h.think -= dt) > 0) { h.fire = h.fire && (fight || s.active < 0); return }
  h.think = 0.09 + s.r() * 0.08
  const G = GUNS[h.guns[h.cur].g]; let a: number | null = null, go = 1
  // Cứu bạn: chỉ một con gần nhất chạy lại, và không lao vào giữa mưa đạn
  const hurt = s.hs.filter((o) => o !== h && o.st === 1).sort((p, q) => p.bleed - q.bleed)[0], saver = hurt && s.up().filter((o) => o.bot || o.auto).sort((p, q) => hypot(p.x - hurt.x, p.y - hurt.y) - hypot(q.x - hurt.x, q.y - hurt.y))[0] === h
  const foe = fight ? (s.foes.find((f) => f.id === h.tgt && f.hp > 0) ?? s.foes.filter((f) => f.hp > 0).sort((p, q) => hypot(p.x - h.x, p.y - h.y) - hypot(q.x - h.x, q.y - h.y))[0]) : undefined
  h.fire = false
  // Lạc quá xa lúc đã yên thì nhảy về cạnh đội, khỏi bắt cả nhóm đứng chờ
  const head = s.up().find((o) => !o.bot && !o.auto) ?? s.up()[0]; if (!fight && head && head !== h && hypot(head.x - h.x, head.y - h.y) > 21) { const p = s.clear(head.x, head.y, 1.2); h.x = p.x; h.y = p.y; s.say('warp', h) }
  if (saver && hurt) { const d = hypot(hurt.x - h.x, hurt.y - h.y); if (d > 1.2) a = follow(s, h, hurt.x, hurt.y); else go = 0; h.fire = !!foe && h.aimOk }
  else if (foe) {
    const d = hypot(foe.x - h.x, foe.y - h.y) - foe.D.r, broke = h.guns.every((g) => GUNS[g.g].e > h.en), keep = broke ? 0.9 : want(h.guns[h.cur].g), see = s.sees(h.x, h.y, foe.x, foe.y), side = (h.i + floor(s.t / 3.3)) & 1 ? 1 : -1, t = atan2(foe.y - h.y, foe.x - h.x)
    const safe = s.zones.filter((z) => z.k === 11).sort((p, q) => hypot(p.x - h.x, p.y - h.y) - hypot(q.x - h.x, q.y - h.y))[0]
    if (safe) { if (hypot(safe.x - h.x, safe.y - h.y) > safe.r * 0.55) a = follow(s, h, safe.x, safe.y); else go = 0 }
    else if (!see) a = follow(s, h, foe.x, foe.y)
    else if (foe.D.guard && !foe.st && d < 4) a = t + side * 1.2
    else a = d > keep + 0.8 ? t + side * 0.5 : d < keep - 0.8 ? t + PI + side * 0.6 : t + side * 1.5
    h.fire = see && h.aimOk && (isMelee(G) ? d < (G.reach ?? 2) + 0.6 : true)
    // Cạn năng lượng hay quái ở sai tầm thì đổi tay
    if (h.guns.length > 1) { const o = GUNS[h.guns[1 - h.cur].g], dry = h.en < G.e * 3, odry = h.en < o.e * 3; if ((dry && !odry) || (!odry && h.wait < s.t && dps(h.guns[1 - h.cur].g, 0) > dps(h.guns[h.cur].g, 0) * 1.15)) { h.qW = true; h.wait = s.t + 3 } }
    if (h.ch > 0 && s.r() < 0.12) h.qSk = skillOk(s, h, d)
  } else {
    const t = chore(s, h); if (t) { const d = hypot(t.x - h.x, t.y - h.y); if (d > t.d) { a = follow(s, h, t.x, t.y); go = d > 2 ? 1 : 0.7 } else { go = 0; if (t.it) s.takeItem(h, t.it); else if (t.use) h.qU = true } if (a === null && d > t.d && s.r() < 0.05) h.fire = true } else go = 0
    const b = s.brk.findIndex((v, i) => v > 0 && s.F.brk[i].k !== 1 && hypot(s.F.brk[i].x - h.x, s.F.brk[i].y - h.y) < 1.5); if (b >= 0) h.fire = true
  }
  // Kẹt một chỗ thì rẽ ngang
  if (go && a !== null) { if (hypot(h.x - h.lx, h.y - h.ly) < 0.05) h.idle += h.think; else h.idle = 0; if (G.k !== 'beam') { h.lx = h.x; h.ly = h.y } if (h.idle > 0.7) { a += (s.r() - 0.5) * 4; h.fire = true; if (h.idle > 1.6) h.idle = 0 } }
  const v = 6, base = a
  if (fight || s.fb.length) {
    let best = 1e9, pickA: number | null = null; const now = danger(s, h.i, h.x, h.y, 0, 0)
    for (let i = -1; i < 14; i++) {
      const c = i < 0 ? null : i === 0 ? base : (i / 13) * TAU; if (i === 0 && base === null) continue
      const vx = c === null ? 0 : cos(c) * v, vy = c === null ? 0 : sin(c) * v; let q = c === null ? now + (base === null ? 0 : 0.6) : danger(s, h.i, h.x, h.y, vx, vy) + (base === null ? 0.4 : (1 - cos(c - base)) * 0.7)
      if (c !== null && s.hit(h.x + vx * 0.12, h.y + vy * 0.12, 0.36)) q += 6
      if (q < best) { best = q; pickA = c }
    }
    a = pickA; go = 1
    if (best > 5.5 && h.rcd <= 0 && s.r() < 0.6) { h.qR = true }
    if (now > 4 && h.ch > 0 && ((h.k === 1 && h.v) || (h.k === 4 && !h.v) || (h.k === 6 && !h.v) || (h.k === 9 && h.v) || (h.k === 11 && h.v))) h.qSk = true
  }
  if (a === null || !go) { h.mx = h.my = 0 } else { h.mx = cos(a) * go; h.my = sin(a) * go }
}
function skillOk(s: DungeonSim, h: HP, d: number) {
  const n = s.foes.filter((f) => hypot(f.x - h.x, f.y - h.y) < 5).length, boss = !!s.boss, team = s.hs.some((o) => !o.st && o.hp < o.mh * 0.7)
  switch (h.k * 2 + h.v) { case 0: return h.ar < 2 || boss; case 1: case 10: case 17: case 18: return d < 5; case 20: return d < 3.5; case 23: return n > 1 || (boss && d < 6); case 2: return team; case 3: return s.fb.length > 14; case 5: case 11: return n > 1 || (boss && d < 4); case 8: return n > 2; case 12: return d < 7; case 13: return h.en < h.me * 0.6 || n > 2; default: return n > 1 || boss }
}
interface Job { x: number; y: number; d: number; use?: boolean; it?: Item }
/** Việc lúc rảnh: nhặt đồ hợp tay, mua sắm, lên lò, mở rương, rồi đi tiếp. */
function chore(s: DungeonSim, h: HP): Job | null {
  const mine = h.guns.map((g) => dps(g.g, g.lv)), worst = h.guns.length < 2 ? 0 : min(...mine), hum = s.hs.filter((o) => !o.bot && !o.auto && o.st < 2), lead = hum[0], close = (x: number, y: number) => !lead || hypot(x - lead.x, y - lead.y) < 15, reach = (x: number, y: number) => { const r = roomAt(s.F, x, y); return r >= 0 && s.rooms[r] === 3 }
  for (const o of s.hs) if (o !== h && o.st === 1) return { x: o.x, y: o.y, d: 1.2 }
  let b: Job | null = null, v = 0
  for (const q of s.items) {
    if (q.by.has(h.i) || (q.grp && h.got.has('g' + q.grp)) || !close(q.x, q.y) || hypot(q.x - h.x, q.y - h.y) > 13 || !reach(q.x, q.y)) continue
    const c = q.cost ? s.price(h, q.cost) : 0; if (h.coins < c) continue
    // Nhường người thật chọn trước
    if (hum.length && !q.cost && q.age < 7) continue
    let k = 0
    if (q.k === 0) { const G = GUNS[q.g], p = dps(q.g, q.lv) * (G.e > 5 ? 0.8 : 1), own = h.guns.some((g) => g.g === q.g); if (!own && p > worst * 1.18) k = p / (worst + 1) - (c ? c / 90 : 0) } else if (q.k === 1) k = h.hp <= h.mh - 3 ? 3 : 0; else k = h.en < h.me * 0.35 ? 2 : 0
    if (k > v) { v = k; b = { x: q.x, y: q.y + 0.4, d: 1.1, it: q } }
  }
  if (b) {
    // Đổi món dở nhất, giữ món hay
    if (h.guns.length > 1 && h.cur !== (mine[0] <= mine[1] ? 0 : 1) && hypot(b.x - h.x, b.y - h.y) < 2.5) h.qW = true
    return b
  }
  for (const o of s.objs) {
    if (!close(o.x, o.y) || !reach(o.x, o.y)) continue
    if (o.k === 'chest' && !o.st) return { x: o.x, y: o.y, d: 0.6 }
    if (o.k === 'forge' && hypot(o.x - h.x, o.y - h.y) < 14) { const i = mine[0] >= (mine[1] ?? 0) ? 0 : 1, f = h.guns.length > 1 ? fuseOf(h.guns[0].g, h.guns[1].g) : -1, c = s.upCost(h.guns[i]); if ((f >= 0 && h.coins >= FUSE_COST && dps(f, 0) > max(...mine)) || (c > 0 && h.coins >= c)) { if (hypot(o.x - h.x, o.y - h.y) < 2.8) s.forge(h, f >= 0 && dps(f, 0) > max(...mine) ? 'fuse' : 'up', i); else return { x: o.x, y: o.y + 1.8, d: 0.6 } } }
    if (o.k === 'statue' && hypot(o.x - h.x, o.y - h.y) < 14 && h.god < 0 && h.coins >= s.price(h, o.cost) + 25) return { x: o.x, y: o.y + 1.5, d: 0.7, use: true }
    if (o.k === 'altar' && !o.st && !hum.length && s.hs[0] === h && h.hp > h.mh * 0.6) return { x: o.x, y: o.y + 1.4, d: 0.8, use: true }
  }
  if (lead) { const a = (h.i / s.hs.length) * TAU, x = lead.x + cos(a) * 1.8, y = lead.y + sin(a) * 1.5; return s.hit(x, y, 0.36) ? { x: lead.x, y: lead.y, d: 1.8 } : { x, y, d: 0.7 } }
  const up = s.up(), boss = up[0]; if (!boss) return null
  if (h !== boss) { const a = (h.i / s.hs.length) * TAU, x = boss.x + cos(a) * 1.6, y = boss.y + sin(a) * 1.4; return s.hit(x, y, 0.36) ? { x: boss.x, y: boss.y, d: 1.7 } : { x, y, d: 0.7 } }
  // Con dẫn đầu: chờ cả đội rồi đi phòng chưa vào gần nhất, xong hết thì tới cổng
  if (up.some((o) => hypot(o.x - h.x, o.y - h.y) > 9)) return null
  const left = s.F.rooms.filter((q) => s.rooms[q.i] === 1 && q.k !== 'exit'), f = route(s, h.x, h.y), near = left.map((q) => ({ q, d: f[at(q.cx, q.cy)] < 0 ? hypot(q.cx - h.x, q.cy - h.y) : f[at(q.cx, q.cy)] })).sort((p, q) => p.d - q.d)[0]
  const side = near && (near.q.k !== 'boss' || left.length === 1) ? near.q : left.find((q) => q.k !== 'boss') ?? near?.q
  if (side) return { x: side.cx, y: side.cy + (side.k === 'chest' || side.k === 'fight' ? 0 : 2.5), d: 1.2 }
  const e = s.F.rooms[s.F.exit]; return { x: e.cx, y: e.cy, d: 1 }
}
