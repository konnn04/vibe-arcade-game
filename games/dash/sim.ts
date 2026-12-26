import { clamp, EventLog, msg, rng, shuffle, type GameEvent, type GameHost, type HostCtx, type Text } from '@arcade/sdk'
import { stepBody, under, type Body, type Hit, type Inp, type Live } from './body'
import { course, MAPS, type Course, type Hz, type Pc } from './course'

export interface Pl extends Body { id: string; ry: number; fin: number; out: number; cp: number; bub: number; bx: number; by: number; bz: number; score: number; got: number; pt: number; egg: number; kite: number; held: number; ghost: boolean; rk: number; hold: boolean; act: number }
export interface Egg { id: number; x: number; y: number; z: number }
export interface DashGame { phase: 'intro' | 'count' | 'run' | 'end' | 'board' | 'over'; t: number; rt: number; round: number; rounds: number; map: string; seed: number; k: number; mode: string; p: Pl[]; gone: [number, number][]; db: [number, number][]; eggs: Egg[]; kites: Egg[]; note: Text; ev: GameEvent[]; best: number; left: number }
export const CARRY = 20, nest = (i: number) => { const s = i < 4 ? -1 : 1; return { x: -7.4 + (i % 4) * 4.93, z: s * 6.6 } }
export const medal = (len: number, t: number) => { const v = len / t; return v > 3.9 ? 3 : v > 3.2 ? 2 : v > 2.4 ? 1 : 0 }
const { hypot, min, max, floor, abs, atan2, sin, cos, PI } = Math
const PTS = [10, 8, 6, 5, 4, 3, 2, 1], DIRS = [0, 0.45, -0.45, 0.95, -0.95, 1.7, -1.7, PI]
interface AI { t: number; mx: number; my: number; j: boolean; d: boolean; lane: number; lz: number; stuck: number; tx: number; tz: number }
export class DashSim implements GameHost<DashGame> {
  state: DashGame; c!: Course; ev = new EventLog(); private r: () => number; private live: Live = { gone: new Map(), db: new Map() }; private inp = new Map<string, any>(); private last = new Map<string, any>(); private bot = new Set<string>(); private ai = new Map<string, AI>(); private maps: string[] = []; private n = 0; private near: Pc[] = []; private nh: Hz[] = []; private lvl: number
  constructor(private ctx: HostCtx) {
    const o = ctx.options; this.r = rng(ctx.seed); this.lvl = { easy: 0, mid: 1, hard: 2 }[o.level as string] ?? 1; const mode = o.mode ?? 'points'
    ctx.players.forEach((p) => { if (p.bot) this.bot.add(p.id); this.inp.set(p.id, {}); this.last.set(p.id, { j: 0, d: 0 }) })
    const n = mode === 'one' ? 1 : mode === 'knock' ? min(5, max(2, ctx.players.length - 1)) : Number(o.rounds ?? 5)
    if (mode === 'one') this.maps = [o.map ?? 'tre']; else { const race = shuffle(this.r, MAPS.filter((m) => m.mode === 'race').map((m) => m.id)), oth = shuffle(this.r, MAPS.filter((m) => m.mode !== 'race').map((m) => m.id)); for (let i = 0; i < n; i++) this.maps.push(i % 2 ? oth.shift() ?? race.shift()! : race.shift()!) }
    this.state = { phase: 'intro', t: 0, rt: 0, round: 0, rounds: n, map: '', seed: 0, k: 0, mode, p: ctx.players.map((p) => ({ id: p.id, score: 0, ghost: false, rk: 0 }) as Pl), gone: [], db: [], eggs: [], kites: [], note: '', ev: this.ev.list, best: 0, left: 0 }
    this.start()
  }
  private start() {
    const s = this.state; s.map = this.maps[s.round]; s.seed = floor(this.r() * 1e6); s.k = clamp(this.lvl + (s.round / max(1, s.rounds)) * 1.2, 0, 3); s.k = floor(s.k * 10) / 10; this.c = course(s.map, s.seed, s.k); s.phase = 'intro'; s.t = 3.4; s.rt = 0; s.note = MAPS.find((m) => m.id === s.map)!.hint; this.live.gone.clear(); this.live.db.clear(); s.gone = []; s.db = []; s.eggs = []; s.kites = []; s.best = 0
    const c = this.c, ord = shuffle(this.r, s.p.map((_, i) => i))
    s.p.forEach((p, i) => { const k = ord[i], a = (k / s.p.length) * PI * 2 + 0.4; let x = -4.4 + (k % 4) * 2.9, z = 3.4 - floor(k / 4) * 2.2, y = 0; if (c.mode === 'stay') { x = cos(a) * 4.6; z = sin(a) * 4.4 } else if (c.mode === 'egg') { const q = nest(i); x = q.x; z = q.z * 0.8 } else if (c.mode === 'kite') { x = cos(a) * 6; z = sin(a) * 5 } Object.assign(p, { x, y: y + 0.02, z, vx: 0, vy: 0, vz: 0, g: true, pid: -1, coy: 0, dv: 0, st: 0, ry: PI, fin: 0, out: 0, cp: 0, bub: 0, bx: 0, by: 0, bz: 0, got: 0, pt: 0, egg: 0, kite: 0, held: 0, hold: false, act: 0 }); this.ai.set(p.id, { t: this.r() * 0.2, mx: 0, my: 0, j: false, d: false, lane: (this.r() - 0.5) * 6, lz: 9, stuck: 0, tx: 0, tz: 0 }) })
    if (c.mode === 'egg') for (let i = 0; i < 9; i++) this.egg(); if (c.mode === 'kite') for (let i = 0; i < max(1, floor(s.p.length / 3)); i++) s.kites.push({ id: ++this.n, x: i * 2 - 1, y: 0, z: 0 })
    this.ev.push('intro', { a: s.map })
  }
  private egg() { const a = this.r() * 6.28, d = 1 + this.r() * 3.4; this.state.eggs.push({ id: ++this.n, x: cos(a) * d * 1.4, y: 0, z: sin(a) * d * 0.9 }) }
  input(id: string, d: any) { this.inp.set(id, d ?? {}) }
  setOnline(id: string, on: boolean) { if (on) this.bot.delete(id); else this.bot.add(id) }
  hud(id: string) { const s = this.state, p = s.p.find((q) => q.id === id)!, m = MAPS.find((q) => q.id === s.map)!; return { phase: s.phase, t: Math.ceil(s.t), map: m.name, hint: m.hint, mode: m.mode, round: s.round + 1, rounds: s.rounds, fin: p.fin > 0, out: p.out > 0, rk: p.rk, score: p.score, pt: p.pt, got: floor(p.got), egg: p.egg, kite: p.kite > 0, ghost: p.ghost, place: this.place(p) } }
  private place(p: Pl) { if (this.c.mode !== 'race') return 0; const v = (q: Pl) => (q.fin ? 1e6 - q.fin : -q.z); return 1 + this.state.p.filter((q) => q !== p && !q.ghost && v(q) > v(p)).length }
  snapshot(): DashGame { const r = (v: number) => Math.round(v * 100) / 100, s = this.state; return { ...s, t: r(s.t), rt: r(s.rt), p: s.p.map((p) => ({ ...p, x: r(p.x), y: r(p.y), z: r(p.z), vx: r(p.vx), vy: r(p.vy), vz: r(p.vz), ry: r(p.ry), dv: r(p.dv), st: r(p.st), bub: r(p.bub), got: r(p.got) })), ev: [...s.ev] } }

  step(dt: number) {
    const s = this.state, c = this.c; s.t -= dt
    if (s.phase === 'intro') { if (s.t <= 0) { s.phase = 'count'; s.t = 3; this.ev.push('count') } return }
    if (s.phase === 'count') { if (s.t <= 0) { s.phase = 'run'; s.t = c.mode === 'race' ? 130 : c.mode === 'stay' ? 80 : 60; this.ev.push('go') } return }
    if (s.phase === 'end') { this.move(dt, false); if (s.t <= 0) this.board(); return }
    if (s.phase === 'board') { if (s.t <= 0) this.next(); return }
    if (s.phase === 'over') return
    s.rt += dt; this.move(dt, true); this.rules(dt)
  }
  private move(dt: number, on: boolean) {
    const s = this.state, c = this.c, t = s.rt
    for (const p of s.p) {
      if (p.out && p.y < c.low - 9) continue; p.act = max(0, p.act - dt)
      if (p.bub > 0) { p.bub = max(0, p.bub - dt); const q = c.cps[p.cp], k = clamp(1 - p.bub / 1.1, 0, 1), e = k * k * (3 - 2 * k); p.x = p.bx + (q.x + this.ai.get(p.id)!.lane * 0.3 - p.bx) * e; p.z = p.bz + (q.z - p.bz) * e; p.y = p.by + (q.y + 0.4 - p.by) * e + sin(k * PI) * 2; p.vx = p.vy = p.vz = 0; p.st = 0; p.g = false; continue }
      this.near = c.pcs.filter((q) => abs(q.z - p.z) < q.hz + 13); this.nh = c.hz.filter((q) => abs(q.z - p.z) < q.L + 13)
      let i: Inp = { mx: 0, my: 0, j: false, d: false, h: false }; if (on && !p.out) i = this.bot.has(p.id) ? this.think(p, dt) : this.read(p); if (p.fin) i = { mx: 0, my: p.z > c.end - 3 ? -0.6 : 0, j: false, d: false, h: false }
      p.hold = i.h; const tug = s.p.find((q) => q !== p && !q.out && !p.out && q.hold && !q.ghost && !p.ghost && q.st <= 0 && hypot(q.x - p.x, q.z - p.z) < 1.25 && abs(q.y - p.y) < 1 && sin(q.ry) * (p.x - q.x) + cos(q.ry) * (p.z - q.z) > 0.2); i.slow = (tug ? 0.45 : 1) * (p.hold && s.p.some((q) => q !== p && hypot(q.x - p.x, q.z - p.z) < 1.25) ? 0.6 : 1) * (p.kite ? 0.93 : 1) * (p.egg ? 0.95 : 1); if (tug && i.j) i.j = this.r() < 0.5
      const vy = p.vy, e = stepBody(p, i, c, this.near, this.nh, t, dt, this.live)
      if (hypot(p.vx, p.vz) > 0.6 && p.st <= 0) { const a = atan2(p.vx, p.vz); p.ry += Math.atan2(sin(a - p.ry), cos(a - p.ry)) * min(1, dt * 14) }
      if (e.jump) this.ev.push('jump', { x: p.x, y: p.y, z: p.z }); if (i.d && p.dv > 0.6) this.ev.push('dive', { x: p.x, y: p.y, z: p.z }); if (e.land && vy < -7) this.ev.push('land', { x: p.x, y: p.y, z: p.z }); if (e.hit) this.touch(p, e.hit, e.id)
      if (p.g) { const q = c.pcs[p.pid]; if (q?.fall && !p.ghost && !this.live.gone.has(q.id)) { this.live.gone.set(q.id, t); s.gone.push([q.id, Math.round(t * 100) / 100]); this.ev.push('leaf', { x: q.x, y: q.y, z: q.z }) } }
    }
    for (let a = 0; a < s.p.length; a++) for (let b = a + 1; b < s.p.length; b++) { const p = s.p[a], q = s.p[b]; if (p.ghost || q.ghost || p.bub > 0 || q.bub > 0 || p.out || q.out || abs(p.y - q.y) > 1.2) continue; const dx = q.x - p.x, dz = q.z - p.z, d = hypot(dx, dz) || 0.01; if (d > 0.76) continue; const k = (0.76 - d) / 2 / d; p.x -= dx * k; p.z -= dz * k; q.x += dx * k; q.z += dz * k; for (const [u, v, g] of [[p, q, 1], [q, p, -1]] as [Pl, Pl, number][]) if (u.dv > 0.15 && v.st <= 0 && on) { v.vx = (dx / d) * 7 * g; v.vz = (dz / d) * 7 * g; v.vy = 3.4; v.g = false; v.st = 0.55; this.ev.push('bump', { x: v.x, y: v.y, z: v.z, a: v.id }); this.ctx.vibrate(v.id, 60); this.steal(u, v) } }
  }
  private touch(p: Pl, h: Hit, id: number) {
    const s = this.state; if (h === 'hit') { this.ev.push('hit', { x: p.x, y: p.y, z: p.z, a: p.id }); this.ctx.vibrate(p.id, [60, 40, 60]); if (p.egg) { p.egg = 0; s.eggs.push({ id: ++this.n, x: clamp(p.x, -9, 9), y: 0, z: clamp(p.z, -7, 7) }) } }
    else if (h === 'bounce') this.ev.push('bounce', { x: p.x, y: p.y, z: p.z, a: id }); else if (h === 'post' && p.act <= 0) { p.act = 0.3; this.ev.push('post', { x: p.x, y: p.y, z: p.z }) }
    else if ((h === 'door' && !this.live.db.has(id)) || (h === 'wall' && !this.live.db.has(id))) { const q = this.c.pcs[id], v = h === 'door' ? 1 : 2; this.live.db.set(id, v); s.db.push([id, v]); this.ev.push(h, { x: q.x, y: q.y - 1.3, z: q.z, a: id }) }
  }
  private steal(u: Pl, v: Pl) { if (v.kite && !u.kite && v.held > 0.8) { u.kite = v.kite; v.kite = 0; u.held = 0; this.ev.push('kite', { x: u.x, y: u.y, z: u.z, a: u.id }) } if (v.egg && !u.egg) { u.egg = 1; v.egg = 0 } }
  private read(p: Pl): Inp { const d = this.inp.get(p.id), l = this.last.get(p.id), j = (d.j ?? 0) !== l.j, v = (d.d ?? 0) !== l.d; l.jb = j ? 0.14 : max(0, (l.jb ?? 0) - 1 / 60); l.j = d.j ?? 0; l.d = d.d ?? 0; const go = l.jb > 0 && (p.g || p.coy > 0) && p.st <= 0; if (go) l.jb = 0; return { mx: clamp(Number(d.mx) || 0, -1, 1), my: clamp(Number(d.my) || 0, -1, 1), j: go, d: v, h: !!d.h } }

  private rules(dt: number) {
    const s = this.state, c = this.c, t = s.rt, P = s.p, liveP = P.filter((p) => !p.ghost)
    const run = P.filter((p) => !p.fin && !p.ghost), front = run.length ? min(...run.map((p) => p.z)) : c.end + 6
    for (const p of P) {
      if (c.mode === 'race') {
        while (c.cps[p.cp + 1] && p.z < c.cps[p.cp + 1].z && p.g) { p.cp++; if (!p.ghost) this.ev.push('cp', { x: p.x, y: p.y, z: p.z, a: p.id }) }
        if (!p.fin && p.z < c.end && p.y > c.cps.at(-1)!.y - 3) { p.fin = t; if (!p.ghost) { this.ev.push('fin', { x: p.x, y: p.y, z: p.z, a: p.id }); if (liveP.filter((q) => q.fin).length === 1) s.t = min(s.t, 25) } }
        const base = c.cps[p.cp].y; if (!p.bub && p.y < base - 6.5) { this.ev.push('splash', { x: p.x, y: base - 6, z: p.z, a: p.id }); this.fly(p) }
        // Bị bỏ quá xa thì phao kéo lên để cùng nằm trong khung hình
        if (p.bub <= 0 && !p.fin && p.z > front + 34) { let k = p.cp; c.cps.forEach((q, i) => { if (q.z > front + 9) k = max(k, i) }); if (k > p.cp) { p.cp = k; this.ev.push('tow', { a: p.id, x: p.x, y: p.y, z: p.z }); this.fly(p) } }
      } else if (c.mode === 'stay') { if (!p.out && p.y < c.low - 5.5) { p.out = t; this.ev.push('splash', { x: p.x, y: c.low - 5, z: p.z, a: p.id }) } }
      else if (p.y < -6 && p.bub <= 0) { this.ev.push('splash', { x: p.x, y: -5.5, z: p.z, a: p.id }); if (p.kite) { p.kite = 0; s.kites.push({ id: ++this.n, x: 0, y: 0, z: 0 }) } p.egg = 0; this.fly(p) }
      if (c.mode === 'egg' && !p.ghost && p.st <= 0) {
        const e = p.egg ? undefined : s.eggs.find((q) => hypot(q.x - p.x, q.z - p.z) < 0.8 && abs(p.y - q.y) < 1.3); if (e) { s.eggs.splice(s.eggs.indexOf(e), 1); p.egg = 1; this.ev.push('get', { x: p.x, y: p.y, z: p.z }) }
        P.forEach((o, i) => { const q = nest(i); if (hypot(q.x - p.x, q.z - p.z) > 1.05 || p.y > 1.2) return; if (o === p && p.egg) { p.egg = 0; p.got++; this.ev.push('nest', { ...q, y: 0.4, a: p.id }) } else if (o !== p && !p.egg && o.got > 0 && p.act <= 0) { o.got--; p.egg = 1; p.act = 1; this.ev.push('rob', { ...q, y: 0.4, a: o.id }); this.ctx.vibrate(o.id, 80) } })
      }
      if (c.mode === 'kite' && !p.ghost) { if (!p.kite) { const e = s.kites.find((q) => hypot(q.x - p.x, q.z - p.z) < 0.9 && p.y < 1.4); if (e) { s.kites.splice(s.kites.indexOf(e), 1); p.kite = 1; p.held = 0; this.ev.push('kite', { x: p.x, y: p.y, z: p.z, a: p.id }) } else if (p.hold && p.st <= 0) { const v = P.find((q) => q.kite && q.held > 1.2 && hypot(q.x - p.x, q.z - p.z) < 1.2 && abs(q.y - p.y) < 1); if (v) this.steal(p, v) } } else { p.held += dt; p.got += dt } }
    }
    if (c.mode === 'egg' && s.eggs.length < 5 && this.r() < dt * 1.4) this.egg()
    s.left = liveP.filter((p) => !p.out).length; const done = c.mode === 'race' ? liveP.every((p) => p.fin) : c.mode === 'stay' ? s.left <= (liveP.length > 1 ? 1 : 0) : false
    if (done || s.t <= 0) this.finish()
  }
  private fly(p: Pl) { p.bub = 1.1; p.bx = p.x; p.by = max(p.y, this.c.low - 6); p.bz = p.z }
  private finish() {
    const s = this.state, m = this.c.mode, L = s.p.filter((p) => !p.ghost), v = (p: Pl) => (m === 'race' ? (p.fin ? 1e6 - p.fin : -p.z) : m === 'stay' ? (p.out || 1e6) : Math.round(p.got * 10))
    L.forEach((p) => { p.rk = 1 + L.filter((q) => v(q) > v(p) + 1e-6).length; p.pt = s.mode === 'knock' ? 0 : PTS[p.rk - 1]; p.score += p.pt }); s.p.filter((p) => p.ghost).forEach((p) => (p.pt = 0))
    if (m === 'race') { const hs = L.filter((p) => p.fin && !this.bot.has(p.id)); if (hs.length) { s.best = min(...hs.map((p) => p.fin)); if (s.map !== 'rand') { this.ctx.setSave('m' + s.map, medal(this.c.len, s.best), 'max'); this.ctx.setSave('t' + s.map, Math.round(s.best * 100), 'min') } } }
    s.phase = 'end'; s.t = 2.6; const w = L.filter((p) => p.rk === 1); s.note = w.length === 1 ? msg('{0} nhất bài này!', this.name(w[0].id)) : 'Hoà!'; this.ev.push('end', { a: w[0]?.id })
  }
  private name(id: string) { return this.ctx.players.find((p) => p.id === id)!.name }
  private board() { const s = this.state; if (s.mode === 'one') return this.over(); if (s.mode === 'knock') { const L = s.p.filter((p) => !p.ghost).sort((a, b) => a.rk - b.rk), keep = max(1, Math.round((s.p.length * (s.rounds - s.round - 1)) / s.rounds) || 1); L.slice(max(keep, s.round === s.rounds - 1 ? 1 : 2)).forEach((p) => { p.ghost = true; p.score = s.round + 1 }) } s.phase = 'board'; s.t = 5; this.ev.push('board') }
  private next() { const s = this.state; if (s.round + 1 >= s.rounds || (s.mode === 'knock' && s.p.filter((p) => !p.ghost).length < 2)) return this.over(); s.round++; this.start() }
  private over() {
    const s = this.state; if (s.phase === 'over') return; s.phase = 'over'; const one = s.mode === 'one', v = (p: Pl) => (one ? -p.rk : s.mode === 'knock' ? (p.ghost ? p.score : 99) : p.score), P = this.ctx.players, L = s.p.map((p, i) => ({ p, i })).sort((a, b) => v(b.p) - v(a.p)), top = L.filter((q) => v(q.p) === v(L[0].p))
    this.ctx.end({ title: top.length > 1 ? 'Hoà!' : msg('{0} vô địch hội chợ!', P[top[0].i].name), rows: L.map(({ p, i }) => ({ id: p.id, name: P[i].name, color: P[i].color, rank: 1 + L.filter((q) => v(q.p) > v(p)).length, detail: one ? (p.fin ? msg('{0} giây', p.fin.toFixed(1)) : this.c.mode === 'stay' ? (p.out ? msg('trụ {0} giây', floor(p.out)) : 'trụ tới cuối') : this.c.mode === 'race' ? 'chưa tới đích' : msg('{0} điểm', floor(p.got))) : s.mode === 'knock' ? (p.ghost ? msg('loại ở bài {0}', p.score) : 'trụ lại cuối cùng') : msg('{0} điểm', p.score) })) })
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
    if (c.mode === 'kite' && !p.kite) { const v = s.p.find((q) => q.kite && hypot(q.x - p.x, q.z - p.z) < 1.8); if (v) { o.h = true; if (this.r() < dt * (1 + L)) o.d = true } } return o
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
