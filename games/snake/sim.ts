import { EventLog, msg, rng, shuffle, type GameEvent, type GameHost, type HostCtx, type Text } from '@arcade/sdk'
import { at, build, GARDENS, H, LEVELS, N, W, type Built, type FoeK } from './garden'

export type FoodK = 'apple' | 'melon' | 'gold' | 'chili' | 'magnet' | 'ghost' | 'cut' | 'star' | 'key' | 'mouse'
export interface Food { id: number; c: number; k: FoodK; t: number }
export interface Foe { id: number; k: FoeK; c: number; p: number; u: number; hp: number; s: number; t: number }
/** b[0] là ô đầu đang tiến vào, u là phần đã đi. */
export interface Sn { id: string; b: number[]; d: number; u: number; q: number[]; alive: boolean; t: number; grow: number; boost: boolean; fx: Partial<Record<'chili' | 'magnet' | 'ghost' | 'cut' | 'star', number>>; pts: number; best: number; kills: number; wins: number; safe: number }
export interface SnakeGame { phase: 'intro' | 'play' | 'end' | 'over'; mode: string; g: string; lv: number; t: number; clock: number; s: Sn[]; f: Food[]; foes: Foe[]; ring: number; round: number; eat: number; need: number; keys: number; needKeys: number; open: boolean; lives: number; boss: number; note: Text; dark: boolean; ev: GameEvent[]; won: boolean }
export const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1], xy = (c: number) => [c % W, Math.floor(c / W)] as const
const { floor, max, min, abs } = Math, DUR = { chili: 5, magnet: 8, ghost: 5, cut: 8, star: 9 }
export class SnakeSim implements GameHost<SnakeGame> {
  state: SnakeGame; w!: Built; ev = new EventLog(); private r: () => number; private bot = new Set<string>(); private inp = new Map<string, any>(); private seen = new Map<string, number>(); private n = 0; private occ = new Int16Array(N); private lvl: number; private goal: number; private err: number; private ic = 0; private order: string[] = []
  constructor(private ctx: HostCtx) {
    const o = ctx.options; this.r = rng(ctx.seed); this.lvl = { easy: 0, mid: 1, hard: 2 }[o.level as string] ?? 1; this.err = [0.09, 0.03, 0.004][this.lvl]; this.goal = Number(o.wins ?? 3); const mode = o.mode ?? 'battle', lv = mode === 'quest' ? min(LEVELS.length, max(1, Number(o.stage ?? 1))) : 0
    for (const p of ctx.players) { if (p.bot) this.bot.add(p.id); this.inp.set(p.id, {}) }
    this.state = { phase: 'intro', mode, g: 'open', lv, t: 0, clock: 0, s: ctx.players.map((p) => ({ id: p.id, b: [], d: 0, u: 0, q: [], alive: true, t: 0, grow: 0, boost: false, fx: {}, pts: 0, best: 0, kills: 0, wins: 0, safe: 0 })), f: [], foes: [], ring: 0, round: 0, eat: 0, need: 0, keys: 0, needKeys: 0, open: true, lives: 0, boss: 0, note: '', dark: false, ev: this.ev.list, won: false }
    this.order = shuffle(this.r, GARDENS.map((g) => g.id)); this.begin()
  }
  private begin() {
    const s = this.state, L = s.lv ? LEVELS[s.lv - 1] : null; s.phase = 'intro'; s.t = L ? 3.4 : 2.4; s.clock = s.mode === 'feast' ? 120 : 0; s.f = []; s.foes = []; s.ring = 0; s.eat = 0; s.keys = 0; s.need = Math.round((L?.need ?? 0) * (2 + 1.1 * this.ctx.players.length)); s.needKeys = L?.keys ?? 0; s.open = !L?.keys; s.lives = L ? 6 - this.lvl + (this.ctx.players.length > 4 ? 2 : 0) : 0; s.boss = 0; s.dark = !!L?.dark; s.won = false
    const o = this.ctx.options.garden ?? 'mix'; s.g = L ? L.g : o === 'mix' ? this.order[s.round % this.order.length] : o; this.w = build(s.g, !!L?.keys); s.note = L ? L.intro : GARDENS.find((g) => g.id === s.g)!.name
    s.s.forEach((p, i) => { p.pts = 0; p.kills = s.mode === 'battle' ? p.kills : 0; p.b = []; this.spawn(p, i) }); this.scan()
    if (L) { for (let i = 0; i < (L.keys ?? 0); i++) this.food('key'); for (let i = 0; i < (L.hog ?? 0); i++) this.foe('hog'); for (let i = 0; i < (L.mole ?? 0); i++) this.foe('mole'); if (L.boss) { this.foe('boss'); s.boss = 1 } }
    this.stock(); this.ev.push('intro')
  }
  private scan() { this.occ.fill(-1); this.state.s.forEach((p, i) => { if (p.alive) for (const c of p.b) this.occ[c] = i }) }
  private solid(c: number) { return !!this.w.wall[c] && !(this.state.open && this.w.doors.includes(c)) }
  next(c: number, d: number) { let x = (c % W) + DX[d], y = floor(c / W) + DY[d]; const r = this.state.ring; if (this.w.g.wrap && !r) { x = (x + W) % W; y = (y + H) % H } else if (x < r || y < r || x >= W - r || y >= H - r) return -1; const n = at(x, y); return this.solid(n) ? -1 : n }
  private free(margin = 0, left = false) { for (let k = 0; k < 400; k++) { const m = margin + this.state.ring, x = m + floor(this.r() * (W - 2 * m)), y = m + floor(this.r() * (H - 2 * m)), c = at(x, y); if (this.solid(c) || this.occ[c] >= 0 || this.w.holes.includes(c) || (left && x > 24) || this.state.f.some((f) => f.c === c) || this.state.foes.some((f) => f.c === c)) continue; return c } return -1 }
  private spawn(p: Sn, i: number) {
    let best = -1, bd = 0, bs = -1; this.scan(); const heads = this.state.s.filter((q) => q !== p && q.b.length && q.alive).map((q) => q.b[0])
    for (let k = 0; k < 160; k++) { const c = this.free(2, !this.state.open); if (c < 0) continue; const d = floor(this.r() * 4); let q = c, ok = 0; for (let j = 0; j < 7; j++) { q = this.next(q, d); if (q < 0 || this.occ[q] >= 0) break; ok++ } let z = c; for (let j = 0; j < 3; j++) { z = this.next(z, (d + 2) % 4); if (z < 0 || this.occ[z] >= 0) { ok = -9; break } } const [x, y] = xy(c), near = min(12, ...heads.map((h) => abs(xy(h)[0] - x) + abs(xy(h)[1] - y))); const v = ok * 2 + near; if (v > bs) { bs = v; best = c; bd = d } }
    if (best < 0) best = at(5 + i * 3, 10); p.b = [best]; let z = best; for (let j = 0; j < 3; j++) { const q = this.next(z, (bd + 2) % 4); if (q < 0) break; p.b.push(q); z = q } p.d = bd; p.u = 0; p.q = []; p.alive = true; p.grow = 0; p.fx = {}; p.boost = false; p.t = 0; p.safe = 2
  }
  private foe(k: FoeK) { const c = this.free(3, !this.state.open); if (c >= 0) this.state.foes.push({ id: ++this.n, k, c, p: c, u: 1, hp: k === 'boss' ? 3 : 1, s: 0, t: 1 + this.r() * 3 }) }
  private food(k: FoodK, c = this.free(0, !this.state.open)) { if (c >= 0) this.state.f.push({ id: ++this.n, c, k, t: 0 }) }
  private stock() {
    const s = this.state, P = s.s.length, base = s.f.filter((f) => f.k === 'apple' || f.k === 'melon').length, want = s.lv && !s.need ? 2 : 3 + P; for (let i = base; i < want; i++) this.food(this.r() < 0.14 ? 'melon' : 'apple')
    if (s.phase === 'play' && this.ctx.options.items !== 'off' && s.f.filter((f) => DUR[f.k as 'star']).length < 1 + P / 3 && this.r() < 0.35) { const K = (s.lv ? ['chili', 'magnet', 'ghost'] : ['chili', 'magnet', 'ghost', 'cut', 'star']) as FoodK[]; this.food(K[floor(this.r() * K.length)]) }
    if (s.phase === 'play' && s.mode === 'feast' && !s.f.some((f) => f.k === 'mouse') && this.r() < 0.12) { this.food('mouse'); this.ev.push('mouse') }
  }
  input(id: string, d: any) { this.inp.set(id, d ?? {}) }
  setOnline(id: string, on: boolean) { if (on) this.bot.delete(id); else this.bot.add(id) }
  hud(id: string) { const s = this.state, p = s.s.find((q) => q.id === id)!; return { phase: s.phase, mode: s.mode, alive: p.alive, len: p.b.length, d: p.d, fx: Object.keys(p.fx), pts: p.pts, kills: p.kills, wins: p.wins, lives: s.lives, eat: s.eat, need: s.need, back: p.alive ? 0 : Math.ceil(p.t), note: s.phase === 'intro' ? s.note : '' } }
  snapshot(): SnakeGame { const r = (v: number) => Math.round(v * 100) / 100, s = this.state; return { ...s, t: r(s.t), clock: r(s.clock), s: s.s.map((p) => ({ ...p, b: [...p.b], q: [], u: r(p.u), fx: { ...p.fx } })), foes: s.foes.map((f) => ({ ...f, u: r(f.u) })), f: s.f.map((f) => ({ ...f })), ev: [...s.ev] } }
  step(dt: number) {
    const s = this.state; s.t -= dt; if (s.phase === 'over') return
    if (s.phase === 'intro') { if (s.t <= 0) { s.phase = 'play'; s.t = 0; this.ev.push('go') } return }
    if (s.phase === 'end') { if (s.t <= 0) this.after(); return }
    s.clock += s.mode === 'feast' ? -dt : dt; const L = s.lv ? LEVELS[s.lv - 1] : null, v0 = (L?.v ?? 7 + (s.mode === 'battle' ? min(2.4, s.clock / 40) : 0.4)) * [0.88, 1, 1.12][this.lvl]
    this.scan()
    s.s.forEach((p, i) => {
      if (!p.alive) { if (s.mode === 'battle') return; p.t -= dt; if (p.t <= 0 && (!s.lv || s.lives >= 0)) { this.spawn(p, i); this.scan(); this.ev.push('born', { a: i, b: p.b[0] }) } return }
      p.safe = max(0, p.safe - dt); for (const k of Object.keys(p.fx) as (keyof typeof p.fx)[]) if ((p.fx[k]! -= dt) <= 0) delete p.fx[k]
      if (!this.bot.has(p.id)) { const d = this.inp.get(p.id), n = d.n ?? 0, k = n - (this.seen.get(p.id) ?? 0); if (k > 0 && Array.isArray(d.l)) for (const q of d.l.slice(-min(k, 3))) { const last = p.q.at(-1) ?? p.d; if (q !== last && (q + 2) % 4 !== last && p.q.length < 3 && q >= 0 && q < 4) p.q.push(q) } this.seen.set(p.id, n); p.boost = !!d.b && p.b.length > 5 }
      const v = v0 * (p.fx.chili ? 1.55 : 1) * (p.boost && p.b.length > 5 ? 1.7 : 1); p.u += v * dt; if (p.boost && p.b.length > 5 && !p.fx.chili) { p.t += dt; if (p.t > 0.42) { p.t = 0; const c = p.b.pop()!; if (this.occ[c] === i) this.occ[c] = -1; if (this.r() < 0.5 && !s.f.some((f) => f.c === c)) this.food('apple', c) } }
      if (p.fx.magnet) this.pull(p, dt); if (p.u >= 1) { p.u -= 1; this.advance(p, i) }
    })
    this.creatures(dt); this.ic -= dt; if (this.ic <= 0) { this.ic = 0.7; this.stock() }
    if (s.mode === 'battle') { const live = s.s.filter((p) => p.alive); const R = s.clock > 55 ? min(6, 1 + floor((s.clock - 55) / 9)) : 0; if (R !== s.ring) { s.ring = R; this.ev.push('ring'); s.f = s.f.filter((f) => this.inside(f.c)); s.s.forEach((p, i) => { if (p.alive && !this.inside(p.b[0])) this.die(p, i, -1) }) } if (live.length <= (s.s.length > 1 ? 1 : 0) || s.clock > 150) this.finish() }
    else if (s.mode === 'feast') { if (s.clock <= 0) this.finish() }
    else if (s.lives < 0) this.finish(); else if (L!.boss ? !s.foes.some((f) => f.k === 'boss') : s.eat >= s.need && s.open) { s.won = true; this.finish() }
  }
  private inside(c: number) { const [x, y] = xy(c), r = this.state.ring; return x >= r && y >= r && x < W - r && y < H - r }
  private pull(p: Sn, dt: number) { const [hx, hy] = xy(p.b[0]); for (const f of this.state.f) { if (f.k === 'mouse' || f.k === 'key') continue; const [x, y] = xy(f.c), dx = hx - x, dy = hy - y, d = abs(dx) + abs(dy); if (d > 6 || !d) continue; f.t += dt; if (f.t < 0.16) continue; f.t = 0; const c = abs(dx) > abs(dy) ? at(x + Math.sign(dx), y) : at(x, y + Math.sign(dy)); if (!this.solid(c)) f.c = c } }
  private advance(p: Sn, i: number) {
    const s = this.state; if (this.bot.has(p.id)) this.think(p, i); else if (p.q.length) p.d = p.q.shift()!
    let c = this.next(p.b[0], p.d); if (c < 0) { if (p.fx.ghost || p.safe > 0.01) { const o = [(p.d + 1) % 4, (p.d + 3) % 4].find((d) => { const n = this.next(p.b[0], d); return n >= 0 && this.occ[n] < 0 }); if (o === undefined) return this.die(p, i, -1); p.d = o; c = this.next(p.b[0], o) } else return this.die(p, i, -1) }
    const h = this.w.holes.indexOf(c); if (h >= 0) { c = this.w.holes[h ^ 1] ?? c; this.ev.push('hole', { a: i, b: c }) }
    if (p.grow > 0) p.grow--; else { const t = p.b.pop()!; if (!p.b.includes(t) && this.occ[t] === i) this.occ[t] = -1 }
    const o = this.occ[c]
    if (o >= 0 && !p.fx.ghost && !(p.safe > 0)) {
      const q = s.s[o]
      if (q !== p && c === q.b[0]) { // Đụng đầu: rắn dài hơn thắng
        if (q.b.length <= p.b.length) { this.die(q, o, i); if (q.b.length === p.b.length && s.mode !== 'quest') return this.die(p, i, o) } else return this.die(p, i, o)
      } else if (q !== p && p.fx.cut) { const k = q.b.indexOf(c), off = q.b.splice(k); off.forEach((z, j) => { this.occ[z] = -1; if (j % 2 === 0 && j) this.food('apple', z) }); this.ev.push('cut', { a: i, b: c }); if (q.b.length < 2) this.die(q, o, i) } else return this.die(p, i, o)
    }
    if (s.foes.some((f) => f.c === c && (f.k !== 'mole' || f.s === 2)) && !p.fx.ghost && !p.safe) return this.die(p, i, -1)
    p.b.unshift(c); this.occ[c] = i; p.best = max(p.best, p.b.length)
    const k = s.f.findIndex((f) => f.c === c); if (k >= 0) this.eat(p, i, s.f.splice(k, 1)[0]); if (s.foes.length) this.trap(i)
  }
  private eat(p: Sn, i: number, f: Food) {
    const s = this.state, x = p.fx.star ? 2 : 1; this.ev.push('eat', { a: i, b: f.c, x: 0, y: 0, z: 0 }); const e = this.ev.list.at(-1)!; e.x = ['apple', 'melon', 'gold', 'chili', 'magnet', 'ghost', 'cut', 'star', 'key', 'mouse'].indexOf(f.k)
    if (f.k === 'key') { s.keys++; if (s.keys >= s.needKeys) { s.open = true; this.ev.push('open') } return } if (f.k in DUR) { p.fx[f.k as 'star'] = DUR[f.k as 'star']; return }
    const g = { apple: 1, melon: 3, gold: 2, mouse: 6 }[f.k as string] ?? 1; p.grow += g; p.pts += g * x; if (s.open) s.eat += g; if (this.bot.has(p.id) === false) this.ctx.vibrate(p.id, 12); this.stock()
  }
  private die(p: Sn, i: number, by: number) {
    const s = this.state; if (!p.alive) return; p.alive = false; p.t = s.lv ? 2.2 : 2.6; this.ev.push('die', { a: i, b: p.b[0], x: by }); this.ctx.vibrate(p.id, [80, 50, 120]); if (by >= 0 && by !== i) { s.s[by].kills++; s.s[by].pts += 5 }
    p.b.forEach((c, j) => { if (this.occ[c] === i) this.occ[c] = -1; if (j % 2 === 1 && !s.f.some((f) => f.c === c) && s.f.length < 90 && this.inside(c)) this.food('gold', c) }); if (s.lv) s.lives--; if (s.mode === 'feast') p.pts = max(0, p.pts - 3)
  }
  /** Vây kín: loang từ con vật, vùng nhỏ mà không ra được thì bị bắt. */
  private trap(i: number) {
    const s = this.state; for (const f of [...s.foes]) { if (f.k === 'mole' || f.t > 90) continue; const seen = new Set([f.c]), q = [f.c]; while (q.length && seen.size < 60) { const c = q.pop()!; for (let d = 0; d < 4; d++) { const n = this.next(c, d); if (n >= 0 && !seen.has(n) && this.occ[n] < 0) { seen.add(n); q.push(n) } } } if (seen.size >= (f.k === 'boss' ? 46 : 36)) continue
      f.hp--; this.ev.push('trap', { a: i, b: f.c, x: f.k === 'boss' ? 1 : 0 }); s.s[i].pts += 8; if (f.hp <= 0) { s.foes.splice(s.foes.indexOf(f), 1); for (const c of [...seen].slice(0, 8)) if (!s.f.some((q) => q.c === c)) this.food('gold', c) } else { const c = this.free(3); if (c >= 0) { f.c = f.p = c; f.u = 1 } this.foe('hog') } }
  }
  private creatures(dt: number) {
    const s = this.state; for (const f of s.foes) {
      if (f.k === 'mole') { f.t -= dt; if (f.t <= 0) { f.s = (f.s + 1) % 3; f.t = [2.5 + this.r() * 2, 1.1, 2.4][f.s]; if (f.s === 1) { const c = this.free(1, !s.open); if (c >= 0) f.c = f.p = c; this.ev.push('dig', { b: f.c }) } else if (f.s === 2) { this.ev.push('pop', { b: f.c }); const o = this.occ[f.c]; if (o >= 0 && s.s[o].b[0] === f.c && !s.s[o].safe) this.die(s.s[o], o, -1) } } continue }
      f.u += dt * (f.k === 'boss' ? 3 + (3 - f.hp) * 0.8 : 2.6); if (f.u < 1) continue; f.u = 0; f.p = f.c; const o = [0, 1, 2, 3].map((d) => ({ d, c: this.next(f.c, d) })).filter((q) => q.c >= 0 && this.occ[q.c] < 0 && !s.foes.some((g) => g !== f && g.c === q.c)); if (!o.length) continue; const go = o.find((q) => q.d === f.s); const m = go && this.r() < 0.72 ? go : o[floor(this.r() * o.length)]; f.s = m.d; f.c = m.c
    }
    for (const f of s.f) if (f.k === 'mouse') { f.t += dt; if (f.t > 0.24) { f.t = 0; let b = f.c, bd = -1; for (let d = 0; d < 4; d++) { const c = this.next(f.c, d); if (c < 0 || this.occ[c] >= 0) continue; const [x, y] = xy(c), m = min(...s.s.filter((p) => p.alive).map((p) => { const [a, e] = xy(p.b[0]); return abs(a - x) + abs(e - y) }), 9) + this.r() * 2; if (m > bd) { bd = m; b = c } } if (this.r() < 0.7) f.c = b } }
  }
  private finish() {
    const s = this.state; if (s.phase !== 'play') return; s.phase = 'end'; s.t = 2.4; const nm = (p: Sn) => this.ctx.players.find((q) => q.id === p.id)!.name
    if (s.mode === 'battle') { const live = s.s.filter((p) => p.alive), top = live.sort((a, b) => b.b.length - a.b.length)[0]; if (top && !(live[1] && live[1].b.length === top.b.length)) { top.wins++; s.note = msg('{0} thắng vườn này!', nm(top)) } else s.note = 'Hoà, đấu lại!' } else s.note = s.mode === 'feast' ? 'Hết giờ!' : s.won ? 'Qua vườn rồi!' : 'Hết lượt!'; this.ev.push('end', { a: s.won || s.mode !== 'quest' ? 1 : 0 })
  }
  private after() {
    const s = this.state, P = this.ctx.players; if (s.mode === 'battle' && s.s.every((p) => p.wins < this.goal) && s.round < 30) { s.round++; return this.begin() } s.phase = 'over'
    if (s.lv && s.won) { this.ctx.setSave('m' + s.lv, 1); this.ctx.setSave('s' + s.lv, s.lives >= 5 - this.lvl ? 3 : s.lives >= 2 ? 2 : 1, 'max') } if (s.mode === 'feast') { const b = max(0, ...s.s.filter((p) => !this.bot.has(p.id)).map((p) => p.pts)); if (b) this.ctx.setSave('feast', b, 'max') }
    const v = (p: Sn) => (s.mode === 'battle' ? p.wins * 1000 + p.kills : p.pts), L = [...s.s].sort((a, b) => v(b) - v(a)), nx = s.lv && s.won && s.lv < LEVELS.length ? s.lv + 1 : 0, nm = (p: Sn) => P.find((q) => q.id === p.id)!
    this.ctx.end({ title: s.lv ? (s.won ? msg('Qua vườn {0}!', s.lv) : 'Vườn này khó quá, thử lại nhé') : msg('{0} là rắn no nhất!', nm(L[0]).name), rows: L.map((p) => ({ id: p.id, name: nm(p).name, color: nm(p).color, rank: 1 + L.filter((q) => v(q) > v(p)).length, detail: s.mode === 'battle' ? msg('thắng {0}, hạ {1}, dài nhất {2}', p.wins, p.kills, p.best) : msg('{0} điểm, dài nhất {1}', p.pts, p.best) })), ...(nx ? { next: { stage: String(nx) }, nextText: msg('Vườn {0}: {1}', nx, msg(LEVELS[nx - 1].name)) } : {}) })
  }

  private flood(c: number, lim: number) { const seen = new Set([c]), q = [c]; while (q.length && seen.size < lim) { const z = q.pop()!; for (let d = 0; d < 4; d++) { const n = this.next(z, d); if (n >= 0 && !seen.has(n) && this.occ[n] < 0) { seen.add(n); q.push(n) } } } return seen.size }
  private think(p: Sn, i: number) {
    const s = this.state, bad = (c: number) => c < 0 || (this.occ[c] >= 0 && !p.fx.ghost) || s.foes.some((f) => f.c === c && (f.k !== 'mole' || f.s)), dirs = [p.d, (p.d + 1) % 4, (p.d + 3) % 4]; if (this.r() < this.err) { const o = dirs.filter((d) => !bad(this.next(p.b[0], d))); if (o.length) { p.d = o[floor(this.r() * o.length)]; return } }
    // Đường ngắn nhất tới mồi, bước đầu theo từng hướng
    const from = new Int8Array(N).fill(-1), q: number[] = []; from[p.b[0]] = 4; for (const d of dirs) { const c = this.next(p.b[0], d); if (!bad(c) && from[c] < 0) { from[c] = d; q.push(c) } } let want = -1; const fd = new Set(s.f.filter((f) => f.k !== 'mouse' || this.lvl).map((f) => f.c)), key = s.f.some((f) => f.k === 'key') ? new Set(s.f.filter((f) => f.k === 'key').map((f) => f.c)) : null, hunt = s.foes.find((f) => f.k === 'boss') ?? (p.b.length > 16 ? s.foes.find((f) => f.k === 'hog') : undefined), T = key && this.r() < 0.8 ? key : fd
    if (hunt && p.b.length > (hunt.k === 'boss' ? 14 : 16)) { const v = this.circle(p, hunt.c); if (v >= 0) { p.d = v; return } }
    for (let k = 0; k < q.length; k++) { const c = q[k]; if (T.has(c)) { want = from[c]; break } for (let d = 0; d < 4; d++) { const n = this.next(c, d); if (n >= 0 && from[n] < 0 && this.occ[n] < 0) { from[n] = from[c]; q.push(n) } } }
    let best = -1e9, bd = p.d; const need = min(260, p.b.length * 2 + 12); for (const d of dirs) { const c = this.next(p.b[0], d); if (bad(c)) continue; const a = this.flood(c, need); let v = min(a, need) * 3 + (d === want ? 14 : 0) + (d === p.d ? 1 : 0); for (const o of s.s) if (o !== p && o.alive) { const [x, y] = xy(c), n = this.next(o.b[0], o.d); if (n === c) v -= o.b.length >= p.b.length ? 60 : -6; else if (n >= 0 && abs(xy(n)[0] - x) + abs(xy(n)[1] - y) === 1) v -= 8 } if (v > best) { best = v; bd = d } } p.d = bd; p.boost = this.lvl > 0 && s.mode === 'battle' && p.b.length > 12 && this.r() < 0.05
    void i
  }
  /** Đi vòng quanh con vật cách 2 ô để quây. */
  private circle(p: Sn, c: number) { const [hx, hy] = xy(p.b[0]), [x, y] = xy(c), dx = hx - x, dy = hy - y, R = 2 + (p.b.length > 26 ? 1 : 0), m = max(abs(dx), abs(dy)); let d: number; if (m > R + 5) return -1; if (m > R) d = abs(dx) > abs(dy) ? (dx > 0 ? 2 : 0) : dy > 0 ? 3 : 1; else if (dx >= R && dy < R) d = 1; else if (dy >= R && dx > -R) d = 2; else if (dx <= -R && dy > -R) d = 3; else if (dy <= -R && dx < R) d = 0; else d = p.d; if ((d + 2) % 4 === p.d) return -1; const n = this.next(p.b[0], d); return n < 0 || this.occ[n] >= 0 || this.state.foes.some((f) => f.c === n) || this.flood(n, p.b.length) < p.b.length * 0.7 ? -1 : d }
}
