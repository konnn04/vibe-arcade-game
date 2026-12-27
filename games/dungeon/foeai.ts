import { clamp, wrapAngle } from '@arcade/sdk'
import { FI, type Act } from './foes'
import { at, W } from './gen'
import { bi, BULS, type BulName } from './pat'
import type { DungeonSim, FO, HP, Shot, Zone } from './sim'
/** Quái nghĩ, báo trước rồi ra đòn. Mỗi đòn: lấy đà (st 1) → ra đòn (st 2 nếu kéo dài) → nghỉ (st 0). */
const { hypot, min, max, sin, cos, atan2, PI, abs, exp, floor } = Math, TAU = PI * 2
type Spot = { x: number; y: number }
const BLIND = new Set(['jump', 'lob', 'rain', 'spawn', 'blink', 'buff', 'heal', 'hide', 'trail', 'chain', 'quakes', 'safe', 'pulse', 'beams', 'flower', 'maze', 'sweepline', 'orbs'])

function target(s: DungeonSim, f: FO): Spot | null {
  if (f.mad > 0) { let b: FO | null = null, d = 99; for (const o of s.foes) if (o !== f && o.hp > 0) { const l = hypot(o.x - f.x, o.y - f.y); if (l < d) { d = l; b = o } } return b }
  let b: Spot | null = null, d = 1e9
  for (const h of s.hs) if (!h.st && !h.hide) { const l = hypot(h.x - f.x, h.y - f.y); if (l < d) { d = l; b = h } }
  for (const a of s.allies) if (a.k === 6) { const l = hypot(a.x - f.x, a.y - f.y) * 0.5; if (l < d) { d = l; b = a } }
  return b
}
/** Loạt đạn của quái; bị mê thì đạn đó thành của phe mình. */
function vol(s: DungeonSim, f: FO, b: BulName, a: number, n: number, arc: number, sp: number, o: Partial<Shot> = {}, x = f.x, y = f.y) {
  const k = s.D.sp * (s.trial?.mod === 1 ? 1.25 : 1) * (1 + min(0.18, s.depth * 0.012)), mad = f.mad > 0, r = f.D.r * 0.6; if (arc > 4 && n < 29) { const m = min(30, n + min(8, floor(s.depth / 2))); arc = ring(m); n = m }
 
  return s.vol(b, x + (o.arc && o.arc >= 100 ? 0 : cos(a) * (n > 1 && arc > 4 ? 0 : r)), y + (o.arc && o.arc >= 100 ? 0 : sin(a) * (n > 1 && arc > 4 ? 0 : r)), a, n, arc, sp * k, 5.5, mad ? 0 : 1, -f.id, mad ? 12 : 1, { slow: f.el === 4, who: mad ? s.hs[0] : null, ...o })
}
const ring = (n: number) => TAU * (1 - 1 / n)

export function brain(s: DungeonSim, f: FO, dt: number) {
  if (f.born > 0) return
  const D = f.D, g = target(s, f), px = f.x, py = f.y
  if (f.st === 1) wind(s, f, g, dt)
  else if (f.st === 2) active(s, f, g, dt)
  else {
    if (!g) { f.a += dt; return }
    const dx = g.x - f.x, dy = g.y - f.y, d = hypot(dx, dy), see = D.float || s.sees(f.x, f.y, g.x, g.y); f.a = wrapAngle(f.a + clamp(wrapAngle(atan2(dy, dx) - f.a), -dt * (D.guard ? 2.6 : 9), dt * (D.guard ? 2.6 : 9)))
    if (D.boss) { if (bossPick(s, f, g, dt)) return }
    else for (let i = 0; i < D.acts.length; i++) { const A = D.acts[i]; f.cds[i] -= dt * (1 + min(0.9, s.depth * 0.04)) * (f.haste ? 1.6 : 1) * (f.el === 0 ? 1.35 : 1); if (f.cds[i] <= 0 && d < (A.rg ?? 12) && (see || BLIND.has(A.a)) && !(f.hide && A.a !== 'hide') && !(D.mv === 'hop' && f.hop)) { f.cds[i] = A.cd * (0.85 + s.r() * 0.3); start(s, f, A, g); return } }
    if (f.hide > 0) return
    walk(s, f, g, d, see, dt)
  }
  if (dt > 0) { const k = 1 - exp(-10 * dt); f.sx += ((f.x - px) / dt - f.sx) * k; f.sy += ((f.y - py) / dt - f.sy) * k }
  if (f.el === 3 && floor((s.t + f.id * 0.1) / 0.55) !== floor((s.t + f.id * 0.1 - dt) / 0.55)) { const z = s.zone(4, f.x, f.y, 0.75, 2.2, null, f); z.d = 1; z.el = 'fire' }
}
function walk(s: DungeonSim, f: FO, g: Spot, d: number, see: boolean, dt: number) {
  const D = f.D, v = D.sp * s.D.sp * (f.el === 0 ? 1.4 : 1) * (f.haste ? 1.45 : 1) * (f.ice > 0 ? 1 - min(0.6, f.ice * 0.17) : 1) * (f.wet > 0 ? 0.85 : 1); if (!v) return
  const fly = D.float ? 1 : 0, side = (f.id + floor(s.t / 2.7 + f.id * 0.37)) & 1 ? 1 : -1, want = D.want ?? 0; let a = atan2(g.y - f.y, g.x - f.x), go = 1
  if (D.mv === 'flee') { a += PI + sin(s.t * 1.7 + f.id) * 0.9; if (s.t % 1 < dt) s.loot(f.x, f.y, 0.4, 0) }
  else if (!see && !fly) { const i = at(f.x, f.y), F = s.flow; let b = F[i] < 0 ? 999 : F[i], to = -1; for (const j of [1, -1, W, -W, W + 1, W - 1, -W + 1, -W - 1]) if (F[i + j] >= 0 && F[i + j] < b && (abs(j) === 1 || abs(j) === W || (F[i + (abs(j) === W + 1 ? Math.sign(j) : -Math.sign(j))] >= 0 && F[i + Math.sign(j) * W] >= 0))) { b = F[i + j]; to = i + j } if (to >= 0) a = atan2(((to / W) | 0) + 0.5 - f.y, (to % W) + 0.5 - f.x) }
  else if (D.mv === 'keep') { if (d < want - 1.2) a += PI + side * 0.5; else if (d < want + 1.2) { a += side * 1.55; go = 0.55 } }
  else if (D.mv === 'strafe' || D.mv === 'crab') { a += d < want - 1 ? side * 2.2 : d < want + 1.6 ? side * 1.5 : side * 0.5 }
  else if (D.mv === 'fly') { if (want && d < want) a += side * 1.7; else a += sin(s.t * 3.1 + f.id) * 0.5 } else if (want && d < want) go = 0.25
  if (s.slide(f, cos(a) * v * go * dt, sin(a) * v * go * dt, min(0.45, D.r * 0.8), fly)) s.slide(f, cos(a + side * 1.3) * v * go * dt * 0.7, sin(a + side * 1.3) * v * go * dt * 0.7, min(0.45, D.r * 0.8), fly)
}
function bossPick(s: DungeonSim, f: FO, g: Spot, dt: number) {
  const B = f.D as FO['D'] & { ph: Act[][] }, want = f.hp < f.mh * 0.3 ? 2 : f.hp < f.mh * 0.64 ? 1 : 0
  if (want > f.ph) { f.ph = want; f.rest = 1.5; f.cds = []; f.born = 0.3; s.shots = s.shots.filter((v) => !v.team); for (const z of f.zz) z.T = 0; s.say('rage', f, want); for (const h of s.hs) if (!h.st) { const a = atan2(h.y - f.y, h.x - f.x), l = hypot(h.x - f.x, h.y - f.y); if (l < 5) s.slide(h, cos(a) * (5 - l), sin(a) * (5 - l), 0.36) } return true }
  if ((f.rest -= dt) > 0) return false
  // Đi hết bộ đòn rồi mới lặp, trộn thứ tự cho khó đoán
  if (!f.cds.length) f.cds = B.ph[f.ph].map((_, i) => i).sort(() => s.r() - 0.5)
  const A = B.ph[f.ph][f.cds.pop()!]; f.rest = (A.cd * (s.D.sp > 1.1 ? 0.75 : 1)) / (1 + min(0.9, s.depth * 0.03)); f.rep = 0; start(s, f, A, g); return true
}
/** Bắt đầu lấy đà, vẽ vùng báo trước. */
function start(s: DungeonSim, f: FO, A: Act, g: Spot) {
  f.st = 1; f.t = 0; f.act = A; f.ang = atan2(g.y - f.y, g.x - f.x); f.tx = g.x; f.ty = g.y; f.zz = f.zz.filter((z) => z.t < z.T); const w = A.w, D = f.D
  const z = (k: number, x: number, y: number, r: number, wd = 0) => { const q = s.zone(k, x, y, r, w, null, f); q.a = f.ang; q.w = wd; return q }
  if (A.a === 'dash') z(1, f.x, f.y, min(A.sp! * A.dur!, s.ray(f.x, f.y, f.ang, A.sp! * A.dur!)), D.r * 0.9)
  if (A.a === 'snipe') z(1, f.x, f.y, s.ray(f.x, f.y, f.ang, 20), 0.12)
  if (A.a === 'swing' || A.a === 'spray') z(2, f.x, f.y, A.r ?? 6, A.arc)
  if (A.a === 'pulse') z(0, f.x, f.y, A.r!)
  if (A.a === 'beams') for (let i = 0; i < A.n!; i++) { const q = z(1, f.x, f.y, 20, 0.35); q.a = f.ang + ((i + 0.5) / A.n!) * TAU; q.r = s.ray(f.x, f.y, q.a, 22) }
  if (A.a === 'safe') { const q = s.F.rooms[s.active]; if (q) for (let i = 0; i < A.n!; i++) { const p = s.clear(q.x0 + 4 + s.r() * (q.x1 - q.x0 - 8), q.y0 + 4 + s.r() * (q.y1 - q.y0 - 8), 0.5), c = s.zone(11, p.x, p.y, A.r!, w, null, f); c.w = i } }
  s.say('wind', f, f.k, A.a)
}
function wind(s: DungeonSim, f: FO, g: Spot | null, dt: number) {
  const A = f.act!, hold = A.a === 'dash' || A.a === 'snipe' || A.a === 'swing' || A.a === 'spray' ? 0.62 : 0.9; f.t += dt
  if (g && f.t < A.w * hold && A.a !== 'beams') { const want = atan2(g.y - f.y, g.x - f.x); f.ang = wrapAngle(f.ang + clamp(wrapAngle(want - f.ang), -dt * 5, dt * 5)); f.tx = g.x; f.ty = g.y }
  f.a = f.ang
  for (const z of f.zz) if (z.T && z.k < 3 && A.a !== 'beams') { z.x = f.x; z.y = f.y; z.a = f.ang; if (A.a === 'dash') z.r = min(A.sp! * A.dur!, s.ray(f.x, f.y, f.ang, A.sp! * A.dur!)) + 0.4; if (A.a === 'snipe') z.r = s.ray(f.x, f.y, f.ang, 20) }
  if (f.t >= A.w) { f.st = 0; f.t = 0; act(s, f, A) }
}
const FAST: BulName = 'orb'
/** Ra đòn. Đòn kéo dài thì chuyển sang st 2. */
export function act(s: DungeonSim, f: FO, A: Act) {
  const b = A.b ?? FAST, n = A.n ?? 1, sp = A.sp ?? 5, a = f.ang, rep = A.rep ?? 1, gap = A.gap ?? 0.3, w = BULS[bi(b)].m === 4 || BULS[bi(b)].m === 1 ? A.cv ?? 0.4 : BULS[bi(b)].m === 2 ? A.cv ?? 0.7 : 0, d = A.d ?? 1, boss = !!f.D.boss
  const stay = (t: number) => { f.st = 2; f.t = 0; f.act = A; f.rest = max(f.rest, 0); f.hop = 0; f.ph = f.ph; f.rep = f.rep || 0; f.think = t }
  if (b && A.a !== 'spawn') s.say('spit', f, bi(b), boss ? 1 : 0)
  switch (A.a) {
    case 'ring': for (let i = 0; i < rep; i++) vol(s, f, b, a + (i % 2 ? PI / n : 0) + i * (A.off ?? 0), n, ring(n), sp, { t: s.t + i * gap, w: i % 2 ? -w : w }); break
    case 'aim': if (b === 'stop' && s.up()[0]) { const g = target(s, f) ?? s.up()[0]; for (let i = 0; i < rep; i++) vol(s, f, b, a, n, A.arc ?? 0, sp, { t: s.t + i * gap, w: atan2(g.y - f.y, g.x - f.x), life: 4 }) } else for (let i = 0; i < rep; i++) vol(s, f, b, a, n, A.arc ?? 0, sp, { t: s.t + i * gap, w }); if (rep > 1) stay(rep * gap * 0.8); break
    case 'snipe': vol(s, f, b, a, 1, 0, sp, { d }); s.ev.push('snipe', { x: f.x, y: f.y, a: Math.round(a * 100) / 100 }); break
    case 'spiral': for (let i = 0; i < rep; i++) vol(s, f, b, a + (i / rep) * TAU + (n * (A.arc ?? 0.4)) / 2, min(30, n), (A.arc ?? 0.4) * (min(30, n) - 1), sp, { gap, w }); stay(n * gap); break
    case 'spray': vol(s, f, b, a, min(30, n), 0, sp, { gap: (A.dur ?? 1) / min(30, n), jit: (A.arc ?? 0.6) / 2, w, life: boss ? 3 : 1.1 }); stay(A.dur ?? 1); break
    case 'flower': for (let i = 0; i < rep; i++) vol(s, f, b, a + i * (A.off ?? 0.2) * (boss && f.ph === 2 && i > rep / 2 ? -1 : 1), n, ring(n), sp, { t: s.t + i * gap, w }); stay(rep * gap); break
    case 'maze': for (let i = 0; i < rep; i++) { const hole = floor(s.r() * 30); let mask = 0; for (let k = 0; k < 5; k++) { mask |= 1 << (hole + k) % 30; mask |= 1 << (hole + 15 + k) % 30 } vol(s, f, b, a + i * 0.1, 30, ring(30), sp, { t: s.t + i * gap, w: i % 2 ? -w * 0.5 : w * 0.5, mask }) } stay(rep * gap * 0.7); break
    case 'sweepline': { const q = s.F.rooms[s.active]; if (!q) break; for (let i = 0; i < rep; i++) { const side = floor(s.r() * 4), hor = side < 2, len = hor ? q.y1 - q.y0 : q.x1 - q.x0, k = min(30, floor(len / 0.95)), hole = 1 + floor(s.r() * (k - 5)); let mask = 0; for (let j = 0; j < 4; j++) mask |= 1 << (hole + j); if (k > 22) for (let j = 0; j < 3; j++) mask |= 1 << (hole + floor(k / 2) + j) % k; s.vol(b, side === 0 ? q.x0 + 0.4 : side === 1 ? q.x1 - 0.4 : q.cx, side === 2 ? q.y0 + 0.4 : side === 3 ? q.y1 - 0.4 : (q.y0 + q.y1) / 2, [0, PI, PI / 2, -PI / 2][side], k, 100 + len / k, sp * s.D.sp, 7, 1, -f.id, 1, { t: s.t + 0.5 + i * gap, mask }) } stay(rep * gap); break }
    case 'dash': stay(A.dur!); f.tx = f.x; f.ty = f.y; s.say('dash', f, f.k); break
    case 'jump': { stay(A.dur!); const l = hypot(f.tx - f.x, f.ty - f.y), L = boss ? 11 : 5.5, k = min(1, L / (l || 1)), p = s.clear(f.x + (f.tx - f.x) * k, f.y + (f.ty - f.y) * k, 0.1); f.tx = p.x; f.ty = p.y; f.vx = f.x; f.vy = f.y; const z = s.zone(0, p.x, p.y, A.r!, A.dur!, null, f); z.a = 0; break }
    case 'swing': { for (const h of s.hs) { const dx = h.x - f.x, dy = h.y - f.y; if (hypot(dx, dy) < A.r! + 0.2 && abs(wrapAngle(atan2(dy, dx) - a)) < A.arc! / 2 + 0.1) s.hurt(h, d, f) } s.say('slashf', f, Math.round(a * 100) / 100, A.r); if (A.n) vol(s, f, b, a, n, A.arc! * 1.1, sp); if (rep > 1 && ++f.rep < rep) { f.act = A; f.st = 1; f.t = A.w * 0.3; const z = s.zone(2, f.x, f.y, A.r!, A.w * 0.7, null, f); z.a = a; z.w = A.arc! } else f.rep = 0; break }
    case 'pulse': s.say('stomp', f, A.r); for (const h of s.hs) if (hypot(h.x - f.x, h.y - f.y) < A.r! + 0.2) s.hurt(h, d, f); if (A.n) vol(s, f, b, a, n, ring(n), sp); break
    case 'burst': s.boom(f.x, f.y, A.r!, d, null, A.el ?? '', 0, 1); break
    case 'lob': for (let i = 0; i < n; i++) { const g = s.up().length ? s.up()[floor(s.r() * s.up().length)] : f, k = i ? 3.2 : 0.4, p = { x: g.x + (s.r() - 0.5) * k * 2, y: g.y + (s.r() - 0.5) * k * 2 }, T = 1 + i * 0.12, z = s.zone(0, p.x, p.y, A.r!, T, null, null); z.w = 1; z.go = () => { s.boom(p.x, p.y, A.r!, d, null, A.el ?? '', 0, 1); if (A.el === 'fire') { const q = s.zone(4, p.x, p.y, A.r! * 0.7, 2.4, null, null); q.d = 1; q.el = 'fire' } } } s.say('mortar', f); break
    case 'rain': { const q = s.F.rooms[s.active]; if (!q) break; for (let k = 0; k < rep; k++) for (let i = 0; i < n; i++) { const u = s.up(), g = i < max(1, u.length) && u.length ? u[i % u.length] : null, x = g ? g.x + (s.r() - 0.5) * 1.2 : boss ? q.x0 + 1.5 + s.r() * (q.x1 - q.x0 - 3) : f.tx + (s.r() - 0.5) * 6, y = g ? g.y + (s.r() - 0.5) * 1.2 : boss ? q.y0 + 1.5 + s.r() * (q.y1 - q.y0 - 3) : f.ty + (s.r() - 0.5) * 6, z = s.zone(0, x, y, A.r!, 0.95 + i * 0.06 + k * 1.1, null, null); z.w = 2; z.go = () => { s.boom(x, y, A.r!, d, null, '', 0, 1) } } break }
    case 'chain': case 'quakes': stay((A.a === 'chain' ? n * rep : n) * 0.24); f.rep = 0; f.tx = f.x; f.ty = f.y; break
    case 'spawn': { const q = s.F.rooms[s.active]; if (q && s.foes.length < 26) for (let i = 0; i < n + (boss ? floor(s.hs.length / 3) : 0); i++) s.mark(q, FI[A.k!], -1, 0.7, boss ? undefined : f); break }
    case 'blink': { const q = s.F.rooms[s.active]; if (!q) break; s.say('warp', f); let p = { x: f.x, y: f.y }; for (let i = 0; i < 12; i++) { const c = s.clear(q.x0 + 2 + s.r() * (q.x1 - q.x0 - 4), q.y0 + 2 + s.r() * (q.y1 - q.y0 - 4), 0.3); if (s.hs.every((h) => h.st || hypot(h.x - c.x, h.y - c.y) > 3.6)) { p = c; break } } f.x = p.x; f.y = p.y; s.say('warp', f); vol(s, f, b, a, n, ring(n), sp, { t: s.t + 0.35, w }); if (++f.rep < rep) { f.act = A; f.st = 1; f.t = 0 } else { f.rep = 0; stay(0.5) } break }
    case 'buff': s.say('drum', f, A.r); for (const o of s.foes) if (o !== f && hypot(o.x - f.x, o.y - f.y) < A.r!) o.haste = A.dur!; break
    case 'heal': for (const o of s.foes) if (hypot(o.x - f.x, o.y - f.y) < A.r!) o.hp = min(o.mh, o.hp + o.mh * 0.2); break
    case 'hide': f.hide = A.dur!; break
    case 'trail': { const z = s.zone(4, f.x, f.y, A.r!, A.dur!, null, f); z.d = 1; z.el = 'fire'; f.zz = f.zz.filter((q) => q !== z); break }
    case 'beams': { stay(A.dur!); for (let i = 0; i < n; i++) { const z = s.zone(10, f.x, f.y, 20, A.dur!, null, f); z.a = f.ang + ((i + 0.5) / n) * TAU; z.w = 0.32; z.d = d; z.cv = A.cv ?? 0.4 } s.say('beamon', f); break }
    case 'orbs': for (let i = 0; i < n; i++) s.proj(13, f.x, f.y, a + ((i + 0.5) / n - 0.5) * (n > 5 ? TAU : 2.4), null, d, { team: 1, sp, turn: 1.7, life: 5.5, hp: 10 + 6 * s.scale(), r: 0.35 }); break
    case 'safe': { const ok = s.zones.filter((z) => z.k === 11 && z.foe === f); s.ev.push('nova', { x: f.x, y: f.y }); for (const h of s.hs) if (!h.st && !ok.some((z) => hypot(z.x - h.x, z.y - h.y) < z.r + 0.2)) { h.inv = 0; s.hurt(h, d) } break }
  }
}
function active(s: DungeonSim, f: FO, g: Spot | null, dt: number) {
  const A = f.act!, t0 = f.t; f.t += dt; const end = () => { f.st = 0; f.t = 0; f.hop = 0 }
  if (A.a === 'dash') {
    const hit = s.slide(f, cos(f.ang) * A.sp! * dt, sin(f.ang) * A.sp! * dt, min(0.45, f.D.r * 0.8), f.D.float ? 1 : 0); f.a = f.ang; if (!f.D.boss) s.breakAt(f.x, f.y, 0.7, null)
    if (f.D.boss) { s.breakAt(f.x, f.y, f.D.r, null); if (A.n && floor(f.t / 0.16) !== floor(t0 / 0.16)) vol(s, f, A.b ?? FAST, f.ang + PI / 2, 2, PI, 3.2, { life: 4 }) }
    if (hit || f.t > A.dur!) {
      if (hit) s.say('knock', f); if (A.n && (hit || !f.D.boss)) vol(s, f, A.b ?? FAST, f.ang, f.D.boss ? A.n + 4 : A.n, ring(f.D.boss ? A.n + 4 : A.n), 5)
      if (++f.rep < (A.rep ?? 1) && g) { f.st = 1; f.t = A.w * 0.35; f.ang = atan2(g.y - f.y, g.x - f.x); const z = s.zone(1, f.x, f.y, 3, A.w * 0.65, null, f); z.w = f.D.r * 0.9; z.a = f.ang } else { f.rep = 0; end() }
    }
    return
  }
  if (A.a === 'jump') {
    const k = min(1, f.t / A.dur!); f.x = f.vx + (f.tx - f.vx) * k; f.y = f.vy + (f.ty - f.vy) * k; f.hop = max(0.01, sin(k * PI))
    if (k >= 1) { f.vx = f.vy = 0; end(); s.say('stomp', f, A.r); for (const h of s.hs) if (hypot(h.x - f.x, h.y - f.y) < A.r! + 0.2) s.hurt(h, A.d ?? 1, f); s.breakAt(f.x, f.y, A.r!, null); if (A.n) vol(s, f, A.b ?? FAST, f.a, A.n, ring(A.n), A.sp ?? 5); if (++f.rep < (A.rep ?? 1)) { f.act = A; f.st = 1; f.t = A.w * 0.4 } else f.rep = 0 }
    return
  }
  if (A.a === 'chain' || A.a === 'quakes') {
    const k = floor(f.t / 0.24); if (k !== floor(t0 / 0.24) && k > 0) {
      const mk = (x: number, y: number) => { const z = s.zone(0, x, y, A.r!, 0.72, null, null); z.w = 3; z.go = () => s.boom(x, y, A.r!, A.d ?? 1, null, '', 0, 1) }
      if (A.a === 'chain') { const u = s.up(); if (u.length) { const h = u[k % u.length] as HP; mk(h.x + (s.r() - 0.5) * 0.8, h.y + (s.r() - 0.5) * 0.8) } }
      else for (let i = 0; i < 6; i++) { const a = f.ang + (i / 6) * TAU + (k % 2) * 0.52, l = f.D.r + k * 2.9; if (l < s.ray(f.x, f.y, a, l + 1)) mk(f.x + cos(a) * l, f.y + sin(a) * l) }
    }
    if (f.t > (A.a === 'chain' ? A.n! * (A.rep ?? 1) : A.n!) * 0.24 + 0.2) end(); return
  }
  if (A.a === 'spray' || A.a === 'aim' || A.a === 'spiral' || A.a === 'flower') f.a = f.ang
  if (f.t >= f.think) end()
}
/** Vùng trên đất: báo trước, lửa, độc, mưa, hố hút, tia. */
export function stepZones(s: DungeonSim, dt: number) {
  for (const z of [...s.zones]) {
    z.t += dt
    if (z.t >= z.T) { if (z.go && z.T > 0) z.go(); z.T = z.T > 0 ? -1 : 0; continue }
    const tick = (z.tick -= dt) <= 0; if (tick) z.tick = 0.3
    const foes = (r: number, fn: (f: FO, l: number) => void) => { for (const f of [...s.foes]) if (f.hp > 0) { const l = hypot(f.x - z.x, f.y - z.y); if (l < r + f.D.r * 0.7) fn(f, l) } }
    switch (z.k) {
      case 4: for (const h of s.hs) if (!h.st && !(z.el === 'fire' && s.has(h, 'chay')) && hypot(h.x - z.x, h.y - z.y) < z.r + 0.1 && s.hurt(h, z.d)) break; break
      case 5: if (z.w && z.who) { z.x = z.who.x; z.y = z.who.y } if (tick) foes(z.r, (f, l) => { if (!z.w || l > z.r - 1.4 || z.t < 0.3) s.harm(f, z.d * 0.6, { who: z.who, el: 'fire', push: 1.5, a: atan2(f.y - z.y, f.x - z.x) }) }); break
      case 15: case 6: if (tick) foes(z.r, (f) => s.harm(f, z.d * 0.5, { who: z.who, el: z.el })); break
      case 7: for (const h of s.hs) if (!h.st && hypot(h.x - z.x, h.y - z.y) < z.r) { h.calm = max(h.calm, 9); h.burn = h.bane = 0; if (floor(z.t / 2) !== floor((z.t - dt) / 2) && h.hp < h.mh) { h.hp++; s.say('sip', h) } } break
      case 8: if (tick) { foes(z.r, (f) => s.harm(f, 1.5 + s.depth * 0.6, { who: z.who, el: 'wet', dot: true })); for (const h of s.hs) if (!h.st && hypot(h.x - z.x, h.y - z.y) < z.r) h.en = min(h.me, h.en + 3.2) } for (const o of s.zones) if (o.k === 4 && hypot(o.x - z.x, o.y - z.y) < z.r) o.T = 0; break
      case 9: foes(z.r, (f, l) => { if (!f.D.boss) { const a = atan2(z.y - f.y, z.x - f.x), k = 9 * (1 - (l / (z.r + 1)) * 0.6) * dt; s.slide(f, cos(a) * min(k, l), sin(a) * min(k, l), 0.3, 1) } if (tick) s.harm(f, z.who ? 4 * s.scale() ** 0.8 : 1, { who: z.who, dot: true }) }); s.wipe(z.x, z.y, 1.2); break
      case 10: { const f = z.foe; if (!f || f.hp <= 0) { z.T = 0; break } z.a = wrapAngle(z.a + z.cv * dt * s.D.sp); z.x = f.x; z.y = f.y; z.r = s.ray(f.x, f.y, z.a, 24); const c = cos(z.a), q = sin(z.a); for (const h of s.hs) { if (h.st) continue; const dx = h.x - z.x, dy = h.y - z.y, l = dx * c + dy * q; if (l > 0 && l < z.r + 0.2 && abs(-dx * q + dy * c) < z.w + 0.22) s.hurt(h, z.d) } break }
      case 13: { if (z.who) { z.x = z.who.x; z.y = z.who.y } for (const q of s.fb) if (!(q.v.mask & (1 << q.i)) && hypot(q.x - z.x, q.y - z.y) < z.r) { q.v.mask |= 1 << q.i; s.vol('shard', q.x, q.y, atan2(-q.vy, -q.vx), 1, 0, 16, 0.9, 0, z.who!.i, z.d, { who: z.who }) } for (const p of s.projs) if (p.team && hypot(p.x - z.x, p.y - z.y) < z.r) p.hp = 0; break }
    }
  }
  s.zones = s.zones.filter((z) => z.T > 0)
}
export type { Zone }
