import { clamp, EventLog, msg, rng, type GameEvent, type GameHost, type HostCtx, type Rng, type Text } from '@arcade/sdk'
import { BLUE, CUP, GY, GZ, LX, LY, PITCHES, RED, type Pitch } from './data'

/** a: hướng mặt. act: 0 thường, 1 xoạc, 2 choáng, 3 đổ người, 4 vừa sút. */
export interface Man { i: number; id: string; slot: number; name: string; t: number; gk: boolean; x: number; y: number; z: number; vx: number; vy: number; a: number; act: number; at: number; wind: number; run: boolean; ch: number }
export interface Ball { x: number; y: number; z: number; vx: number; vy: number; vz: number; own: number; fire: number; last: number }
export interface Pen { n: number; side: number; kick: string; keep: string; log: number[][]; T: number; soft: number; ax: number; az: number; gx: number; gz: number; res: number }
export interface BallGame { mode: 'match' | 'cup' | 'pen'; pitch: number; phase: 'ready' | 'play' | 'goal' | 'over'; t: number; left: number; gold: boolean; m: Man[]; b: Ball; score: [number, number]; heat: [number, number]; col: [string, string]; name: [Text, Text]; note: Text; by: string; pen: Pen | null; goals: Record<string, number>; ev: GameEvent[] }
interface In { mx: number; my: number; p: boolean; s: boolean; r: boolean; pn: number; sn: number; pt: number; st: number; op: boolean; os: boolean }
interface Mind { t: number; mx: number; my: number; r: boolean; call: number; hold: number; aim: number }
const { hypot, atan2, cos, sin, abs, min, max, sign, PI } = Math, NPC = ['Còi', 'Sún', 'Bi', 'Tẹt', 'Ròm', 'Cu Tỏi', 'Mập', 'Xoăn', 'Lùn', 'Hí'], blank = (): In => ({ mx: 0, my: 0, p: false, s: false, r: false, pn: 0, sn: 0, pt: 0, st: 0, op: false, os: false }), turn = (a: number, b: number) => ((((b - a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI
export const PENS = 5
export class BallSim implements GameHost<BallGame> {
  state: BallGame; private r: Rng; private ev = new EventLog(); private inp = new Map<string, In>(); private off = new Set<string>(); private mind: Mind[] = []; private lock: number[] = []; private sk: [number, number]; private P: Pitch; private ended = false; private calm = 0; private help = -1; private helpT = 0; private keepT = 0; private loose = 0; private penT = 0; private penQ: string[][] = []; private grace = -1; private graceT = 0; private lastPass = -1
  constructor(private ctx: HostCtx) {
    const o = ctx.options, P = ctx.players, mode = (['match', 'cup', 'pen'].includes(o.mode) ? o.mode : 'match') as BallGame['mode'], cup = CUP[clamp((Number(o.cup) || 1) - 1, 0, CUP.length - 1)], lv = { easy: 0.15, mid: 0.5, hard: 0.95 }[o.level ?? 'mid'] ?? 0.5; this.r = rng(ctx.seed)
    const pitch = mode === 'cup' ? cup.pitch : clamp(Number(o.pitch) || 0, 0, PITCHES.length - 1); this.P = PITCHES[pitch]; this.sk = mode === 'cup' ? [0.55, cup.sk] : [lv, lv]
    for (const p of P) { this.inp.set(p.id, blank()); if (!p.online) this.off.add(p.id) }
    const teamOf = (i: number) => (mode === 'cup' ? 0 : P[i].team ?? i % 2), size = clamp(Number(o.size) || 4, 3, 5), m: Man[] = [], add = (id: string, slot: number, name: string, t: number, gk: boolean) => m.push({ i: m.length, id, slot, name, t, gk, x: 0, y: 0, z: 0, vx: 0, vy: 0, a: t ? PI : 0, act: 0, at: 0, wind: 1, run: false, ch: 0 })
    if (mode === 'pen') { P.forEach((p, i) => add(p.id, p.slot, p.name, teamOf(i), false)); for (const t of [0, 1]) if (!m.some((q) => q.t === t)) add('', 7 - t, NPC[t], t, false) }
    else for (const t of [0, 1]) { const us = P.filter((_, i) => teamOf(i) === t), n = max(size - 1, us.length, P.filter((_, i) => teamOf(i) === 1 - t).length); us.forEach((p) => add(p.id, p.slot, p.name, t, false)); for (let k = us.length; k < n; k++) add('', (t * 5 + k * 7 + 3) % 12, NPC[(t * 5 + k) % 10], t, false); add('', t ? 6 : 1, t ? 'Găng Xanh' : 'Găng Đỏ', t, true) }
    this.mind = m.map(() => ({ t: 0, mx: 0, my: 0, r: false, call: 0, hold: 0, aim: 0 })); this.lock = m.map(() => 0)
    const time = mode === 'cup' ? 150 : Number(o.time) || 180
    this.state = { mode, pitch, phase: 'ready', t: 0, left: time, gold: false, m, b: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, own: -1, fire: 0, last: -1 }, score: [0, 0], heat: [0, 0], col: [RED, mode === 'cup' ? cup.col : BLUE], name: [msg(mode === 'cup' ? 'Xóm Mình' : 'Đội Đỏ'), msg(mode === 'cup' ? cup.name : 'Đội Xanh')], note: mode === 'cup' ? cup.tip : mode === 'pen' ? 'Luân lưu, mỗi đội năm lượt' : PITCHES[pitch].name, by: '', pen: null, goals: {}, ev: this.ev.list }
    if (mode === 'pen') { this.penQ = [0, 1].map((t) => m.filter((q) => q.t === t).map((q) => String(q.i))); this.nextPen() } else this.kickoff(this.r() < 0.5 ? 0 : 1)
  }
  private bot(id: string) { return !id || this.off.has(id) || !!this.ctx.players.find((p) => p.id === id)?.bot }
  setOnline(id: string, on: boolean) { on ? this.off.delete(id) : this.off.add(id); const q = this.inp.get(id); if (q) Object.assign(q, blank()) }
  input(id: string, d: any) { const q = this.inp.get(id); if (!q || !d) return; const n = (v: any) => (Number.isFinite(v) ? clamp(v, -1, 1) : 0); q.mx = n(d.mx); q.my = n(d.my); q.p = !!d.p; q.s = !!d.s; q.r = !!d.r }
  snapshot() { return this.state }
  hud(id: string) { const s = this.state, m = s.m.find((q) => q.id === id); if (!m) return null; const mine = s.b.own === m.i, pen = s.pen ? (s.pen.kick === String(m.i) ? 1 : s.pen.keep === String(m.i) ? 2 : 0) : -1; return { ball: mine, team: s.b.own >= 0 && s.m[s.b.own].t === m.t, t: m.t, col: s.col[m.t], score: s.score, left: Math.ceil(s.left), gold: s.gold, wind: Math.round(m.wind * 10), heat: Math.round(s.heat[m.t] * 10), pen, phase: s.phase, st: m.act === 2, aim: pen === 1 ? [Math.round(s.pen!.ax * 10), Math.round(s.pen!.az * 10)] : pen === 2 ? [Math.round(s.pen!.gx * 10), Math.round(s.pen!.gz * 10)] : null, ch: Math.round(m.ch * 10) } }
  /** Chỗ đứng gốc của từng người, x tính từ khung thành nhà. */
  private home(m: Man): [number, number] { const L = this.state.m.filter((q) => q.t === m.t && !q.gk), k = L.indexOf(m), n = L.length; if (m.gk) return [-LX + 0.7, 0]; const F: Record<number, [number, number][]> = { 1: [[-3, 0]], 2: [[-7, 1], [1, -2]], 3: [[-9, 0], [0, -5], [0, 5]], 4: [[-10, 0], [-3, -5.5], [-3, 5.5], [4, 0]] }; return (F[min(4, n)] ?? F[4])[k % 4] ?? [0, 0] }
  private kickoff(t: number) { const s = this.state; for (const m of s.m) { const [x, y] = this.home(m), d = m.t ? -1 : 1; m.x = min(x, -1.6) * d; m.y = y * d; m.vx = m.vy = m.z = 0; m.a = m.t ? PI : 0; m.act = m.ch = 0; this.lock[m.i] = 0 } const L = s.m.filter((m) => m.t === t && !m.gk), k = L.reduce((a, b) => (abs(b.x) + abs(b.y) < abs(a.x) + abs(a.y) ? b : a)); k.x = t ? 0.6 : -0.6; k.y = 0; s.b = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, own: k.i, fire: 0, last: k.i }; s.phase = 'ready'; s.t = 0; this.keepT = 0; this.grace = -1; for (const q of this.inp.values()) { q.op = q.p; q.os = q.s; q.pt = q.st = 0 } }

  step(dt: number) {
    const s = this.state; s.t += dt; for (const m of s.m) m.at += dt
    if (s.phase === 'over') { if (s.t > 3.6 && !this.ended) { this.ended = true; this.finish() } return }
    if (s.mode === 'pen') return this.pens(dt)
    if (s.phase === 'ready') { if (s.t > (s.score[0] + s.score[1] || s.gold ? 0.9 : 2.8)) { s.phase = 'play'; s.t = 0; s.note = ''; this.ev.push('whistle') } return }
    if (s.phase === 'goal') { this.fly(dt, true); for (const m of s.m) { m.x = clamp(m.x + m.vx * dt, -LX, LX); m.y = clamp(m.y + m.vy * dt, -LY, LY); m.vx *= 0.93; m.vy *= 0.93; if (m.act !== 0 && m.at > 0.9) m.act = 0 } if (s.t > 5.6) { if (s.gold || (s.mode !== 'match' && max(...s.score) >= 9)) this.over(); else this.kickoff(this.conceded) } return }
    s.left -= dt; if (s.left <= 0) { if (s.score[0] === s.score[1] && !s.gold) { s.gold = true; s.left = 60; s.note = 'Hiệp phụ: bàn thắng vàng!'; this.ev.push('gold'); this.kickoff(this.r() < 0.5 ? 0 : 1); return } return this.over() }
    this.helpT -= dt; this.calm -= dt; this.graceT -= dt
    for (const m of s.m) this.drive(m, dt)
    for (const a of s.m) for (const b of s.m) if (a.i < b.i) { const dx = b.x - a.x, dy = b.y - a.y, l = hypot(dx, dy); if (l < 0.72 && l > 1e-3) { const k = (0.72 - l) / 2 / l; a.x -= dx * k; a.y -= dy * k; b.x += dx * k; b.y += dy * k } }
    this.touch(dt); this.fly(dt)
  }
  private conceded = 0
  private over() { const s = this.state; s.phase = 'over'; s.t = 0; const d = s.score[0] - s.score[1]; s.note = d ? msg('{0} thắng!', s.name[d > 0 ? 0 : 1]) : 'Hoà nhau!'; if (s.mode === 'cup' && d > 0) this.ctx.setSave('c' + (Number(this.ctx.options.cup) || 1), 1, 'max'); this.ev.push('over', { a: d > 0 ? 0 : d < 0 ? 1 : -1 }) }
  private finish() {
    const s = this.state, d = s.score[0] - s.score[1], cup = Number(this.ctx.options.cup) || 1, won = d > 0
    const rows = s.m.filter((m) => m.id).map((m) => ({ id: m.id, name: m.name, color: this.ctx.players.find((p) => p.id === m.id)!.color, rank: d === 0 || (d > 0 ? 0 : 1) === m.t ? 1 : 2, detail: msg('{0} bàn', s.goals[m.i] ?? 0) })).sort((a, b) => a.rank - b.rank)
    this.ctx.end({ title: msg('{0} {1} - {2} {3}', s.name[0], s.score[0], s.score[1], s.name[1]), rows, ...(s.mode === 'cup' ? (won ? (cup < CUP.length ? { next: { ...this.ctx.options, cup: String(cup + 1) }, nextText: 'Trận kế tiếp' } : {}) : { next: { ...this.ctx.options }, nextText: 'Đá lại trận này' }) : {}) })
  }
  private gain(t: number, v: number) { const s = this.state; s.heat[t] = min(1, s.heat[t] + v) }

  private drive(m: Man, dt: number) {
    const s = this.state, b = s.b, has = b.own === m.i; if (m.act === 1 && m.at > 0.62) { m.act = 0 } if (m.act === 2 && m.at > 0.85) m.act = 0; if (m.act === 3 && m.at > 0.8) m.act = 0; if (m.act === 4 && m.at > 0.28) m.act = 0; this.lock[m.i] = max(0, this.lock[m.i] - dt); m.z = 0
    if (m.gk) return this.keeper(m, dt)
    let q: { mx: number; my: number; r: boolean } = { mx: 0, my: 0, r: false }; const human = !this.bot(m.id)
    if (human) q = this.human(m, dt); else if (m.act === 0 || m.act === 4) q = this.brain(m, dt)
    const l = hypot(q.mx, q.my), can = m.act === 0 || m.act === 4; m.run = q.r && l > 0.3 && m.wind > 0.05 && can; if (m.run) m.wind = max(0, m.wind - dt / 3.4); else m.wind = min(1, m.wind + dt / 5);
    const v = (m.run ? 7.9 : 5.9) * this.P.spd * (has ? 0.9 : 1) * (m.ch > 0 ? 0.6 : 1) * (human ? 1.02 : 0.86 + this.sk[m.t] * 0.16), tx = can && l > 0.08 ? (q.mx / max(1, l)) * v : 0, ty = can && l > 0.08 ? (q.my / max(1, l)) * v : 0, k = 1 - Math.exp(-(m.act === 1 ? 1.6 : m.act === 2 ? 4 : 11) * dt); m.vx += (tx - m.vx) * k; m.vy += (ty - m.vy) * k
    if (can && l > 0.1) m.a += turn(m.a, atan2(q.my, q.mx)) * (1 - Math.exp(-(has ? 11 : 16) * dt)); m.x = clamp(m.x + m.vx * dt, -LX + 0.3, LX - 0.3); m.y = clamp(m.y + m.vy * dt, -LY + 0.3, LY - 0.3)
  }
  private human(m: Man, dt: number) {
    const q = this.inp.get(m.id)!, s = this.state, has = s.b.own === m.i, can = m.act === 0 || m.act === 4, dir = hypot(q.mx, q.my) > 0.25 ? atan2(q.my, q.mx) : m.a
    if (q.p) q.pt += dt; if (q.s) q.st += dt; m.ch = has && q.s ? min(1, q.st / 0.75) : 0
    if (can && has) { if (q.op && !q.p && q.pt > 0) this.pass(m, dir, q.pt > 0.32); else if (q.pt > 0.8) { this.pass(m, dir, true); q.pt = -9 } else if ((q.os && !q.s && q.st > 0) || q.st > 0.9) { this.shoot(m, dir, clamp(q.st / 0.75, 0.15, 1), hypot(q.mx, q.my) > 0.25); q.st = -9 } }
    else if (can) { if (q.s && !q.os) this.slide(m); if (q.p && !q.op) { const o = s.b.own >= 0 ? s.m[s.b.own] : null; if (o && o.t === m.t && this.bot(o.id) && !o.gk) { this.mind[o.i].call = m.i + 1; this.ev.push('call', { x: m.x, y: m.y }) } else if (abs(s.b.z) > 0.5 || o?.t !== m.t) this.header(m, dir) } }
    if (!q.p) q.pt = 0; if (!q.s) q.st = 0; q.op = q.p; q.os = q.s; return { mx: q.mx, my: q.my, r: q.r }
  }
  private free(m: Man) { const b = this.state.b; b.own = -1; b.last = m.i; this.lock[m.i] = 0.32; m.ch = 0 }
  private pass(m: Man, dir: number, lob: boolean) {
    const s = this.state, b = s.b; let to: Man | null = null, bs = 1e9; for (const q of s.m) { if (q.t !== m.t || q === m) continue; const l = hypot(q.x - m.x, q.y - m.y), d = abs(turn(dir, atan2(q.y - m.y, q.x - m.x))), v = d * 9 + abs(l - 8) * 0.35 + (q.gk ? 5 : 0); if (l > 1.5 && d < 1.15 && v < bs) { bs = v; to = q } }
    let a = dir, l = 9; if (to) { const T = hypot(to.x - m.x, to.y - m.y) / 15, x = clamp(to.x + to.vx * T, -LX + 0.6, LX - 0.6), y = clamp(to.y + to.vy * T, -LY + 0.6, LY - 0.6); a = atan2(y - m.y, x - m.x); l = hypot(x - m.x, y - m.y) }
    this.free(m); this.lastPass = m.i; b.fire = 0; if (lob) { const T = 0.55 + l * 0.045; b.vx = (cos(a) * l) / T; b.vy = (sin(a) * l) / T; b.vz = 9 * T; b.z = 0.2 } else { const v = clamp(7 + l * (0.8 + this.P.roll * 0.35), 9, 21); b.vx = cos(a) * v; b.vy = sin(a) * v; b.vz = 0.8 } b.x = m.x + cos(a) * 0.6; b.y = m.y + sin(a) * 0.6; m.a = a; m.act = 4; m.at = 0; this.help = to?.i ?? -1; this.helpT = 1.6; this.ev.push('pass', { x: m.x, y: m.y, a: lob ? 1 : 0 })
  }
  private shoot(m: Man, dir: number, pow: number, aimed: boolean) {
    const s = this.state, b = s.b, gx = m.t ? -LX : LX, d = gx - m.x, fw = m.t ? PI : 0, off = turn(fw, dir); let a = dir; const hot = s.heat[m.t] >= 1
    // Hướng cần gạt chọn góc khung thành, miễn là nhìn về phía khung
    if (abs(off) < 1.35 || !aimed) { const side = aimed ? clamp(sin(dir) * 1.5, -1, 1) : 0, ty = aimed ? side * (GY - 0.35) : m.y > 0 ? -GY * 0.6 : GY * 0.6; a = atan2(ty - m.y, d) } const err = (this.r() - 0.5) * (0.05 + pow * 0.09) * (this.bot(m.id) ? 1.9 - this.sk[m.t] * 1.2 : 1); a += err
    const v = hot ? 31 : 15 + pow * 13; this.free(m); b.x = m.x + cos(a) * 0.6; b.y = m.y + sin(a) * 0.6; b.z = 0.15; b.vx = cos(a) * v; b.vy = sin(a) * v; const T = abs(d) / max(8, abs(b.vx)); b.vz = hot ? min(5, 1.1 / T + 4.9 * T) : pow > 0.35 ? min(7.5, ((pow - 0.2) * 1.9) / T + 4.9 * T) * (0.86 + this.r() * 0.2) : 0.6; b.fire = hot ? 1 : 0; if (hot) s.heat[m.t] = 0; m.a = a; m.act = 4; m.at = 0; this.ev.push('shoot', { x: m.x, y: m.y, a: hot ? 1 : 0 }); this.help = -1
  }
  private header(m: Man, dir: number) { const b = this.state.b, l = hypot(b.x - m.x, b.y - m.y); if (b.own < 0 && l < 1.3 && b.z > 0.5 && b.z < 2.6) { const gx = m.t ? -LX : LX, near = abs(gx - m.x) < 9, a = near ? atan2(clamp(sin(dir) * 1.4, -1, 1) * (GY - 0.4) - m.y, gx - m.x) : dir; b.vx = cos(a) * 15; b.vy = sin(a) * 15; b.vz = near ? 0.5 : 3; b.last = m.i; b.fire = 0; this.lock[m.i] = 0.3; m.act = 4; m.at = 0; this.ev.push('kick', { x: m.x, y: m.y }) } }
  private slide(m: Man) { const b = this.state.b, l = hypot(b.x - m.x, b.y - m.y); if (l < 1.3 && b.z > 0.6 && b.own < 0) return this.header(m, m.a); if (l < 4) m.a += clamp(turn(m.a, atan2(b.y - m.y, b.x - m.x)), -0.7, 0.7); m.act = 1; m.at = 0; m.vx = cos(m.a) * 9.5; m.vy = sin(m.a) * 9.5; this.ev.push('slide', { x: m.x, y: m.y }) }

  private touch(dt: number) {
    const s = this.state, b = s.b, o = b.own >= 0 ? s.m[b.own] : null
    if (o) {
      const f = o.gk ? 0.35 : 0.52, bx = o.x + cos(o.a) * f, by = o.y + sin(o.a) * f; b.vx = (bx - b.x) / max(dt, 1e-3); b.vy = (by - b.y) / max(dt, 1e-3); b.x = clamp(bx, -LX + 0.12, LX - 0.12); b.y = by; b.z = o.gk ? 0.75 : 0; b.vz = 0
      if (o.gk) return; for (const m of s.m) { if (m.t === o.t || m.gk || m.act === 2) continue; const l = hypot(m.x - b.x, m.y - b.y)
        if (m.act === 1 && m.at < 0.42 && l < 0.95) { this.free(o); this.lock[o.i] = 0.9; o.act = 2; o.at = 0; o.vx += cos(m.a) * 3; o.vy += sin(m.a) * 3; b.vx = cos(m.a) * 6 + (this.r() - 0.5) * 4; b.vy = sin(m.a) * 6 + (this.r() - 0.5) * 4; b.vz = 2; b.last = m.i; this.gain(m.t, 0.2); this.ev.push('steal', { x: b.x, y: b.y }); return }
        if (m.act === 0 && l < 0.46 && this.graceT <= 0 && this.lock[m.i] <= 0) { this.free(o); this.lock[o.i] = 0.55; b.own = m.i; b.last = m.i; this.graceT = 0.8; this.gain(m.t, 0.12); this.ev.push('steal', { x: b.x, y: b.y }); return } }
      return
    }
    if (b.z > 1.15) return; let best: Man | null = null, bl = 0.72; for (const m of s.m) { if (this.lock[m.i] > 0 || m.act === 2 || m.act === 3 || (m.gk && m.act === 0 && abs(b.vx) > 9)) continue; const l = hypot(m.x - b.x, m.y - b.y); if (l < bl) { bl = l; best = m } } if (!best) return
    const v = hypot(b.vx, b.vy); if (b.fire) { if (!best.gk) { best.act = 2; best.at = 0; best.vx = b.vx * 0.3; best.vy = b.vy * 0.3; this.lock[best.i] = 1; this.ev.push('blast', { x: b.x, y: b.y }); return } }
    const mate = b.last >= 0 && s.m[b.last].t === best.t; if (v > 17 && !mate && !best.gk && best.act !== 1) { b.vx *= -0.25; b.vy = b.vy * 0.4 + (this.r() - 0.5) * 5; b.vz = 3; b.last = best.i; this.lock[best.i] = 0.25; this.ev.push('block', { x: b.x, y: b.y }); return }
    if (mate && this.lastPass >= 0 && this.lastPass !== best.i && s.m[this.lastPass].t === best.t) this.gain(best.t, 0.13); this.lastPass = -1; b.own = best.i; b.last = best.i; b.fire = 0; this.graceT = 0.35; this.keepT = 0; best.act = 0; this.mind[best.i].hold = 0; this.mind[best.i].t = 0; this.ev.push(best.gk ? 'catch' : 'trap', { x: b.x, y: b.y })
  }
  private fly(dt: number, dead = false) {
    const s = this.state, b = s.b; if (b.own >= 0) return
    if (this.help >= 0 && this.helpT > 0 && b.z < 0.4) { const m = s.m[this.help], l = hypot(m.x - b.x, m.y - b.y); if (l < 4 && l > 0.3) { const v = hypot(b.vx, b.vy), k = dt * 5; b.vx += (((m.x - b.x) / l) * v - b.vx) * k; b.vy += (((m.y - b.y) / l) * v - b.vy) * k } }
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vz -= 9.8 * 1.35 * dt; const f = Math.exp(-(b.z > 0.05 ? 0.08 : this.P.roll) * dt); if (!b.fire) { b.vx *= f; b.vy *= f }
    if (b.z < 0) { b.z = 0; if (b.vz < -1.6) { b.vz *= -this.P.bounce; b.vx *= 0.86; b.vy *= 0.86; this.ev.push('bounce', { x: b.x, y: b.y, a: min(1, -b.vz / 6) }) } else b.vz = 0 }
    if (dead) { const e = LX + 1.35; if (abs(b.x) > e) { b.x = sign(b.x) * e; b.vx *= -0.15; b.vy *= 0.4 } if (abs(b.x) > LX) { b.y = clamp(b.y, -GY + 0.12, GY - 0.12); if (b.z > GZ - 0.15) { b.z = GZ - 0.15; b.vz = 0 } } b.vx *= 1 - dt * 2.5; b.vy *= 1 - dt * 2.5; return }
    if (abs(b.y) > LY - 0.12) { b.y = sign(b.y) * (LY - 0.12); b.vy *= -0.72; b.fire = 0; this.ev.push('wall', { x: b.x, y: b.y }) }
    if (abs(b.x) > LX - 0.12) {
      const g = sign(b.x), post = abs(abs(b.y) - GY) < 0.14 && b.z < GZ + 0.1, bar = abs(b.y) < GY && abs(b.z - GZ) < 0.13
      if (abs(b.y) < GY - 0.1 && b.z < GZ - 0.1) { if (abs(b.x) > LX + 0.12) this.goal(g > 0 ? 0 : 1); return } b.x = g * (LX - 0.12); b.vx *= -0.68; b.fire = 0; if (post || bar) { b.vy += (this.r() - 0.5) * 6; this.ev.push('post', { x: b.x, y: b.y, a: b.z }) } else this.ev.push('wall', { x: b.x, y: b.y })
    }
  }
  private goal(t: number) { const s = this.state, k = s.m[s.b.last], own = !k || k.t !== t; s.score[t]++; s.phase = 'goal'; s.t = 0; this.conceded = 1 - t; if (k && !own) s.goals[k.i] = (s.goals[k.i] ?? 0) + 1; s.by = k?.name ?? ''; s.note = own ? 'Phản lưới nhà!' : msg('{0} ghi bàn!', s.by); this.ev.push('goal', { x: s.b.x, y: s.b.y, a: t, b: k?.i ?? -1 }); s.heat[1 - t] = min(1, s.heat[1 - t] + 0.35); for (const m of s.m) m.ch = 0 }

  private keeper(m: Man, dt: number) {
    const s = this.state, b = s.b, gx = m.t ? LX : -LX, d = m.t ? -1 : 1, sk = this.sk[m.t], M = this.mind[m.i]
    if (b.own === m.i) { this.keepT += dt; const T = s.m.filter((q) => q.t === m.t && !q.gk).map((q) => ({ q, v: min(...s.m.filter((o) => o.t !== m.t && !o.gk).map((o) => hypot(o.x - q.x, o.y - q.y))) + (this.bot(q.id) ? 0 : 1.5) - abs(hypot(q.x - m.x, q.y - m.y) - 9) * 0.2 })).sort((a, c) => c.v - a.v)[0]; m.vx = m.vy = 0; m.act = 0; if (T) m.a += turn(m.a, atan2(T.q.y - m.y, T.q.x - m.x)) * min(1, dt * 7); if (this.keepT > 1.1 && T) { this.keepT = 0; this.pass(m, atan2(T.q.y - m.y, T.q.x - m.x), hypot(T.q.x - m.x, T.q.y - m.y) > 9); this.lock[m.i] = 0.8 } return }
    const coming = b.own < 0 && b.vx * d < -5, T = coming ? (gx + d * 0.7 - b.x) / b.vx : 9, hit = coming && T > 0 && T < 1.1 ? b.y + b.vy * T : null
    if (m.act === 3) { m.x += m.vx * dt; m.y += m.vy * dt; m.vx *= 1 - dt * 3; m.vy *= 1 - dt * 3; m.z = max(0, sin(min(1, m.at / 0.5) * PI) * 0.5 * M.aim); this.save(m, 0.95 + sk * 0.35); return }
    let tx = gx + d * 0.8, ty = clamp(b.y * 0.32, -GY + 0.4, GY - 0.4); const near = hypot(b.x - m.x, b.y - m.y)
    if (hit !== null && abs(hit) < GY + 0.8) { ty = clamp(hit, -GY, GY); if (M.hold <= 0) M.hold = 0.001; M.hold += dt; const react = 0.26 - sk * 0.17; if (M.hold > react && T < 0.42 && abs(hit - m.y) > 0.45) { m.act = 3; m.at = 0; const v = min(5 + sk * 5.5, abs(hit - m.y) / max(0.14, T)); m.vy = sign(hit - m.y) * v; m.vx = d * 0.6; M.aim = b.z + b.vz * T > 1 ? 1 : 0.25; this.ev.push('dive', { x: m.x, y: m.y }); return } } else { M.hold = 0; if (b.own < 0 && near < 3.2 && abs(b.x - gx) < 4.4 && b.z < 1) { tx = b.x; ty = b.y } else if (b.own >= 0 && s.m[b.own].t !== m.t && abs(b.x - gx) < 5) { const k = 1.2 + sk * 0.8; tx = gx + ((b.x - gx) / max(1, hypot(b.x - gx, b.y))) * k; ty = (b.y / max(1, hypot(b.x - gx, b.y))) * k * 1.1 } }
    const dx = tx - m.x, dy = ty - m.y, l = hypot(dx, dy), v = min((hit !== null ? 3.6 : 4.4) + sk * 2, l * 9); m.vx = l > 0.02 ? (dx / l) * v : 0; m.vy = l > 0.02 ? (dy / l) * v : 0; m.x += m.vx * dt; m.y += m.vy * dt; m.a += turn(m.a, atan2(b.y - m.y, b.x - m.x)) * min(1, dt * 10); this.save(m, 0.68 + sk * 0.14)
  }
  private save(m: Man, R: number) {
    const s = this.state, b = s.b, d = m.t ? -1 : 1; if (b.own >= 0 || b.vx * d > -4 || this.lock[m.i] > 0) return; const dy = b.y - m.y, dx = b.x - m.x; if (abs(dx) > 0.55 || abs(dy) > R || b.z > 1.75 + m.z) return; const v = hypot(b.vx, b.vy), sk = this.sk[m.t], hold = (v < 17 && abs(dy) < R * 0.6) || this.r() < sk * 0.25; this.lock[m.i] = 0.25
    if (b.fire && this.r() < 0.72) { m.act = 2; m.at = 0; m.vx = -d * 4; this.ev.push('blast', { x: b.x, y: b.y }); return } b.fire = 0; b.last = m.i; if (hold) { b.own = m.i; this.keepT = 0; m.act = 0; this.ev.push('catch', { x: b.x, y: b.y }) } else { b.vx = d * (4 + this.r() * 4); b.vy = (sign(dy) || 1) * (4 + this.r() * 6); b.vz = 3; this.ev.push('save', { x: b.x, y: b.y }) }
  }
  private brain(m: Man, dt: number): { mx: number; my: number; r: boolean } {
    const s = this.state, b = s.b, M = this.mind[m.i], d = m.t ? -1 : 1, sk = this.sk[m.t], own = b.own >= 0 ? s.m[b.own] : null, foes = s.m.filter((q) => q.t !== m.t && !q.gk), mates = s.m.filter((q) => q.t === m.t && !q.gk && q !== m), gx = d * LX, go = (x: number, y: number, r = false) => { const dx = x - m.x, dy = y - m.y, l = hypot(dx, dy); return l < 0.35 ? { mx: 0, my: 0, r: false } : { mx: (dx / l) * min(1, l), my: (dy / l) * min(1, l), r } }
    if (own === m) {
      M.hold += dt; M.t -= dt; const D = hypot(gx - m.x, m.y), press = foes.reduce((a, q) => min(a, hypot(q.x - m.x, q.y - m.y)), 9), ahead = foes.filter((q) => (q.x - m.x) * d > 0 && hypot(q.x - m.x, q.y - m.y) < 3.4)
      if (M.call) { const q = s.m[M.call - 1]; M.call = 0; if (this.r() < 0.92) { this.pass(m, atan2(q.y - m.y, q.x - m.x), false); return { mx: 0, my: 0, r: false } } }
      if (M.t <= 0) {
        M.t = 0.32 - sk * 0.2; const lane = foes.every((q) => { const L = D, k = clamp(((q.x - m.x) * (gx - m.x) + (q.y - m.y) * -m.y) / (L * L), 0, 1); return hypot(m.x + (gx - m.x) * k - q.x, m.y - m.y * k - q.y) > 0.7 || k < 0.08 })
        if (M.hold > 0.3 && D < 8.5 + sk * 2.5 && abs(m.y) < 7 && (lane || D < 5) && this.r() < 0.3 + sk * 0.35 + (D < 6 ? 0.3 : 0)) { const side = (this.r() < 0.5 ? -1 : 1) * (0.35 + this.r() * 0.5); this.shoot(m, atan2(side, d), clamp(0.3 + D / 14 + this.r() * 0.15, 0.3, 0.85), true); return { mx: 0, my: 0, r: false } }
        let best = -9, bt: Man | null = null; for (const q of mates) { const l = hypot(q.x - m.x, q.y - m.y); if (l < 2.5 || l > 15) continue; const open = foes.reduce((a, f) => min(a, hypot(f.x - q.x, f.y - q.y)), 6), block = foes.some((f) => { const k = clamp(((f.x - m.x) * (q.x - m.x) + (f.y - m.y) * (q.y - m.y)) / (l * l), 0, 1); return k > 0.12 && k < 0.92 && hypot(m.x + (q.x - m.x) * k - f.x, m.y + (q.y - m.y) * k - f.y) < 0.85 }), v = (q.x - m.x) * d * 0.28 + open * 0.55 - (block ? 3.2 : 0) + (this.bot(q.id) ? 0 : 0.9); if (v > best) { best = v; bt = q } }
        if (bt && M.hold > 0.35 && ((press < 1.9 && best > 0.2) || best > 2.6 || M.hold > 3.2) && this.r() < 0.35 + sk * 0.55) { this.pass(m, atan2(bt.y - m.y, bt.x - m.x), best < 0.4 || hypot(bt.x - m.x, bt.y - m.y) > 11); return { mx: 0, my: 0, r: false } }
        let ay = -m.y * 0.12; for (const q of ahead) { const l = hypot(q.x - m.x, q.y - m.y); ay += (m.y >= q.y ? 1 : -1) * (3.6 - l) * 0.75 } if (abs(m.y) > LY - 1.4) ay = -sign(m.y) * 1.2; const a = atan2(clamp(ay, -2.4, 2.4), d * 1.35); M.mx = cos(a); M.my = sin(a); M.r = !ahead.length && press > 1.6
      }
      return { mx: M.mx, my: M.my, r: M.r }
    }
    M.hold = 0; M.call = 0; const [hx, hy] = this.home(m), T = s.m.filter((q) => q.t === m.t && !q.gk), dist = (q: Man) => hypot(b.x + b.vx * 0.25 - q.x, b.y + b.vy * 0.25 - q.y), rank = [...T].sort((a, c) => dist(a) - dist(c)).indexOf(m)
    if (!own) { if (this.help === m.i && this.helpT > 0) return go(b.x + b.vx * 0.3, b.y + b.vy * 0.3, true); if (rank === 0 || (rank === 1 && dist(m) < 3)) { const L = min(0.7, dist(m) / 9); if (b.z > 0.9 && hypot(b.x - m.x, b.y - m.y) < 1.1) this.header(m, m.t ? PI : 0); return go(clamp(b.x + b.vx * L, -LX, LX), clamp(b.y + b.vy * L, -LY, LY), dist(m) > 2) } }
    if (own && own.t !== m.t) {
      if (rank === 0 && !own.gk) { const l = hypot(b.x - m.x, b.y - m.y); M.t -= dt; if (l < 1.7 && M.t <= 0) { M.t = 1.5 - sk; if (this.r() < 0.18 + sk * 0.4 && abs(turn(m.a, atan2(b.y - m.y, b.x - m.x))) < 0.6) { this.slide(m); return { mx: 0, my: 0, r: false } } } const lead = 0.1 + sk * 0.2; return go(b.x + own.vx * lead - d * 0.35, b.y + own.vy * lead, l > 1.5 && m.wind > 0.25) }
      // Người còn lại lùi về, kèm địch gần khung thành nhà
      const F = [...foes].filter((q) => q !== own).sort((a, c) => (a.x - c.x) * d), q = F[(rank - 1) % max(1, F.length)]; if (q) return go(q.x - d * 1.4, q.y * 0.8, hypot(q.x - m.x, q.y - m.y) > 5 && m.wind > 0.5)
    }
    // Tấn công: dâng theo bóng, tách khỏi người kèm
    const bx = b.x * d; let x = clamp(hx + bx * 0.75 + (own ? 4.5 : 0), -LX + 3, LX - 2.2) * d, y = hy * d + sin(s.t * 0.7 + m.i * 2.1) * 1.6; const f = foes.reduce<Man | null>((a, q) => (!a || hypot(q.x - x, q.y - y) < hypot(a.x - x, a.y - y) ? q : a), null); if (f && hypot(f.x - x, f.y - y) < 1.8) y += (y > f.y ? 1 : -1) * 1.5; y = clamp(y, -LY + 1, LY - 1); return go(x, y, hypot(x - m.x, y - m.y) > 4 && m.wind > 0.4)
  }
  // ---- Luân lưu
  private nextPen() {
    const s = this.state, n = s.pen ? s.pen.n + 1 : 0, side = n % 2, log = s.pen?.log ?? [[], []], kq = this.penQ[side], gq = this.penQ[1 - side], kick = kq[(n >> 1) % kq.length], keep = gq[(n >> 1) % gq.length]; s.pen = { n, side, kick, keep, log, T: 0, soft: 0, ax: 0, az: 0, gx: 0, gz: 0, res: 0 }; s.phase = 'ready'; s.t = 0; this.penT = 0
    for (const m of s.m) { m.vx = m.vy = m.z = m.act = m.ch = 0; const k = s.m.filter((q) => q.t === m.t).indexOf(m); m.x = -1 - (k % 4) * 0.2; m.y = (m.t ? 1 : -1) * (2.2 + k * 1.1); m.a = 0 } const K = s.m[+kick], G = s.m[+keep]; K.x = LX - 8.4; K.y = -0.6; K.a = 0; G.x = LX - 0.5; G.y = 0; G.a = PI; s.b = { x: LX - 7, y: 0, z: 0, vx: 0, vy: 0, vz: 0, own: -1, fire: 0, last: +kick }; for (const q of this.inp.values()) { q.os = q.s; q.op = q.p; q.st = 0 } s.note = ''; this.mind[+kick].aim = this.r(); this.mind[+keep].aim = this.r()
  }
  private pens(dt: number) {
    const s = this.state, p = s.pen!, K = s.m[+p.kick], G = s.m[+p.keep], kb = this.bot(K.id), gb = this.bot(G.id), sk = this.sk
    if (s.phase === 'ready') { if (s.t > 1.6) { s.phase = 'play'; s.t = 0; this.ev.push('whistle') } return }
    if (s.phase === 'goal') { this.fly(dt, p.res === 1); if (p.res !== 1) { s.b.vx *= 0.97 } if (G.act === 3) { G.x += G.vx * dt; G.y = clamp(G.y + G.vy * dt, -GY - 0.4, GY + 0.4); G.vy *= 1 - dt * 4; G.z = max(0, sin(min(1, G.at / 0.55) * PI) * p.gz * 0.8) } if (s.t > 2.4) { const [a, b] = p.log, la = a.length, lb = b.length, A = s.score[0], B = s.score[1], ra = max(0, PENS - la), rb = max(0, PENS - lb); if ((la >= PENS && lb >= PENS && la === lb && A !== B) || (la + lb < PENS * 2 && (A > B + rb || B > A + ra))) this.over(); else this.nextPen() } return }
    this.penT += dt; const q = kb ? null : this.inp.get(K.id)!, g = gb ? null : this.inp.get(G.id)!
    if (g) { p.gx = clamp(g.mx, -1, 1); p.gz = clamp(-g.my, 0, 1) } else if (this.penT > 0.4) { const u = this.mind[G.i].aim; p.gx = u < 0.42 ? -1 : u < 0.84 ? 1 : 0; p.gz = (u * 7) % 1 }
    if (this.penT < 100) {
      let fire = false, pow = 0.7; if (q) { if (hypot(q.mx, q.my) > 0.1) { p.ax += (q.mx - p.ax) * min(1, dt * 7); p.az += (clamp(-q.my, 0, 1) - p.az) * min(1, dt * 7) } if (q.s) { q.st += dt; K.ch = 0.5 - 0.5 * cos(q.st * 4) } if ((q.os && !q.s && q.st > 0) || s.t > 9) { fire = true; pow = q.st > 0 ? K.ch : 0.6 } q.os = q.s } else { const u = this.mind[K.i].aim; p.ax = (u < 0.45 ? -1 : u < 0.9 ? 1 : 0) * (0.72 + sk[K.t] * 0.2); p.az = (u * 5) % 1; if (this.penT > 1.6 + u) fire = true }
      if (fire) {
        const over = pow > 0.93 ? 0.55 : 0, soft = 1 - pow, wob = (this.r() - 0.5) * (0.12 + (pow > 0.8 ? 0.3 : 0) + (kb ? 0.35 - sk[K.t] * 0.3 : 0)), ty = p.ax * (GY - 0.25) + wob * 2.2, tz = 0.25 + p.az * (GZ - 0.45) + over * p.az + (this.r() - 0.5) * 0.12, v = 13 + pow * 12, T = 7 / v; this.penT = 100; const b = s.b; b.vx = 7 / T; b.vy = ty / T; b.z = 0.1; b.vz = tz / T + 6.6 * T; K.act = 4; K.at = 0; K.ch = 0; this.ev.push('shoot', { x: b.x, y: b.y, a: 0 }); b.fire = 0; p.ax = ty / GY; p.az = tz / GZ; p.T = T; p.soft = soft
      } K.x = LX - 8.4; return
    }
    // Bóng đang bay: thủ môn đổ theo hướng đã chọn lúc bóng rời chân
    const T = p.T; if (G.act !== 3) { G.act = 3; G.at = 0; G.vy = (p.gx * (GY - 0.45)) / max(0.24, T); if (gb && this.r() < 0.16 + sk[G.t] * 0.24) { p.gx = clamp(p.ax, -1, 1); p.gz = p.az; G.vy = (p.gx * (GY - 0.45)) / T } this.ev.push('dive', { x: G.x, y: G.y }) } G.y += G.vy * dt; if (this.penT > 100 + T) G.vy *= 1 - dt * 6; G.z = max(0, sin(min(1, G.at / 0.55) * PI) * p.gz * 0.8)
    const b = s.b; this.fly2(dt); if (b.x > LX - 0.55) { const reach = abs(b.y - G.y) < 0.82 && abs(b.z - (0.55 + G.z * 1.5)) < 0.85 + p.soft * 0.3, inside = abs(b.y) < GY - 0.1 && b.z < GZ - 0.1, post = !inside && abs(b.y) < GY + 0.16 && b.z < GZ + 0.16; s.phase = 'goal'; s.t = 0; const ok = inside && !reach; p.res = ok ? 1 : 2; p.log[p.side].push(ok ? 1 : 0); if (ok) { s.score[p.side]++; s.goals[K.i] = (s.goals[K.i] ?? 0) + 1; s.note = 'Vào!!!'; this.ev.push('goal', { x: b.x, y: b.y, a: p.side, b: K.i }) } else { s.note = inside ? msg('{0} cản được!', G.name) : post ? 'Trúng khung gỗ!' : 'Ra ngoài mất rồi!'; b.vx = inside || post ? -5 - this.r() * 3 : b.vx * 0.3; b.vy += (this.r() - 0.5) * 4; b.x = LX - 0.6; this.ev.push(inside ? 'save' : post ? 'post' : 'wide', { x: b.x, y: b.y, a: b.z }) } }
  }
  private fly2(dt: number) { const b = this.state.b; b.x += b.vx * dt; b.y += b.vy * dt; b.z = max(0, b.z + b.vz * dt); b.vz -= 13.2 * dt }
}
