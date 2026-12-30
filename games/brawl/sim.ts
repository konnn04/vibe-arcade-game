import { clamp, damp, EventLog, msg, pick, rng, round, shuffle, type GameEvent, type GameHost, type HostCtx, type Rng, type Text } from '@arcade/sdk'
import { GUNS, MAPS, type Block, type BMap, type Wp } from './maps'

export type Mode = 'ffa' | 'team' | 'waves'
export interface Pl { id: string; team: number; x: number; y: number; f: 1 | -1; a: number; hp: number; max: number; w: Wp; am: number; g: boolean; mv: number; st: number; dash: number; bub: number; swing: number; alive: boolean; wall: number; big: number }
export interface Shot { id: number; x: number; y: number; a: number; w: Wp }
export interface Crate { id: number; x: number; y: number; w: Wp | 'heal' }
export interface BrawlGame { mode: Mode; phase: 'ready' | 'play' | 'end' | 'over'; round: number; need: number; map: number; t: number; p: Pl[]; shots: Shot[]; crates: Crate[]; /** Vị trí khối động [x, y, còn]. */ bl: [number, number, number][]; lava: number; wind: number; rocks: { id: number; x: number; y: number }[]; wins: number[]; kills: Record<string, number>; wave: number; lives: number; note: Text; ev: GameEvent[] }
interface In { mx: number; my: number; ax: number; ay: number; j: number; d: number; t: number; fire: boolean; seen: { j: number; d: number; t: number } }
interface B { vx: number; vy: number; cd: number; jumps: number; coy: number; drop: number; dcd: number; lastBy: string; lastT: number; think: number; plan: In; foe: string; bot: boolean; lv: number; stuck: number; shield: number }
interface SX { vx: number; vy: number; own: string; team: number; life: number }
const G = 40, R = 0.42, H = 1.55
export const FLOOR = -9, WAVES = 10
const blank = (): In => ({ mx: 0, my: 0, ax: 0, ay: 0, j: 0, d: 0, t: 0, fire: false, seen: { j: 0, d: 0, t: 0 } })
export const blockAt = (b: Block, t: number): [number, number] => { const q = ((t + (b.p ?? 0)) / (b.s ?? 1)) * Math.PI * 2; return [b.x + (b.ax ?? 0) * Math.sin(q), b.y + (b.ay ?? 0) * Math.sin(q)] }

export class BrawlSim implements GameHost<BrawlGame> {
  state: BrawlGame
  private ev = new EventLog(); private r: Rng; private inp = new Map<string, In>(); private off = new Set<string>(); private bs = new Map<string, B>(); private sx = new Map<number, SX>(); private cvy = new Map<number, number>(); private crumb: number[] = []; private order: number[]; private crateT = 2; private rockT = 3; private ids = 0; private ended = false; private skill: number; private spawnT = 0; private left = 0
  constructor(private ctx: HostCtx) {
    this.r = rng(ctx.seed); const mode = (ctx.options.mode ?? 'ffa') as Mode, P = ctx.players
    this.skill = { easy: 0.15, mid: 0.5, hard: 0.9 }[ctx.options.level ?? 'mid'] ?? 0.5
    this.order = shuffle(this.r, MAPS.map((_, i) => i))
    for (const p of P) { this.inp.set(p.id, blank()); if (!p.online) this.off.add(p.id) }
    this.state = { mode, phase: 'ready', round: 0, need: mode === 'waves' ? WAVES : Number(ctx.options.wins) || 5, map: 0, t: 0, p: [], shots: [], crates: [], bl: [], lava: FLOOR - 4, wind: 0, rocks: [], wins: Array(mode === 'ffa' ? P.length : mode === 'team' ? 2 : 1).fill(0), kills: Object.fromEntries(P.map((p) => [p.id, 0])), wave: 0, lives: 3, note: '', ev: this.ev.list }
    this.start()
  }
  get map(): BMap { return MAPS[this.state.map] }
  private isBot(id: string) { return id[0] === '#' || this.off.has(id) || !!this.ctx.players.find((p) => p.id === id)?.bot }
  private start() {
    const s = this.state, o = this.ctx.options.map ?? 'mix'
    s.round++; const m = MAPS.findIndex((q) => q.id === o); s.map = m >= 0 ? m : this.order[(s.round - 1) % this.order.length]
    Object.assign(s, { phase: 'ready', t: 0, p: [], shots: [], crates: [], rocks: [], lava: FLOOR - 4, wind: 0 })
    this.sx.clear(); this.cvy.clear(); this.crumb = this.map.blocks.map(() => -1); this.crateT = 0.6; this.rockT = 3
    const spots = this.map.spawn, turn = Math.floor(this.r() * 8)
    this.ctx.players.forEach((p, i) => { const side = (k: number) => this.ctx.players[k].team ?? k % 2, team = s.mode === 'ffa' ? i : s.mode === 'team' ? side(i) : 0; const q = s.mode === 'team' ? spots.filter(([x]) => (team ? x > 0 : x < 0))[this.ctx.players.slice(0, i).filter((_, k) => side(k) === team).length % 4] : spots[(i + turn) % 8]; this.add(p.id, team, q[0], q[1], 100, this.skill) })
    if (s.mode === 'waves') { s.wave++; this.left = 2 + s.wave + Math.round(this.ctx.players.length * 0.8); this.spawnT = 0; s.note = msg(s.wave % 5 ? 'Đợt {0}' : 'Đợt {0}: Đại ca tới!', s.wave) } else s.note = this.map.name
    this.blocks(); this.ev.push('round')
  }
  private add(id: string, team: number, x: number, y: number, hp: number, lv: number, big = 1): Pl {
    const p: Pl = { id, team, x, y, f: x > 0 ? -1 : 1, a: x > 0 ? Math.PI : 0, hp, max: hp, w: 'fist', am: 0, g: false, mv: 0, st: 0, dash: 0, bub: 0, swing: 0, alive: true, wall: 0, big }
    this.state.p.push(p); this.bs.set(id, { vx: 0, vy: 0, cd: 0, jumps: 2, coy: 0, drop: 0, dcd: 0, lastBy: '', lastT: 0, think: this.r() * 0.3, plan: blank(), foe: '', bot: this.isBot(id), lv, stuck: 0, shield: 0 }); return p
  }
  input(id: string, d: any) {
    const q = this.inp.get(id); if (!q || !d) return
    const n = (v: any) => (Number.isFinite(v) ? clamp(v, -1, 1) : 0)
    q.mx = n(d.mx); q.my = n(d.my); q.ax = n(d.ax); q.ay = n(d.ay); q.fire = !!d.fire
    for (const k of ['j', 'd', 't'] as const) if (Number.isInteger(d[k])) { if (d[k] < q.seen[k]) q.seen[k] = 0; q[k] = Math.min(d[k], q.seen[k] + 2) }
  }
  setOnline(id: string, on: boolean) { on ? this.off.delete(id) : this.off.add(id); const q = this.inp.get(id); if (q) Object.assign(q, blank()); const b = this.bs.get(id); if (b) b.bot = this.isBot(id) }
  snapshot() { return this.state }
  hud(id: string) { const s = this.state, p = s.p.find((q) => q.id === id), t = p?.team ?? 0; return { phase: s.phase, mode: s.mode, hp: Math.max(0, Math.ceil(p?.hp ?? 0)), alive: !!p?.alive, w: p?.w ?? 'fist', am: Number.isFinite(p?.am) ? p!.am : 0, wins: s.wins[t] ?? 0, need: s.need, kills: s.kills[id] ?? 0, wave: s.wave } }

  private blocks() { this.state.bl = this.map.blocks.map((b, i) => { const [x, y] = blockAt(b, this.state.t); return [round(x, 1000), round(y, 1000), this.crumb[i] === -1 ? 1 : this.crumb[i] > 0 ? round(this.crumb[i], 100) : 0] }) }
  step(dt: number) {
    const s = this.state; if (s.phase === 'over') return
    s.t += dt
    if (s.phase === 'ready') { this.blocks(); for (const p of s.p) this.body(p, dt, null); if (s.t > 2) { s.phase = 'play'; s.t = 0; this.ev.push('go') } return }
    const old = s.bl.map((b) => [b[0], b[1]]); this.crumb.forEach((c, i) => { if (c > 0) this.crumb[i] = Math.max(0, c - dt / 1.1); if (this.crumb[i] === 0 && c > 0) this.ev.push('crack', { x: s.bl[i][0], y: s.bl[i][1] }) }); this.blocks()
    s.p.forEach((p) => { // bệ di chuyển chở người đứng trên
      if (p.g) this.map.blocks.forEach((b, i) => { if (b.k === 'move' && Math.abs(p.x - old[i][0]) < b.w / 2 + R && Math.abs(p.y - old[i][1]) < 0.12) { p.x += s.bl[i][0] - old[i][0]; p.y = s.bl[i][1] } }) })
    if (s.phase === 'play') { this.hazard(dt); this.supply(dt) }
    for (const p of s.p) if (p.alive) { const b = this.bs.get(p.id)!; if (b.bot && s.phase === 'play') this.brain(p, b, dt); this.body(p, dt, b.bot ? b.plan : this.inp.get(p.id)!) }
    this.fly(dt)
    if (s.phase === 'play') this.judge(dt); else if (s.t > 2.6) this.next()
  }

  private hazard(dt: number) {
    const s = this.state, h = this.map.hz, t = s.t
    // Quá 40 giây thì nơi nào cũng dâng dung nham để ván không kéo dài
    const rise = h === 'rise' ? Math.max(0, t - 7) * 0.42 : Math.max(0, t - (s.mode === 'waves' ? 100 : 40)) * 0.5
    s.lava = rise > 0 ? Math.min(FLOOR + 3.2 + rise, 9) : FLOOR - 4
    s.wind = h === 'wind' ? round(Math.sin(t * 0.55) * 7, 10) : 0
    if (h === 'meteor' && (this.rockT -= dt) <= 0) { this.rockT = Math.max(0.55, 2 - t * 0.03); s.rocks.push({ id: ++this.ids, x: round((this.r() * 2 - 1) * 9), y: 13 }) }
    for (const q of s.rocks) { q.y -= dt * 11; let hit = q.y < FLOOR; this.map.blocks.forEach((b, i) => { if (s.bl[i][2] && Math.abs(q.x - s.bl[i][0]) < b.w / 2 && q.y < s.bl[i][1] && q.y > s.bl[i][1] - 1) { hit = true; if (b.k === 'crumb' && this.crumb[i] === -1) this.crumb[i] = 1 } }); if (hit && q.y >= FLOOR) this.boom(q.x, q.y + 0.4, 2.1, 38, 17, '', -1); if (hit) q.y = -99 }
    s.rocks = s.rocks.filter((q) => q.y > -50)
  }
  private supply(dt: number) {
    const s = this.state
    if ((this.crateT -= dt) <= 0 && s.crates.length < 3 + s.p.length / 2) {
      this.crateT = 2.1 - Math.min(1.1, s.p.length * 0.13)
      const bag: Crate['w'][] = (Object.keys(GUNS) as Wp[]).flatMap((k) => Array(GUNS[k].w).fill(k)); if (s.t > 12 || s.mode === 'waves') bag.push('heal', 'heal', 'heal')
      s.crates.push({ id: ++this.ids, x: round((this.r() * 2 - 1) * 7.5), y: 11.5, w: pick(this.r, bag) })
    }
    for (const c of s.crates) {
      let v = Math.max(-7, (this.cvy.get(c.id) ?? -5) - 9 * dt); const top = this.under(c.x, c.y, v * dt, 0.3)
      if (top !== null) { c.y = top; v = 0 } else c.y += v * dt
      this.cvy.set(c.id, v)
      const p = s.p.find((q) => q.alive && q.team !== 9 && Math.abs(q.x - c.x) < 0.95 && c.y - q.y < 1.7 && c.y - q.y > -0.8 && (c.w === 'heal' ? q.hp < q.max : q.w === 'fist'))
      if (p) { if (c.w === 'heal') { p.hp = Math.min(p.max, p.hp + 45); this.ev.push('heal', { x: p.x, y: p.y + 1 }) } else { p.w = c.w; p.am = GUNS[c.w].ammo; this.ev.push('get', { x: p.x, y: p.y + 1, a: c.w }) } c.y = -99; if (p.id[0] !== '#') this.ctx.vibrate(p.id, 25) }
    }
    s.crates = s.crates.filter((c) => c.y > FLOOR - 1 || (this.cvy.delete(c.id), false))
  }
  /** Mặt trên cao nhất mà một điểm rơi qua trong bước này. */
  private under(x: number, y: number, dy: number, r: number, thin = true): number | null {
    let top: number | null = null
    this.map.blocks.forEach((b, i) => { const q = this.state.bl[i]; if (!q[2] || b.k === 'saw' || (!thin && b.k === 'thin')) return; if (Math.abs(x - q[0]) < b.w / 2 + r * 0.7 && y >= q[1] - 0.06 && y + dy <= q[1] + 0.001 && (top === null || q[1] > top)) top = q[1] })
    return top
  }
  private body(p: Pl, dt: number, q: In | null) {
    const s = this.state, b = this.bs.get(p.id)!, h = H * p.big, r = R * p.big, i = q ?? blank()
    p.st = Math.max(0, p.st - dt); p.dash = Math.max(0, p.dash - dt); p.swing = Math.max(0, p.swing - dt); b.dcd -= dt; b.cd -= dt; b.drop -= dt; b.shield -= dt
    const jump = i.j > i.seen.j, dash = i.d > i.seen.d, toss = i.t > i.seen.t; i.seen = { j: i.j, d: i.d, t: i.t }
    if (p.bub > 0) { // Nhốt trong bong bóng: trôi lên, bấm nhảy liên tục để thoát nhanh
      p.bub = Math.max(0, p.bub - dt - (jump ? 0.35 : 0)); b.vx = damp(b.vx, s.wind * 0.4, 2, dt); b.vy = damp(b.vy, 1.7, 3, dt); p.x += b.vx * dt; p.y += b.vy * dt; p.g = false; if (!p.bub) this.ev.push('pop', { x: p.x, y: p.y + 0.8 })
      return
    }
    const L = Math.hypot(i.ax, i.ay)
    const near = L <= 0.25 && i.fire && !b.bot ? this.lock(p) : null
    if (L > 0.25) { p.a = Math.atan2(-i.ay, i.ax); p.f = i.ax >= 0 ? 1 : -1 } else if (near) { p.a = Math.atan2(near.y + 0.75 * near.big - p.y - 0.8 * p.big, near.x - p.x); p.f = near.x >= p.x ? 1 : -1 } else if (Math.abs(i.mx) > 0.25) { p.f = i.mx > 0 ? 1 : -1; p.a = Math.abs(i.my) > 0.45 ? Math.atan2(-i.my, i.mx) : p.f > 0 ? 0 : Math.PI }
    const on = p.g ? this.map.blocks.find((k, n) => s.bl[n][2] && Math.abs(p.x - s.bl[n][0]) < k.w / 2 + r && Math.abs(p.y - s.bl[n][1]) < 0.1) : undefined, ice = on?.k === 'ice'
    const ctl = p.st > 0 ? 0.6 : p.g ? (ice ? 2.2 : 14) : 6.5, sp = 7.6 * (p.big > 1 ? 0.62 : 1) * (p.team === 9 ? 0.72 : 1)
    if (p.dash <= 0) b.vx = damp(b.vx, i.mx * sp, ctl, dt)
    if (s.wind && !p.g) b.vx += s.wind * dt * 1.5
    b.coy = p.g ? 0.1 : b.coy - dt
    if (jump && p.st <= 0) {
      if (i.my > 0.55 && on?.k === 'thin') { b.drop = 0.22; p.g = false }
      else if (b.coy > 0) { b.vy = 14.6; b.coy = 0; b.jumps = 1; p.g = false; this.ev.push('jump', { x: p.x, y: p.y }) }
      else if (p.wall) { b.vy = 13.6; b.vx = -p.wall * 9.5; b.jumps = 1; this.ev.push('jump', { x: p.x, y: p.y + 0.5 }) }
      else if (b.jumps > 0) { b.jumps--; b.vy = 13; this.ev.push('jump', { x: p.x, y: p.y, a: 1 }) }
    }
    if (dash && b.dcd <= 0 && p.st <= 0) { const a = Math.hypot(i.mx, i.my) > 0.3 ? Math.atan2(-i.my, i.mx) : p.f > 0 ? 0 : Math.PI; b.vx = Math.cos(a) * 19; b.vy = Math.sin(a) * 13; p.dash = 0.17; b.dcd = 0.85; b.shield = 0.2; this.ev.push('dash', { x: p.x, y: p.y + 0.7, a: p.id }) }
    if (toss && p.w !== 'fist') { this.shoot(p, b, p.w, true); p.w = 'fist'; p.am = 0 }
    if (i.fire && b.cd <= 0 && p.st <= 0 && s.phase === 'play') this.attack(p, b)
    if (p.dash <= 0) b.vy = Math.max(p.wall && b.vy < 0 ? -3.4 : -24, b.vy - G * dt)
    // Di chuyển ngang rồi dọc, khối mỏng chỉ đỡ từ trên
    p.x += b.vx * dt; p.wall = 0
    this.map.blocks.forEach((k, n) => { const c = s.bl[n]; if (!c[2] || k.k === 'thin' || k.k === 'saw' || k.h < 0.6) return; if (p.y < c[1] - 0.12 && p.y + h > c[1] - k.h && Math.abs(p.x - c[0]) < k.w / 2 + r) { const d = p.x > c[0] ? 1 : -1; p.x = c[0] + d * (k.w / 2 + r); if (b.vx * d < 0) b.vx = 0; if (i.mx * d < -0.3) p.wall = -d } })
    const dy = b.vy * dt, was = p.g; p.g = false
    if (dy <= 0) {
      const top = this.under(p.x, p.y, dy, r, b.drop <= 0)
      if (top !== null) { const n = this.map.blocks.findIndex((k, n) => s.bl[n][2] && s.bl[n][1] === top && Math.abs(p.x - s.bl[n][0]) < k.w / 2 + r), k = this.map.blocks[n]; if (!was && b.vy < -7) this.ev.push('land', { x: p.x, y: top }); p.y = top; if (k?.k === 'bounce') { b.vy = 20; b.jumps = 1; this.ev.push('bounce', { x: p.x, y: top }) } else { b.vy = 0; p.g = true; b.jumps = 1 } if (k?.k === 'crumb' && this.crumb[n] === -1 && s.phase === 'play' && s.t > 5) this.crumb[n] = 1 } else p.y += dy
    } else { p.y += dy; this.map.blocks.forEach((k, n) => { const c = s.bl[n]; if (c[2] && k.k !== 'thin' && k.k !== 'saw' && k.h >= 0.6 && Math.abs(p.x - c[0]) < k.w / 2 + r * 0.6 && p.y + h > c[1] - k.h && p.y < c[1] - k.h) { p.y = c[1] - k.h - h; b.vy = Math.min(0, b.vy) } }) }
    p.mv = round(b.vx, 10)
    if (s.phase !== 'play') { if (p.y < FLOOR) p.y = FLOOR - 1; return }
    this.map.blocks.forEach((k, n) => { if (k.k === 'saw' && Math.hypot(p.x - s.bl[n][0], p.y + h * 0.4 - s.bl[n][1]) < k.w / 2 + r) { const d = p.x > s.bl[n][0] ? 1 : -1; this.hit(p, 30, d * 11, 13, '', -1, true) } })
    if (p.y < s.lava) { if (s.lava > FLOOR && p.hp > 0) { this.hit(p, 34, 0, 0, '', -1, true); b.vy = 17; p.y = s.lava } } else if (p.y < FLOOR || Math.abs(p.x) > 17 || p.y > 22) this.kill(p, 'fall')
  }
  /** Bấm đánh mà không kéo thì nhắm giúp người gần nhất trong tầm, ưu tiên phía đang nhìn. */
  private lock(p: Pl): Pl | null {
    const g = GUNS[p.w], far = g.melee ? g.melee * p.big + 1.4 : 13; let best: Pl | null = null, m = far
    for (const o of this.state.p) if (o.alive && o.team !== p.team) { const d = Math.hypot(o.x - p.x, o.y - p.y) + ((o.x - p.x) * p.f < 0 ? 3 : 0); if (d < m) { m = d; best = o } }
    return best
  }
  private attack(p: Pl, b: B) {
    const g = GUNS[p.w]; b.cd = g.cd * (p.team === 9 ? 1.7 : 1)
    if (g.melee) {
      p.swing = 0.22; const cx = p.x + Math.cos(p.a) * g.melee * 0.55 * p.big, cy = p.y + 0.8 * p.big + Math.sin(p.a) * g.melee * 0.55; let got = false
      this.ev.push('swing', { x: cx, y: cy, a: p.w }); if (!p.g) b.vx += p.f * 2
      for (const o of this.state.p) if (o !== p && o.alive && o.team !== p.team && Math.hypot(o.x - cx, o.y + 0.75 * o.big - cy) < g.melee * 0.75 * p.big + 0.4 * o.big) { this.hit(o, g.dmg, p.f * g.push, 5 + g.push * 0.28, p.id, p.team); got = true }
      for (const q of this.state.shots) { const x = this.sx.get(q.id)!; if (x.team !== p.team && Math.hypot(q.x - cx, q.y - cy) < g.melee) { x.vx *= -1.15; x.vy = Math.abs(x.vy) * 0.4; x.own = p.id; x.team = p.team; q.a = Math.atan2(x.vy, x.vx); this.ev.push('parry', { x: q.x, y: q.y }) } }
      if (p.w !== 'fist' && got && --p.am <= 0) { p.w = 'fist'; this.ev.push('break', { x: p.x, y: p.y + 1 }) }
      return
    }
    for (let k = 0; k < (g.n ?? 1); k++) this.shoot(p, b, p.w, false)
    b.vx -= Math.cos(p.a) * (g.kick ?? 0); b.vy -= Math.sin(p.a) * (g.kick ?? 0) * 0.75
    this.ev.push('shot', { x: p.x + Math.cos(p.a) * 0.8, y: p.y + 0.8 + Math.sin(p.a) * 0.8, a: p.w, b: p.a })
    if (--p.am <= 0) { p.w = 'fist'; p.am = 0; this.ev.push('dry', { x: p.x, y: p.y + 1 }) }
  }
  private shoot(p: Pl, b: B, w: Wp, toss: boolean) {
    const g = GUNS[w], a = p.a + (this.r() - 0.5) * 2 * (toss ? 0 : g.spread ?? 0), v = toss ? 19 : g.v!, id = ++this.ids
    this.state.shots.push({ id, x: p.x + Math.cos(a) * 0.6, y: p.y + 0.8 * p.big + Math.sin(a) * 0.6, a, w: toss ? 'bat' : w })
    this.sx.set(id, { vx: Math.cos(a) * v + (g.g ? b.vx * 0.4 : 0), vy: Math.sin(a) * v + (g.g ? 3 : 0), own: p.id, team: p.team, life: g.life ?? 2.2 }); if (toss) this.ev.push('swing', { x: p.x, y: p.y + 1, a: 'fist' })
  }
  private fly(dt: number) {
    const s = this.state
    for (const q of s.shots) {
      const x = this.sx.get(q.id)!, g = GUNS[q.w], n = Math.max(1, Math.ceil((Math.hypot(x.vx, x.vy) * dt) / 0.4))
      if (g.g) x.vy -= g.g * dt; else if (q.w === 'bat') x.vy -= 16 * dt; else if (q.w === 'bubble') { x.vx = damp(x.vx, 0, 1.2, dt); x.vy = damp(x.vy, 0.9, 1.5, dt) }
      if (s.wind) x.vx += s.wind * dt * 0.8
      x.life -= dt; q.a = q.w === 'bat' ? q.a + dt * 16 : Math.atan2(x.vy, x.vx)
      for (let k = 0; k < n && x.life > 0; k++) {
        q.x += (x.vx * dt) / n; q.y += (x.vy * dt) / n
        const o = s.p.find((p) => p.alive && p.team !== x.team && Math.abs(p.x - q.x) < R * p.big + 0.16 + (q.w === 'bubble' ? 0.3 : 0) && q.y > p.y - 0.1 && q.y < p.y + H * p.big + 0.15)
        if (o) { x.life = 0; if (g.boom) this.boom(q.x, q.y, g.boom, g.dmg, g.push, x.own, x.team); else if (q.w === 'bubble' && o.big === 1) { o.bub = 2.2; this.bs.get(o.id)!.lastBy = x.own; this.bs.get(o.id)!.lastT = s.t; this.ev.push('bubble', { x: o.x, y: o.y + 0.8 }) } else { const l = Math.hypot(x.vx, x.vy) || 1; this.hit(o, q.w === 'bat' ? 20 : g.dmg, (x.vx / l) * (q.w === 'bat' ? 11 : g.push), 2.5 + (x.vy / l) * 5, x.own, x.team) } break }
        if (this.map.blocks.some((b, i) => { const c = s.bl[i]; return c[2] && b.k !== 'thin' && b.k !== 'saw' && Math.abs(q.x - c[0]) < b.w / 2 && q.y < c[1] && q.y > c[1] - b.h })) { x.life = 0; if (g.boom) this.boom(q.x, q.y + 0.2, g.boom, g.dmg, g.push, x.own, x.team); else this.ev.push('spark', { x: q.x, y: q.y, a: g.col }) }
      }
      if (x.life <= 0 && x.life > -dt && g.boom && x.life !== 0) this.boom(q.x, q.y, g.boom, g.dmg, g.push, x.own, x.team)
      if (Math.abs(q.x) > 20 || q.y < FLOOR - 2 || q.y > 22) x.life = -1
    }
    s.shots = s.shots.filter((q) => (this.sx.get(q.id)!.life > 0 ? true : (this.sx.delete(q.id), false)))
  }
  private boom(x: number, y: number, r: number, dmg: number, push: number, own: string, team: number) {
    this.ev.push('boom', { x, y, a: r })
    for (const p of this.state.p) { const dx = p.x - x, dy = p.y + 0.7 - y, d = Math.hypot(dx, dy); if (p.alive && d < r + 0.4 && (p.team !== team || p.id === own)) { const k = 1 - (d / (r + 0.4)) * 0.6; this.hit(p, dmg * k * (p.id === own ? 0.45 : 1), (dx / (d || 1)) * push * k, 7 + (dy / (d || 1)) * push * 0.5 * k, own, team) } }
    this.map.blocks.forEach((b, i) => { if (b.k === 'crumb' && this.crumb[i] === -1 && Math.abs(x - b.x) < b.w / 2 + r * 0.5 && Math.abs(y - b.y) < r) this.crumb[i] = 1 })
  }
  private hit(p: Pl, dmg: number, vx: number, vy: number, by: string, team: number, env = false) {
    const b = this.bs.get(p.id)!, s = this.state
    if (!p.alive || s.phase !== 'play' || b.shield > 0) return
    if (env) b.shield = 0.45
    // Càng thương nặng càng văng xa, đứng gần mép phải dè chừng
    const k = (1 + (1 - p.hp / p.max) * 0.75) / (p.big ** 1.6)
    p.bub = 0; p.hp -= dmg; b.vx = vx * k; b.vy = Math.max(b.vy, vy * k); p.g = false; p.st = Math.min(0.42, 0.1 + dmg * 0.007) * (p.big > 1 ? 0.3 : 1)
    if (by && by !== p.id) { b.lastBy = by; b.lastT = s.t }
    this.ev.push('hit', { x: p.x, y: p.y + 0.8, a: Math.round(dmg), b: p.id }); if (p.id[0] !== '#') this.ctx.vibrate(p.id, Math.min(120, 20 + dmg * 1.5))
    if (p.hp <= 0) this.kill(p, 'hit')
  }
  private kill(p: Pl, how: string) {
    if (!p.alive) return
    const b = this.bs.get(p.id)!, s = this.state; p.alive = false; p.hp = 0
    const by = b.lastBy && s.t - b.lastT < 5 ? b.lastBy : ''
    if (by && by in s.kills) { s.kills[by]++; this.ctx.vibrate(by, 40) }
    this.ev.push('out', { x: clamp(p.x, -13, 13), y: clamp(p.y, FLOOR + 1, 12), a: p.id, b: how })
  }
  private judge(dt: number) {
    const s = this.state
    if (s.mode === 'waves') {
      const foes = s.p.filter((p) => p.team === 9 && p.alive).length, cap = Math.min(7, 2 + Math.ceil(s.wave / 2) + Math.floor(this.ctx.players.length / 3))
      if (this.left > 0 && foes < cap && (this.spawnT -= dt) <= 0) {
        this.spawnT = 1.1; this.left--; const boss = s.wave % 5 === 0 && this.left === 0, lv = clamp(0.1 + s.wave * 0.06 + this.skill * 0.25, 0, 0.9)
        s.p = s.p.filter((p) => p.alive || p.team !== 9)
        const e = this.add('#' + ++this.ids, 9, pick(this.r, this.map.spawn)[0], 10.5, boss ? 260 + this.ctx.players.length * 90 : 34 + s.wave * 5, lv, boss ? 1.7 : 1)
        if (this.r() < 0.16 + s.wave * 0.06 || boss) { e.w = boss ? 'rocket' : pick(this.r, ['bat', 'sword', 'pistol', 'smg', 'shotgun'] as Wp[]); e.am = boss ? 99 : GUNS[e.w].ammo }
      }
      const up = s.p.some((p) => p.team === 0 && p.alive)
      if (!up) { s.lives--; s.note = s.lives > 0 ? msg('Cả đội gục, còn {0} lượt', s.lives) : 'Hết lượt'; this.finish(-1) } else if (!this.left && !foes) { s.wins[0]++; this.ctx.setSave('wave', s.wave); s.note = msg('Qua đợt {0}!', s.wave); this.finish(0) }
      return
    }
    const teams = new Set(s.p.filter((p) => p.alive).map((p) => p.team))
    if (teams.size > 1) return
    const w = teams.size ? [...teams][0] : -1
    if (w >= 0) s.wins[w]++
    s.note = w < 0 ? 'Hoà ván này' : s.mode === 'team' ? msg('{0} thắng ván này', (w ? 'Đội Xanh' : 'Đội Đỏ')) : msg('{0} thắng ván này', this.ctx.players[w].name)
    this.finish(w)
  }
  private finish(w: number) { const s = this.state; s.phase = 'end'; s.t = 0; this.ev.push('end', { a: w }) }
  private next() {
    const s = this.state
    if (s.mode === 'waves') { if (s.lives <= 0) return this.over(false); if (s.wins[0] >= WAVES) return this.over(true); if (s.p.every((p) => p.team !== 0 || !p.alive)) s.wave--; return this.start() }
    if (Math.max(...s.wins) >= s.need || s.round >= s.need * 6) return this.over(true)
    this.start()
  }
  private over(won: boolean) {
    if (this.ended) return
    this.ended = true
    const s = this.state, P = this.ctx.players, tm = (i: number) => (s.mode === 'ffa' ? i : s.mode === 'team' ? P[i].team ?? i % 2 : 0), sc = (i: number) => s.wins[tm(i)] * (s.mode === 'waves' ? 0 : 100) + s.kills[P[i].id], idx = P.map((_, i) => i).sort((a, b) => sc(b) - sc(a)), best = s.wins.indexOf(Math.max(...s.wins))
    s.phase = 'over'; s.note = s.mode === 'waves' ? (won ? 'Dẹp sạch mười đợt!' : msg('Trụ tới đợt {0}', s.wave)) : s.mode === 'team' ? msg('{0} thắng!', best ? 'Đội Xanh' : 'Đội Đỏ') : msg('{0} thắng!', P[best].name)
    this.ev.push('win')
    this.ctx.end({ title: s.note, rows: idx.map((i) => ({ id: P[i].id, name: P[i].name, color: P[i].color, rank: 1 + idx.filter((j) => (s.mode === 'team' ? s.wins[tm(j)] > s.wins[tm(i)] : sc(j) > sc(i))).length, detail: s.mode === 'waves' ? msg('hạ {0}', s.kills[P[i].id]) : msg('{0} ván, hạ {1}', s.wins[tm(i)], s.kills[P[i].id]) })) })
  }

  /** Máy: nhặt đồ, giữ khoảng cách hợp vũ khí, né mép, nhảy khi hụt chân. */
  private brain(p: Pl, b: B, dt: number) {
    const s = this.state, q = b.plan, r = this.r, lv = b.lv
    const ground = (x: number, y: number) => this.map.blocks.some((k, i) => s.bl[i][2] && k.k !== 'saw' && Math.abs(x - s.bl[i][0]) < k.w / 2 && s.bl[i][1] <= y + 0.3 && s.bl[i][1] > Math.max(s.lava, y - 7))
    // Phản xạ chạy mỗi bước: đang bay ra vực thì quay vào và nhảy
    if (!p.g && !ground(p.x, p.y)) { const near = this.map.blocks.map((k, i) => ({ k, c: s.bl[i] })).filter((o) => o.c[2] && o.k.k !== 'saw' && o.c[1] > s.lava).sort((m, n) => Math.abs(m.c[0] - p.x) - m.k.w / 2 - (Math.abs(n.c[0] - p.x) - n.k.w / 2))[0]; if (near) q.mx = Math.sign(near.c[0] - p.x); q.my = 0; if (b.vy < -2 && b.think < 0.12) { if (b.jumps > 0 || p.wall) q.j++; else if (b.dcd <= 0) { q.my = -0.8; q.d++ } b.think = 0.22 } b.think -= dt; return }
    if (!p.g && b.jumps > 0 && b.vy < 2 && b.vy > -3 && b.foe && this.r() < 0.12) { const o = s.p.find((k) => k.id === b.foe); if (o?.alive && o.y - p.y > 1.3) q.j++ }
    if ((b.think -= dt) > 0) return
    b.think = 0.26 - lv * 0.17 + r() * 0.08; q.fire = false; q.my = 0
    const foes = s.p.filter((o) => o.alive && o.team !== p.team); if (!foes.length) { q.mx = 0; return }
    const foe = foes.reduce((m, n) => (Math.hypot(m.x - p.x, (m.y - p.y) * 1.6) < Math.hypot(n.x - p.x, (n.y - p.y) * 1.6) ? m : n)), g = GUNS[p.w]
    b.foe = foe.id
    const box = p.w === 'fist' && p.team !== 9 ? s.crates.filter((c) => c.w !== 'heal' || p.hp < 60).sort((m, n) => Math.abs(m.x - p.x) - Math.abs(n.x - p.x))[0] : undefined
    const dx = foe.x - p.x, dy = foe.y - p.y, d = Math.hypot(dx, dy), T = box && Math.abs(box.x - p.x) < d + 3 ? box : foe, tx = T.x - p.x, ty = T.y - p.y
    const want = T === foe && !g.melee ? (Math.abs(dx) > 7 ? 1 : Math.abs(dx) < 2.5 ? -1 : r() < 0.3 ? 1 : 0) : Math.abs(tx) > (T === foe ? 0.9 : 0.2) ? 1 : 0
    q.mx = want * Math.sign(tx || 1) * (0.8 + r() * 0.2)
    if (!q.mx && Math.abs(ty) > 1.5) q.mx = Math.sin(s.t * 1.3 + p.id.length + b.lv * 9) > 0 ? 0.8 : -0.8
    const err = (1 - lv) * 0.4 * (r() - 0.5), aim = Math.atan2(dy + (g.g ? Math.abs(dx) * 0.32 : 0), dx) + err; q.ax = Math.cos(aim); q.ay = -Math.sin(aim)
    const los = Math.abs(dy) < 2.4 || Math.abs(dx) > 1.5
    if (g.melee ? d < g.melee * 1.15 * p.big + 0.4 : d < 14 && los) q.fire = r() < 0.35 + lv * 0.6
    if (p.w === 'smg') q.fire ||= d < 9
    if (ty > 1.4 && Math.abs(tx) < 5 && p.g && r() < 0.6) q.j++; else if (ty < -1.6 && Math.abs(tx) < 3 && r() < 0.5) { q.my = 1; q.j++ }
    if (p.wall && r() < 0.7) q.j++
    const ahead = p.x + Math.sign(q.mx) * 1.3; if (p.g && q.mx && !ground(ahead, p.y)) { if (ground(p.x + Math.sign(q.mx) * 4.2, p.y + 1.6) && r() < 0.8) q.j++; else q.mx *= -0.6 }
    if (s.lava > FLOOR && p.y < s.lava + 2.4 && p.g) q.j++
    const danger = s.shots.some((o) => { const x = this.sx.get(o.id)!; return x.team !== p.team && Math.hypot(o.x - p.x, o.y - p.y - 0.8) < 3.4 && (p.x - o.x) * x.vx > 0 }) || this.map.blocks.some((k, i) => k.k === 'saw' && Math.abs(s.bl[i][0] - p.x) < 1.9 && Math.abs(s.bl[i][1] - p.y) < 1.4) || s.rocks.some((o) => Math.abs(o.x - p.x) < 1.6 && o.y - p.y < 7)
    if (danger && r() < 0.2 + lv * 0.65) r() < 0.6 ? q.j++ : q.d++
  }
}
