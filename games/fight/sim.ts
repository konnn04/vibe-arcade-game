import { clamp, damp, EventLog, msg, pick, rng, round, shuffle, type GameEvent, type GameHost, type HostCtx, type Rng, type Text } from '@arcade/sdk'
import { ARENAS, FIGHTERS, moveOf, PET, WALL, type Arena, type MoveId } from './moves'

export type St = 'free' | 'move' | 'stun' | 'air' | 'down' | 'ko' | 'win'
export interface F { id: string; c: number; x: number; y: number; f: 1 | -1; hp: number; max: number; en: number; st: St; mv: MoveId | ''; k: number; wk: number; gd: boolean; cr: boolean; dz: number; co: number; big: number }
export interface Bolt { id: number; x: number; y: number; r: number; c: string; f: number }
export interface FightGame {
  mode: 'versus' | 'tower'; phase: 'pick' | 'intro' | 'fight' | 'ko' | 'over'; t: number; clock: number; arena: Arena; floor: number; floors: number
  round: number; rounds: [number, number]; need: number; goal: number; f: F[]; bolts: Bolt[]; queue: string[]; wins: Record<string, number>; pick: Record<string, number>; ok: string[]; freeze: number; note: Text; foe: Text; ev: GameEvent[]
}
interface In { mx: number; my: number; g: boolean; l: number; h: number; s: number; seen: { l: number; h: number; s: number } }
interface X { vx: number; vy: number; stun: number; hits: number; hitT: number; buf: MoveId | ''; bufT: number; chain: number; think: number; plan: In; juggle: number; taken: number; bot: boolean; lv: number; dmgUp: number }
interface BX { vx: number; vy: number; own: number; mv: MoveId; life: number }
const G = 38, FLOORS = 10
const blank = (): In => ({ mx: 0, my: 0, g: false, l: 0, h: 0, s: 0, seen: { l: 0, h: 0, s: 0 } })
/** Mười đối thủ của tháp: con thú, độ khôn, máu, to. Tầng 5 và 10 là trùm. */
export const TOWER = [[2, 0, 0.75, 1], [3, 0.12, 0.85, 1], [0, 0.25, 0.9, 1], [6, 0.35, 0.95, 1], [1, 0.45, 1.5, 1.28], [4, 0.52, 1.05, 1], [5, 0.62, 1.1, 1], [7, 0.72, 1.15, 1], [0, 0.85, 1.2, 1.05], [7, 1, 2, 1.38]] as const

export class FightSim implements GameHost<FightGame> {
  state: FightGame
  private ev = new EventLog(); private r: Rng; private inp = new Map<string, In>(); private off = new Set<string>(); private xs: X[] = []; private bx = new Map<number, BX>(); private ids = 0; private skill: number; private ended = false; private slow = 0; private best = 0
  constructor(private ctx: HostCtx) {
    this.r = rng(ctx.seed)
    this.skill = { easy: 0.15, mid: 0.5, hard: 0.92 }[ctx.options.level ?? 'mid'] ?? 0.5
    const mode = ctx.options.mode === 'tower' ? 'tower' : 'versus', P = ctx.players
    for (const p of P) { this.inp.set(p.id, blank()); if (!p.online) this.off.add(p.id) }
    this.state = { mode, phase: 'pick', t: 0, clock: 0, arena: this.arenaOf(0), floor: mode === 'tower' ? clamp(Number(ctx.options.floor) || 1, 1, FLOORS) : 0, floors: FLOORS, round: 1, rounds: [0, 0], need: mode === 'versus' && P.length === 2 ? 2 : 1, goal: Number(ctx.options.goal) || 3, f: [], bolts: [], queue: shuffle(this.r, P.map((p) => p.id)), wins: Object.fromEntries(P.map((p) => [p.id, 0])), pick: Object.fromEntries(P.map((p) => [p.id, PET.indexOf(p.slot % 8)])), ok: P.filter((p) => p.bot).map((p) => p.id), freeze: 0, note: 'Chọn võ sĩ', foe: '', ev: this.ev.list }
    for (const p of P) if (p.bot) this.state.pick[p.id] = Math.floor(this.r() * 8)
    // Không có người thật (cảnh nền menu) thì vào đánh luôn
    if (P.every((p) => p.bot)) this.state.t = 99
  }
  private arenaOf(n: number): Arena { const a = this.ctx.options.arena ?? 'mix'; return a === 'mix' ? ARENAS[(n + (this.ctx.seed % 4)) % 4] : (a as Arena) }
  private isBot(id: string) { return id[0] === '#' || this.off.has(id) || !!this.ctx.players.find((p) => p.id === id)?.bot }
  private name(id: string) { return this.ctx.players.find((p) => p.id === id)?.name ?? '' }
  private who(id: string): Text { return id[0] === '#' ? FIGHTERS[this.state.f[1]?.c ?? 0].name : this.name(id) }

  private fighter(id: string, i: number, c: number, lv: number, hpk = 1, big = 1): F {
    const F = FIGHTERS[c], max = Math.round(F.hp * hpk)
    this.xs[i] = { vx: 0, vy: 0, stun: 0, hits: 0, hitT: 0, buf: '', bufT: 0, chain: 0, think: 0.3, plan: blank(), juggle: 0, taken: 0, bot: this.isBot(id), lv, dmgUp: id[0] === '#' ? 0.72 + lv * 0.4 : 1 }
    return { id, c, x: i ? 3 : -3, y: 0, f: i ? -1 : 1, hp: max, max, en: 25, st: 'free', mv: '', k: 0, wk: 0, gd: false, cr: false, dz: 0, co: 0, big }
  }
  /** Vào hiệp mới. keep: giữ máu của người đang đứng. */
  private bout(keep = -1) {
    const s = this.state, q = s.queue, kept = keep >= 0 ? s.f[keep] : null
    if (s.mode === 'tower') { const [c, lv, hp, big] = TOWER[s.floor - 1]; s.arena = this.arenaOf(s.floor); s.f = [this.fighter(q[0], 0, s.pick[q[0]], 0.7), this.fighter('#' + s.floor, 1, c, clamp(lv * 0.75 + this.skill * 0.35, 0, 1), hp * (1 + (this.ctx.players.length - 1) * 0.16), big)]; if (kept && keep === 1) s.f[1].hp = kept.hp; if (kept && keep === 0) s.f[0].hp = Math.min(s.f[0].max, kept.hp + Math.round(s.f[0].max * 0.4)); s.foe = FIGHTERS[c].name; s.note = msg(s.floor % 5 ? 'Tầng {0}' : 'Tầng {0}: Trùm', s.floor) }
    else { s.f = [q[0], q[1]].map((id, i) => this.fighter(id, i, s.pick[id], this.skill)); s.note = s.need > 1 ? msg('Hiệp {0}', s.rounds[0] + s.rounds[1] + 1) : msg('{0} đấu {1}', this.name(q[0]), this.name(q[1])) }
    s.bolts = []; this.bx.clear(); s.phase = 'intro'; s.t = 0; s.clock = 60; s.freeze = 0; this.slow = 0; this.ev.push('bell')
  }

  input(id: string, d: any) {
    const q = this.inp.get(id), s = this.state
    if (!q || !d) return
    const n = (v: any) => (Number.isFinite(v) ? clamp(v, -1, 1) : 0)
    q.mx = n(d.mx); q.my = n(d.my); q.g = !!d.g
    for (const k of ['l', 'h', 's'] as const) if (Number.isInteger(d[k])) { if (d[k] < q.seen[k]) q.seen[k] = 0; q[k] = Math.min(d[k], q.seen[k] + 3) }
    if (s.phase === 'pick' && !s.ok.includes(id)) { if (Number.isInteger(d.c) && FIGHTERS[d.c]) s.pick[id] = d.c; if (d.ok) s.ok.push(id) }
  }
  setOnline(id: string, on: boolean) { on ? this.off.delete(id) : this.off.add(id); const q = this.inp.get(id); if (q) Object.assign(q, blank()); this.state.f.forEach((f, i) => { if (f.id === id) this.xs[i].bot = this.isBot(id) }) }
  snapshot() { return this.state }
  hud(id: string) {
    const s = this.state, i = s.f.findIndex((f) => f.id === id), f = s.f[i]
    return { phase: s.phase, mode: s.mode, c: s.pick[id], ok: s.ok.includes(id), t: s.phase === 'pick' ? Math.max(0, Math.ceil(20 - s.t)) : 0, on: i >= 0, hp: f ? Math.ceil((f.hp / f.max) * 100) : 0, en: f ? Math.floor(f.en / 5) * 5 : 0, wins: s.wins[id] ?? 0, goal: s.goal, wait: Math.max(0, s.queue.indexOf(id) - (s.mode === 'tower' ? 0 : 1)), floor: s.floor, out: s.mode === 'tower' && !s.queue.includes(id) }
  }

  step(dt: number) {
    const s = this.state
    if (s.phase === 'over') return
    if (s.freeze > 0) { s.freeze = Math.max(0, s.freeze - dt); return }
    if (this.slow > 0) { this.slow -= dt; dt *= 0.35 }
    s.t += dt
    if (s.phase === 'pick') { if (s.t > 20 || (s.t > 0.8 && this.ctx.players.every((p) => s.ok.includes(p.id) || this.off.has(p.id)))) this.bout(); return }
    if (s.phase === 'intro') { this.xs.forEach((_, i) => this.phys(i, dt)); if (s.t > 2.2) { s.phase = 'fight'; s.t = 0; this.ev.push('go') } return }
    if (s.phase === 'fight') {
      s.clock = Math.max(0, s.clock - dt)
      for (const i of [0, 1]) { if (this.xs[i].bot) this.brain(i, dt); this.control(i) }
    }
    for (const i of [0, 1]) this.phys(i, dt)
    this.apart(); this.shots(dt)
    if (s.phase === 'fight') {
      const dead = s.f.map((f) => f.hp <= 0)
      if (dead[0] || dead[1] || s.clock <= 0) this.finishBout(dead)
    } else if (s.t > 2.6) this.next()
  }
  private lose = -1
  private finishBout(dead: boolean[]) {
    const s = this.state, r = s.f.map((f) => f.hp / f.max)
    this.lose = dead[0] && dead[1] ? (s.mode === 'tower' ? 1 : this.r() < 0.5 ? 0 : 1) : dead[0] ? 0 : dead[1] ? 1 : r[0] === r[1] ? 1 : r[0] < r[1] ? 0 : 1
    const w = 1 - this.lose, L = s.f[this.lose]
    s.phase = 'ko'; s.t = 0; this.slow = 0.9
    if (!dead[this.lose]) { s.note = 'Hết giờ!'; L.st = 'down'; this.xs[this.lose].stun = 9 } else s.note = s.f[w].hp >= s.f[w].max ? 'Toàn thắng!' : 'Hạ gục!'
    s.rounds[w]++
    this.ev.push('ko', { x: L.x, y: L.y + 1, a: w })
    for (const f of s.f) if (f.id[0] !== '#') this.ctx.vibrate(f.id, f === L ? [200, 60, 200] : 120)
  }
  private next() {
    const s = this.state, q = s.queue, w = 1 - this.lose, win = s.f[w].id, los = s.f[this.lose].id
    if (s.mode === 'tower') {
      if (w === 0) {
        s.wins[win]++; this.best = s.floor; this.ctx.setSave('floor', s.floor, 'max')
        if (s.floor >= FLOORS) return this.over(true)
        s.floor++; q.push(q.shift()!); return this.bout(q[0] === win ? 0 : -1)
      }
      q.shift(); if (!q.length) return this.over(false)
      return this.bout(1)
    }
    if (s.rounds[w] < s.need) return this.bout()
    s.rounds = [0, 0]; s.wins[win]++
    if (s.wins[win] >= s.goal) return this.over(true)
    // Người thắng giữ sàn, người thua xuống cuối hàng
    s.queue = [win, ...q.filter((x) => x !== win && x !== los), los]
    s.arena = this.arenaOf(Object.values(s.wins).reduce((a, b) => a + b, 0)); this.bout()
  }
  private over(won: boolean) {
    if (this.ended) return
    this.ended = true
    const s = this.state, P = this.ctx.players, list = [...P].sort((a, b) => s.wins[b.id] - s.wins[a.id]), tw = s.mode === 'tower'
    s.phase = 'over'
    s.note = tw ? (won ? 'Chinh phục đỉnh tháp!' : msg('Dừng ở tầng {0}', s.floor)) : msg('{0} vô địch võ đài!', list[0].name)
    this.ev.push('win')
    this.ctx.end({ title: s.note, rows: list.map((p) => ({ id: p.id, name: p.name, color: p.color, rank: 1 + list.filter((o) => s.wins[o.id] > s.wins[p.id]).length, detail: msg(tw ? 'thắng {0} tầng, {1}' : '{0} trận thắng, {1}', s.wins[p.id], { m: FIGHTERS[s.pick[p.id]].name } as any) })), ...(tw && !won ? { next: { floor: String(s.floor) }, nextText: msg('Đấu lại tầng {0}', s.floor) } : {}) })
  }

  private cur(i: number): In { return this.xs[i].bot ? this.xs[i].plan : this.inp.get(this.state.f[i].id) ?? blank() }
  private start(i: number, id: MoveId) {
    const f = this.state.f[i], x = this.xs[i], m = moveOf(f.c, id), o = this.state.f[1 - i]
    if (m.cost) { if (f.en < m.cost) { this.ev.push('dry', { x: f.x, y: 1.6 }); return false } f.en -= m.cost }
    if (f.st !== 'air' && f.y <= 0) f.f = o.x >= f.x ? 1 : -1
    f.st = 'move'; f.mv = id; f.k = 0; f.gd = false; x.hits = 0; x.hitT = 0
    if (id === 'l1') x.chain = 1; else if (id === 'l2') x.chain = 2; else x.chain = 9
    if (m.kind === 'blink') { this.ev.push('blink', { x: f.x, y: 1, a: m.col }); f.x = clamp(o.x + f.f * 1.3, -WALL, WALL); f.f = o.x >= f.x ? 1 : -1; this.ev.push('blink', { x: f.x, y: 1, a: m.col }) }
    if (id === 'sup') { this.state.freeze = 0.55; this.ev.push('super', { x: f.x, y: f.y + 1, a: i, b: m.name }) } else if (m.name) this.ev.push('spec', { x: f.x, y: f.y + 1, a: m.col, b: m.name }); else this.ev.push('swing', { x: f.x, y: f.y + 1, a: id })
    return true
  }
  private control(i: number) {
    const s = this.state, f = s.f[i], x = this.xs[i], q = this.cur(i), o = s.f[1 - i], F = FIGHTERS[f.c]
    const l = q.l > q.seen.l, h = q.h > q.seen.h, sp = q.s > q.seen.s
    q.seen = { l: q.l, h: q.h, s: q.s }
    const fw = q.mx * f.f > 0.45, dn = q.my > 0.5
    const want: MoveId | '' = sp ? (dn && f.en >= 100 ? 'sup' : fw ? 'b' : 'a') : l ? (q.g ? 'grab' : 'l1') : h ? (dn ? 'low' : fw ? 'over' : 'heavy') : ''
    if (want) { x.buf = want; x.bufT = 0.22 } else if ((x.bufT -= 1 / 60) <= 0) x.buf = ''
    const ground = f.y <= 0
    if (f.st === 'free') {
      f.cr = dn; f.gd = q.g
      f.f = o.x >= f.x ? 1 : -1
      const go = x.buf
      if (go) { x.buf = ''; if (this.start(i, go)) return }
      if (q.my < -0.55 && !f.gd) { f.st = 'air'; x.vy = F.jump; x.vx = q.mx * F.sp * 1.05; f.cr = false; this.ev.push('jump', { x: f.x, y: 0 }); return }
      x.vx = f.cr || Math.abs(q.mx) < 0.2 ? 0 : q.mx * F.sp * (f.gd ? 0.3 : q.mx * f.f < 0 ? 0.82 : 1)
    } else if (f.st === 'air') {
      x.vx = damp(x.vx, q.mx * F.sp, 2, 1 / 60)
      const g = x.buf; if (g) { x.buf = ''; this.start(i, g === 'a' || g === 'b' || g === 'sup' ? g : 'air') }
    } else if (f.st === 'move' && x.hits > 0 && ground) {
      // Đòn trúng thì nối được: đấm → đấm → hất → chiêu
      const g = x.buf, sp2 = g === 'a' || g === 'b' || g === 'sup', m = moveOf(f.c, f.mv as MoveId)
      if (!g || f.k * m.dur < m.on + 0.05 || m.cost) return
      if (sp2) { x.buf = ''; this.start(i, g) } else if (g === 'l1' && x.chain < 3) { x.buf = ''; this.start(i, x.chain === 1 ? 'l2' : 'l3') } else if (x.chain < 3) { x.buf = ''; this.start(i, g) }
    }
  }
  private phys(i: number, dt: number) {
    const s = this.state, f = s.f[i], x = this.xs[i], m = f.mv ? moveOf(f.c, f.mv) : null
    if (f.dz > 0) f.dz = Math.max(0, f.dz - dt)
    if (f.st === 'move' && m) {
      f.k += dt / m.dur
      const t = f.k * m.dur, on = t >= m.on && t < m.off
      if (t >= m.on && t - dt < m.on) {
        if (m.vx) x.vx = m.vx * f.f
        if (m.vy) { x.vy = m.vy; f.y = Math.max(f.y, 0.01) }
        if (m.kind === 'slam') this.ev.push('slam', { x: f.x + f.f * 0.8, y: 0, a: m.col, b: m.range })
        if (m.kind === 'bolt' || m.kind === 'fan') for (let k = 0, n = m.n ?? 1; k < n; k++) { const id = ++this.ids, a = n > 1 ? (k / (n - 1) - 0.35) * 0.62 : 0; s.bolts.push({ id, x: f.x + f.f * 0.8, y: f.y + 0.95, r: m.size!, c: m.col!, f: f.f }); this.bx.set(id, { vx: Math.cos(a) * m.v! * f.f, vy: Math.sin(a) * m.v!, own: i, mv: f.mv as MoveId, life: 2.4 }) }
      }
      if (on && m.kind !== 'bolt' && m.kind !== 'fan') this.strike(i, dt)
      if (!(on && m.vx) && f.y <= 0) x.vx = damp(x.vx, 0, 9, dt)
      if (f.k >= 1) { f.mv = ''; f.k = 0; f.st = f.y > 0 ? 'air' : 'free'; if (f.st === 'free') x.vx = 0 }
    } else if (f.st === 'stun') { x.vx = damp(x.vx, 0, 6, dt); x.stun -= dt; if (x.stun <= 0 && f.y <= 0) { f.st = 'free'; f.co = 0; x.juggle = 0; x.taken = 0 } }
    else if (f.st === 'down') { x.vx = damp(x.vx, 0, 7, dt); x.stun -= dt; if (x.stun <= 0 && f.hp > 0) { f.st = 'free'; f.dz = 0.7; f.co = 0; x.juggle = 0; x.taken = 0 } }
    if (s.phase === 'ko' && f.hp > 0 && i !== this.lose && f.y <= 0 && s.t > 0.8) { f.st = 'win'; f.mv = ''; x.vx = 0 }
    if (f.y > 0 || x.vy > 0) {
      x.vy -= G * dt; f.y += x.vy * dt
      if (f.y <= 0) {
        f.y = 0; const v = x.vy; x.vy = 0
        if (f.st === 'air') { f.st = 'free'; this.ev.push('land', { x: f.x, y: 0 }) } else if (f.st === 'move' && f.mv === 'air') { f.st = 'free'; f.mv = '' }
        else if (f.st === 'stun' || f.hp <= 0) { if (v < -9 && f.hp > 0 && x.juggle < 3) { x.vy = -v * 0.32; f.y = 0.01 } f.st = 'down'; x.stun = f.hp > 0 ? 0.55 : 99; this.ev.push('thud', { x: f.x, y: 0 }) }
      }
    }
    f.x += x.vx * dt; f.wk = f.st === 'free' ? x.vx * f.f : 0
    if (Math.abs(f.x) > WALL) { f.x = clamp(f.x, -WALL, WALL); if (f.st === 'stun' && Math.abs(x.vx) > 6) { x.vx *= -0.5; this.ev.push('wall', { x: f.x, y: f.y + 0.8 }) } }
  }
  private apart() {
    const [a, b] = this.state.f, w = 0.42 * (a.big + b.big), d = b.x - a.x
    if (Math.abs(a.y - b.y) > 1.3 || a.st === 'down' || b.st === 'down' || Math.abs(d) >= w) return
    const p = (w - Math.abs(d)) / 2 + 0.001, g = d >= 0 ? 1 : -1
    a.x = clamp(a.x - p * g, -WALL, WALL); b.x = clamp(b.x + p * g, -WALL, WALL)
  }
  private strike(i: number, _dt: number) {
    const s = this.state, f = s.f[i], x = this.xs[i], o = s.f[1 - i], id = f.mv as MoveId, m = moveOf(f.c, id), n = m.hits ?? 1
    if (x.hits >= n) return
    const t = f.k * m.dur, gap = (m.off - m.on) / n
    if (t < m.on + x.hits * gap) return
    const d = (o.x - f.x) * f.f, reach = m.range * f.big + 0.4 * (o.big - 1), wide = m.kind === 'spin' || m.kind === 'slam'
    if ((wide ? Math.abs(d) : d) > reach || (!wide && d < -0.5)) return
    const dy = o.y - f.y
    if (m.kind === 'slam' ? o.y > 0.5 : dy > 1.7 * f.big || dy < -1.7) return
    if (m.lv === 'grab' && (o.y > 0.4 || o.st === 'stun')) return
    x.hits++
    this.hurt(1 - i, i, id, m.dmg / n, n > 1 && x.hits < n, f.x)
  }
  private hurt(i: number, by: number, id: MoveId, dmg: number, soft: boolean, from: number, shot = false) {
    const s = this.state, f = s.f[i], x = this.xs[i], a = s.f[by], ax = this.xs[by], m = moveOf(a.c, id)
    if (f.st === 'down' || f.st === 'win' || f.dz > 0 || f.hp <= 0 || s.phase !== 'fight') return
    const dir = Math.sign(f.x - from) || a.f, hx = f.x - dir * 0.35, hy = Math.max(f.y + (m.lv === 'low' ? 0.35 : 1), 0.3)
    const facing = dir === -f.f
    const block = f.gd && f.st === 'free' && facing && m.lv !== 'grab' && !(m.lv === 'low' && !f.cr) && !(m.lv === 'high' && f.cr)
    if (block) {
      f.hp = Math.max(1, f.hp - dmg * (m.cost ? 0.16 : 0)); f.en = Math.min(100, f.en + 4); x.vx = dir * m.push * 0.7; ax.vx -= shot ? 0 : dir * 2.5
      s.freeze = 0.045; this.ev.push('block', { x: hx, y: hy }); this.ctx.vibrate(f.id, 20); return
    }
    const mine = f.mv ? moveOf(f.c, f.mv) : null, armor = mine?.armor && f.st === 'move' && m.lv !== 'grab'
    const counter = f.st === 'move' && !armor
    // Combo càng dài đòn càng nhẹ, để không ai bị đánh tới chết một lượt
    const scale = Math.max(0.35, 1 - x.taken * 0.09) * (counter ? 1.2 : 1) * FIGHTERS[a.c].pow * ax.dmgUp * (armor ? 0.6 : 1)
    const real = Math.max(1, dmg * scale)
    f.hp = Math.max(0, f.hp - real); x.taken++; f.co++
    a.en = Math.min(100, a.en + (m.cost ? 2 : real * 1.05)); f.en = Math.min(100, f.en + real * 0.7)
    const big = !soft && (dmg > 9 || !!m.up)
    s.freeze = big ? 0.095 : 0.05
    this.ev.push('hit', { x: hx, y: hy, a: big ? 2 : 1, b: { c: m.col ?? '#ffe27a', n: round(real, 1), co: f.co, cr: counter } })
    this.ctx.vibrate(f.id, big ? 70 : 30); if (big) this.ctx.vibrate(a.id, 25)
    if (armor && f.hp > 0) return
    f.st = 'stun'; f.mv = ''; f.k = 0; f.gd = false; f.cr = false
    x.stun = m.stun * (soft ? 0.7 : 1); x.vx = dir * m.push * (soft ? 0.35 : 1) / f.big
    if ((m.up && !soft) || f.y > 0 || f.hp <= 0) { x.juggle++; x.vy = (f.hp <= 0 ? 10 : (m.up ?? 5) / (1 + x.juggle * 0.22)) / f.big; f.y = Math.max(f.y, 0.02) }
    if (x.juggle > 4) f.dz = 0.5
  }
  private shots(dt: number) {
    const s = this.state
    for (const b of s.bolts) {
      const q = this.bx.get(b.id)!, o = s.f[1 - q.own]
      b.x += q.vx * dt; b.y += q.vy * dt; q.life -= dt
      if (Math.abs(b.x - o.x) < b.r + 0.42 * o.big && b.y > o.y - b.r && b.y < o.y + (o.cr ? 1.1 : 1.75) * o.big + b.r && o.st !== 'down' && o.dz <= 0) { this.hurt(1 - q.own, q.own, q.mv, moveOf(s.f[q.own].c, q.mv).dmg, false, b.x - q.vx * 0.05, true); q.life = 0; this.ev.push('pop', { x: b.x, y: b.y, a: b.c }) }
      for (const c of s.bolts) if (c !== b && this.bx.get(c.id)!.own !== q.own && q.life > 0 && this.bx.get(c.id)!.life > 0 && Math.hypot(b.x - c.x, b.y - c.y) < b.r + c.r) { if (b.r <= c.r * 1.5) q.life = 0; if (c.r <= b.r * 1.5) this.bx.get(c.id)!.life = 0; this.ev.push('pop', { x: b.x, y: b.y, a: b.c }) }
      if (Math.abs(b.x) > WALL + 3 || b.y < -0.5) q.life = 0
    }
    s.bolts = s.bolts.filter((b) => (this.bx.get(b.id)!.life > 0 ? true : (this.bx.delete(b.id), false)))
  }

  /** Máy đánh: nhìn khoảng cách, đỡ khi thấy đòn, trừng phạt khi đối thủ hụt. lv 0..1 quyết định độ nhanh và khôn. */
  private brain(i: number, dt: number) {
    const s = this.state, f = s.f[i], o = s.f[1 - i], x = this.xs[i], p = x.plan, lv = x.lv, r = this.r
    if ((x.think -= dt) > 0) return
    x.think = 0.3 - lv * 0.2 + r() * 0.1
    const d = Math.abs(o.x - f.x), to = o.x > f.x ? 1 : -1, F = FIGHTERS[f.c], far = ['bolt', 'fan'].includes(F.moves.a.kind)
    p.g = false; p.my = 0; p.mx = 0
    const tap = (k: 'l' | 'h' | 's', mx = 0, my = 0) => { p[k]++; p.mx = mx * to; p.my = my }
    if (f.st === 'move' && x.hits > 0) { if (r() < 0.35 + lv * 0.6) { if (x.chain >= 3 && f.en >= 25 && r() < lv) f.en >= 100 ? tap('s', 0, 1) : tap('s', r() < 0.5 ? 1 : 0); else tap('l') } return }
    const threat = (o.st === 'move' && o.k < 0.5 && d < 3) || s.bolts.some((b) => this.bx.get(b.id)!.own !== i && Math.abs(b.x - f.x) < 3.2)
    if (threat && r() < 0.18 + lv * 0.68) { const m = o.mv ? moveOf(o.c, o.mv) : null; if (m?.lv === 'grab' || (s.bolts.length && r() < 0.35)) p.my = -1; else { p.g = true; p.my = m?.lv === 'low' ? 1 : 0 } return }
    if (o.st === 'down' || o.dz > 0) { p.mx = d < 2.2 ? -to : 0; return }
    if (o.gd && d < 1.3 && r() < 0.3 + lv * 0.4) { p.g = true; p.l++; return }
    if (f.en >= 100 && d < 3 && r() < 0.25 + lv * 0.4) return tap('s', 0, 1)
    if (d > 4.5) { if (far && f.en >= 25 && r() < 0.3 + lv * 0.25) return tap('s'); p.mx = to; if (r() < 0.12) p.my = -1; return }
    if (d > 1.7) { if (f.en >= 25 && r() < 0.15 + lv * 0.25) return tap('s', r() < 0.5 ? 1 : 0); if (r() < 0.16) { p.my = -1; p.mx = to; return } if (d < 2.1 && r() < 0.3) return tap('h'); p.mx = r() < 0.82 ? to : -to; return }
    if (f.st === 'air') return tap('h')
    const q = r()
    if (q < 0.5) tap('l'); else if (q < 0.64) tap('h', 0, 1); else if (q < 0.76) tap('h', 1); else if (q < 0.86) tap('h'); else p.mx = -to
  }
}
