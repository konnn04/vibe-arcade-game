import { clamp, damp, EventLog, msg, rng, round, shuffle, type GameEvent, type GameHost, type HostCtx, type Rng, type Text } from '@arcade/sdk'
import { BOSS, FLOORS, GUNS, MAPS, type Block, type Wp } from './maps'

export interface Pl { id: string; team: number; x: number; y: number; f: 1 | -1; a: number; hp: number; max: number; w: Wp; ammo: number; g: boolean; mv: number; vy: number; wall: number; swing: number; /** Đang giơ khiên. */ bl: boolean; /** Sức khiên 0..1. */ sh: number; st: number; alive: boolean; big: number }
export interface Shot { id: number; x: number; y: number; a: number; w: Wp; /** Vũ khí bị ném đi. */ th?: boolean }
export interface Pick { id: number; x: number; y: number; w: Wp }
export interface StickGame { mode: 'ffa' | 'team' | 'tower'; map: number; round: number; phase: 'ready' | 'play' | 'end' | 'over'; t: number; p: Pl[]; b: [number, number, number][]; shots: Shot[]; picks: Pick[]; lava: number; wins: number[]; need: number; kills: Record<string, number>; floor: number; left: number; lives: number; note: Text; ev: GameEvent[] }
interface In { mx: number; my: number; ax: number; ay: number; fire: boolean; g: boolean; j: number; t: number; sj: number; st: number }
interface B { vx: number; vy: number; cd: number; coy: number; on: number; by: string; byT: number; up: number; buf: number; think: number; plan: In; bot: boolean; lv: number; broke: number; combo: number; stuck: number; lx: number }
interface SB { vx: number; vy: number; own: string; team: number; dmg: number; life: number; g: number; ammo: number; hit: Set<string> }
const G = 34, W = 0.3, H = 1.7, JUMP = 13.6, RUN = 7.2
const blank = (): In => ({ mx: 0, my: 0, ax: 0, ay: 0, fire: false, g: false, j: 0, t: 0, sj: 0, st: 0 })
export const FALL = -7

export class StickSim implements GameHost<StickGame> {
  state: StickGame
  private r: Rng; private ev = new EventLog(); private inp = new Map<string, In>(); private off = new Set<string>(); private b = new Map<string, B>(); private sb = new Map<number, SB>(); private pv = new Map<number, { vy: number; vx: number; ammo: number; t: number }>()
  private bb: { x: number; y: number; vx: number; vy: number; dx: number; dy: number; t: number; hp: number }[] = []; private ids = 0; private drop = 1; private bag: number[] = []; private skill: number; private queue: { boss: boolean }[] = []; private done = false; private clock = 0; private foes = 0
  constructor(private ctx: HostCtx) {
    const o = ctx.options, mode = (['ffa', 'team', 'tower'].includes(o.mode) ? o.mode : 'ffa') as StickGame['mode']; this.r = rng(ctx.seed); this.skill = { easy: 0.25, mid: 0.55, hard: 0.9 }[o.level ?? 'mid'] ?? 0.55
    for (const p of ctx.players) { this.inp.set(p.id, blank()); if (!p.online) this.off.add(p.id) }
    this.state = { mode, map: 0, round: 0, phase: 'ready', t: 0, p: [], b: [], shots: [], picks: [], lava: -9, wins: mode === 'team' ? [0, 0] : ctx.players.map(() => 0), need: mode === 'tower' ? FLOORS : Number(o.need) || 8, kills: Object.fromEntries(ctx.players.map((p) => [p.id, 0])), floor: clamp(Number(o.floor) || 1, 1, FLOORS), left: 0, lives: 3, note: '', ev: this.ev.list }
    this.next()
  }
  private bot(id: string) { return this.off.has(id) || !this.inp.has(id) || !!this.ctx.players.find((p) => p.id === id)?.bot }
  setOnline(id: string, on: boolean) { on ? this.off.delete(id) : this.off.add(id); const q = this.inp.get(id); if (q) { const { j, t, sj, st } = q; Object.assign(q, blank(), { j, t, sj, st }) } }
  input(id: string, d: any) {
    const q = this.inp.get(id); if (!q || !d) return
    const n = (v: any) => (Number.isFinite(v) ? clamp(v, -1, 1) : 0); q.mx = n(d.mx); q.my = n(d.my); q.ax = n(d.ax); q.ay = n(d.ay); q.fire = !!d.fire; q.g = !!d.g
    if (Number.isInteger(d.j)) { if (d.j < q.sj) q.sj = 0; q.j = Math.min(d.j, q.sj + 2) }
    if (Number.isInteger(d.t)) { if (d.t < q.st) q.st = 0; q.t = Math.min(d.t, q.st + 1) }
  }
  snapshot() { return this.state }
  hud(id: string) { const s = this.state, p = s.p.find((q) => q.id === id), i = this.ctx.players.findIndex((q) => q.id === id); return { hp: Math.ceil(p?.hp ?? 0), max: p?.max ?? 100, w: p?.w ?? 'fist', ammo: p?.ammo ?? 0, sh: Math.round((p?.sh ?? 1) * 10) / 10, alive: !!p?.alive, wins: s.mode === 'tower' ? s.floor : s.wins[s.mode === 'team' ? i % 2 : i], need: s.need, kills: s.kills[id] ?? 0, tower: s.mode === 'tower', team: s.mode === 'team' ? i % 2 : -1 } }

  // ---------- Ván ----------
  private next() {
    const s = this.state; if (!this.bag.length) this.bag = shuffle(this.r, MAPS.map((_, i) => i))
    s.map = s.mode === 'tower' ? (s.floor * 7 + 3) % MAPS.length : (this.bag.pop() as number); if (s.mode !== 'tower' && !this.ctx.options.need && s.round === 0) s.map = 0
    s.round++; s.phase = 'ready'; s.t = 0; s.lava = -9; s.shots = []; s.picks = []; this.sb.clear(); this.pv.clear(); this.drop = 0.6; this.clock = 0; const m = MAPS[s.map]
    this.bb = m.b.map((b) => ({ x: b.x, y: b.y, vx: 0, vy: 0, dx: 0, dy: 0, t: 0, hp: 1 })); this.poseBlocks(0, true); s.b = this.bb.map((b) => [b.x, b.y, 1])
    const P = this.ctx.players, off = Math.floor(this.r() * 4) * 2; s.p = P.map((p, i) => this.mk(p.id, s.mode === 'ffa' ? i : s.mode === 'team' ? i % 2 : 0, m.sp[(s.mode === 'ffa' ? i + off : i) % m.sp.length], 100, 1, this.skill))
    if (s.mode === 'tower') { const f = s.floor, boss = f % 5 === 0, n = Math.min(2 + Math.floor(f * 0.4) + Math.round((P.length - 1) * 1.2), 14); this.queue = Array.from({ length: boss ? Math.ceil(n / 2) : n }, () => ({ boss: false })); if (boss) this.queue.unshift({ boss: true }); this.foes = 0; s.left = this.queue.length; s.note = boss ? BOSS[f / 5 - 1] : msg('Tầng {0}', f) } else s.note = m.name
    this.ev.push('round')
  }
  private mk(id: string, team: number, q: [number, number], hp: number, big: number, lv: number): Pl {
    this.b.set(id, { vx: 0, vy: 0, cd: 0, coy: 0, on: -1, by: '', byT: 0, up: 9, buf: 0, think: this.r() * 0.3, plan: blank(), bot: !this.inp.has(id), lv, broke: 0, combo: 0, stuck: 0, lx: 0 })
    return { id, team, x: q[0], y: q[1] + 0.01, f: q[0] > 0 ? -1 : 1, a: q[0] > 0 ? Math.PI : 0, hp, max: hp, w: 'fist', ammo: 0, g: true, mv: 0, vy: 0, wall: 0, swing: 0, bl: false, sh: 1, st: 0, alive: true, big }
  }
  private poseBlocks(dt: number, first = false) {
    const m = MAPS[this.state.map]
    m.b.forEach((b, i) => { const o = this.bb[i]; if (!b.m) { o.dx = o.dy = 0; return } const a = (this.clock / b.m[2] + b.m[3]) * Math.PI * 2, x = b.x + Math.sin(a) * b.m[0], y = b.y + Math.sin(a) * b.m[1] - (b.hang ? Math.abs(Math.cos(a)) * 0.35 : 0); o.dx = first ? 0 : x - o.x; o.dy = first ? 0 : y - o.y; o.x = x; o.y = y })
    void dt
  }
  /** Khối i còn đứng được không. */
  private live(i: number) { const k = MAPS[this.state.map].b[i].k; return this.bb[i].hp > 0 && k !== 'lava' && k !== 'saw' && k !== 'spike' }

  step(dt: number) {
    const s = this.state; if (s.phase === 'over' && this.done) return
    s.t += dt; const m = MAPS[s.map]
    if (s.phase !== 'ready') this.clock += dt
    this.poseBlocks(dt); if (s.phase !== 'ready') this.boxes(dt)
    if (s.phase === 'ready') { if (s.t > (s.mode === 'tower' ? 1.4 : 0.9)) { s.phase = 'play'; s.t = 0; this.ev.push('go') } }
    else if (s.phase === 'end') { if (s.t > 1.5) { if (this.won()) return void this.finish(); this.next(); return } }
    else if (s.phase === 'over') { if (s.t > 2.4) this.finish(); return }
    if (s.phase === 'play') { this.supply(dt); if (s.mode === 'tower') this.gang(dt); if (s.t > (s.mode === 'tower' ? 95 : 40)) { if (s.lava < -8.9) { this.ev.push('lava'); s.lava = -4 } s.lava = Math.min(s.lava + dt * (s.mode === 'tower' ? 0.12 : 0.5), 12) } }
    if (s.phase !== 'ready') for (const p of s.p) if (p.alive) this.move(p, dt)
    this.fly(dt); this.lie(dt)
    s.b = this.bb.map((b, i) => [round(b.x, 1000), round(b.y, 1000), m.b[i].k === 'crumb' ? (b.hp <= 0 ? 0 : b.t > 0 ? 0.5 : 1) : 1])
    if (s.phase === 'play') this.judge()
  }
  private won() { const s = this.state; return s.mode !== 'tower' && s.wins.some((w) => w >= s.need) }
  private judge() {
    const s = this.state, up = s.p.filter((p) => p.alive)
    if (s.mode === 'tower') {
      s.left = this.queue.length + up.filter((p) => p.team === 9).length
      if (!s.left) { s.phase = 'end'; s.t = 0; s.note = msg('Qua tầng {0}!', s.floor); this.ev.push('win'); this.ctx.setSave('f', s.floor, 'max'); if (s.floor >= FLOORS) { s.phase = 'over'; s.note = 'Lên tới đỉnh tháp!' } else s.floor++; if (s.floor % 5 === 1) s.lives = Math.min(5, s.lives + 1); return }
      if (!up.some((p) => p.team === 0)) { s.lives--; s.t = 0; this.ev.push('lose'); if (s.lives <= 0) { s.phase = 'over'; s.note = msg('Dừng ở tầng {0}', s.floor) } else { s.phase = 'end'; s.note = msg('Gục rồi! Còn {0} mạng', s.lives) } }
      return
    }
    const teams = new Set(up.map((p) => p.team)); if (teams.size > 1 || (s.p.length < 2 && s.t < 60)) return
    s.phase = 'end'; s.t = 0; const t = [...teams][0]
    if (t === undefined) s.note = 'Cùng ngã, hoà!'; else { s.wins[t]++; s.note = s.mode === 'team' ? (t ? 'Đội Xanh ăn điểm!' : 'Đội Đỏ ăn điểm!') : msg('{0} thắng ván!', this.ctx.players[t].name); this.ev.push('win', { a: t }) }
  }
  private finish() {
    if (this.done) return; this.done = true; const s = this.state, P = this.ctx.players; s.phase = 'over'
    if (s.mode === 'tower') { const ok = s.floor >= FLOORS && s.lives > 0, rows = [...P].sort((a, b) => s.kills[b.id] - s.kills[a.id]).map((p, i) => ({ id: p.id, name: p.name, color: p.color, rank: i + 1, detail: msg('hạ {0}', s.kills[p.id]) })); this.ctx.end({ title: ok ? 'Lên tới đỉnh tháp!' : msg('Dừng ở tầng {0}', s.floor), rows, ...(ok ? {} : { next: { ...this.ctx.options, floor: String(Math.floor((s.floor - 1) / 5) * 5 + 1) }, nextText: 'Leo lại' }) }); return }
    const sc = (i: number) => s.wins[s.mode === 'team' ? i % 2 : i], rows = P.map((p, i) => ({ id: p.id, name: p.name, color: p.color, rank: 1 + P.filter((_, k) => sc(k) > sc(i)).length, detail: msg('{0} ván, hạ {1}', sc(i), s.kills[p.id]) })).sort((a, b) => a.rank - b.rank || s.kills[b.id] - s.kills[a.id])
    this.ctx.end({ title: s.mode === 'team' ? (s.wins[1] > s.wins[0] ? 'Đội Xanh thắng!' : 'Đội Đỏ thắng!') : msg('{0} vô địch!', rows[0].name), rows })
  }

  // ---------- Đồ rơi, địch, thùng ----------
  private roll(): Wp { const L = Object.entries(GUNS).filter(([, g]) => g.w) as [Wp, (typeof GUNS)['fist']][]; let q = this.r() * L.reduce((a, [, g]) => a + g.w, 0); for (const [k, g] of L) if ((q -= g.w) <= 0) return k; return 'pistol' }
  private put(w: Wp, x: number, y: number, ammo = GUNS[w].ammo, vx = 0, vy = 0, t = 0) { const id = ++this.ids; this.state.picks.push({ id, x, y, w }); this.pv.set(id, { vx, vy, ammo, t }) }
  private supply(dt: number) {
    const s = this.state; if ((this.drop -= dt) > 0 || s.picks.length > 7) return
    this.drop = (s.mode === 'tower' ? 3.4 : 2.6) * (0.7 + this.r() * 0.6) / Math.max(1, s.p.filter((p) => p.alive).length / 4)
    const L = MAPS[s.map].b.map((b, i) => ({ b, i })).filter(({ b, i }) => this.live(i) && b.k !== 'bounce' && b.k !== 'box' && this.bb[i].y > s.lava), q = L[Math.floor(this.r() * L.length)]; if (!q) return
    this.put(this.roll(), this.bb[q.i].x + (this.r() - 0.5) * q.b.w * 0.7, 15)
  }
  private gang(dt: number) {
    const s = this.state, up = s.p.filter((p) => p.alive && p.team === 9).length, cap = 2 + Math.floor(this.ctx.players.length * 0.6) + Math.floor(s.floor / 9); void dt
    if (!this.queue.length || up >= cap || s.t < this.foes * 0.7) return
    const q = this.queue.shift()!, m = MAPS[s.map], L = m.sp.map((v) => ({ v, d: Math.min(...s.p.filter((p) => p.alive && p.team === 0).map((p) => Math.hypot(p.x - v[0], p.y - v[1])), 99) })).sort((a, b) => b.d - a.d), at = L[Math.floor(this.r() * 3)].v, f = s.floor, P = this.ctx.players.length, lv = clamp(0.05 + f * 0.026 + (this.skill - 0.55) * 0.5, 0.05, 0.95)
    const e = this.mk('e' + ++this.foes, 9, [at[0], at[1] + 7], q.boss ? 170 + f * 9 + P * 55 : 28 + f * 2, q.boss ? 1.7 : 1, lv); e.g = false; if (q.boss) { e.w = (['bat', 'sword', 'rocket', 'shotgun'] as Wp[])[f / 5 - 1]; e.ammo = 999 } else if (this.r() < 0.15 + f * 0.03) { e.w = this.roll(); e.ammo = GUNS[e.w].ammo } s.p.push(e); this.ev.push('drop', { x: e.x, y: e.y })
    s.p = s.p.filter((p) => p.alive || p.team !== 9 || s.p.indexOf(p) > s.p.length - 12)
  }
  private boxes(dt: number) {
    const m = MAPS[this.state.map]
    m.b.forEach((b, i) => {
      const o = this.bb[i]
      if (b.k === 'crumb' && o.t > 0 && o.hp > 0 && (o.t += dt) > 0.75) { o.hp = 0; o.t = 0; this.ev.push('break', { x: o.x, y: o.y }) } else if (b.k === 'crumb' && o.hp <= 0 && (o.t += dt) > 6) { o.hp = 1; o.t = 0 }
      if (b.k !== 'box') return
      o.vy = Math.max(-20, o.vy - G * dt); o.vx = damp(o.vx, 0, 5, dt); const y0 = o.y, x0 = o.x; o.x += o.vx * dt; o.y += o.vy * dt
      for (let k = 0; k < m.b.length; k++) if (k !== i && this.live(k)) { const q = m.b[k], w = this.bb[k]; if (Math.abs(o.x - w.x) >= (b.w + q.w) / 2 - 0.02) continue; const bot = o.y - b.h; if (y0 - b.h >= w.y - 0.05 && bot < w.y) { o.y = w.y + b.h; o.vy = 0; o.x += w.dx } else if (bot < w.y - 0.05 && o.y > w.y - q.h + 0.05) { o.x = x0; o.vx = 0 } }
      o.dx = o.x - x0; o.dy = o.y - y0
    })
  }
  private lie(dt: number) {
    const s = this.state, m = MAPS[s.map]
    for (const q of s.picks) { const v = this.pv.get(q.id)!; v.t -= dt; v.vy = Math.max(-11, v.vy - 20 * dt); v.vx = damp(v.vx, 0, 2, dt); const y0 = q.y; q.x += v.vx * dt; q.y += v.vy * dt; for (let i = 0; i < m.b.length; i++) if (this.live(i)) { const b = m.b[i], o = this.bb[i]; if (Math.abs(q.x - o.x) < b.w / 2 && y0 >= o.y - 0.3 - Math.max(0, o.dy) && q.y < o.y + 0.12) { q.y = o.y + 0.12; v.vy = 0; v.vx = 0; q.x += o.dx } } }
    s.picks = s.picks.filter((q) => q.y > Math.max(FALL, s.lava) || (this.pv.delete(q.id), false))
  }

  // ---------- Đánh nhau ----------
  private move(p: Pl, dt: number) {
    const s = this.state, b = this.b.get(p.id)!, bot = this.bot(p.id), i = bot ? this.brain(p, b, dt) : this.inp.get(p.id)!, m = MAPS[s.map], over = s.phase !== 'play'
    b.cd -= dt; b.byT -= dt; b.buf -= dt; b.combo -= dt; p.swing = Math.max(0, p.swing - dt); p.st = Math.max(0, p.st - dt); if (b.byT <= 0) b.by = ''
    const jump = i.j > i.sj, toss = i.t > i.st; i.sj = i.j; i.st = i.t; if (jump) b.buf = 0.12
    const free = p.st <= 0, w = W * p.big, h = H * p.big, aim = Math.hypot(i.ax, i.ay) > 0.3
    if (aim) { p.a = Math.atan2(-i.ay, i.ax); if (Math.abs(i.ax) > 0.12) p.f = i.ax > 0 ? 1 : -1 }
    else { if (Math.abs(i.mx) > 0.3 && free) p.f = i.mx > 0 ? 1 : -1; const q = (i.fire || i.g) && !bot ? this.near(p) : null; if (q) { p.a = Math.atan2(q.y + 0.95 * q.big - p.y - 1.15 * p.big, q.x - p.x); p.f = q.x >= p.x ? 1 : -1 } else p.a = Math.abs(i.my) > 0.6 && Math.abs(i.mx) < 0.4 ? (i.my < 0 ? Math.PI / 2 : -Math.PI / 2) : p.f > 0 ? 0 : Math.PI }
    // Khiên: giơ lâu thì mỏi, vỡ thì choáng
    b.broke -= dt; const wasB = p.bl; p.bl = i.g && free && b.broke <= 0 && p.sh > 0.02 && !over; b.up = p.bl ? (wasB ? b.up + dt : 0) : 9
    p.sh = p.bl ? Math.max(0, p.sh - dt * 0.22) : Math.min(1, p.sh + dt * 0.3)
    const on = b.on >= 0 ? m.b[b.on]?.k : 'solid', ice = p.g && on === 'ice', sp = RUN * (p.bl ? 0.45 : 1) * (p.big > 1 ? 0.72 : 1)
    if (free) b.vx = damp(b.vx, Math.abs(i.mx) > 0.15 ? i.mx * sp : 0, p.g ? (ice ? 2.2 : 15) : 6.5, dt); else b.vx = damp(b.vx, 0, p.g ? 5 : 0.7, dt)
    b.coy = p.g ? 0.1 : b.coy - dt
    if (b.buf > 0 && free) { if (b.coy > 0) { b.vy = JUMP; b.coy = 0; b.buf = 0; p.g = false; this.ev.push('jump', { x: p.x, y: p.y }) } else if (p.wall) { b.vy = JUMP * 0.94; b.vx = -p.wall * 8; b.buf = 0; this.ev.push('jump', { x: p.x, y: p.y + 0.5 }) } }
    if (!over && free && !p.bl) { if (toss && p.w !== 'fist') this.toss(p, b); else if (i.fire && b.cd <= 0) this.attack(p, b) }
    b.vy = Math.max(p.wall && b.vy < 0 && free ? -3.2 : -22, b.vy - G * dt * (b.vy > 0 && !bot && free ? 0.92 : 1))
    // Đứng trên khối đang chạy thì đi theo
    if (p.g && b.on >= 0 && this.live(b.on)) { p.x += this.bb[b.on].dx; p.y += this.bb[b.on].dy }
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(b.vx), Math.abs(b.vy)) * dt / 0.25)), was = p.g, vy0 = b.vy; p.g = false; p.wall = 0; b.on = -1
    for (let k = 0; k < n; k++) {
      p.x += (b.vx * dt) / n; for (let q = 0; q < m.b.length; q++) if (this.live(q)) { const o = this.bb[q], c = m.b[q], dx = p.x - o.x, L = c.w / 2 + w; if (Math.abs(dx) < L && p.y < o.y - 0.08 && p.y + h > o.y - c.h + 0.02) { const d = dx < 0 ? -1 : 1; if (o.y - p.y < 0.42 && b.vy <= 0.1) { p.y = o.y; continue } if (c.k === 'box') o.vx = damp(o.vx, -d * 4.5, 12, dt); p.x = o.x + d * L; if (i.mx * -d > 0.3 && c.k !== 'box') p.wall = -d; if (b.vx * -d > 0) b.vx = 0 } }
      const y0 = p.y; p.y += (b.vy * dt) / n
      for (let q = 0; q < m.b.length; q++) if (this.live(q)) { const o = this.bb[q], c = m.b[q]; if (Math.abs(p.x - o.x) >= c.w / 2 + w - 0.03) continue
        if (b.vy <= 0 && y0 >= o.y - 0.12 - Math.abs(o.dy) && p.y <= o.y + 0.001) { if (c.k === 'bounce') { b.vy = 20; p.y = o.y + 0.02; this.ev.push('bounce', { x: o.x, y: o.y, a: q }) } else { p.y = o.y; b.vy = 0; p.g = true; b.on = q; if (c.k === 'crumb' && !this.bb[q].t) this.bb[q].t = 0.001 } }
        else if (b.vy > 0 && y0 + h <= o.y - c.h + 0.05 && p.y + h > o.y - c.h) { p.y = o.y - c.h - h; b.vy = 0 } }
    }
    if (p.g) p.wall = 0; if (p.g && !was && vy0 < -9) this.ev.push('land', { x: p.x, y: p.y })
    m.b.forEach((c, q) => { const o = this.bb[q]; if (c.k === 'saw') { if (Math.hypot(p.x - o.x, p.y + h / 2 - o.y + c.h / 2) < c.w / 2 + 0.35) this.hurt(p, 45, '', Math.sign(p.x - o.x) * 11, 11, 'saw') } else if (c.k === 'spike' && Math.abs(p.x - o.x) < c.w / 2 && p.y < o.y + 0.15 && p.y > o.y - 1.5) { p.y = o.y + 0.2; this.hurt(p, 55, '', 0, 13, 'spike') } else if (c.k === 'lava' && p.y < o.y) this.kill(p, 'lava') })
    if (p.alive && p.y < s.lava - 0.3) this.kill(p, 'lava'); if (p.alive && (p.y < FALL || Math.abs(p.x) > 19)) this.kill(p, 'fall')
    p.mv = round(b.vx, 10); p.vy = round(b.vy, 10)
    if (p.alive && p.w === 'fist' && !p.bl && free) { const q = s.picks.find((v) => this.pv.get(v.id)!.t <= 0 && Math.abs(v.x - p.x) < 0.75 * p.big && v.y > p.y - 0.4 && v.y < p.y + h + 0.3); if (q) { p.w = q.w; p.ammo = this.pv.get(q.id)!.ammo; s.picks = s.picks.filter((v) => v !== q); this.pv.delete(q.id); b.cd = Math.max(b.cd, 0.12); this.ev.push('get', { x: p.x, y: p.y + 1, a: p.id }) } }
  }
  private near(p: Pl): Pl | null { let best: Pl | null = null, m = GUNS[p.w].melee ? 2.6 : 14; for (const o of this.state.p) if (o.alive && o.team !== p.team) { const d = Math.hypot(o.x - p.x, o.y - p.y) + ((o.x - p.x) * p.f < 0 ? 2.5 : 0); if (d < m) { m = d; best = o } } return best }
  private attack(p: Pl, b: B) {
    const s = this.state, g = GUNS[p.w], ox = p.x + Math.cos(p.a) * 0.45 * p.big, oy = p.y + 1.15 * p.big + Math.sin(p.a) * 0.45 * p.big; b.cd = g.cd * (p.big > 1 ? 1.5 : 1)
    if (g.melee) {
      p.swing = 0.22; this.ev.push('swing', { x: ox, y: oy, a: p.id }); const R = g.melee * p.big; let hit = false
      for (const o of s.p) { if (!o.alive || o === p || o.team === p.team) continue; const cx = o.x - p.x, cy = o.y + 0.9 * o.big - (p.y + 1.15 * p.big), d = Math.hypot(cx, Math.max(0, Math.abs(cy) - 0.6 * o.big)); if (d > R + 0.35 || Math.cos(p.a) * cx + Math.sin(p.a) * cy < -0.2) continue; hit = true
        if (this.guard(o, p, g.dmg)) { if (this.b.get(o.id)!.up < 0.2) { p.st = 0.55; b.vx = -p.f * 7; b.vy = 5; this.ev.push('parry', { x: (o.x + p.x) / 2, y: oy }) } continue }
        b.combo = b.combo > 0 ? b.combo : 0; const third = p.w === 'fist' && ++this.chain(p).n >= 3; if (third) this.chain(p).n = 0
        this.hurt(o, g.dmg * (third ? 1.7 : 1) * (p.big > 1 ? 0.75 : 1), p.id, Math.cos(p.a) * g.push * (third ? 2 : 1), 4 + Math.sin(p.a) * g.push * 0.6 + (third ? 4 : 0), p.w, third || p.w === 'bat' ? 0.45 : 0.16) }
      for (const q of [...s.shots]) { const x = this.sb.get(q.id)!; if (x.team !== p.team && Math.hypot(q.x - ox, q.y - oy) < R * 0.8) this.reflect(q, x, p) }
      if (hit && p.w !== 'fist' && --p.ammo <= 0) { p.w = 'fist'; this.ev.push('snap', { x: ox, y: oy }) } if (!hit) this.chain(p).n = 0
      return
    }
    for (let k = 0; k < (g.n ?? 1); k++) { const a = p.a + (this.r() - 0.5) * 2 * (g.spread ?? 0) + (g.g && Math.abs(Math.cos(p.a)) > 0.7 ? Math.sign(Math.cos(p.a)) * 0.2 : 0), id = ++this.ids; s.shots.push({ id, x: ox, y: oy, a, w: p.w }); this.sb.set(id, { vx: Math.cos(a) * g.v, vy: Math.sin(a) * g.v, own: p.id, team: p.team, dmg: g.dmg, life: 2, g: g.g ?? 0, ammo: 0, hit: new Set() }) }
    b.vx -= Math.cos(p.a) * g.kick * (p.g ? 0.45 : 1); b.vy -= Math.sin(p.a) * g.kick * 0.9; this.ev.push('shot', { x: ox, y: oy, a: p.w, b: round(p.a) })
    if (--p.ammo <= 0) { p.ammo = 0; this.toss(p, b, true) }
  }
  private ch = new Map<string, { n: number }>()
  private chain(p: Pl) { let c = this.ch.get(p.id); if (!c) this.ch.set(p.id, (c = { n: 0 })); return c }
  /** Ném vũ khí. Hết đạn thì tự vứt đi. */
  private toss(p: Pl, b: B, empty = false) {
    const id = ++this.ids, a = p.a, v = empty ? 6 : 21; b.cd = Math.max(b.cd, 0.25)
    if (empty) { this.ev.push('dry', { x: p.x, y: p.y + 1 }); p.w = 'fist'; return }
    this.state.shots.push({ id, x: p.x + Math.cos(a) * 0.6, y: p.y + 1.15 * p.big + Math.sin(a) * 0.6, a, w: p.w, th: true }); this.sb.set(id, { vx: Math.cos(a) * v + b.vx * 0.3, vy: Math.sin(a) * v + 2, own: p.id, team: p.team, dmg: 35, life: 3, g: 20, ammo: p.ammo, hit: new Set() }); p.w = 'fist'; p.ammo = 0; p.swing = 0.2; this.ev.push('toss', { x: p.x, y: p.y + 1 })
  }
  private reflect(q: Shot, x: SB, p: Pl) { x.vx = Math.abs(x.vx) * Math.sign(Math.cos(p.a) || p.f) * 1.15; x.vy *= -0.4; x.team = p.team; x.own = p.id; x.hit.clear(); x.life = 2; q.a = Math.atan2(x.vy, x.vx); this.ev.push('parry', { x: q.x, y: q.y }) }
  /** Đỡ được nếu đòn tới từ phía khiên. */
  private guard(o: Pl, from: { x: number }, dmg: number) {
    if (!o.bl || (from.x - o.x) * o.f < -0.2) return false
    const b = this.b.get(o.id)!; if (b.up >= 0.2) o.sh -= dmg / 95; this.ev.push('block', { x: o.x + o.f * 0.5, y: o.y + 1.1, a: o.id })
    if (o.sh <= 0) { o.sh = 0; o.bl = false; b.broke = 1.4; o.st = 0.6; this.ev.push('crack', { x: o.x, y: o.y + 1 }) } return true
  }
  private hurt(p: Pl, n: number, by: string, vx: number, vy: number, how: string, stun = 0.18) {
    const b = this.b.get(p.id)!; if (!p.alive || this.state.phase !== 'play') return; if (!by && p.st > 0.1) return
    const k = p.big > 1 ? 0.3 : 1; if (this.state.mode === 'tower' && p.team === 0 && by) n *= 0.5; p.hp -= n; b.vx = clamp(b.vx * 0.4 + vx * k, -26, 26); b.vy = Math.max(b.vy, vy * k); p.g = false; p.st = Math.max(p.st, stun * k); if (by) { b.by = by; b.byT = 5 }
    this.ev.push('hit', { x: p.x, y: p.y + 1, a: [round(n), round(vx), round(vy), how], b: p.id }); this.ctx.vibrate(p.id, 40)
    if (n >= 34 && p.w !== 'fist' && p.big === 1) { this.put(p.w, p.x, p.y + 1.2, p.ammo, vx * 0.4, 6, 0.5); p.w = 'fist'; p.ammo = 0 }
    if (p.hp <= 0) this.kill(p, how)
  }
  private kill(p: Pl, how: string) {
    if (!p.alive) return; const s = this.state, b = this.b.get(p.id)!; if (s.phase === 'end') { if (p.y < FALL || how === 'lava') p.alive = false; return }
    p.alive = false; p.hp = 0; p.bl = false; if (p.w !== 'fist' && p.ammo < 900) this.put(p.w, p.x, p.y + 1, p.ammo, b.vx * 0.3, 7, 0.3)
    if (b.by && s.kills[b.by] !== undefined && b.by !== p.id) { s.kills[b.by]++; const q = s.mode === 'tower' && s.p.find((o) => o.id === b.by); if (q && q.alive) q.hp = Math.min(q.max, q.hp + 12) } this.ev.push('out', { x: p.x, y: Math.max(p.y, -3) + 0.8, a: p.id, b: [how, round(b.vx), round(b.vy)] }); this.ctx.vibrate(p.id, [60, 40, 120])
  }
  private boom(x: number, y: number, r: number, dmg: number, own: string, team: number) {
    this.ev.push('boom', { x: round(x), y: round(y), a: r })
    for (const p of this.state.p) if (p.alive && (p.team !== team || p.id === own)) { const dx = p.x - x, dy = p.y + 0.85 - y, d = Math.hypot(dx, dy); if (d > r + 0.4) continue; const f = 1.15 - d / (r + 0.4), me = p.id === own; if (!me && this.guard(p, { x }, dmg * f)) continue; this.hurt(p, dmg * f * (me ? 0.35 : 1), me ? '' : own, (dx / (d || 1)) * 14 * f, 8 * f + 3, 'boom', 0.45) }
    const m = MAPS[this.state.map]; m.b.forEach((b, i) => { const o = this.bb[i], d = Math.hypot(o.x - x, o.y - b.h / 2 - y); if (b.k === 'box' && d < r + 1) { o.vx += ((o.x - x) / (d || 1)) * 12; o.vy += 8 } if (b.k === 'crumb' && o.hp > 0 && d < r + b.w / 2) o.t = Math.max(o.t, 0.6) })
  }
  private fly(dt: number) {
    const s = this.state, m = MAPS[s.map]
    for (const q of [...s.shots]) {
      const x = this.sb.get(q.id)!, g = GUNS[q.w]; x.life -= dt; x.vy -= x.g * dt; const n = Math.max(1, Math.ceil((Math.hypot(x.vx, x.vy) * dt) / 0.3)); let dead = x.life <= 0
      for (let k = 0; k < n && !dead; k++) {
        q.x += (x.vx * dt) / n; q.y += (x.vy * dt) / n
        for (const p of s.p) {
          if (!p.alive || p.team === x.team || x.hit.has(p.id) || Math.abs(q.x - p.x) > 0.42 * p.big || q.y < p.y - 0.1 || q.y > p.y + 1.85 * p.big) continue
          const boom = !q.th && g.boom; if (this.guard(p, { x: q.x - x.vx * 0.02 }, x.dmg)) { if (this.b.get(p.id)!.up < 0.2) { this.reflect(q, x, p); break } dead = !boom || true; if (boom) this.boom(q.x, q.y, g.boom!, x.dmg, x.own, x.team); break }
          x.hit.add(p.id); if (boom) { this.boom(q.x, q.y, g.boom!, x.dmg, x.own, x.team); dead = true; break }
          const head = q.y > p.y + 1.28 * p.big, L = Math.hypot(x.vx, x.vy) || 1; if (head) this.ev.push('head', { x: q.x, y: q.y }); this.hurt(p, x.dmg * (head ? 2 : 1), x.own, (x.vx / L) * g.push * (q.th ? 1.5 : 1), 2 + (x.vy / L) * g.push * 0.5 + (head ? 2 : 0), q.th ? 'toss' : q.w, q.th ? 0.5 : 0.14)
          if (q.w !== 'rail' || q.th) { dead = true; break }
        }
        if (dead) break
        const at = m.b.findIndex((b, i) => this.live(i) && Math.abs(q.x - this.bb[i].x) < b.w / 2 && q.y < this.bb[i].y && q.y > this.bb[i].y - b.h)
        if (at >= 0) { dead = true; if (g.boom && !q.th) this.boom(q.x, q.y, g.boom, x.dmg, x.own, x.team); else { this.ev.push('spark', { x: q.x, y: q.y, a: g.col }); const c = m.b[at]; if (c.k === 'box') this.bb[at].vx += Math.sign(x.vx) * 3; if (c.k === 'crumb' && !this.bb[at].t) this.bb[at].t = 0.2 } }
      }
      if (q.th && dead && q.y > FALL) { if (x.ammo > 0) this.put(q.w, q.x - Math.sign(x.vx) * 0.3, q.y + 0.2, x.ammo, -x.vx * 0.12, 5, 0.25) }
      if (Math.abs(q.x) > 24 || q.y < FALL || q.y > 24) dead = true; if (dead) { this.sb.delete(q.id); s.shots.splice(s.shots.indexOf(q), 1) } else q.a = Math.atan2(x.vy, x.vx)
    }
  }

  // ---------- Máy chơi ----------
  /** Mặt đứng được dưới điểm x, tính từ y trở xuống. */
  private floor(x: number, y: number, dep = 7) { const m = MAPS[this.state.map]; let best = -99; for (let i = 0; i < m.b.length; i++) if (this.live(i)) { const b = m.b[i], o = this.bb[i]; if (Math.abs(x - o.x) < b.w / 2 && o.y <= y + 0.3 && o.y > best) best = o.y } return best > Math.max(y - dep, this.state.lava + 0.4) ? best : -99 }
  private brain(p: Pl, b: B, dt: number): In {
    const s = this.state, q = b.plan, r = this.r, lv = b.lv; if ((b.think -= dt) > 0) return q
    b.think = 0.07 + r() * 0.1 * (1.3 - lv); q.g = false; q.fire = false; q.my = 0; q.ax = q.ay = 0
    const foe = s.p.filter((o) => o.alive && o.team !== p.team).sort((m, n) => Math.hypot(m.x - p.x, (m.y - p.y) * 1.4) - Math.hypot(n.x - p.x, (n.y - p.y) * 1.4))[0], gun = GUNS[p.w], arm = p.w === 'fist' ? s.picks.filter((k) => Math.hypot(k.x - p.x, k.y - p.y) < 8 && k.y < p.y + 3 && this.floor(k.x, k.y + 0.4) > -50).sort((m, n) => Math.abs(m.x - p.x) - Math.abs(n.x - p.x))[0] : undefined
    let tx = 0, ty = 4; if (foe) { const d = Math.hypot(foe.x - p.x, foe.y - p.y); tx = foe.x; ty = foe.y; if (!gun.melee && d < 4) tx = p.x - Math.sign(foe.x - p.x || 1) * 3; if (arm && (d > 2 || r() < 0.4)) { tx = arm.x; ty = arm.y } }
    const dx = tx - p.x, far = foe && !gun.melee && !arm && Math.abs(dx) < 7 && Math.abs(foe.y - p.y) < 3; q.mx = Math.abs(dx) < (gun.melee ? 0.6 : 0.4) ? 0 : far ? Math.sign(Math.sin(s.t * 1.7 + p.x)) * 0.6 : Math.sign(dx)
    if (Math.abs(p.x - b.lx) < 0.25) b.stuck += 0.1; else { b.stuck = 0; b.lx = p.x }
    if (s.lava > p.y - 3 || (p.g && ty > p.y + 1.4)) { // Tìm bậc cao hơn gần nhất
      const m = MAPS[s.map], up = m.b.map((v, i) => ({ v, o: this.bb[i], i })).filter(({ o, i }) => this.live(i) && o.y > p.y + 0.6 && o.y < p.y + 2.9).sort((u, v) => Math.abs(u.o.x - p.x) - u.v.w / 2 - Math.abs(v.o.x - p.x) + v.v.w / 2)[0]; if (up) { const e = up.v.w / 2 + 0.7, side = p.x < up.o.x ? -1 : 1, gx = Math.abs(p.x - up.o.x) < e - 0.2 ? up.o.x + side * e : up.o.x; q.mx = Math.abs(gx - p.x) < 0.2 ? -side : Math.sign(gx - p.x); if (p.g && Math.abs(p.x - up.o.x) < e + 2.6 && Math.abs(p.x - up.o.x) > e - 0.35) { q.j++; q.mx = -side } } }
    if (p.wall && b.vy < 3 && (ty > p.y - 1 || this.floor(p.x, p.y) < -50)) q.j++
    // Mép vực: nhảy qua nếu có chỗ đáp, không thì dừng
    const go = Math.sign(q.mx); if (p.g && go) { if (this.floor(p.x + go * 0.9, p.y) < -50) { const land = [2.4, 3.4, 4.6, 5.8].some((d) => this.floor(p.x + go * d, p.y + 2.2) > -50); if (land) q.j++; else q.mx = b.stuck > 1.2 ? -go : 0 } else if (b.stuck > 0.5) { q.j++; if (b.stuck > 1.5) { q.mx = -go; b.stuck = 0 } } }
    if (!p.g && !p.wall && this.floor(p.x + b.vx * 0.25, p.y, 12) < -50) { const m = MAPS[s.map]; let bx = 0, bd = 99; m.b.forEach((v, i) => { if (!this.live(i) || this.bb[i].y > p.y + 1.6) return; const e = Math.max(0, Math.abs(p.x - this.bb[i].x) - v.w / 2 + 0.5); if (e < bd) { bd = e; bx = this.bb[i].x } }); q.mx = Math.sign(bx - p.x) }
    if (foe && s.phase === 'play') {
      const ex = foe.x - p.x, ey = foe.y + (r() < lv * 0.5 ? 1.45 : 0.95) * foe.big - p.y - 1.15 * p.big, d = Math.hypot(ex, ey), err = (1 - lv) * 0.34 * (r() - 0.5) * 2, a = Math.atan2(ey + (gun.g ? d * 0.12 : 0), ex) + err, reach = gun.melee ? gun.melee * p.big + 0.35 : 15
      if (d < reach && r() < 0.35 + lv * 0.6) { q.fire = true; q.ax = Math.cos(a); q.ay = -Math.sin(a) } else if (gun.melee && p.w !== 'fist' && p.big === 1 && d < 6 && d > 3 && r() < 0.03) { q.t++; q.ax = Math.cos(a); q.ay = -Math.sin(a) }
      const danger = s.shots.some((o) => { const x = this.sb.get(o.id)!; return x.team !== p.team && Math.hypot(o.x - p.x, o.y - p.y - 1) < 3.5 && (p.x - o.x) * x.vx > 0 }) || (foe.swing > 0 && d < 2.2) || (GUNS[foe.w].melee && d < 1.8 && r() < 0.2); if (danger && p.sh > 0.25 && r() < lv * 0.65) { q.g = true; q.fire = false; q.ax = Math.sign(ex); q.ay = 0; b.think = 0.22 }
    }
    return q
  }
}
