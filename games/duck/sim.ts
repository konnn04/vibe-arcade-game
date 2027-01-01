import { CamWait, clamp, EventLog, msg, rng, type GameEvent, type GameHost, type HostCtx, type Rng, type Text } from '@arcade/sdk'
import { ASP, DUCK, DUEL, GUNS, POWER, STAGES, TY, type Kind, type Power, type Stage } from './data'

export interface Hunter { id: string; team: number; x: number; y: number; gun: number; ammo: number; rel: number; cd: number; pts: number; combo: number; best: number; shots: number; hits: number; pow: Power; pt: number; got: number }
export interface Bird { id: number; k: Kind; x: number; y: number; d: number; vx: number; vy: number; hp: number; max: number; /** 0 đang bay, 1 rơi, 2 bay thoát. */ st: 0 | 1 | 2; t: number; /** Trứng: chỗ sẽ đập vào. */ tx: number; ty: number }
export interface DuckGame {
  mode: 'camp' | 'duel' | 'team'; phase: 'ready' | 'play' | 'sum' | 'over'; t: number; left: number; stage: number; round: number; rounds: number; list: number[]; quota: number; total: number; /** Còn mấy người đang bật cam. */ wait: number; x2: boolean; slow: number; p: Hunter[]; b: Bird[]; splat: { id: number; x: number; y: number; t: number }[]; pass: number; note: Text; ev: GameEvent[]
}
interface In { x: number; y: number; n: number; r: number; g: number; h: boolean; sn: number; sr: number }
interface AI { t: number; tg: number; ex: number; ey: number; wait: number }
const { max, min, floor, hypot, abs, sin, cos, sign } = Math
const num = (v: any, a: number, b: number) => (Number.isFinite(v) ? clamp(v, a, b) : 0)
export const radius = (b: Bird) => DUCK[b.k].s / (b.d * TY)
export const comboMul = (c: number) => 1 + min(4, floor(c / 5)) * 0.5

export class DuckSim implements GameHost<DuckGame> {
  state: DuckGame
  private r: Rng; private ev = new EventLog(); private inp = new Map<string, In>(); private off = new Set<string>(); private ids = 0; private ai: AI[] = []; private mv = new Map<number, { n: number; life: number; ph: number; lead: number }>(); private spawnT = 0; private eggT = 0; private giftT = 9; private lv: number; private aid: number; private done = false; private base: number[] = []; private bossSeen = false
  constructor(private ctx: HostCtx) {
    const o = ctx.options, mode = (['camp', 'duel', 'team'].includes(o.mode) ? o.mode : 'camp') as DuckGame['mode'], n = ctx.players.length; this.r = rng(ctx.seed)
    this.lv = { easy: 0.3, mid: 0.6, hard: 0.92 }[o.bots ?? 'mid'] ?? 0.6; this.aid = { easy: 0.05, mid: 0.022, hard: 0 }[o.aid ?? 'mid'] ?? 0.022
    const rounds = mode === 'camp' ? 1 : clamp(Number(o.rounds) || 4, 2, 7), pool = [...DUEL].sort(() => this.r() - 0.5), list = mode === 'camp' ? [clamp(Number(o.stage) || 1, 1, STAGES.length) - 1] : [...pool.slice(0, rounds - 1), 10]
    this.cams = new CamWait(ctx.options.ctl === 'cam', ctx.players)
    this.state = { mode, phase: 'ready', t: 0, left: 0, stage: list[0], round: 0, rounds, list, quota: 0, total: 0, wait: 0, x2: false, slow: 0, b: [], splat: [], pass: 0, note: '', ev: this.ev.list, p: ctx.players.map((p, i) => { this.inp.set(p.id, { x: 0, y: 0, n: 0, r: 0, g: 0, h: false, sn: 0, sr: 0 }); if (!p.online) this.off.add(p.id); this.ai.push({ t: 0, tg: -1, ex: 0, ey: 0, wait: this.r() }); return { id: p.id, team: i % 2, x: ((i + 0.5) / n) * 1.4 - 0.7, y: 0, gun: 0, ammo: GUNS[0].ammo, rel: 0, cd: 0, pts: 0, combo: 0, best: 0, shots: 0, hits: 0, pow: '', pt: 0, got: 0 } as Hunter }) }
    this.open(0)
  }
  private get S(): Stage { return STAGES[this.state.stage] }
  private bot(i: number) { const p = this.ctx.players[i]; return p.bot || this.off.has(p.id) }
  private open(k: number) { const s = this.state, n = s.p.length; s.round = k; s.stage = s.list[k]; s.phase = 'ready'; s.t = 0; s.b = []; s.splat = []; s.slow = 0; s.left = this.S.secs; s.x2 = s.mode !== 'camp' && k === s.rounds - 1; s.quota = s.mode === 'camp' ? Math.round((this.S.quota * 1.25 * n ** 0.7) / 50) * 50 : 0; this.mv.clear(); this.spawnT = 0.3; this.eggT = 5; this.giftT = 9; this.bossSeen = false; this.base = s.p.map((p) => p.pts); for (const p of s.p) { p.ammo = GUNS[p.gun].ammo; p.rel = p.cd = p.pt = 0; p.pow = ''; p.combo = 0; p.got = 0 } this.ev.push('card') }
  private cams: CamWait
  setOnline(id: string, on: boolean) { on ? this.off.delete(id) : this.off.add(id); if (!on) this.cams.drop(id); const q = this.inp.get(id); if (q) q.h = false }
  input(id: string, d: any) {
    const q = this.inp.get(id), i = this.state.p.findIndex((p) => p.id === id); if (!q || !d || i < 0) return; const p = this.state.p[i]; this.cams.note(id, d)
    q.x = num(d.x, -1.05, 1.05); q.y = num(d.y, -1.05, 1.05); q.h = !!d.h
    for (const [k, sk] of [['n', 'sn'], ['r', 'sr']] as const) if (Number.isInteger(d[k])) { if (d[k] < q[sk]) q[sk] = d[k]; q[k] = min(d[k], q[sk] + 2) }
    if ([0, 1, 2].includes(d.g) && d.g !== p.gun) { p.gun = d.g; p.ammo = 0; p.rel = 0.5 }
    if (q.n > q.sn) { q.sn = q.n; p.x = num(d.sx, -1.05, 1.05); p.y = num(d.sy, -1.05, 1.05); this.fire(i) } if (q.r > q.sr) { q.sr = q.r; this.reload(i) }
  }
  snapshot() { return this.state }
  hud(id: string) { const s = this.state, i = s.p.findIndex((p) => p.id === id), p = s.p[i]; return p ? { phase: s.phase, wait: s.wait, pts: p.pts, combo: p.combo, ammo: p.ammo, gun: p.gun, rel: p.rel > 0, pow: p.pow, team: s.mode === 'team' ? p.team : -1, rank: 1 + s.p.filter((q) => q.pts > p.pts).length, n: s.p.length } : null }

  private reload(i: number) { const p = this.state.p[i], g = GUNS[p.gun]; if (p.rel > 0 || p.ammo >= g.ammo) return; p.rel = g.rel; this.ev.push('rel', { a: i }); this.ctx.sound(p.id, 'rack') }
  /** Bắn vào đúng chỗ tâm ngắm đang chỉ. */
  private fire(i: number) {
    const s = this.state, p = s.p[i], G = GUNS[p.gun], rapid = p.pow === 'rapid'; if (s.phase !== 'play' || p.cd > 0 || p.rel > 0) return
    if (p.ammo < 1 && !rapid) { this.ev.push('dry', { a: i }); this.reload(i); return }
    p.cd = rapid ? 0.1 : G.cd; if (!rapid) p.ammo--; p.shots++; const wide = G.r + this.aid + (p.pow === 'big' ? 0.1 : 0), most = p.pow === 'big' ? 6 : G.hits
    const near = s.b.filter((b) => !b.st && b.y > -1.05).map((b) => ({ b, q: hypot((b.x - p.x) * ASP, b.y - p.y) - radius(b) })).filter((c) => c.q < wide + 0.012).sort((a, c) => (DUCK[a.b.k].bad ? 1 : 0) - (DUCK[c.b.k].bad ? 1 : 0) || a.q - c.q)
    // Nới tay chỉ giúp bắn trúng con cần bắn: con phải tha thì đạn phải chạm thật mới tính
    const got = near.filter((c) => !DUCK[c.b.k].bad || c.q < G.r * 0.4).slice(0, most); this.ev.push('shot', { a: i, x: p.x, y: p.y, b: got.length ? 1 : 0, z: p.gun })
    if (!got.length) { if (p.combo > 4) this.ev.push('lost', { a: i, x: p.x, y: p.y }); p.combo = 0 } else { p.hits++; for (const c of got) this.hit(i, c.b, G.dmg, c.q < -radius(c.b) * 0.55) }
    if (p.ammo < 1 && !rapid && this.bot(i)) this.reload(i)
  }
  private hit(i: number, b: Bird, dmg: number, bull = false) {
    const s = this.state, p = s.p[i], D = DUCK[b.k]; if (b.st) return; b.hp -= D.boss ? dmg * (bull ? 1.5 : 1) : dmg > 1 ? 9 : 1
    if (D.bad) { p.combo = 0; this.pay(i, D.p, b); b.st = 1; b.vy = 0.5; this.ev.push('oops', { a: i, x: b.x, y: b.y, b: b.k }); return }
    p.combo++; p.best = max(p.best, p.combo)
    if (b.hp > 0) { this.ev.push('tank', { a: i, x: b.x, y: b.y, b: b.k }); if (D.boss) this.pay(i, 25, b, false); return }
    b.st = 1; b.t = 0; b.vy = 0.45; b.vx *= 0.3; p.got++; this.pay(i, D.p + (bull ? 40 : 0), b); this.ev.push('hit', { a: i, x: b.x, y: b.y, b: b.k, z: b.d })
    if (b.k === 'qua') this.gift(i, b); if (b.k === 'bom') this.boom(i, b); if (D.boss) { for (const o of s.b) if (o !== b && !o.st) o.st = 2; this.ev.push('boss0', { x: b.x, y: b.y, a: i }) }
  }
  private pay(i: number, n: number, b: Bird, show = true) { const s = this.state, p = s.p[i], v = n < 0 ? n : Math.round((n * GUNS[p.gun].mul * comboMul(p.combo) * (p.pow === 'double' ? 2 : 1) * (s.x2 ? 2 : 1)) / 5) * 5; p.pts = max(0, p.pts + v); if (show) this.ev.push('pts', { a: i, x: b.x, y: b.y, b: v }) }
  private boom(i: number, b: Bird) { this.ev.push('boom', { x: b.x, y: b.y, z: b.d }); for (const o of [...this.state.b]) if (o !== b && !o.st && !DUCK[o.k].bad && hypot((o.x - b.x) * ASP, o.y - b.y) < 0.5 + (DUCK[o.k].boss ? radius(o) : 0)) this.hit(i, o, 5) }
  private gift(i: number, b: Bird) { const s = this.state, p = s.p[i], k = (['rapid', 'double', 'big', 'slow'] as const)[floor(this.r() * 4)]; if (k === 'slow') s.slow = POWER.slow.t; else { p.pow = k; p.pt = POWER[k].t; p.rel = 0; p.ammo = GUNS[p.gun].ammo } this.ev.push('gift', { a: i, x: b.x, y: b.y, b: k }) }

  // ---------- Vịt ra ----------
  add(k: Kind, x: number, y: number, d: number, vx: number, vy: number, lead = 0) { const D = DUCK[k], s = this.state, n = s.p.length, hp = D.boss ? Math.round((D.hp ?? 1) * n ** 0.85) : D.hp ?? 1, b: Bird = { id: ++this.ids, k, x, y, d, vx, vy, hp, max: hp, st: 0, t: 0, tx: 0, ty: 0 }; s.b.push(b); this.mv.set(b.id, { n: 0.5 + this.r() * 0.8, life: 6.5 + this.r() * 2.5, ph: this.r() * 6.28, lead }); return b }
  private spawn(k: Kind) {
    const S = this.S, f = S.fast ?? 1, D = DUCK[k], dir = this.r() < 0.5 ? 1 : -1, d = 15 + this.r() * 11
    if (k === 'bong') { this.add(k, this.r() * 1.7 - 0.85, -1.15, 15, 0, D.v * f); return }
    if (S.mode === 'row' && (k === 'go' || k === 'ga')) { const row = floor(this.r() * 3), q = row === 1 ? -1 : 1; this.add(k, -q * 1.12, [-0.5, -0.06, 0.38][row], 17 + row * 1.5, q * D.v * f * (1 + row * 0.18), 0); return }
    if (S.mode === 'dia') { const two = this.r() < 0.35; for (const q of two ? [dir, -dir] : [dir]) this.add('dia', -q * 1.08, -0.35 + this.r() * 0.3, 13 + this.r() * 7, q * (0.62 + this.r() * 0.35), 0.95 + this.r() * 0.3); return }
    if (k === 'me') { const y = -0.42 + this.r() * 0.75, m = this.add('me', -dir * 1.12, y, 17, dir * D.v * f, 0); for (let i = 1; i < 5; i++) this.add('con', -dir * (1.12 + i * 0.095), y - 0.05, 17, dir * D.v * f, 0, m.id); return }
    if (this.S.name === 'Đàn Di Cư' && k === 'vit' && this.r() < 0.5) { const y = 0.1 + this.r() * 0.5; for (let i = -2; i < 3; i++) { const b = this.add('le', -dir * (1.1 + abs(i) * 0.09), y + i * 0.1, 20, dir * 0.4 * f, 0); this.mv.get(b.id)!.n = 99 } return }
    const x = this.r() * 1.5 - 0.75; this.add(k, x, -0.82, d, dir * D.v * f * (0.6 + this.r() * 0.5), D.v * f * (0.9 + this.r() * 0.5))
  }
  step(dt: number) {
    const s = this.state; if (this.done) return; s.t += dt
    if (s.phase === 'ready') { this.aim(dt); s.wait = this.cams.step(dt); if (s.wait) s.t = min(s.t, 0.5); if (s.t > 4.2) { s.phase = 'play'; s.t = 0; this.ev.push('go') } return }
    if (s.phase === 'play') {
      s.left = max(0, s.left - dt); s.slow = max(0, s.slow - dt); this.flow(dt); this.fly(dt * (s.slow > 0 ? 0.35 : 1)); this.aim(dt)
      const won = this.S.boss && this.bossSeen && !s.b.some((b) => DUCK[b.k].boss && !b.st); if (s.left <= 0 || won) { s.phase = 'sum'; s.t = 0; s.slow = 0; for (const b of s.b) if (!b.st) b.st = 2; s.total = s.p.reduce((a, p, i) => a + p.pts - this.base[i], 0); s.pass = s.mode !== 'camp' ? 1 : this.S.boss ? (won ? (s.left > this.S.secs * 0.45 ? 3 : s.left > this.S.secs * 0.2 ? 2 : 1) : 0) : s.total >= s.quota * 1.7 ? 3 : s.total >= s.quota * 1.35 ? 2 : s.total >= s.quota ? 1 : 0; this.ev.push('sum', { a: s.pass }) }
      else s.total = s.p.reduce((a, p, i) => a + p.pts - this.base[i], 0)
      return
    }
    this.fly(dt); this.aim(dt); if (s.phase === 'sum' && s.t > (s.mode === 'camp' ? 5 : 5.5)) { if (s.round + 1 < s.rounds) this.open(s.round + 1); else this.finish() }
  }
  private flow(dt: number) {
    const s = this.state, S = this.S, n = s.p.length, el = S.secs - s.left
    if (S.boss && !this.bossSeen && el > 1.2) { this.bossSeen = true; this.add(S.boss, 0, 1.6, 24, DUCK[S.boss].v, 0); this.ev.push('boss', { a: S.boss }) }
    const cap = (S.mode === 'row' ? 15 : 7) + n * 1.6; if ((this.spawnT -= dt) <= 0) { this.spawnT = (0.7 + this.r() * 0.6) / (S.rate * (0.75 + 0.25 * n)) / (s.left < 10 ? 1.4 : 1); if (s.b.filter((b) => !b.st && b.k !== 'con').length < cap && s.left > 1.5) { let q = this.r() * S.pool.reduce((a, c) => a + c[1], 0), k = S.pool[0][0]; for (const [c, w] of S.pool) if ((q -= w) <= 0) { k = c; break } this.spawn(k) } }
    if (S.egg && (this.eggT -= dt) <= 0) { const from = s.b.filter((b) => !b.st && b.y > -0.5 && (DUCK[b.k].boss || b.k === 'vit' || b.k === 'mu')), o = from.find((b) => DUCK[b.k].boss) ?? from[floor(this.r() * from.length)]; this.eggT = o ? (S.boss ? 2.6 : 3.4) / (0.8 + n * 0.2) : 0.5; if (o) { const b = this.add('trung', o.x, o.y - 0.05, o.d - 1, 0, 0); b.tx = this.r() * 1.4 - 0.7; b.ty = this.r() * 1.1 - 0.5; this.ev.push('egg', { x: o.x, y: o.y }) } }
    if ((this.giftT -= dt) <= 0) { this.giftT = 13 + this.r() * 5; this.add('qua', this.r() * 1.3 - 0.65, 1.2, 15, 0, -DUCK.qua.v) }
    if (s.left < 5 && Math.ceil(s.left) !== Math.ceil(s.left + dt)) this.ev.push('tick')
  }
  private fly(dt: number) {
    const s = this.state, S = this.S
    for (const b of s.b) {
      const m = this.mv.get(b.id)!, D = DUCK[b.k]; b.t += dt
      if (b.st === 1) { if (b.k === 'trung' || b.k === 'dia' || b.k === 'bong' || b.k === 'bom' || b.k === 'qua') { if (b.t > 0.05) b.y = -9; continue } b.vy -= (D.boss ? 0.9 : 2.6) * dt; b.y += b.vy * dt; b.x += b.vx * dt; if (b.y < -0.8 && b.vy < 0) { this.ev.push('thud', { x: b.x, y: b.y, z: b.d, b: b.k }); b.y = -9 } continue }
      if (b.st === 2) { b.y += (0.5 + b.t * 0.02) * dt; b.x += b.vx * dt; if (b.y > 1.4 || b.k === 'trung') b.y = -9; continue }
      if (b.k === 'trung') { const q = 1.9, k = min(1, b.t / q); b.d += (3.2 - b.d) * min(1, dt * 1.9); b.x += (b.tx - b.x) * dt * 1.1; b.y += (b.ty - b.y) * dt * 1.1 + cos(k * 3.14) * 0.35 * dt; if (k >= 1) { s.splat.push({ id: b.id, x: b.x, y: b.y, t: 3 }); this.ev.push('splat', { x: b.x, y: b.y }); for (const p of s.p) p.combo = 0; b.y = -9 } continue }
      if (D.boss) { const k = b.hp / b.max, v = 1 + (1 - k) * 0.7; b.y += ((0.14 + sin(b.t * 1.3 * v) * 0.24) - b.y) * min(1, dt * 1.6); b.x += (sin(b.t * 0.75 * v + m.ph) * 0.72 - b.x) * min(1, dt * 1.4); b.vx = cos(b.t * 0.75 * v + m.ph) * 0.4; b.d = 22 + sin(b.t * 0.5) * 3; continue }
      if (b.k === 'dia') { b.vy -= 0.78 * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.y < -0.9 && b.vy < 0) b.y = -9; continue }
      if (b.k === 'qua' || b.k === 'bong') { b.y += b.vy * dt; b.x += sin(b.t * 1.7 + m.ph) * 0.09 * dt; if (b.y < -1.1 && b.vy < 0) b.y = -9; if (b.y > 1.3 && b.vy > 0) b.y = -9; continue }
      if (S.mode === 'row' && (b.k === 'go' || b.k === 'ga')) { b.x += b.vx * dt; if (abs(b.x) > 1.2) b.y = -9; continue }
      if (b.k === 'me' || b.k === 'con') { const lead = m.lead ? s.b.find((o) => o.id === m.lead) : null; if (m.lead && (!lead || lead.st) && !m.n) { /* mẹ rơi thì đàn con chạy toán loạn */ } if (m.lead && (!lead || lead.st)) b.y += 0.35 * dt; b.x += b.vx * dt; b.y += sin(b.t * 5 + m.ph) * 0.05 * dt; if (abs(b.x) > 1.75 || b.y > 1.3) b.y = -9; continue }
      // Vịt bay loạn: chốc chốc đổi hướng, hết giờ thì vút lên trời
      if ((m.n -= dt) <= 0 && b.t < m.life) { m.n = 0.55 + this.r() * 0.9; const v = D.v * (S.fast ?? 1), a = this.r() * 6.28; b.vx = cos(a) * v; b.vy = sin(a) * v * 0.7; if (b.y > 0.5) b.vy = -abs(b.vy); if (b.y < -0.2) b.vy = abs(b.vy) + 0.05; if (abs(b.x) > 0.7) b.vx = -sign(b.x) * abs(b.vx || v) }
      if (b.t < m.life) { if (abs(b.x) > 0.92 && m.n < 90) b.vx = -sign(b.x) * abs(b.vx); if (b.y > 0.85) b.vy = -abs(b.vy); if (b.y < -0.45 && b.t > 1.2) b.vy = abs(b.vy) } else { b.vy = min(0.9, b.vy + dt * 1.5) }
      b.x += b.vx * dt; b.y += b.vy * dt; if (b.t >= m.life && b.y > 1.2) { b.y = -9; this.ev.push('gone', { a: b.k }) } if (abs(b.x) > 1.5) b.y = -9
    }
    if (s.b.some((b) => b.y < -8)) { for (const b of s.b) if (b.y < -8) this.mv.delete(b.id); s.b = s.b.filter((b) => b.y > -8) }
    for (const q of s.splat) q.t -= dt; if (s.splat.some((q) => q.t <= 0)) s.splat = s.splat.filter((q) => q.t > 0)
  }
  private aim(dt: number) {
    const s = this.state
    s.p.forEach((p, i) => {
      p.cd = max(0, p.cd - dt); if (p.pt > 0 && (p.pt -= dt) <= 0) p.pow = ''; if (p.rel > 0 && (p.rel -= dt) <= 0) { p.rel = 0; p.ammo = GUNS[p.gun].ammo; this.ev.push('full', { a: i }) }
      if (!this.bot(i)) { const q = this.inp.get(p.id)!; p.x = q.x; p.y = q.y; if (q.h && p.pow === 'rapid') this.fire(i); return }
      const A = this.ai[i], L = this.lv; A.wait -= dt; let b = s.b.find((o) => o.id === A.tg && !o.st && o.y > -0.8)
      if (!b) { const c = s.b.filter((o) => !o.st && !DUCK[o.k].bad && o.y > -0.6 && abs(o.x) < 1); if (c.length && A.wait <= 0) { b = c.map((o) => ({ o, v: hypot((o.x - p.x) * ASP, o.y - p.y) - (o.k === 'trung' ? 1 : o.k === 'vang' ? 0.6 : o.k === 'qua' ? 0.4 : 0) + this.r() * 0.5 + (DUCK[o.k].boss ? 0 : this.ai.filter((z, j) => j !== i && z.tg === o.id && this.bot(j)).length * 0.7) })).sort((q, w) => q.v - w.v)[0].o; A.tg = b.id; A.t = 0; const e = (1 - L) * 0.16 + 0.015; A.ex = (this.r() - 0.5) * e * 2; A.ey = (this.r() - 0.5) * e * 2 } }
      if (!b) { p.x += (sin(s.t * 0.7 + i * 2) * 0.5 - p.x) * dt; p.y += (cos(s.t * 0.9 + i) * 0.3 - p.y) * dt; return }
      A.t += dt; const lead = 0.09, k = min(1, dt * (2.6 + L * 5)); p.x += (b.x + b.vx * lead + A.ex - p.x) * k; p.y += (b.y + b.vy * lead + A.ey - p.y) * k
      if (A.t > 0.5 - L * 0.3 && A.wait <= 0 && hypot((b.x - p.x) * ASP, b.y - p.y) < radius(b) + 0.06) { const e = (1 - L) * 0.16 + 0.015; this.fire(i); A.wait = 0.22 + (1 - L) * 0.7 + this.r() * 0.35; A.ex = (this.r() - 0.5) * e * 2; A.ey = (this.r() - 0.5) * e * 2; if (this.r() < 0.4) A.tg = -1 }
    })
  }
  private finish() {
    const s = this.state; this.done = true; s.phase = 'over'; const P = this.ctx.players, acc = (p: Hunter) => (p.shots ? Math.round((p.hits / p.shots) * 100) : 0), n = s.stage + 1
    for (const p of s.p) if (!P.find((q) => q.id === p.id)!.bot) { this.ctx.setSave('best', p.pts); this.ctx.setSave('combo', p.best) }
    const sum = [0, 1].map((t) => s.p.filter((p) => p.team === t).reduce((a, p) => a + p.pts, 0)), win = sum[0] >= sum[1] ? 0 : 1, order = [...s.p].sort((a, b) => (s.mode === 'team' ? Number(b.team === win) - Number(a.team === win) : 0) || b.pts - a.pts)
    if (s.mode === 'camp' && s.pass) this.ctx.setSave('s' + n, s.pass)
    const rows = order.map((p, k) => { const q = P.find((o) => o.id === p.id)!; return { id: p.id, name: q.name, color: q.color, rank: s.mode === 'camp' ? 1 : s.mode === 'team' ? (sum[0] === sum[1] || p.team === win ? 1 : 2) : 1 + order.filter((o) => o.pts > p.pts).length, detail: msg('{0} điểm, chuẩn {1}%, chuỗi {2}', p.pts, acc(p), p.best) } })
    this.ctx.end({ title: s.mode === 'camp' ? (s.pass ? msg('Qua màn {0}: {1}', n, '★'.repeat(s.pass)) : 'Vịt bay hết rồi!') : s.mode === 'team' ? (sum[0] === sum[1] ? 'Hai đội hoà!' : win ? 'Đội Xanh thắng!' : 'Đội Đỏ thắng!') : msg('{0} là trùm bắn vịt!', rows[0].name), rows, ...(s.mode === 'camp' && s.pass && n < STAGES.length ? { next: { stage: String(n + 1) } } : {}) })
  }
}
