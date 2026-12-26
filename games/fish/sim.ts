import { clamp, EventLog, msg, rng, type GameEvent, type GameHost, type HostCtx, type Rng, type Text } from '@arcade/sdk'
import { AMMO, BAIT_CD, BOSSES, DRIFT, FISH, H, NETS, REGIONS, seatOf, SHOT, SPEAR_CD, STAGES, W, type Drift, type Kind } from './data'

export interface Boat { id: string; team: number; x: number; y: number; up: boolean; /** Góc nòng, radian, trục y hướng xuống. */ a: number; pts: number; ammo: number; net: number; spear: number; bait: number; ult: number; stun: number; combo: number; ct: number; n: number; gold: number }
export interface Fi { id: number; k: Kind; x: number; y: number; a: number; hp: number; max: number; /** Trùm: 0 bơi, 1 lấy đà, 2 vỏ cứng. */ st: number; t: number; tg: number; need: number; ph: number }
export interface Sh { id: number; x: number; y: number; a: number; k: number; own: number }
export interface FishGame {
  mode: 'race' | 'team' | 'trip'; reg: number; stage: number; phase: 'ready' | 'play' | 'end' | 'over'; t: number; left: number; p: Boat[]; f: Fi[]; s: Sh[]; d: { id: number; k: Drift; x: number; y: number; hp: number }[]
  bait: { id: number; x: number; y: number; t: number; own: number }[]; freeze: number; x2: boolean; raft: number; got: number; goal: number; note: Text; ev: GameEvent[]
}
interface In { ax: number; ay: number; f: boolean; w: number; s: number; b: number; u: number; sw: number; ss: number; sb: number; su: number }
/** Phần chỉ luật chơi cần: hướng ra, kiểu lượn, ai đã bắn bao nhiêu. */
interface Mind { vx: number; tx: number; ty: number; wp: number; dart: number; by: number[]; thief: boolean; mv: number; slow: number; half: boolean }
interface AI { t: number; tg: number; err: number; a: number; fire: boolean }
const n1 = (v: any) => (Number.isFinite(v) ? clamp(v, -1, 1) : 0), turn = (a: number, b: number, m: number) => a + clamp(Math.atan2(Math.sin(b - a), Math.cos(b - a)), -m, m)
export const RAFT = 10
/** Sát hai mép sông thì chưa bắn được, để cá kịp bơi vào giữa. */
const EDGE = 2.6

export class FishSim implements GameHost<FishGame> {
  state: FishGame
  private r: Rng; private ev = new EventLog(); private inp = new Map<string, In>(); private off = new Set<string>(); private ids = 0; private mind = new Map<number, Mind>(); private ai: AI[] = []; private cd: number[] = []; private spawnT = 0; private waveT = 14; private hitS = new Map<number, Set<number>>(); private bounce = new Map<number, number>(); private queue: { t: number; k: Kind; x: number; y: number; a: number; wp: number }[] = []; private lv: number; private done = false; private bossAt = -1; private power: number
  constructor(private ctx: HostCtx) {
    const o = ctx.options, mode = (['race', 'team', 'trip'].includes(o.mode) ? o.mode : 'race') as FishGame['mode'], n = ctx.players.length, stage = clamp(Math.round(Number(o.stage) || 1), 1, STAGES.length), S = STAGES[stage - 1]; this.r = rng(ctx.seed)
    this.lv = { easy: 0.25, mid: 0.6, hard: 0.95 }[o.level ?? 'mid'] ?? 0.6; this.power = n ** 0.78
    const reg = mode === 'trip' ? S.reg : REGIONS[Number(o.reg)] ? Number(o.reg) : Math.floor(this.r() * REGIONS.length), left = mode === 'trip' ? S.time : (Number(o.time) || 3) * 60
    this.state = { mode, reg, stage, phase: 'ready', t: 0, left, p: ctx.players.map((p, i) => { const q = seatOf(i, n); this.inp.set(p.id, { ax: 0, ay: 0, f: false, w: 0, s: 0, b: 0, u: 0, sw: 0, ss: 0, sb: 0, su: 0 }); if (!p.online) this.off.add(p.id); this.ai.push({ t: this.r(), tg: -1, err: 0, a: 0, fire: false }); this.cd.push(0); return { id: p.id, team: mode === 'team' ? i % 2 : i, ...q, a: q.up ? Math.PI / 2 : -Math.PI / 2, pts: 0, ammo: AMMO, net: 0, spear: 0, bait: 0, ult: 0, stun: 0, combo: 0, ct: 0, n: 0, gold: 0 } }), f: [], s: [], d: [], bait: [], freeze: 0, x2: false, raft: 0, got: 0, goal: 0, note: '', ev: this.ev.list }
    const s = this.state; if (mode === 'trip') { const g = S.goal; s.note = msg('Chặng {0}', stage); if (g.t === 'pts') s.goal = Math.round(g.n * this.power); if (g.t === 'kind') s.goal = Math.round(g.n * n ** 0.55); if (g.t === 'raft') s.raft = RAFT; if (g.t === 'boss') this.bossAt = left - 3 } else { s.note = REGIONS[reg].name; this.bossAt = left * 0.45 }
    for (let i = 0; i < REGIONS[reg].n; i++) this.drift(3 + this.r() * (W - 6)); for (let i = 0; i < 8; i++) this.one(this.pick(), 4 + this.r() * (W - 8))
  }
  private bot(i: number) { const p = this.ctx.players[i]; return p.bot || this.off.has(p.id) }
  setOnline(id: string, on: boolean) { on ? this.off.delete(id) : this.off.add(id); const q = this.inp.get(id); if (q) q.f = false }
  input(id: string, d: any) { const q = this.inp.get(id); if (!q || !d) return; q.ax = n1(d.ax); q.ay = n1(d.ay); q.f = !!d.f; for (const [k, sk] of [['w', 'sw'], ['s', 'ss'], ['b', 'sb'], ['u', 'su']] as const) if (Number.isInteger(d[k])) { if (d[k] < q[sk]) q[sk] = 0; q[k] = Math.min(d[k], q[sk] + 2) } }
  snapshot() { return this.state }
  hud(id: string) { const s = this.state, p = s.p.find((q) => q.id === id); return p ? { pts: p.pts, ammo: Math.round(p.ammo / 3) * 3, net: p.net, spear: Math.ceil(p.spear), bait: Math.ceil(p.bait), ult: Math.round(p.ult * 20) / 20, stun: p.stun > 0, combo: p.combo, gold: p.gold > 0, team: s.mode === 'team' ? p.team : -1, rank: 1 + s.p.filter((q) => q.pts > p.pts).length } : null }

  // ---------- Cá ra ----------
  private pick(): Kind { const L = REGIONS[this.state.reg].pool, G = this.state.mode === 'trip' ? STAGES[this.state.stage - 1].goal : null; if (G?.t === 'kind' && this.r() < 0.3) return G.k; let q = this.r() * L.reduce((a, c) => a + c[1], 0); for (const [k, w] of L) if ((q -= w) <= 0) return k; return L[0][0] }
  private add(k: Kind, x: number, y: number, a: number, wp: number, thief = false) {
    const F = FISH[k], boss = !!F.boss, hp = boss ? Math.round(F.hp * this.power * (this.state.mode === 'trip' ? Math.min(1, 0.7 + this.state.p.length * 0.08) : 0.75)) : F.hp, f: Fi = { id: ++this.ids, k, x, y, a, hp, max: hp, st: 0, t: 0, tg: -1, need: 0, ph: 0 }
    this.state.f.push(f); this.mind.set(f.id, { vx: Math.cos(a) >= 0 ? 1 : -1, tx: Math.cos(a) >= 0 ? W + 4 : -4, ty: clamp(y + (this.r() - 0.5) * 9, 3, H - 3), wp, dart: 1 + this.r() * 3, by: this.state.p.map(() => 0), thief, mv: 0, slow: 0, half: false }); return f
  }
  private one(k: Kind, at?: number) {
    const L = this.r() < 0.5, x = at ?? (L ? -2 : W + 2), y = 3 + this.r() * (H - 6), a = L ? 0 : Math.PI, wp = this.r() * 6.28, c = L ? -1 : 1
    if (k === 'linh') { const n = 5 + Math.floor(this.r() * 5); for (let i = 0; i < n; i++) this.add(k, x + c * (i % 3) * 1.05 + (i > 5 ? c : 0), y + ((i * 0.8) % 2.4) - 1.2, a, wp) } else if (k === 'ro' || k === 'sac') { const n = 2 + Math.floor(this.r() * 2); for (let i = 0; i < n; i++) this.add(k, x + c * i * 1.3, y + (i % 2) * 1, a, wp) } else this.add(k, x, y, a, wp)
  }
  /** Cá về theo đàn, xếp thành hình. */
  private shoal() {
    const L = this.r() < 0.5, c = L ? -1 : 1, x0 = L ? -2 : W + 2, a = L ? 0 : Math.PI, kind = Math.floor(this.r() * 4), y = H / 2, wp = 0, q = (t: number, k: Kind, dx: number, dy: number) => this.queue.push({ t, k, x: x0 + c * dx, y: y + dy, a, wp }); this.ev.push('wave', { a: kind })
    if (kind === 0) for (let i = 0; i < 20; i++) q(0, 'linh', 3 + Math.cos(i * 0.314) * 3.6, Math.sin(i * 0.314) * 3.6), i || q(0, 'vang', 3, 0)
    else if (kind === 1) for (let i = 0; i < 9; i++) for (const s of [-1, 1]) q(i * 0.35, i % 3 ? 'ro' : 'sac', 0, s * (1.2 + i * 0.55))
    else if (kind === 2) for (let i = 0; i < 24; i++) q(i * 0.22, i % 8 === 7 ? 'tra' : 'linh', 0, Math.sin(i * 0.55) * 4.5)
    else for (let i = 0; i < 6; i++) q(i * 0.8, i === 3 ? 'oc' : 'loc', 0, (i % 3) * 3.6 - 3.6)
  }
  private drift(x?: number) { const R = REGIONS[this.state.reg], L = this.r() < 0.5; this.state.d.push({ id: ++this.ids, k: R.drift, x: x ?? (L ? -2 : W + 2), y: 5 + this.r() * (H - 10), hp: DRIFT[R.drift].hp }); this.dirs.set(this.ids, x !== undefined ? (this.r() < 0.5 ? 1 : -1) : L ? 1 : -1) }
  private dirs = new Map<number, number>()

  step(dt: number) {
    const s = this.state; if (this.done) return; s.t += dt
    if (s.phase === 'over') { this.swim(dt); if (s.t > 2.8) this.finish(); return }
    if (s.phase === 'ready') { this.swim(dt); s.p.forEach((_, i) => this.boat(i, dt, false)); if (s.t > 2.6) { s.phase = 'play'; s.t = 0; s.note = ''; this.ev.push('go') } return }
    s.left = Math.max(0, s.left - dt); s.freeze = Math.max(0, s.freeze - dt); this.flow(dt); this.swim(dt); s.p.forEach((_, i) => this.boat(i, dt, true)); this.shots(dt)
    for (const b of s.bait) b.t -= dt; if (s.bait.some((b) => b.t <= 0)) s.bait = s.bait.filter((b) => b.t > 0)
    this.judge()
  }
  private flow(dt: number) {
    const s = this.state, R = REGIONS[s.reg], n = s.p.length, G = s.mode === 'trip' ? STAGES[s.stage - 1].goal : null, boss = s.f.some((f) => FISH[f.k].boss)
    for (const q of [...this.queue]) if ((q.t -= dt) <= 0) { this.queue.splice(this.queue.indexOf(q), 1); this.add(q.k, q.x, q.y, q.a, q.wp) }
    if ((this.spawnT -= dt) <= 0) { const cap = (boss ? 11 : 21) + n * 2.6; this.spawnT = (0.8 - Math.min(0.5, n * 0.085)) * (0.6 + this.r() * 0.8); if (s.f.length < cap) this.one(this.pick()); if (G?.t === 'raft' && this.r() < 0.06 + n * 0.12 + s.stage * 0.005 * Math.sqrt(n)) { const L = this.r() < 0.5; this.add(this.r() < 0.25 ? 'tre' : 'loc', L ? -1.5 : W + 1.5, 3 + this.r() * (H - 6), L ? 0 : Math.PI, this.r() * 6, true) } }
    if ((this.waveT -= dt) <= 0) { this.waveT = 24 + this.r() * 8; if (!boss) this.shoal() }
    if (this.bossAt >= 0 && s.left <= this.bossAt) { this.bossAt = -1; const k = G?.t === 'boss' ? G.k : BOSSES[Math.floor(this.r() * BOSSES.length)], L = this.r() < 0.5; this.add(k, L ? -3 : W + 3, H / 2, L ? 0 : Math.PI, 0); this.ev.push('boss', { a: k }) }
    if (s.mode !== 'trip' && !s.x2 && s.left < 30) { s.x2 = true; this.ev.push('x2') }
    for (const d of s.d) d.x += DRIFT[d.k].s * (this.dirs.get(d.id) ?? 1) * dt; if (s.d.some((d) => d.x < -3 || d.x > W + 3)) s.d = s.d.filter((d) => d.x >= -3 && d.x <= W + 3); if (s.d.length < R.n && this.r() < dt * 0.25) this.drift()
  }
  private swim(dt: number) {
    const s = this.state; for (const f of [...s.f]) {
      const F = FISH[f.k], m = this.mind.get(f.id)!; f.t += dt; m.slow = Math.max(0, m.slow - dt); if (F.boss) { this.boss(f, m, dt); continue } if (s.freeze > 0) continue
      let sp = F.s, want = Math.atan2(m.ty - f.y, m.tx - f.x) + Math.sin(f.t * 1.3 + m.wp) * F.wig * 0.7, tr = 1.8; if (m.thief) { want = Math.atan2(H / 2 - f.y, W / 2 - f.x) + Math.sin(f.t * 2 + m.wp) * 0.4; sp *= 0.62; tr = 4; if (Math.hypot(f.x - W / 2, f.y - H / 2) < 1.8 && s.phase === 'play') { s.raft = Math.max(0, s.raft - 1); this.ev.push('steal', { x: f.x, y: f.y }); this.kill(f); continue } }
      const b = s.bait.find((q) => Math.hypot(q.x - f.x, q.y - f.y) < 6.5); if (b && !m.thief) { const d = Math.hypot(b.x - f.x, b.y - f.y); want = Math.atan2(b.y - f.y, b.x - f.x) + (d < 1.3 ? 1.4 : 0); tr = 5; sp *= d < 1.3 ? 0.7 : 1.25 }
      if (f.k === 'loc' || f.k === 'tom' || f.k === 'vang') { m.dart -= dt; if (m.dart < 0) sp *= 2.2; if (m.dart < -0.35) m.dart = 1.4 + this.r() * 2.4 }
      if (m.slow > 0) sp *= 0.45; if (f.y < 2) want = 0.5 * m.vx + (m.vx > 0 ? 0 : Math.PI); if (f.y > H - 2) want = -0.5 * m.vx + (m.vx > 0 ? 0 : Math.PI)
      f.a = turn(f.a, want, tr * dt); f.x += Math.cos(f.a) * sp * dt; f.y = clamp(f.y + Math.sin(f.a) * sp * dt, 1.4, H - 1.4); if (f.t > 4 && (f.x < -3.5 || f.x > W + 3.5) || f.t > 60) this.kill(f)
    }
  }
  private kill(f: Fi) { this.state.f = this.state.f.filter((q) => q !== f); this.mind.delete(f.id) }
  // Trùm: bơi quanh, thỉnh thoảng lấy đà. Bắn đủ mạnh lúc nó lấy đà thì chặn được đòn.
  private boss(f: Fi, m: Mind, dt: number) {
    const s = this.state, F = FISH[f.k], fast = f.k === 'rong' && f.ph ? 1.25 : 1
    if (f.k === 'rong' && !f.ph && f.hp < f.max * 0.5) { f.ph = 1; f.st = 0; m.mv = 1.5; this.ev.push('dragon', { x: f.x, y: f.y }) }
    if (s.phase !== 'play') { f.x += Math.cos(f.a) * dt; return }
    if (f.st === 1) { const p = s.p[f.tg]; f.a = turn(f.a, Math.atan2(p.y - f.y, p.x - f.x), 4 * dt); m.mv -= dt; if (f.need <= 0) { f.st = 0; m.mv = 3.5; m.slow = 2; this.ev.push('stop', { x: f.x, y: f.y, a: f.tg }) } else if (m.mv <= 0) { const L = f.k === 'sau' ? [f.tg] : s.p.map((q, i) => [Math.abs(q.x - p.x) + (q.up === p.up ? 0 : 99), i]).sort((a, b) => a[0] - b[0]).slice(0, f.ph ? 3 : 2).map((q) => q[1]); for (const i of L) { s.p[i].stun = f.k === 'sau' ? 3 : 2.4; s.p[i].combo = 0; this.ctx.vibrate(s.p[i].id, [160, 60, 160]) } if (s.mode === 'trip') s.left = Math.max(1, s.left - 4); this.ev.push('bite', { x: f.x, y: f.y, a: L, b: f.k }); f.st = 0; m.mv = 4 } return }
    if (f.st === 2) { m.mv -= dt; if (m.mv <= 0) { f.st = 0; m.mv = 3 + this.r() * 2 } } else if ((m.mv -= dt) <= (f.t < 5 ? -99 : 0)) {
      const shell = f.k === 'luontinh' ? 0.5 : f.k === 'rong' ? 0.25 : 0; if (this.r() < shell) { f.st = 2; m.mv = 1.8; this.ev.push('shell', { x: f.x, y: f.y }) } else { f.st = 1; f.tg = Math.floor(this.r() * s.p.length); m.mv = 2.6 / fast; f.need = f.max * (f.k === 'hochua' ? 0.075 : 0.055); this.ev.push('warn', { x: f.x, y: f.y, a: f.tg }) }
      if (f.k === 'luontinh' || f.k === 'hochua') for (let i = 0; i < 3; i++) this.add(f.k === 'luontinh' ? 'luon' : 'ro', f.x, f.y, this.r() * 6.28, this.r() * 6)
    }
    if (Math.hypot(m.tx - f.x, m.ty - f.y) < 2.4 || f.t < 0.1 || Math.abs(m.tx - W / 2) > W / 2) { m.tx = 5 + this.r() * (W - 10); m.ty = 4.5 + this.r() * (H - 9) }
    f.a = turn(f.a, Math.atan2(m.ty - f.y, m.tx - f.x) + Math.sin(f.t * 1.6) * F.wig * 0.5, 1.7 * dt); const sp = F.s * fast * (m.slow > 0 ? 0.4 : 1) * (s.freeze > 0 ? 0.5 : 1); f.x += Math.cos(f.a) * sp * dt; f.y = clamp(f.y + Math.sin(f.a) * sp * dt, 3, H - 3)
  }

  // ---------- Xuồng ----------
  private boat(i: number, dt: number, on: boolean) {
    const s = this.state, p = s.p[i], q = this.inp.get(p.id)!, bot = this.bot(i); p.spear = Math.max(0, p.spear - dt); p.bait = Math.max(0, p.bait - dt); p.gold = Math.max(0, p.gold - dt); this.cd[i] -= dt; p.ammo = Math.min(AMMO, p.ammo + 4.2 * dt); if (p.ct > 0 && (p.ct -= dt) <= 0) p.combo = 0
    let fire = q.f, sp = q.s > q.ss, bt = q.b > q.sb, ul = q.u > q.su; if (q.w > q.sw) p.net = (p.net + q.w - q.sw) % 3; q.sw = q.w; q.ss = q.s; q.sb = q.b; q.su = q.u; const up = p.up ? Math.PI / 2 : -Math.PI / 2
    let want = p.a; if (bot) { const A = this.brain(i, dt); want = A.a; fire = A.fire; sp = A.fire && p.spear <= 0 && this.r() < dt * 0.8 * this.lv; bt = p.bait <= 0 && this.r() < dt * 0.12; ul = p.ult >= 1 && this.r() < dt * 0.6 } else if (Math.hypot(q.ax, q.ay) > 0.25) { want = Math.atan2(q.ay, q.ax); if (Math.hypot(q.ax, q.ay) > 0.4) want = this.assist(p, want) }
    const off = Math.atan2(Math.sin(want - up), Math.cos(want - up)); p.a = turn(p.a, up + clamp(off, -1.45, 1.45), (bot ? 3 + this.lv * 4 : 16) * dt)
    if (p.stun > 0) { p.stun -= dt; return } if (!on) return
    if (fire && this.cd[i] <= 0) { let n = p.net; while (n > 0 && p.ammo < NETS[n].c) n--; if (p.ammo >= NETS[n].c) { p.ammo -= NETS[n].c; this.cd[i] = 0.2 + n * 0.05; this.shoot(p, i, n) } else { this.cd[i] = 0.3; this.ev.push('dry', { a: i }) } }
    if (sp && p.spear <= 0) { p.spear = SPEAR_CD; this.shoot(p, i, 3) }
    if (bt && p.bait <= 0) { p.bait = BAIT_CD; let d = 8; const f = this.aimed(p, p.a, 0.2); if (f) d = Math.hypot(f.x - p.x, f.y - p.y); s.bait.push({ id: ++this.ids, x: clamp(p.x + Math.cos(p.a) * d, 2, W - 2), y: clamp(p.y + Math.sin(p.a) * d, 3, H - 3), t: 4.5, own: i }); this.ev.push('bait', { x: p.x, y: p.y, a: i }) }
    if (ul && p.ult >= 1) { p.ult = 0; const L = s.f.filter((f) => f.x > EDGE && f.x < W - EDGE).sort((a, b) => b.hp - a.hp).slice(0, 9); this.ev.push('storm', { a: i, b: L.map((f) => [f.x, f.y]) }); for (const f of L) this.hurt(f, FISH[f.k].boss ? 22 : 16, i, true) }
  }
  private shoot(p: Boat, i: number, k: number) { const id = ++this.ids; this.state.s.push({ id, x: p.x + Math.cos(p.a) * 1.5, y: p.y + Math.sin(p.a) * 1.5, a: p.a, k, own: i }); this.bounce.set(id, k === 3 ? 0 : 2); this.ev.push(k === 3 ? 'spear' : 'shoot', { x: p.x, y: p.y, a: i, b: k }) }
  private aimed(p: Boat, a: number, w: number) { let b: Fi | null = null, best = w; for (const f of this.state.f) { const d = Math.hypot(f.x - p.x, f.y - p.y); if (f.x < EDGE || f.x > W - EDGE) continue; const e = Math.abs(Math.atan2(Math.sin(Math.atan2(f.y - p.y, f.x - p.x) - a), Math.cos(Math.atan2(f.y - p.y, f.x - p.x) - a))) - FISH[f.k].r / Math.max(2, d) * 0.5; if (e < best) { best = e; b = f } } return b }
  /** Chỗ cá sẽ tới khi đạn bay đến nơi. */
  private lead(p: Boat, f: Fi) { const t = Math.hypot(f.x - p.x, f.y - p.y) / SHOT, v = this.state.freeze > 0 ? 0 : FISH[f.k].s * (f.st === 1 ? 0 : 1); return Math.atan2(f.y + Math.sin(f.a) * v * t - p.y, f.x + Math.cos(f.a) * v * t - p.x) }
  private assist(p: Boat, a: number) { const f = this.aimed(p, a, 0.085); return f ? a + clamp(Math.atan2(Math.sin(this.lead(p, f) - a), Math.cos(this.lead(p, f) - a)), -0.12, 0.12) : a }
  private brain(i: number, dt: number) {
    const s = this.state, p = s.p[i], A = this.ai[i], G = s.mode === 'trip' ? STAGES[s.stage - 1].goal : null; let f = s.f.find((q) => q.id === A.tg)
    if ((A.t -= dt) <= 0 || !f || f.x < EDGE || f.x > W - EDGE) { A.t = 0.7 + this.r() * (1.8 - this.lv); let b = -1e9; f = undefined; for (const q of s.f) { if (q.x < EDGE || q.x > W - EDGE || (q.st === 2)) continue; const F = FISH[q.k], d = Math.hypot(q.x - p.x, q.y - p.y); let v = (F.boss ? (G ? 6 : 2.5) + (q.st === 1 ? 6 : 0) : F.v / Math.sqrt(F.hp)) - d * 0.22 + this.r() * (4 - 3 * this.lv); if (G?.t === 'kind' && q.k === G.k) v += 8; if (this.mind.get(q.id)?.thief) v += 14; if (v > b) { b = v; f = q } } A.tg = f?.id ?? -1; A.err = (this.r() - 0.5) * (0.26 - this.lv * 0.21); p.net = f && FISH[f.k].hp > 8 && p.ammo > 24 ? 2 : p.ammo > 34 ? 1 : 0 }
    A.fire = !!f && this.r() < 0.5 + this.lv * 0.5; if (f) A.a = this.lead(p, f) + A.err; return A
  }

  // ---------- Đạn ----------
  private shots(dt: number) {
    const s = this.state, out = new Set<Sh>()
    for (const b of s.s) for (let k = 0; k < 2 && !out.has(b); k++) {
      const v = (b.k === 3 ? 30 : SHOT) * dt * 0.5; b.x += Math.cos(b.a) * v; b.y += Math.sin(b.a) * v; const p = s.p[b.own]
      if (b.x < 0 || b.x > W || b.y < 0 || b.y > H) { const n = this.bounce.get(b.id) ?? 0; if (n <= 0) { out.add(b); break } this.bounce.set(b.id, n - 1); if (b.x < 0 || b.x > W) b.a = Math.PI - b.a; else b.a = -b.a; b.x = clamp(b.x, 0, W); b.y = clamp(b.y, 0, H) }
      const d = s.d.find((q) => Math.hypot(q.x - b.x, q.y - b.y) < DRIFT[q.k].r); if (d && b.k !== 3) { if (DRIFT[d.k].hp) { d.hp -= NETS[b.k].d; if (d.hp <= 0) { s.d = s.d.filter((q) => q !== d); this.ev.push('clear', { x: d.x, y: d.y, a: d.k }); p.ammo = Math.min(AMMO, p.ammo + 6) } } this.ev.push('tock', { x: b.x, y: b.y }); out.add(b); break }
      const f = s.f.find((q) => q.x > EDGE && q.x < W - EDGE && Math.hypot(q.x - b.x, q.y - b.y) < FISH[q.k].r + 0.16 && !(b.k === 3 && this.hitS.get(b.id)?.has(q.id))); if (!f) continue
      if (b.k === 3) { let S = this.hitS.get(b.id); if (!S) this.hitS.set(b.id, (S = new Set())); S.add(f.id); this.hurt(f, 13, b.own, true); this.ev.push('stab', { x: b.x, y: b.y }); if (FISH[f.k].boss) out.add(b); continue }
      const N = NETS[b.k]; this.ev.push('net', { x: b.x, y: b.y, a: b.own, b: b.k }); out.add(b); for (const q of [...s.f]) { const d = Math.hypot(q.x - b.x, q.y - b.y) - FISH[q.k].r; if (q === f || (d < N.r && q.x > EDGE && q.x < W - EDGE)) { const m = this.mind.get(q.id); if (m) m.slow = Math.max(m.slow, 0.4); this.hurt(q, N.d * (q === f ? 1 : 0.45), b.own) } }
    }
    if (out.size) { s.s = s.s.filter((b) => !out.has(b)); for (const b of out) { this.bounce.delete(b.id); this.hitS.delete(b.id) } }
  }
  private hurt(f: Fi, d: number, i: number, pierce = false) {
    const m = this.mind.get(f.id), F = FISH[f.k], s = this.state; if (!m || f.hp <= 0) return; if (f.st === 2) { this.ev.push('tock', { x: f.x, y: f.y }); return } if (f.k === 'cua' && !pierce) d *= 0.6; if (f.k === 'rua' && !pierce) d *= 0.75
    const real = Math.min(f.hp, d); m.by[i] += real; f.hp -= d; if (f.st === 1) f.need -= d; if (F.boss && f.hp > 0 && real > 0) s.p[i].ult = Math.min(1, s.p[i].ult + real * 0.0011); if (f.hp > 0.001) return
    f.hp = 0; this.kill(f); const p = s.p[i]; p.combo = p.ct > 0 ? p.combo + 1 : 1; p.ct = 2.2; p.n++; const tot = m.by.reduce((a, c) => a + c, 0) || 1, k = (s.x2 ? 2 : 1), got: number[] = m.by.map((b, j) => { const q = s.p[j]; return b > 0 ? Math.max(1, Math.round(((F.v * b) / tot) * k * (q.gold > 0 ? 1.5 : 1) * (j === i ? 1 + Math.min(0.5, (p.combo - 1) * 0.05) : 1))) : 0 })
    got.forEach((g, j) => { if (!g) return; const q = s.p[j]; q.pts += g; q.ammo = Math.min(AMMO, q.ammo + (F.v * m.by[j]) / tot * 0.3); q.ult = Math.min(1, q.ult + ((F.v * m.by[j]) / tot) / 170) }); this.ev.push('catch', { x: f.x, y: f.y, a: [f.k, i, f.a], b: got }); this.ctx.vibrate(p.id, F.v > 60 ? 60 : 15)
    if (s.mode === 'trip') { const G = STAGES[s.stage - 1].goal; if (G.t === 'pts') s.got += got.reduce((a, c) => a + c, 0); else if (G.t === 'kind' && G.k === f.k) s.got++; else if (G.t === 'boss' && F.boss) s.got = 1 }
    if (f.k === 'vang') { p.gold = 8; this.ev.push('gold', { a: i }) } if (f.k === 'rua') { s.freeze = 4; this.ev.push('freeze', { x: f.x, y: f.y }) }
    if (f.k === 'oc') { this.ev.push('boom', { x: f.x, y: f.y }); for (const q of [...s.f]) if (Math.hypot(q.x - f.x, q.y - f.y) < 3.6 + FISH[q.k].r) this.hurt(q, 12, i, true) }
    if (f.k === 'dien') { const L: Fi[] = []; let c: { x: number; y: number } = f; for (let n = 0; n < 6; n++) { const q = s.f.filter((o) => !L.includes(o)).sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))[0]; if (!q || Math.hypot(q.x - c.x, q.y - c.y) > 6) break; L.push(q); c = q } this.ev.push('chain', { b: [[f.x, f.y], ...L.map((q) => [q.x, q.y])] }); for (const q of L) this.hurt(q, 9, i, true) }
  }
  private judge() {
    const s = this.state, G = s.mode === 'trip' ? STAGES[s.stage - 1].goal : null, stop = (n: Text, ok: boolean) => { s.phase = 'over'; s.t = 0; s.note = n; this.ev.push(ok ? 'win' : 'lose') }
    if (!G) { if (s.left <= 0) stop('Hết giờ, kéo lưới!', true); return }
    if (G.t === 'raft') { if (s.raft <= 0) stop('Bè cá trống trơn!', false); else if (s.left <= 0) { this.won = true; stop('Giữ được bè cá!', true) } return }
    if (G.t === 'boss' ? s.got > 0 : s.got >= s.goal) { this.won = true; stop(msg('Qua chặng {0}!', s.stage), true) } else if (s.left <= 0) stop('Hết giờ mất rồi!', false)
  }
  private won = false
  /** Sao của chặng: giữ bè theo số cá còn, chặng khác theo giờ còn dư. */
  stars() { const s = this.state, S = STAGES[s.stage - 1]; if (!this.won) return 0; const q = S.goal.t === 'raft' ? s.raft / RAFT : s.left / S.time; return S.goal.t === 'raft' ? (q >= 0.9 ? 3 : q >= 0.5 ? 2 : 1) : q > 0.4 ? 3 : q > 0.18 ? 2 : 1 }
  private finish() {
    this.done = true; const s = this.state, P = this.ctx.players, row = (i: number, rank: number) => ({ id: P[i].id, name: P[i].name, color: P[i].color, rank, detail: msg('{0} điểm, {1} con', s.p[i].pts, s.p[i].n) })
    if (s.mode === 'trip') { const n = this.stars(); if (n) { this.ctx.setSave('s' + s.stage, n, 'max'); this.ctx.setSave('f', s.stage, 'max') } const nx = n ? Math.min(STAGES.length, s.stage + 1) : s.stage, rows = s.p.map((p, i) => row(i, 1 + s.p.filter((q) => q.pts > p.pts).length)).sort((a, b) => a.rank - b.rank); this.ctx.end({ title: !n ? msg('Chưa qua chặng {0}', s.stage) : s.stage === STAGES.length ? 'Trọn một mùa nước nổi!' : msg('Qua chặng {0}: {1}', s.stage, '★'.repeat(n) + '☆'.repeat(3 - n)), rows, next: n && s.stage === STAGES.length ? undefined : { ...this.ctx.options, stage: String(nx) }, nextText: n ? 'Chặng kế' : 'Thử lại chặng này' }); return }
    const sc = (i: number) => (s.mode === 'team' ? s.p.filter((q) => q.team === s.p[i].team).reduce((a, q) => a + q.pts, 0) : s.p[i].pts), rows = P.map((_, i) => row(i, 1 + (s.mode === 'team' ? (sc(i) < Math.max(...P.map((_, k) => sc(k))) ? 1 : 0) : P.filter((_, k) => sc(k) > sc(i)).length))).sort((a, b) => a.rank - b.rank), T = [0, 1].map((t) => s.p.filter((q) => q.team === t).reduce((a, q) => a + q.pts, 0))
    this.ctx.end({ title: s.mode === 'team' ? (T[0] === T[1] ? 'Hai đội bằng cá!' : T[1] > T[0] ? 'Đội Xanh thắng!' : 'Đội Đỏ thắng!') : msg('{0} đầy khoang cá!', rows[0].name), rows })
  }
}
