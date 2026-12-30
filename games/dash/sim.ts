import { clamp, EventLog, msg, rng, shuffle, type GameEvent, type GameHost, type HostCtx, type Save, type Text } from '@arcade/sdk'
import { stepBody, under, type Body, type Hit, type Inp, type Live } from './body'
import { course, MAPS, type Course, type Hz, type Pc } from './course'
import { cycle, lamp } from './arenas'
import { teamName, TRIALS, type Obj } from './trials'
import { allowed, keys, load, pack } from './wardrobe'

export interface Pl extends Body { id: string; ry: number; fin: number; out: number; cp: number; bub: number; bx: number; by: number; bz: number; score: number; got: number; pt: number; egg: number; kite: number; held: number; ghost: boolean; rk: number; hold: boolean; act: number
  /** Đội 0 đỏ, 1 xanh, -1 không chia đội. */ tm: number; /** Dân làng vào cho đủ đội. */ npc: boolean; /** Đang mang: sầu riêng hoặc lượng nước. */ car: number; /** Bộ đồ đang mặc. */ wr: number; /** Giây còn được che chở. */ safe: number; beat: number; combo: number; air: number; /** Công góp cho đội, để phân thứ hạng khi loại. */ con: number; grab: boolean; bet: number; cd: number }
export interface Egg { id: number; x: number; y: number; z: number }
export interface DashGame { phase: 'intro' | 'count' | 'run' | 'end' | 'board' | 'over'; t: number; rt: number; round: number; rounds: number; map: string; seed: number; k: number; mode: string; p: Pl[]; gone: [number, number][]; db: [number, number][]; eggs: Egg[]; kites: Egg[]; o: Obj[]; x: number[]; team: number[]; final: boolean; note: Text; ev: GameEvent[]; best: number; left: number }
export const CARRY = 20, nest = (i: number) => { const s = i < 4 ? -1 : 1; return { x: -7.4 + (i % 4) * 4.93, z: s * 6.6 } }
export const medal = (len: number, t: number) => { const v = len / t; return v > 3.9 ? 3 : v > 3.2 ? 2 : v > 2.4 ? 1 : 0 }
/** Số người được đi tiếp sau vòng r (0..2) của đại hội. */
export const quota = (n: number, r: number) => Math.min(n, Math.max(Math.min(n, 3), Math.round(n * [0.75, 0.6, 0.45][r])))
const { hypot, min, max, floor, abs, atan2, sin, cos, PI } = Math
const PTS = [10, 8, 6, 5, 4, 3, 2, 1], DIRS = [0, 0.45, -0.45, 0.95, -0.95, 1.7, -1.7, PI]
export interface AI { t: number; mx: number; my: number; j: boolean; d: boolean; lane: number; lz: number; stuck: number; tx: number; tz: number; n: number }
const info = (id: string) => MAPS.find((m) => m.id === id)!
export class DashSim implements GameHost<DashGame> {
  state: DashGame; c!: Course; ev = new EventLog(); r: () => number; live: Live = { gone: new Map(), db: new Map() }; private inp = new Map<string, any>(); private last = new Map<string, any>(); private bot = new Set<string>(); private ai = new Map<string, AI>(); private maps: string[] = []; private n = 0; private near: Pc[] = []; private nh: Hz[] = []; lvl: number
  private vels = new Map<number, { x: number; z: number }>(); private cur = new Map<string, Inp>(); private wear = new Map<string, { xu: number; vm: number; wr: number }>(); private bets = new Map<string, number>()
  constructor(private ctx: HostCtx, save: Save = {}) {
    const o = ctx.options; this.r = rng(ctx.seed); this.lvl = { easy: 0, mid: 1, hard: 2 }[o.level as string] ?? 1; const mode = o.mode ?? 'points'
    ctx.players.forEach((p) => { if (p.bot) this.bot.add(p.id); else this.wear.set(p.id, load(save, p.name)); this.inp.set(p.id, {}); this.last.set(p.id, { j: 0, d: 0, w: 0 }) })
    const n = mode === 'one' ? 1 : mode === 'show' ? 4 : mode === 'knock' ? min(5, max(2, ctx.players.length - 1)) : Number(o.rounds ?? 5)
    const pick = (f: (m: (typeof MAPS)[number]) => boolean) => shuffle(this.r, MAPS.filter((m) => m.id !== 'rand' && f(m)).map((m) => m.id))
    if (mode === 'one') this.maps = [MAPS.some((m) => m.id === o.map) ? o.map : 'tre']
    else {
      const race = shuffle(this.r, MAPS.filter((m) => m.mode === 'race' && !m.final).map((m) => m.id)), oth = pick((m) => m.mode !== 'race' && !m.final)
      if (mode === 'show') this.maps = [race[0], pick((m) => (m.mode === 'stay' && !m.final) || m.mode === 'score' || m.mode === 'kite' || m.mode === 'egg')[0], pick((m) => m.mode === 'team')[0], pick((m) => !!m.final)[0]]
      else for (let i = 0; i < n; i++) this.maps.push(i % 2 ? oth.shift() ?? race.shift()! : race.shift()!)
    }
    this.state = { phase: 'intro', t: 0, rt: 0, round: 0, rounds: n, map: '', seed: 0, k: 0, mode, p: ctx.players.map((p, i) => ({ id: p.id, score: 0, ghost: false, rk: 0, npc: false, bet: 0, wr: this.wear.get(p.id)?.wr ?? this.botWear(i) }) as Pl), gone: [], db: [], eggs: [], kites: [], o: [], x: [], team: [], final: false, note: '', ev: this.ev.list, best: 0, left: 0 }
    this.start()
  }
  private botWear(i: number) { return pack([[1, 2, 1, 3, 1, 4, 2, 1][i % 8], i % 3 ? 0 : 1 + (i % 2), i % 4 === 1 ? 1 : 0]) }
  id() { return ++this.n }
  vel(id: number) { let v = this.vels.get(id); if (!v) this.vels.set(id, (v = { x: 0, z: 0 })); return v }
  /** Người đã bị loại chỉ còn ngồi xem (đường đua của chế độ loại dần thì vẫn chạy cho vui). */
  away(p: Pl) { return p.ghost && (this.state.mode === 'show' || this.c.mode !== 'race') }
  /** Nút người hoặc máy đang bấm trong nhịp này. */
  inpOf(p: Pl) { return this.cur.get(p.id) ?? { mx: 0, my: 0, j: false, d: false, h: false } }
  buzz(p: Pl, v: number | number[]) { if (!p.npc && !this.bot.has(p.id)) this.ctx.vibrate(p.id, v) }
  spill(p: Pl, k: number) { if (this.state.map === 'nuoc' && p.car > 0) { p.car = max(0, p.car - k); this.ev.push('spill', { x: p.x, y: p.y, z: p.z }) } }
  /** Chỗ đứng đầu bài của đội: đỏ bên trái, xanh bên phải. */
  side(p: Pl, x: number): [number, number, number] { const n = this.state.p.filter((q) => !q.ghost && q.tm === p.tm), k = n.indexOf(p); return [(p.tm ? 1 : -1) * x, 0, (k - (n.length - 1) / 2) * 2.4] }

  private start() {
    const s = this.state; s.p = s.p.filter((p) => !p.npc); s.map = this.maps[s.round]
    const alive = s.p.filter((p) => !p.ghost).length
    // Còn ít người quá thì vòng đội đổi sang đua
    if (s.mode === 'show' && info(s.map).mode === 'team' && alive < 4) s.map = shuffle(this.r, MAPS.filter((m) => m.mode === 'race' && !m.final && m.id !== 'rand' && m.id !== this.maps[0]).map((m) => m.id))[0]
    s.seed = floor(this.r() * 1e6); s.k = clamp(this.lvl + (s.round / max(1, s.rounds)) * 1.2, 0, 3); s.k = floor(s.k * 10) / 10; this.c = course(s.map, s.seed, s.k); s.phase = 'intro'; s.t = 3.4; s.rt = 0; s.note = info(s.map).hint; this.live.gone.clear(); this.live.db.clear(); this.live.tx = this.live.tz = 0; s.gone = []; s.db = []; s.eggs = []; s.kites = []; s.o = []; s.x = []; s.team = []; s.best = 0; this.vels.clear(); this.cur.clear(); s.final = !!info(s.map).final
    const c = this.c, T = TRIALS[s.map], ord = shuffle(this.r, s.p.map((_, i) => i))
    if (c.mode === 'team') {
      const on = shuffle(this.r, s.p.filter((p) => !p.ghost)), size = max(2, Math.ceil(on.length / 2))
      on.forEach((p, i) => (p.tm = i % 2))
      for (let t = 0; t < 2; t++) for (let k = on.filter((p) => p.tm === t).length; k < size; k++) { const id = 'n' + t + k; s.p.push({ id, score: 0, ghost: false, rk: 0, npc: true, tm: t, bet: 0, wr: 1 } as Pl); this.bot.add(id) }
    }
    s.p.forEach((p, i) => {
      const k = p.npc ? i : ord[i], a = (k / s.p.length) * PI * 2 + 0.4
      Object.assign(p, { vx: 0, vy: 0, vz: 0, g: true, pid: -1, coy: 0, dv: 0, st: 0, ry: PI, fin: 0, out: 0, cp: 0, bub: 0, bx: 0, by: 0, bz: 0, got: 0, pt: 0, egg: 0, kite: 0, held: 0, hold: false, act: 0, car: 0, safe: 0, beat: 0, combo: 0, air: 0, con: 0, grab: false, cd: 0, y: 0.02 })
      if (c.mode !== 'team') p.tm = -1
      this.ai.set(p.id, { t: this.r() * 0.2, mx: 0, my: 0, j: false, d: false, lane: (this.r() - 0.5) * 6, lz: 9, stuck: 0, tx: 0, tz: 0, n: -1 })
      let x = -4.4 + (k % 4) * 2.9, z = 3.4 - floor(k / 4) * 2.2
      if (c.mode === 'stay') { x = cos(a) * 4.6; z = sin(a) * 4.4 } else if (c.mode === 'egg') { const q = nest(i); x = q.x; z = q.z * 0.8 } else if (c.mode === 'kite') { x = cos(a) * 6; z = sin(a) * 5 }
      p.x = x; p.z = z
    })
    // Đặt chỗ riêng của bài: tính xong hết rồi mới gán để thứ tự không ảnh hưởng nhau
    if (T?.spawn) s.p.forEach((p, i) => { if (p.ghost) return; const [x, y, z] = T.spawn!(this, p, s.p.filter((q) => !q.ghost).indexOf(p)); p.x = x; p.y = y + 0.02; p.z = z; const q = this.ai.get(p.id)!; q.tx = x; q.tz = z; void i })
    s.p.filter((p) => this.away(p)).forEach((p) => { p.x = 0; p.z = 0; p.y = -30 })
    for (const p of s.p) { const q = this.ai.get(p.id)!; q.tx ||= p.x; q.tz ||= p.z }
    if (c.mode === 'egg') for (let i = 0; i < 9; i++) this.egg(); if (c.mode === 'kite') for (let i = 0; i < max(1, floor(s.p.length / 3)); i++) s.kites.push({ id: ++this.n, x: i * 2 - 1, y: 0, z: 0 })
    T?.setup?.(this)
    this.ev.push('intro', { a: s.map })
  }
  private egg() { const a = this.r() * 6.28, d = 1 + this.r() * 3.4; this.state.eggs.push({ id: ++this.n, x: cos(a) * d * 1.4, y: 0, z: sin(a) * d * 0.9 }) }
  input(id: string, d: any) { this.inp.set(id, d ?? {}) }
  setOnline(id: string, on: boolean) { if (on) this.bot.delete(id); else this.bot.add(id) }
  hud(id: string) {
    const s = this.state, p = s.p.find((q) => q.id === id)!, m = info(s.map), w = this.wear.get(id)
    const spec = s.mode === 'show' && p.ghost, target = spec ? s.p[p.bet] : undefined
    return { phase: s.phase, t: Math.ceil(s.t), map: m.name, id: s.map, hint: m.hint, mode: m.mode, round: s.round + 1, rounds: s.rounds, fin: p.fin > 0, out: p.out > 0, rk: p.rk, score: p.score, pt: p.pt, got: floor(p.got), egg: p.egg, kite: p.kite > 0 && m.mode === 'kite', ghost: p.ghost, place: this.place(p), show: s.mode === 'show', final: s.final, tm: p.tm, goals: s.team.length && s.map !== 'ngo' ? [...s.team] : null,
      car: s.map === 'nuoc' ? Math.round(p.car * 10) : s.map === 'sau' ? p.car : 0, combo: s.map === 'ngo' || s.map === 'bao' ? p.combo : 0, beat: s.map === 'ngo' && s.phase === 'run' ? s.x[1] : 0, call: s.map === 'cho' && s.phase === 'run' && cycleOf(this) >= 0 ? cycleOf(this) : -1,
      target: target ? this.ctx.players.find((q) => q.id === target.id)?.name ?? '' : '', wait: spec ? Math.ceil(p.cd) : 0,
      wr: w?.wr ?? 0, xu: w?.xu ?? 0, vm: w?.vm ?? 0 }
  }
  private place(p: Pl) { if (this.c.mode !== 'race') return 0; const v = (q: Pl) => (q.fin ? 1e6 - q.fin : -q.z); return 1 + this.state.p.filter((q) => q !== p && !q.ghost && v(q) > v(p)).length }
  snapshot(): DashGame { const r = (v: number) => Math.round(v * 100) / 100, s = this.state; return { ...s, t: r(s.t), rt: r(s.rt), x: s.x.map(r), team: s.team.map(r), o: s.o.map((o) => ({ ...o, x: r(o.x), y: r(o.y), z: r(o.z), a: r(o.a), v: r(o.v) })), p: s.p.map((p) => ({ ...p, x: r(p.x), y: r(p.y), z: r(p.z), vx: r(p.vx), vy: r(p.vy), vz: r(p.vz), ry: r(p.ry), dv: r(p.dv), st: r(p.st), bub: r(p.bub), got: r(p.got), car: r(p.car), safe: r(p.safe), act: r(p.act), beat: r(p.beat), con: r(p.con), cd: r(p.cd), air: r(p.air), held: r(p.held), kite: r(p.kite) })), ev: [...s.ev] } }

  step(dt: number) {
    const s = this.state, c = this.c; s.t -= dt
    this.wardrobe()
    if (s.phase === 'intro') { if (s.t <= 0) { s.phase = 'count'; s.t = 3; this.ev.push('count') } return }
    if (s.phase === 'count') { if (s.t <= 0) { s.phase = 'run'; s.t = TRIALS[s.map]?.time ?? (c.mode === 'race' ? 130 : c.mode === 'stay' ? 80 : 60); this.ev.push('go') } return }
    if (s.phase === 'end') { this.move(dt, false); if (s.t <= 0) this.board(); return }
    if (s.phase === 'board') { if (s.t <= 0) this.next(); return }
    if (s.phase === 'over') return
    s.rt += dt; this.move(dt, true); TRIALS[s.map]?.step?.(this, dt); if (s.mode === 'show') this.fans(dt); this.rules(dt)
  }
  /** Điện thoại chọn đồ: w là bộ đồ, wn tăng mỗi lần chọn. */
  private wardrobe() {
    for (const [id, w] of this.wear) {
      const d = this.inp.get(id), l = this.last.get(id); if (!d || (d.wn ?? 0) === l.w) continue; l.w = d.wn ?? 0
      if (!allowed(d.w, w.xu, w.vm)) continue; w.wr = d.w; const p = this.state.p.find((q) => q.id === id)!; p.wr = d.w; this.save(id)
    }
  }
  private save(id: string) { const w = this.wear.get(id)!, k = keys(this.name(id) as string); this.ctx.setSave(k.xu, w.xu); this.ctx.setSave(k.vm, w.vm); this.ctx.setSave(k.wr, w.wr) }
  private move(dt: number, on: boolean) {
    const s = this.state, c = this.c, t = s.rt, T = TRIALS[s.map]
    this.cur.clear()
    for (const p of s.p) {
      if (this.away(p)) continue
      if (p.out && p.y < c.low - 9) continue; p.act = max(0, p.act - dt); p.safe = max(0, p.safe - dt); p.grab = false
      if (p.bub > 0) { p.bub = max(0, p.bub - dt); const q = this.home(p), k = clamp(1 - p.bub / 1.1, 0, 1), e = k * k * (3 - 2 * k); p.x = p.bx + (q.x - p.bx) * e; p.z = p.bz + (q.z - p.bz) * e; p.y = p.by + (q.y + 0.4 - p.by) * e + sin(k * PI) * 2; p.vx = p.vy = p.vz = 0; p.st = 0; p.g = false; if (!p.bub) p.safe = 1.4; continue }
      this.near = c.pcs.filter((q) => abs(q.z - p.z) < q.hz + 13); this.nh = c.hz.filter((q) => abs(q.z - p.z) < q.L + 13)
      let i: Inp = { mx: 0, my: 0, j: false, d: false, h: false }; if (on && !p.out) i = this.bot.has(p.id) ? T?.bot ? T.bot(this, p, this.ai.get(p.id)!, dt) : this.think(p, dt) : this.read(p); if (p.fin) i = { mx: 0, my: p.z > c.end - 3 ? -0.6 : 0, j: false, d: false, h: false }
      this.cur.set(p.id, i)
      // Ghe tự đi theo luật riêng
      if (s.map === 'ngo') continue
      p.hold = i.h; const tug = s.p.find((q) => q !== p && !q.out && !p.out && q.hold && !q.ghost && !p.ghost && q.st <= 0 && hypot(q.x - p.x, q.z - p.z) < 1.25 && abs(q.y - p.y) < 1 && sin(q.ry) * (p.x - q.x) + cos(q.ry) * (p.z - q.z) > 0.2); if (tug) { if (!p.grab && this.r() < dt * 4) this.buzz(p, 25); p.grab = true } i = { ...i, slow: (tug ? 0.45 : 1) * (p.hold && s.p.some((q) => q !== p && !q.ghost && hypot(q.x - p.x, q.z - p.z) < 1.25) ? 0.6 : 1) * (p.kite && c.mode === 'kite' ? 0.93 : 1) * (p.egg ? 0.95 : 1) }; if (tug && i.j) i.j = this.r() < 0.5
      if (on) T?.feel?.(this, p, i, dt)
      const vy = p.vy, e = stepBody(p, i, c, this.near, this.nh, t, dt, this.live)
      if (hypot(p.vx, p.vz) > 0.6 && p.st <= 0) { const a = atan2(p.vx, p.vz); p.ry += Math.atan2(sin(a - p.ry), cos(a - p.ry)) * min(1, dt * 14) }
      if (e.jump) { this.ev.push('jump', { x: p.x, y: p.y, z: p.z }); this.spill(p, 0.15) } if (i.d && p.dv > 0.6) { this.ev.push('dive', { x: p.x, y: p.y, z: p.z }); this.spill(p, 0.35) } if (e.land && vy < -7) this.ev.push('land', { x: p.x, y: p.y, z: p.z }); if (e.hit) this.touch(p, e.hit, e.id)
      if (p.g) { const q = c.pcs[p.pid]; if (q?.fall && !p.ghost && !this.live.gone.has(q.id)) { this.live.gone.set(q.id, t); s.gone.push([q.id, Math.round(t * 100) / 100]); this.ev.push('leaf', { x: q.x, y: q.y, z: q.z }) } }
      if (c.crown && on && !p.ghost && !p.fin && abs(p.x - c.crown.x) < 1.1 && abs(p.z - c.crown.z) < 1.1 && c.crown.y - p.y < 1.35 && c.crown.y - p.y > -0.6) { p.fin = t; this.ev.push('fin', { x: p.x, y: p.y, z: p.z, a: p.id }) }
    }
    if (s.map === 'ngo') return
    for (let a = 0; a < s.p.length; a++) for (let b = a + 1; b < s.p.length; b++) { const p = s.p[a], q = s.p[b]; if (p.ghost || q.ghost || p.bub > 0 || q.bub > 0 || p.out || q.out || abs(p.y - q.y) > 1.2) continue; const dx = q.x - p.x, dz = q.z - p.z, d = hypot(dx, dz) || 0.01; if (d > 0.76) continue; const k = (0.76 - d) / 2 / d; p.x -= dx * k; p.z -= dz * k; q.x += dx * k; q.z += dz * k; for (const [u, v, g] of [[p, q, 1], [q, p, -1]] as [Pl, Pl, number][]) if (u.dv > 0.15 && v.st <= 0 && v.safe <= 0 && (u.tm < 0 || u.tm !== v.tm) && on) { v.vx = (dx / d) * 7 * g; v.vz = (dz / d) * 7 * g; v.vy = 3.4; v.g = false; v.st = 0.55; this.ev.push('bump', { x: v.x, y: v.y, z: v.z, a: v.id }); this.buzz(v, 60); this.spill(v, 0.5); this.steal(u, v) } }
  }
  /** Chỗ phao thả xuống. */
  private home(p: Pl) {
    const c = this.c; if (c.mode === 'race') { const q = c.cps[p.cp]; return { x: q.x + this.ai.get(p.id)!.lane * 0.3, y: q.y, z: q.z } }
    if (p.tm >= 0) return { x: p.tm ? 7 : -7, y: 0, z: this.ai.get(p.id)!.lane * 0.6 }
    return { x: this.ai.get(p.id)!.lane * 0.8, y: 0, z: 2.5 }
  }
  private touch(p: Pl, h: Hit, id: number) {
    const s = this.state; if (h === 'hit') { this.ev.push('hit', { x: p.x, y: p.y, z: p.z, a: p.id }); this.buzz(p, [60, 40, 60]); this.spill(p, 0.5); if (p.egg) { p.egg = 0; s.eggs.push({ id: ++this.n, x: clamp(p.x, -9, 9), y: 0, z: clamp(p.z, -7, 7) }) } }
    else if (h === 'bounce') this.ev.push('bounce', { x: p.x, y: p.y, z: p.z, a: id }); else if (h === 'post' && p.act <= 0) { p.act = 0.3; this.ev.push('post', { x: p.x, y: p.y, z: p.z }) }
    else if ((h === 'door' && !this.live.db.has(id)) || (h === 'wall' && !this.live.db.has(id))) { const q = this.c.pcs[id], v = h === 'door' ? 1 : 2; this.live.db.set(id, v); s.db.push([id, v]); this.ev.push(h, { x: q.x, y: q.y - 1.3, z: q.z, a: id }) }
  }
  private steal(u: Pl, v: Pl) { if (this.c.mode === 'kite' && v.kite && !u.kite && v.held > 0.8) { u.kite = v.kite; v.kite = 0; u.held = 0; this.ev.push('kite', { x: u.x, y: u.y, z: u.z, a: u.id }) } if (v.egg && !u.egg) { u.egg = 1; v.egg = 0 } }
  private read(p: Pl): Inp { const d = this.inp.get(p.id), l = this.last.get(p.id), j = (d.j ?? 0) !== l.j, v = (d.d ?? 0) !== l.d; l.jb = j ? 0.14 : max(0, (l.jb ?? 0) - 1 / 60); l.j = d.j ?? 0; l.d = d.d ?? 0; const s = this.state.map; const go = s === 'ngo' ? j : s === 'bao' ? l.jb > 0 : l.jb > 0 && (p.g || p.coy > 0) && p.st <= 0; if (go) l.jb = 0; return { mx: clamp(Number(d.mx) || 0, -1, 1), my: clamp(Number(d.my) || 0, -1, 1), j: go, d: v, h: !!d.h } }

  /** Người đã bị loại ngồi trên bờ: chọn một bạn để ném bom nước hoặc tung hoa cổ vũ. */
  private fans(dt: number) {
    const s = this.state, on = s.p.filter((p) => !p.ghost && !p.npc && !p.out && !p.fin)
    for (const p of s.p) {
      if (!p.ghost) continue
      p.cd = max(0, p.cd - dt)
      if (!on.includes(s.p[p.bet])) p.bet = on.length ? s.p.indexOf(on[floor(this.r() * on.length)]) : p.bet
      const i = this.bot.has(p.id) ? { j: this.r() < dt * 0.08, d: false, h: this.r() < dt * 0.05 } : this.read({ ...p, g: true, st: 0 })
      if (i.d && on.length) p.bet = s.p.indexOf(on[(on.indexOf(s.p[p.bet]) + 1) % on.length])
      // Đặt cược là người đang theo lúc chung kết vừa chạy được vài giây
      if (s.final && s.rt > 8 && !this.bets.has(p.id)) this.bets.set(p.id, p.bet)
      const q = s.p[p.bet]; if (!q || q.ghost || q.out || p.cd > 0) continue
      if (i.j) { p.cd = 7; s.o.push({ id: this.id(), k: 'balloon', x: q.x + q.vx * 0.9, y: q.y + 9, z: q.z + q.vz * 0.9, a: 0, v: q.y }); this.ev.push('toss') }
      else if (i.h) { p.cd = 7; q.safe = 3; this.ev.push('cheer', { x: q.x, y: q.y + 1.5, z: q.z, a: q.id }) }
    }
    for (const o of [...s.o]) {
      if (o.k !== 'balloon') continue; o.y -= 10 * dt; if (o.y > o.v + 0.4) continue
      s.o.splice(s.o.indexOf(o), 1); this.ev.push('splat', { x: o.x, y: o.y, z: o.z })
      for (const p of s.p) if (!p.ghost && !p.out && !p.fin && p.safe <= 0 && p.st <= 0 && hypot(p.x - o.x, p.z - o.z) < 1.4 && abs(p.y - o.v) < 1.8) { p.vx *= 0.2; p.vz *= 0.2; p.vy = 3; p.g = false; p.st = 0.55; this.ev.push('bump', { x: p.x, y: p.y, z: p.z, a: p.id }); this.buzz(p, 80); this.spill(p, 0.3) }
    }
  }

  private rules(dt: number) {
    const s = this.state, c = this.c, t = s.rt, P = s.p, liveP = P.filter((p) => !p.ghost)
    const run = P.filter((p) => !p.fin && !p.ghost), front = run.length ? min(...run.map((p) => p.z)) : c.end + 6
    for (const p of P) {
      if (this.away(p)) continue
      if (c.mode === 'race') {
        while (c.cps[p.cp + 1] && p.z < c.cps[p.cp + 1].z && p.g) { p.cp++; if (!p.ghost) this.ev.push('cp', { x: p.x, y: p.y, z: p.z, a: p.id }) }
        if (!p.fin && !c.crown && p.z < c.end && p.y > c.cps.at(-1)!.y - 3) { p.fin = t; if (!p.ghost) { this.ev.push('fin', { x: p.x, y: p.y, z: p.z, a: p.id }); if (liveP.filter((q) => q.fin).length === 1) s.t = min(s.t, 25) } }
        const base = c.cps[p.cp].y; if (!p.bub && p.y < base - 6.5) { this.ev.push('splash', { x: p.x, y: base - 6, z: p.z, a: p.id }); this.fly(p) }
        // Bị bỏ quá xa thì phao kéo lên. Người thật đã có khung hình riêng nên được tụt xa hơn
        if (p.bub <= 0 && !p.fin && p.z > front + (this.ctx.players.some((q) => q.id === p.id && !q.bot) ? 60 : 34)) { let k = p.cp; c.cps.forEach((q, i) => { if (q.z > front + 9) k = max(k, i) }); if (k > p.cp) { p.cp = k; this.ev.push('tow', { a: p.id, x: p.x, y: p.y, z: p.z }); this.fly(p) } }
      } else if (c.mode === 'stay') { if (!p.out && p.y < c.low - 5.5) { p.out = t; this.ev.push('splash', { x: p.x, y: c.low - 5, z: p.z, a: p.id }) } }
      else if (p.y < -6 && p.bub <= 0) { this.ev.push('splash', { x: p.x, y: -5.5, z: p.z, a: p.id }); if (p.kite) { p.kite = 0; s.kites.push({ id: ++this.n, x: 0, y: 0, z: 0 }) } p.egg = 0; p.car = 0; this.fly(p) }
      if (c.mode === 'egg' && !p.ghost && p.st <= 0) {
        const e = p.egg ? undefined : s.eggs.find((q) => hypot(q.x - p.x, q.z - p.z) < 0.8 && abs(p.y - q.y) < 1.3); if (e) { s.eggs.splice(s.eggs.indexOf(e), 1); p.egg = 1; this.ev.push('get', { x: p.x, y: p.y, z: p.z }) }
        P.forEach((o, i) => { const q = nest(i); if (hypot(q.x - p.x, q.z - p.z) > 1.05 || p.y > 1.2) return; if (o === p && p.egg) { p.egg = 0; p.got++; this.ev.push('nest', { ...q, y: 0.4, a: p.id }) } else if (o !== p && !p.egg && o.got > 0 && p.act <= 0) { o.got--; p.egg = 1; p.act = 1; this.ev.push('rob', { ...q, y: 0.4, a: o.id }); this.buzz(o, 80) } })
      }
      if (c.mode === 'kite' && !p.ghost) { if (!p.kite) { const e = s.kites.find((q) => hypot(q.x - p.x, q.z - p.z) < 0.9 && p.y < 1.4); if (e) { s.kites.splice(s.kites.indexOf(e), 1); p.kite = 1; p.held = 0; this.ev.push('kite', { x: p.x, y: p.y, z: p.z, a: p.id }) } else if (p.hold && p.st <= 0) { const v = P.find((q) => q.kite && q.held > 1.2 && hypot(q.x - p.x, q.z - p.z) < 1.2 && abs(q.y - p.y) < 1); if (v) this.steal(p, v) } } else { p.held += dt; p.got += dt } }
    }
    if (c.mode === 'egg' && s.eggs.length < 5 && this.r() < dt * 1.4) this.egg()
    s.left = liveP.filter((p) => !p.out).length
    const done = TRIALS[s.map]?.done?.(this) || (c.crown ? liveP.some((p) => p.fin) : c.mode === 'race' ? liveP.every((p) => p.fin) : c.mode === 'stay' ? s.left <= (liveP.length > 1 ? 1 : 0) : false)
    if (done || s.t <= 0) this.finish()
  }
  private fly(p: Pl) { p.bub = 1.1; p.bx = p.x; p.by = max(p.y, this.c.low - 6); p.bz = p.z }
  private finish() {
    const s = this.state, m = this.c.mode, L = s.p.filter((p) => !p.ghost), T = s.team, win = m === 'team' ? (T[0] === T[1] ? -1 : T[0] > T[1] ? 0 : 1) : -1
    const v = (p: Pl) => (m === 'race' ? (p.fin ? 1e6 - p.fin : -p.z) : m === 'stay' ? (p.out || 1e6) : m === 'team' ? (win < 0 || p.tm === win ? 1 : 0) : Math.round(p.got * 10))
    const real = L.filter((p) => !p.npc)
    real.forEach((p) => { p.rk = 1 + real.filter((q) => v(q) > v(p) + 1e-6).length; p.pt = s.mode === 'knock' || s.mode === 'show' ? 0 : PTS[p.rk - 1]; p.score += p.pt }); s.p.filter((p) => p.ghost).forEach((p) => (p.pt = 0)); L.filter((p) => p.npc).forEach((p) => (p.rk = v(p) ? 1 : 2))
    // Mỗi bài xong được xu theo thứ hạng
    for (const p of real) { const w = this.wear.get(p.id); if (w) { w.xu += 6 + max(0, 5 - p.rk) * 2; this.save(p.id) } }
    if (m === 'race') { const hs = L.filter((p) => p.fin && !this.bot.has(p.id)); if (hs.length) { s.best = min(...hs.map((p) => p.fin)); if (s.map !== 'rand') { this.ctx.setSave('m' + s.map, medal(this.c.len * (info(s.map).pace ?? 1), s.best), 'max'); this.ctx.setSave('t' + s.map, Math.round(s.best * 100), 'min') } } }
    s.phase = 'end'; s.t = 2.6; const w = real.filter((p) => p.rk === 1); s.note = m === 'team' ? (win < 0 ? 'Hoà!' : teamName(win)) : w.length === 1 ? msg(s.final && s.mode === 'show' ? '{0} đoạt vương miện!' : '{0} nhất bài này!', this.name(w[0].id)) : 'Hoà!'; this.ev.push('end', { a: w[0]?.id })
  }
  private name(id: string): Text { return this.ctx.players.find((p) => p.id === id)?.name ?? msg('Dân làng') }
  private board() {
    const s = this.state; if (s.mode === 'one') return this.over()
    const L = s.p.filter((p) => !p.ghost && !p.npc).sort((a, b) => a.rk - b.rk || b.con - a.con)
    if (s.mode === 'knock') { const keep = max(1, Math.round((s.p.filter((p) => !p.npc).length * (s.rounds - s.round - 1)) / s.rounds) || 1); L.slice(max(keep, s.round === s.rounds - 1 ? 1 : 2)).forEach((p) => { p.ghost = true; p.score = s.round + 1 }) }
    if (s.mode === 'show') {
      if (s.final) return this.over()
      L.slice(quota(this.ctx.players.length, s.round)).forEach((p) => { p.ghost = true; p.score = s.round + 1; p.cd = 2; p.bet = 0 })
    }
    s.phase = 'board'; s.t = 5; this.ev.push('board')
  }
  private next() { const s = this.state; if (s.round + 1 >= s.rounds || (s.mode === 'knock' && s.p.filter((p) => !p.ghost && !p.npc).length < 2)) return this.over(); s.round++; this.start() }
  private over() {
    const s = this.state; if (s.phase === 'over') return; s.phase = 'over'; const one = s.mode === 'one', show = s.mode === 'show', v = (p: Pl) => (one ? -p.rk : show ? (p.ghost ? p.score : 100 - p.rk) : s.mode === 'knock' ? (p.ghost ? p.score : 99) : p.score), P = this.ctx.players, L = s.p.filter((p) => !p.npc).map((p, i) => ({ p, i })).sort((a, b) => v(b.p) - v(a.p)), top = L.filter((q) => v(q.p) === v(L[0].p))
    // Vương miện chỉ trao ở đại hội; khán giả đoán trúng nhà vô địch được thêm xu
    for (const { p } of L) {
      const w = this.wear.get(p.id); if (!w) continue; const champ = top.some((q) => q.p === p)
      if (show && champ) w.vm++; if (champ && !one) w.xu += show ? 40 : 20
      const bet = this.bets.get(p.id); if (show && bet !== undefined && top.some((q) => q.p === s.p[bet])) w.xu += 15
      this.save(p.id)
    }
    const champ = this.name(top[0].p.id)
    this.ctx.end({ title: top.length > 1 ? 'Hoà!' : show ? msg('{0} giành vương miện hội chợ!', champ) : msg('{0} vô địch hội chợ!', champ), rows: L.map(({ p, i }) => ({ id: p.id, name: P[i].name, color: P[i].color, rank: 1 + L.filter((q) => v(q.p) > v(p)).length, detail: one ? (s.team.length ? (s.map === 'ngo' ? msg('{0} mét', floor(s.team[p.tm])) : msg('đội ghi {0}', floor(s.team[p.tm]))) : p.fin ? msg('{0} giây', p.fin.toFixed(1)) : this.c.mode === 'stay' ? (p.out ? msg('trụ {0} giây', floor(p.out)) : 'trụ tới cuối') : this.c.mode === 'race' ? 'chưa tới đích' : msg('{0} điểm', floor(p.got))) : show ? (p.ghost ? msg('loại ở vòng {0}', p.score) : p.rk === 1 ? 'đoạt vương miện' : msg('chung kết, hạng {0}', p.rk)) : s.mode === 'knock' ? (p.ghost ? msg('loại ở bài {0}', p.score) : 'trụ lại cuối cùng') : msg('{0} điểm', p.score) })) })
  }

  /** Máy thử vài hướng trong đầu, chọn hướng tiến xa mà không ngã. */
  private think(p: Pl, dt: number): Inp {
    const a = this.ai.get(p.id)!, c = this.c, s = this.state, L = this.lvl; a.t -= dt
    if (a.t <= 0 && p.st <= 0) {
      a.t = [0.3, 0.2, 0.13][L] * (0.8 + this.r() * 0.4); if (p.z < a.lz - 0.8 || c.mode !== 'race') { a.lz = min(a.lz, p.z); a.stuck = 0 } else if ((a.stuck += a.t) > 1.6) { a.stuck = 0.4; a.lane = (this.r() - 0.5) * 8 }
      const goal = this.goal(p, a), g0 = atan2(goal.x - p.x, goal.z - p.z), H = c.mode === 'race' ? (this.near.some((q) => q.bn) ? 1.7 : 1.25) : 1; let best = -1e9; const lost = this.r() < [0.2, 0.08, 0.02][L], act = { mx: 0, my: 0, j: false, d: false }, lv: Live = { ...this.live, blind: true }
      const near = this.near.filter((q) => abs(q.z - p.z) < q.hz + 10 && abs(q.x - p.x) < q.hx + 11), nh = this.nh.filter((q) => abs(q.z - p.z) < q.L + 9)
      for (let n = -1; n < DIRS.length * 2; n++) {
        const jump = n >= DIRS.length; if (jump && (!p.g || n - DIRS.length > 4)) continue; const ang = g0 + (n < 0 ? 0 : DIRS[n % DIRS.length]) , mx = n < 0 ? 0 : sin(ang), my = n < 0 ? 0 : cos(ang)
        for (const dive of L && c.mode === 'race' && jump && n - DIRS.length < 1 ? [false, true] : [false]) {
          const b: Body = { x: p.x, y: p.y, z: p.z, vx: p.vx, vy: p.vy, vz: p.vz, g: p.g, pid: p.pid, coy: p.coy, dv: p.dv, st: 0 }; let sc = 0, hit = 0, gy = p.y, dm = 99; const N = Math.round(H * 30)
          for (let k = 1; k <= N; k++) { const e = stepBody(b, { mx, my, j: jump && k < 3, d: dive && k === 12, h: !p.g || k > 6 }, c, near, nh, s.rt + k / 30, 1 / 30, lv); if (e.hit === 'hit') { hit = 1; sc -= 14 - k * 0.12; break } if (b.g) gy = b.y; dm = min(dm, hypot(goal.x - b.x, goal.z - b.z) + k * 0.03); if (dm < 1.1 && c.mode !== 'race' && c.mode !== 'stay' && b.g) break; if (b.y < gy - 2.6 && !under(b, c, near, s.rt + k / 30, lv)) { sc -= 40 - k * 0.3; hit = 1; break } }
          if (!hit && !b.g && !under(b, c, near, s.rt + H, lv)) sc -= 24
          const d0 = hypot(goal.x - p.x, goal.z - p.z), d1 = c.mode === 'stay' ? hypot(goal.x - b.x, goal.z - b.z) : dm; sc += c.mode === 'race' ? (p.z - b.z) * 1.5 - abs(b.x - goal.x) * 0.35 : (d0 - d1) * (c.mode === 'stay' ? 0.5 : 1.6); if (c.mode === 'stay') { sc -= (p.y - b.y > 1 ? 9 : 0) + (n < 0 ? 0 : 0.1) + (jump ? 0.35 : 0) ; if (c.id === 'sen' && b.g && this.live.gone.has(b.pid)) sc -= 6 } sc += this.r() * (lost ? 16 : [1.6, 0.8, 0.3][L] + a.stuck * 14) - (jump ? 0.25 : 0)
          if (sc > best) { best = sc; act.mx = mx; act.my = my; act.j = jump; act.d = dive }
        }
      }
      a.mx = act.mx; a.my = act.my; if (act.j) a.j = true; a.d = act.d
    }
    const o: Inp = { mx: a.mx, my: a.my, j: a.j, d: a.d && !p.g && p.vy < 1.5, h: !p.g || (c.mode === 'race' && a.stuck > 0.8) }; a.j = false; if (o.d) a.d = false
    if (c.mode === 'kite' && !p.kite) { const v = s.p.find((q) => q.kite && hypot(q.x - p.x, q.z - p.z) < 1.8); if (v) { o.h = true; if (this.r() < dt * (1 + L)) o.d = true } }
    // Một hai ba: thấy bà sắp quay là dừng, máy dễ hay chậm chân
    if (s.map === 'do') { const q = lamp(s.rt, c.seed), slow = [0.95, 0.6, 0.35][L] * (0.5 + ((a.lane + 3) / 6)); if ((q.k === 1 && q.u > slow - 0.25) || (q.k === 2 && q.u + 0.7 > slow)) { o.mx = o.my = 0; o.j = o.d = false } }
    // Đỉnh tháp: tới gần vương miện thì nhảy với
    const w = c.crown; if (w && hypot(w.x - p.x, w.z - p.z) < 3 && p.y > w.y - 2.6) { const d = hypot(w.x - p.x, w.z - p.z) || 1; o.mx = (w.x - p.x) / d; o.my = (w.z - p.z) / d; o.j = p.g && d < 1.6; o.d = false }
    return o
  }
  private goal(p: Pl, a: AI) {
    const s = this.state, c = this.c, near = <T extends { x: number; z: number }>(l: T[]) => l.reduce<T | undefined>((m, q) => (!m || hypot(q.x - p.x, q.z - p.z) < hypot(m.x - p.x, m.z - p.z) ? q : m), undefined)
    if (c.mode === 'race') { const d = near(c.pcs.filter((q) => q.door && this.live.db.get(q.id) !== 2 && q.z < p.z - 0.2 && q.z > p.z - 5)); if (d) { const row = c.pcs.filter((q) => q.door && q.z === d.z), open = row.find((q) => this.live.db.get(q.id) === 1); const t = open ?? row.filter((q) => this.live.db.get(q.id) !== 2).sort((u, v) => abs(u.x - a.lane) - abs(v.x - a.lane))[0]; if (t) return { x: t.x, z: t.z - 1.5 } } const nx = c.pcs.filter((q) => q.z < p.z - 1 - q.hz * 0.3 && q.z + q.hz > p.z - 5.5 && q.hz < 4); let x = a.lane; if (nx.length && !nx.some((q) => abs(q.x - x) < q.hx * 0.7)) { const q = nx.reduce((m, v) => (abs(v.x - x) < abs(m.x - x) ? v : m)); x = q.x } return { x, z: p.z - 9 } }
    if (c.mode === 'stay') { if (c.id === 'sen') { const q = near(c.pcs.filter((q) => abs(q.y - p.y) < 1.5 && !this.live.gone.has(q.id) && hypot(q.x - p.x, q.z - p.z) > 1)); if (q) return q } return c.id === 'quay' ? { x: cos(p.id.length + a.lane) * 5, z: sin(a.lane) * 5 } : { x: 0, z: 0 } }
    if (c.mode === 'egg') { const i = s.p.indexOf(p); if (p.egg) return nest(i); const e = near(s.eggs), rob = s.p.map((q, k) => ({ q, ...nest(k) })).filter((q) => q.q !== p && q.q.got > 2), r = near(rob); return e && (!r || hypot(e.x - p.x, e.z - p.z) < hypot(r.x - p.x, r.z - p.z) + 2) ? e : r ?? { x: 0, z: 0 } }
    if (p.kite) { const e = near(s.p.filter((q) => q !== p && !q.ghost)); if (!e) return { x: 0, z: 0 }; const k = atan2(p.x - e.x, p.z - e.z), x = p.x + sin(k) * 4, z = p.z + cos(k) * 4; return { x: clamp(x - (abs(x) > 6 ? p.x : 0), -6.5, 6.5), z: clamp(z - (abs(z) > 5 ? p.z : 0), -5.5, 5.5) } }
    return near(s.kites) ?? near(s.p.filter((q) => q.kite)) ?? { x: 0, z: 0 }
  }
}
const cycleOf = (S: DashSim) => { const q = cycle(S.state.rt, S.c.seed); return q.phase ? q.call : -1 }
