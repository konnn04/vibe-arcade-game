import { clamp, EventLog, msg, rng, round, shuffle, type GameEvent, type GameHost, type HostCtx, type Rng, type Text } from '@arcade/sdk'
import { BOSSES, C, GH, GW, ITEMS, MAPS, MONS, SPAWN, STAGES, stageOf, unfold, type Item, type Mon } from './maps'

export interface Pl { id: string; team: number; x: number; y: number; d: number; mv: boolean; alive: boolean; /** Giây còn lại trong bong bóng. */ bub: number; inv: number; n: number; r: number; s: number; kick: boolean; kim: number; khien: number; out: number }
export interface Bo { id: number; x: number; y: number; t: number; own: string; r: number }
export interface Mo { id: number; k: Mon; x: number; y: number; hp: number; max: number; d: number; s: number }
export interface BombGame { mode: 'ffa' | 'team' | 'coop'; map: number; round: number; phase: 'ready' | 'play' | 'end' | 'over'; t: number; g: number[]; p: Pl[]; b: Bo[]; m: Mo[]; it: { id: number; x: number; y: number; k: Item }[]; /** Ô đang có nước và số giây còn lại. */ fl: [number, number][]; wins: number[]; need: number; kills: Record<string, number>; stage: number; lives: number; left: number; hurry: boolean; note: Text; ev: GameEvent[] }
interface In { mx: number; my: number; b: number; k: number; sb: number; sk: number }
interface AI { think: number; path: number[]; mx: number; my: number; b: number; k: number; lv: number; push: number; px: number }
const blank = (): In => ({ mx: 0, my: 0, b: 0, k: 0, sb: 0, sk: 0 }), DX = [1, -1, 0, 0], DY = [0, 0, 1, -1], FUSE = 2.6
export const MAXN = 7, MAXR = 8, MAXS = 7
const ix = (x: number, y: number) => y * GW + x, inside = (x: number, y: number) => x >= 0 && y >= 0 && x < GW && y < GH

export class BombSim implements GameHost<BombGame> {
  state: BombGame
  private r: Rng; private ev = new EventLog(); private inp = new Map<string, In>(); private off = new Set<string>(); private ai = new Map<string, AI>(); private ids = 0; private slide = new Map<number, [number, number]>(); private owner = new Map<number, string>(); private bag: number[] = []; private done = false; private fall: number[] = []; private fallT = 0; private lv: number; private mt = new Map<number, { t: number; inv: number; sd: number }>()
  constructor(private ctx: HostCtx) {
    const o = ctx.options, mode = (['ffa', 'team', 'coop'].includes(o.mode) ? o.mode : 'ffa') as BombGame['mode']; this.r = rng(ctx.seed); this.lv = { easy: 0.25, mid: 0.6, hard: 0.95 }[o.level ?? 'mid'] ?? 0.6
    for (const p of ctx.players) { this.inp.set(p.id, blank()); if (!p.online) this.off.add(p.id); this.ai.set(p.id, { think: this.r() * 0.2, path: [], mx: 0, my: 0, b: 0, k: 0, lv: this.lv, push: 0, px: -1 }) }
    this.state = { mode, map: 0, round: 0, phase: 'ready', t: 0, g: [], p: [], b: [], m: [], it: [], fl: [], wins: mode === 'team' ? [0, 0] : ctx.players.map(() => 0), need: Number(o.need) || 3, kills: Object.fromEntries(ctx.players.map((p) => [p.id, 0])), stage: clamp(Number(o.stage) || 1, 1, STAGES), lives: 3 + (ctx.players.length > 3 ? 1 : 0), left: 0, hurry: false, note: '', ev: this.ev.list }
    this.next()
  }
  private bot(id: string) { return this.off.has(id) || !!this.ctx.players.find((p) => p.id === id)?.bot }
  setOnline(id: string, on: boolean) { on ? this.off.delete(id) : this.off.add(id); const q = this.inp.get(id); if (q) q.mx = q.my = 0 }
  input(id: string, d: any) { const q = this.inp.get(id); if (!q || !d) return; const n = (v: any) => (Number.isFinite(v) ? clamp(v, -1, 1) : 0); q.mx = n(d.mx); q.my = n(d.my); if (Number.isInteger(d.b)) { if (d.b < q.sb) q.sb = 0; q.b = Math.min(d.b, q.sb + 2) } if (Number.isInteger(d.k)) { if (d.k < q.sk) q.sk = 0; q.k = Math.min(d.k, q.sk + 1) } }
  snapshot() { return this.state }
  hud(id: string) { const s = this.state, p = s.p.find((q) => q.id === id), i = this.ctx.players.findIndex((q) => q.id === id); return p ? { n: p.n, r: p.r, s: p.s, kick: p.kick, kim: p.kim, khien: p.khien, bub: Math.ceil(p.bub), alive: p.alive, coop: s.mode === 'coop', team: s.mode === 'team' ? p.team : -1, wins: s.mode === 'coop' ? s.stage : s.wins[p.team], need: s.mode === 'coop' ? STAGES : s.need, lives: s.lives, kills: s.kills[id] } : null }

  private next() {
    const s = this.state, co = s.mode === 'coop', P = this.ctx.players, st = stageOf(s.stage); if (!this.bag.length) this.bag = shuffle(this.r, MAPS.map((_, i) => i))
    s.map = co ? st.map : this.ctx.options.map && this.ctx.options.map !== 'any' ? Number(this.ctx.options.map) : this.bag.pop()!; s.round++; s.phase = 'ready'; s.t = 0; s.b = []; s.it = []; s.fl = []; s.m = []; s.hurry = false; this.slide.clear(); this.fallT = 0; this.fall = this.spiral(); s.g = unfold(MAPS[s.map]); const old = new Map(s.p.map((p) => [p.id, p]))
    for (const [x, y] of SPAWN) for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (inside(x + a, y + b) && s.g[ix(x + a, y + b)] !== C.wall) s.g[ix(x + a, y + b)] = C.free
    for (let i = 0; i < s.g.length; i++) if (s.g[i] === C.crate && this.r() < (co ? 0.3 : 0.08)) s.g[i] = C.free
    // Chỗ bắt đầu luôn có đường ra: gỡ tường chắn sát chỗ đứng
    const off = Math.floor(this.r() * 8), sp = s.mode === 'ffa' ? SPAWN.map((_, i) => SPAWN[(i + (P.length > 4 ? off : Math.floor(off / 4) * 0)) % 8]) : SPAWN
    const side = (i: number) => P[i].team ?? i % 2
    s.p = P.map((p, i) => { const o = old.get(p.id), keep = co && o, q = co ? SPAWN[[0, 3, 6, 0, 3, 6, 0, 3][i]] : s.mode === 'team' ? SPAWN[[[0, 3, 6, 4], [1, 2, 7, 5]][side(i)][P.slice(0, i).filter((_, k) => side(k) === side(i)).length % 4]] : sp[i]; return { id: p.id, team: s.mode === 'ffa' ? i : s.mode === 'team' ? side(i) : 0, x: q[0], y: q[1], d: 2, mv: false, alive: true, bub: 0, inv: 2, n: keep ? o.n : 1, r: keep ? o.r : 1, s: keep ? o.s : 0, kick: !!(keep && o.kick), kim: keep ? o.kim : 1, khien: keep ? o.khien : 0, out: 0 } })
    if (co) { const free = s.g.map((c, i) => [c, i]).filter(([c, i]) => c !== C.wall && i % GW > 5).map(([, i]) => i); for (const k of st.mons) { const i = free.splice(Math.floor(this.r() * free.length), 1)[0], x = i % GW, y = Math.floor(i / GW); for (const [a, b] of [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]]) if (inside(x + a, y + b) && (s.g[ix(x + a, y + b)] !== C.wall || k === 'boss')) s.g[ix(x + a, y + b)] = C.free; const hp = k === 'boss' ? MONS.boss.hp + st.boss * 3 + P.length * 2 : MONS[k].hp, id = ++this.ids; s.m.push({ id, k, x, y, hp, max: hp, d: Math.floor(this.r() * 4), s: 0 }); this.mt.set(id, { t: 2 + this.r() * 2, inv: 0, sd: 0 }) } s.left = s.m.length; s.note = st.boss >= 0 ? BOSSES[st.boss] : msg('Ải {0}', s.stage) } else s.note = MAPS[s.map].name
    this.ev.push('round')
  }
  private spiral() { const L: number[] = []; let x0 = 0, y0 = 0, x1 = GW - 1, y1 = GH - 1; while (x0 <= x1 && y0 <= y1 && x0 < 4) { for (let x = x0; x <= x1; x++) L.push(ix(x, y0)); for (let y = y0 + 1; y <= y1; y++) L.push(ix(x1, y)); for (let x = x1 - 1; x >= x0; x--) L.push(ix(x, y1)); for (let y = y1 - 1; y > y0; y--) L.push(ix(x0, y)); x0++; y0++; x1--; y1-- } return L }
  private bombAt(x: number, y: number) { return this.state.b.find((b) => Math.round(b.x) === x && Math.round(b.y) === y) }
  private solid(x: number, y: number) { return !inside(x, y) || (this.state.g[ix(x, y)] !== C.free && this.state.g[ix(x, y)] !== C.bush) }
  private block(x: number, y: number) { return this.solid(x, y) || !!this.bombAt(x, y) }

  step(dt: number) {
    const s = this.state; if (this.done) return; s.t += dt
    if (s.phase === 'ready') { if (s.t > 1.5) { s.phase = 'play'; s.t = 0; this.ev.push('go') } return }
    if (s.phase === 'over') { if (s.t > 2.6) this.finish(); return }
    if (s.phase === 'end') { if (s.t > 2.2) { if (s.mode !== 'coop' && s.wins.some((w) => w >= s.need)) this.finish(); else this.next(); return } }
    for (const p of s.p) this.walk(p, dt)
    for (const m of [...s.m]) this.monster(m, dt)
    this.water(dt)
    if (s.phase === 'play' && s.mode !== 'coop' && s.t > 80) { if (!s.hurry) { s.hurry = true; this.ev.push('hurry') } if ((this.fallT -= dt) <= 0 && this.fall.length) { this.fallT = 0.32; const i = this.fall.shift()!, x = i % GW, y = Math.floor(i / GW); if (s.g[i] !== C.wall) { s.g[i] = C.wall; this.ev.push('drop', { x, y }); s.it = s.it.filter((q) => q.x !== x || q.y !== y); const b = this.bombAt(x, y); if (b) s.b.splice(s.b.indexOf(b), 1); for (const p of s.p) if (p.alive && Math.round(p.x) === x && Math.round(p.y) === y) this.die(p, '') } } }
    if (s.phase === 'play') this.judge()
  }
  private judge() {
    const s = this.state
    if (s.mode === 'coop') { s.left = s.m.length; if (!s.left) { s.phase = 'end'; s.t = 0; this.ev.push('win'); this.ctx.setSave('f', s.stage, 'max'); if (s.stage >= STAGES) { s.phase = 'over'; s.note = 'Dẹp yên cả bốn vùng!' } else { s.note = msg('Qua ải {0}!', s.stage); s.stage++; if (s.stage % 5 === 1) s.lives++ } } return }
    const T = new Set(s.p.filter((p) => p.alive).map((p) => p.team)); if (T.size > 1 || (s.p.length < 2 && s.t < 90)) return
    s.phase = 'end'; s.t = 0; const t = [...T][0]; if (t === undefined) s.note = 'Cùng ướt, hoà!'; else { s.wins[t]++; s.note = s.mode === 'team' ? (t ? 'Đội Xanh ăn điểm!' : 'Đội Đỏ ăn điểm!') : msg('{0} thắng ván!', this.ctx.players[t].name); this.ev.push('win', { a: t }) }
  }
  private finish() {
    if (this.done) return; this.done = true; const s = this.state, P = this.ctx.players
    if (s.mode === 'coop') { const ok = s.lives >= 0 && !s.m.length; this.ctx.end({ title: ok ? 'Dẹp yên cả bốn vùng!' : msg('Dừng ở ải {0}', s.stage), rows: [...P].sort((a, b) => s.kills[b.id] - s.kills[a.id]).map((p, i) => ({ id: p.id, name: p.name, color: p.color, rank: i + 1, detail: msg('hạ {0}', s.kills[p.id]) })), ...(ok ? {} : { next: { ...this.ctx.options, stage: String(s.stage) }, nextText: 'Thử lại ải này' }) }); return }
    const sc = (i: number) => s.wins[s.mode === 'team' ? P[i].team ?? i % 2 : i], rows = P.map((p, i) => ({ id: p.id, name: p.name, color: p.color, rank: 1 + P.filter((_, k) => sc(k) > sc(i)).length, detail: msg('{0} ván, hạ {1}', sc(i), s.kills[p.id]) })).sort((a, b) => a.rank - b.rank || s.kills[b.id] - s.kills[a.id])
    this.ctx.end({ title: s.mode === 'team' ? (s.wins[1] > s.wins[0] ? 'Đội Xanh thắng!' : 'Đội Đỏ thắng!') : msg('{0} vô địch!', rows[0].name), rows })
  }

  // ---------- Đi lại ----------
  private walk(p: Pl, dt: number) {
    const s = this.state, bot = this.bot(p.id), a = this.ai.get(p.id)!; p.inv = Math.max(0, p.inv - dt); p.mv = false
    if (!p.alive) { if (s.mode === 'coop' && p.out > 0 && (p.out -= dt) <= 0 && s.phase === 'play') { const q = SPAWN[[0, 3, 6][this.ctx.players.findIndex((o) => o.id === p.id) % 3]]; Object.assign(p, { alive: true, x: q[0], y: q[1], bub: 0, inv: 3, out: 0, kim: Math.max(1, p.kim) }); this.ev.push('back', { x: p.x, y: p.y }) } return }
    let mx: number, my: number, bomb: boolean, use: boolean
    if (bot) { if (s.phase === 'play') this.brain(p, a, dt); else a.mx = a.my = 0; mx = a.mx; my = a.my; bomb = a.b > 0; use = a.k > 0; a.b = a.k = 0 } else { const i = this.inp.get(p.id)!; mx = i.mx; my = i.my; bomb = i.b > i.sb; use = i.k > i.sk; i.sb = i.b; i.sk = i.k }
    if (use && p.bub > 0 && p.kim > 0 && s.phase === 'play') { p.kim--; this.free(p) }
    if (p.bub > 0) { p.bub -= dt; for (const o of s.p) if (o !== p && o.alive && !o.bub && Math.hypot(o.x - p.x, o.y - p.y) < 0.75) { if (o.team === p.team) { this.free(p); this.ev.push('save', { x: p.x, y: p.y, a: o.id }) } else this.die(p, o.id); return } if (p.bub <= 0) return this.die(p, '') }
    if (bomb && !p.bub && s.phase === 'play') this.place(p)
    if (Math.hypot(mx, my) < 0.3) return
    const h = Math.abs(mx) > Math.abs(my), d = h ? (mx > 0 ? 0 : 1) : my > 0 ? 2 : 3; p.d = d; p.mv = true
    let left = (p.bub > 0 ? 0.7 : 3.5 + p.s * 0.55) * dt; const cx = Math.round(p.x), cy = Math.round(p.y), u: 'x' | 'y' = h ? 'x' : 'y', v: 'x' | 'y' = h ? 'y' : 'x', cu = h ? cx : cy, cv = h ? cy : cx, sg = d === 0 || d === 2 ? 1 : -1
    const at = (q: number) => (h ? this.block(cu + sg, q) : this.block(q, cu + sg)), dv = p[v] - cv, past = (p[u] - cu) * sg
    if (past < -0.001) { const m = Math.min(left, -past); p[u] += sg * m; left -= m }
    if (left > 0) {
      if (!at(cv)) { if (Math.abs(dv) > 0.001) { const m = Math.min(left, Math.abs(dv)); p[v] -= Math.sign(dv) * m; left -= m * 0.6 } p[u] += sg * Math.max(0, left) }
      else { const q = cv + Math.sign(dv); if (Math.abs(dv) > 0.12 && !at(q) && !(h ? this.block(cu, q) : this.block(q, cu))) p[v] += Math.sign(dv) * left; else { if (Math.abs(dv) > 0.001) p[v] -= Math.sign(dv) * Math.min(left, Math.abs(dv)); this.shove(p, a, h ? cu + sg : cv, h ? cv : cu + sg, d, dt) } }
    }
    const X = Math.round(p.x), Y = Math.round(p.y), i = s.it.find((q) => q.x === X && q.y === Y); if (i && !p.bub) { s.it = s.it.filter((q) => q !== i); if (i.k === 'n') p.n = Math.min(MAXN, p.n + 1); else if (i.k === 'r') p.r = Math.min(MAXR, p.r + 1); else if (i.k === 's') p.s = Math.min(MAXS, p.s + 1); else if (i.k === 'kick') p.kick = true; else if (i.k === 'kim') p.kim = Math.min(3, p.kim + 1); else p.khien = Math.min(2, p.khien + 1); this.ev.push('get', { x: X, y: Y, a: p.id, b: i.k }) }
  }
  private shove(p: Pl, a: AI, x: number, y: number, d: number, dt: number) {
    if (!inside(x, y) || p.bub) return; const b = this.bombAt(x, y); if (b) { if (p.kick && !this.slide.has(b.id) && !this.block(x + DX[d], y + DY[d])) { this.slide.set(b.id, [DX[d], DY[d]]); this.ev.push('kick', { x, y }) } return }
    if (this.state.g[ix(x, y)] !== C.push) return; const k = ix(x, y) * 4 + d; if (a.px !== k) { a.px = k; a.push = 0 } a.push += dt; const nx = x + DX[d], ny = y + DY[d]; if (a.push > 0.22 && inside(nx, ny) && this.state.g[ix(nx, ny)] === C.free && !this.bombAt(nx, ny) && !this.state.p.some((q) => q.alive && Math.round(q.x) === nx && Math.round(q.y) === ny) && !this.state.m.some((q) => Math.round(q.x) === nx && Math.round(q.y) === ny)) { a.push = 0; this.state.g[ix(nx, ny)] = C.push; this.state.g[ix(x, y)] = C.free; this.state.it = this.state.it.filter((q) => q.x !== nx || q.y !== ny); this.ev.push('push', { x: nx, y: ny, a: d }) }
  }
  private place(p: Pl) { const s = this.state, x = Math.round(p.x), y = Math.round(p.y); if (s.b.filter((b) => b.own === p.id).length >= p.n || this.bombAt(x, y) || this.solid(x, y)) return false; this.lay(x, y, p.id, p.r); return true }
  private lay(x: number, y: number, own: string, r: number, t = FUSE) { const id = ++this.ids; this.state.b.push({ id, x, y, t, own, r }); this.ev.push('lay', { x, y }) }
  private free(p: Pl) { p.bub = 0; p.inv = 1.2; this.ev.push('free', { x: p.x, y: p.y, a: p.id }) }
  private die(p: Pl, by: string) {
    const s = this.state; if (!p.alive || s.phase !== 'play') return; p.alive = false; p.bub = 0; const k = by || this.owner.get(1000 + s.p.indexOf(p)) || ''; if (k && k !== p.id && s.kills[k] !== undefined && s.mode !== 'coop') s.kills[k]++; this.ev.push('out', { x: p.x, y: p.y, a: p.id }); this.ctx.vibrate(p.id, [60, 40, 120])
    if (s.mode === 'coop') { s.lives--; p.out = 3; if (s.lives < 0) { s.phase = 'over'; s.t = 0; s.note = msg('Dừng ở ải {0}', s.stage); this.ev.push('lose') } return }
    // Rơi lại nửa số đồ đã nhặt cho người khác
    const L: Item[] = []; for (let i = 1; i < p.n; i += 2) L.push('n'); for (let i = 1; i < p.r; i += 2) L.push('r'); for (let i = 0; i < p.s; i += 2) L.push('s'); if (p.kick) L.push('kick'); const F = s.g.map((c, i) => [c, i]).filter(([c, i]) => c === C.free && !this.bombAt(i % GW, Math.floor(i / GW)) && !s.it.some((q) => ix(q.x, q.y) === i)); for (const q of L) { const f = F.splice(Math.floor(this.r() * F.length), 1)[0]; if (f) s.it.push({ id: ++this.ids, x: f[1] % GW, y: Math.floor(f[1] / GW), k: q }) }
  }
  private trap(p: Pl, by: string) {
    if (!p.alive || p.bub > 0 || p.inv > 0 || this.state.phase !== 'play') return; if (p.khien > 0) { p.khien--; p.inv = 1.4; this.ev.push('guard', { x: p.x, y: p.y }); return }
    p.bub = 5; this.owner.set(1000 + this.state.p.indexOf(p), by); this.ev.push('trap', { x: p.x, y: p.y, a: p.id }); this.ctx.vibrate(p.id, 80)
  }

  // ---------- Bom nước ----------
  private water(dt: number) {
    const s = this.state
    for (const b of s.b) { b.t -= dt; const v = this.slide.get(b.id); if (v) { const x = Math.round(b.x), y = Math.round(b.y), nx = x + v[0], ny = y + v[1], over = (b.x - x) * v[0] + (b.y - y) * v[1]; if (over >= 0 && (this.solid(nx, ny) || s.b.some((o) => o !== b && Math.round(o.x) === nx && Math.round(o.y) === ny) || [...s.p.filter((p) => p.alive), ...s.m].some((p) => Math.round(p.x) === nx && Math.round(p.y) === ny && Math.hypot(p.x - b.x, p.y - b.y) < 1))) { b.x = x; b.y = y; this.slide.delete(b.id) } else { b.x += v[0] * 8 * dt; b.y += v[1] * 8 * dt } } }
    let q = s.b.filter((b) => b.t <= 0); const cut = new Set<number>()
    while (q.length) { const b = q.pop()!; if (!s.b.includes(b)) continue; s.b.splice(s.b.indexOf(b), 1); this.slide.delete(b.id); const x = clamp(Math.round(b.x), 0, GW - 1), y = clamp(Math.round(b.y), 0, GH - 1), arm = [0, 0, 0, 0]; const wet = (X: number, Y: number) => { const i = ix(X, Y), f = s.fl.find((v) => v[0] === i); if (f) f[1] = 0.45; else s.fl.push([i, 0.45]); this.owner.set(i, b.own); const o = this.bombAt(X, Y); if (o) q.push(o) }; wet(x, y); for (let d = 0; d < 4; d++) for (let k = 1; k <= b.r; k++) { const X = x + DX[d] * k, Y = y + DY[d] * k; if (!inside(X, Y) || s.g[ix(X, Y)] === C.wall) break; arm[d] = k; const c = s.g[ix(X, Y)]; if (c === C.crate || c === C.push) { cut.add(ix(X, Y)); break } if (c === C.bush) cut.add(ix(X, Y)); else { const it = s.it.find((v) => v.x === X && v.y === Y); if (it) { s.it = s.it.filter((v) => v !== it); this.ev.push('lost', { x: X, y: Y }) } } wet(X, Y) } this.ev.push('boom', { x, y, a: arm }) }
    for (const i of cut) { const c = s.g[i], x = i % GW, y = Math.floor(i / GW); s.g[i] = C.free; this.ev.push('break', { x, y, a: c }); if (c !== C.bush && this.r() < (s.mode === 'coop' ? 0.34 : 0.42)) { const L = Object.entries(ITEMS) as [Item, [string, number]][]; let k = this.r() * L.reduce((a, [, v]) => a + v[1], 0); for (const [n, v] of L) if ((k -= v[1]) <= 0) { s.it.push({ id: ++this.ids, x, y, k: n }); break } } }
    for (const f of s.fl) { f[1] -= dt; const x = f[0] % GW, y = Math.floor(f[0] / GW), by = this.owner.get(f[0]) ?? ''; for (const p of s.p) if (Math.abs(p.x - x) < 0.62 && Math.abs(p.y - y) < 0.62) this.trap(p, by); for (const m of [...s.m]) if (Math.abs(m.x - x) < (m.k === 'boss' ? 1.1 : 0.7) && Math.abs(m.y - y) < (m.k === 'boss' ? 1.1 : 0.7)) this.splash(m, by) }
    s.fl = s.fl.filter((f) => f[1] > 0)
  }
  private splash(m: Mo, by: string) { const v = this.mt.get(m.id)!; if (v.inv > 0 || m.k === 'boss' && !by) return; m.hp--; v.inv = m.k === 'boss' ? 0.9 : 0.6; this.ev.push('ouch', { x: m.x, y: m.y, a: m.id }); if (m.hp <= 0) { this.state.m = this.state.m.filter((q) => q !== m); if (this.state.kills[by] !== undefined) this.state.kills[by] += m.k === 'boss' ? 5 : 1; this.ev.push('dead', { x: m.x, y: m.y, a: m.k }); if (m.k === 'boss') for (const q of this.state.m) this.mt.get(q.id)!.inv = 0 } }

  // ---------- Quái ----------
  private monster(m: Mo, dt: number) {
    const s = this.state, v = this.mt.get(m.id)!, K = MONS[m.k], w = Math.floor((s.stage - 1) / 5); v.inv = Math.max(0, v.inv - dt); v.t -= dt; if (s.phase !== 'play') return
    const boss = m.k === 'boss', open = (x: number, y: number) => inside(x, y) && (m.k === 'ghost' ? s.g[ix(x, y)] !== C.wall : !this.solid(x, y)) && !this.bombAt(x, y)
    if (boss) { // Trùm: báo trước một giây rồi quăng bom quanh người chơi hoặc phun nước chữ thập
      if (m.s > 0) { m.s = Math.max(0, m.s - dt); if (!m.s) { const L = s.p.filter((p) => p.alive && !p.bub); if (v.sd % 2 || !L.length) { const x = Math.round(m.x), y = Math.round(m.y); for (let d = 0; d < 4; d++) for (let k = 1; k <= 3 + w; k++) { const X = x + DX[d] * k, Y = y + DY[d] * k; if (!inside(X, Y) || s.g[ix(X, Y)] === C.wall) break; if (s.g[ix(X, Y)] === C.crate) { s.g[ix(X, Y)] = C.free; this.ev.push('break', { x: X, y: Y, a: C.crate }) } s.fl.push([ix(X, Y), 0.5]); this.owner.set(ix(X, Y), '') } this.ev.push('boom', { x, y, a: [3 + w, 3 + w, 3 + w, 3 + w] }) } else for (let k = 0; k < 2 + w; k++) { const t = L[k % L.length], x = clamp(Math.round(t.x) + Math.floor(this.r() * 5) - 2, 0, GW - 1), y = clamp(Math.round(t.y) + Math.floor(this.r() * 5) - 2, 0, GH - 1); if (!this.block(x, y)) this.lay(x, y, '', 1 + Math.min(2, w), 2.2 + k * 0.2) } v.sd++; v.t = 3.6 - w * 0.4 - (1 - m.hp / m.max) } return }
      if (v.t <= 0) { m.s = 1; this.ev.push('warn', { x: m.x, y: m.y, a: m.id }); return } }
    if (m.k === 'frog' && v.t <= 0) { v.t = 5 + this.r() * 3; const x = Math.round(m.x), y = Math.round(m.y); if (!this.block(x, y)) this.lay(x, y, '', 1) }
    const x = Math.round(m.x), y = Math.round(m.y), over = (m.x - x) * DX[m.d] + (m.y - y) * DY[m.d], stepv = K.sp * (1 + w * 0.08) * dt
    if (over >= -0.001 && over < stepv + 0.02) {
      const T = s.p.filter((p) => p.alive && !p.bub).sort((a, b) => Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(b.x - m.x, b.y - m.y))[0], D = [0, 1, 2, 3].filter((d) => open(x + DX[d], y + DY[d])); let d = m.d
      if (!D.length) { m.x = x; m.y = y; m.d = Math.floor(this.r() * 4) } else { const hunt = T && (boss || (m.k === 'crab' ? Math.abs(T.x - m.x) < 0.8 || Math.abs(T.y - m.y) < 0.8 || this.r() < 0.35 : this.r() < 0.25)); if (hunt) d = D.sort((a, b) => Math.hypot(x + DX[a] - T.x, y + DY[a] - T.y) - Math.hypot(x + DX[b] - T.x, y + DY[b] - T.y))[0]; else if (!D.includes(d) || this.r() < 0.22) d = D[Math.floor(this.r() * D.length)]; if (d !== m.d) { m.x = x; m.y = y } m.d = d; m.x += DX[d] * stepv; m.y += DY[d] * stepv }
    } else { m.x += DX[m.d] * stepv; m.y += DY[m.d] * stepv; if (this.block(x + DX[m.d], y + DY[m.d]) && over > 0 && !open(x + DX[m.d], y + DY[m.d])) { m.x = x; m.y = y; m.d ^= 1 } }
    m.x = clamp(m.x, 0, GW - 1); m.y = clamp(m.y, 0, GH - 1)
    for (const p of s.p) if (p.alive && Math.hypot(p.x - m.x, p.y - m.y) < (boss ? 1.05 : 0.6)) { if (p.bub > 0) { if (p.bub < 4) this.die(p, '') } else this.trap(p, '') }
  }

  // ---------- Máy chơi ----------
  /** Bao lâu nữa ô nào bị nước quét tới, tính cả nổ dây chuyền. */
  private danger(extra?: { x: number; y: number; r: number }): Float32Array {
    const s = this.state, D = new Float32Array(GW * GH).fill(99), L = s.b.map((b) => ({ x: Math.round(b.x), y: Math.round(b.y), r: b.r, t: b.t })); if (extra) L.push({ ...extra, t: FUSE })
    const cells = (b: { x: number; y: number; r: number }) => { const o = [ix(b.x, b.y)]; for (let d = 0; d < 4; d++) for (let k = 1; k <= b.r; k++) { const X = b.x + DX[d] * k, Y = b.y + DY[d] * k; if (!inside(X, Y) || s.g[ix(X, Y)] === C.wall) break; o.push(ix(X, Y)); if (s.g[ix(X, Y)] === C.crate || s.g[ix(X, Y)] === C.push) break } return o }, A = L.map((b) => ({ b, c: cells(b) }))
    for (let k = 0; k < 4; k++) { let ch = false; for (const { b, c } of A) for (const o of A) if (o.b.t > b.t + 0.01 && c.includes(ix(o.b.x, o.b.y))) { o.b.t = b.t; ch = true } if (!ch) break }
    for (const { b, c } of A) for (const i of c) D[i] = Math.min(D[i], Math.max(0, b.t)); for (const [i] of s.fl) D[i] = 0
    for (const m of s.m) for (let d = -1; d < 5; d++) { const x = Math.round(m.x) + (d < 0 ? 0 : d < 4 ? DX[d] : DX[m.d] * 2), y = Math.round(m.y) + (d < 0 ? 0 : d < 4 ? DY[d] : DY[m.d] * 2); if (inside(x, y)) D[ix(x, y)] = Math.min(D[ix(x, y)], 0.1); if (m.k === 'boss' && m.s > 0) for (let q = 0; q < 4; q++) for (let k = 0; k < 6; k++) { const X = Math.round(m.x) + DX[q] * k, Y = Math.round(m.y) + DY[q] * k; if (inside(X, Y)) D[ix(X, Y)] = Math.min(D[ix(X, Y)], m.s) } }
    if (s.hurry) for (const i of this.fall.slice(0, 10)) D[i] = Math.min(D[i], 1)
    return D
  }
  private bfs(p: Pl, D: Float32Array, start = ix(Math.round(p.x), Math.round(p.y))) {
    const dist = new Int16Array(GW * GH).fill(-1), from = new Int16Array(GW * GH).fill(-1), sp = 3.5 + p.s * 0.55, q = [start]; dist[start] = 0
    for (let h = 0; h < q.length; h++) { const i = q[h], x = i % GW, y = Math.floor(i / GW); for (let d = 0; d < 4; d++) { const X = x + DX[d], Y = y + DY[d]; if (!inside(X, Y)) continue; const j = ix(X, Y); if (dist[j] >= 0 || this.block(X, Y)) continue; const t = (dist[i] + 1) / sp; if (D[j] < 90 && !(t + 0.35 < D[j]) && !(D[j] > 0.5 && t > D[j] + 0.55)) continue; if (D[j] < 0.5 && D[j] <= t + 0.35) continue; dist[j] = dist[i] + 1; from[j] = i; q.push(j) } }
    return { dist, from }
  }
  private brain(p: Pl, a: AI, dt: number) {
    if ((a.think -= dt) > 0) return this.follow(p, a); const s = this.state, r = this.r, lv = a.lv; a.think = 0.09 + (1 - lv) * 0.12 * r(); const me = ix(Math.round(p.x), Math.round(p.y))
    if (p.bub > 0) { const m = s.p.find((o) => o !== p && o.alive && !o.bub && o.team === p.team); a.path = []; a.mx = m ? Math.sign(m.x - p.x) * (Math.abs(m.x - p.x) > Math.abs(m.y - p.y) ? 1 : 0.1) : 0; a.my = m ? Math.sign(m.y - p.y) * (Math.abs(m.x - p.x) > Math.abs(m.y - p.y) ? 0.1 : 1) : 0; if (p.kim && p.bub < 4.4 && r() < 0.1 + lv * 0.2) a.k = 1; return }
    const D = this.danger(), B = this.bfs(p, D), walk = (j: number) => { const L: number[] = []; while (j >= 0 && j !== me) { L.unshift(j); j = B.from[j] } a.path = L }
    if (D[me] < 90) { let best = -1, bv = 1e9; for (let i = 0; i < D.length; i++) if (B.dist[i] >= 0 && D[i] > 90 && B.dist[i] < bv) { bv = B.dist[i]; best = i } if (best >= 0) walk(best); else { let far = me; for (let i = 0; i < D.length; i++) if (B.dist[i] >= 0 && D[i] > D[far]) far = i; walk(far) } return this.follow(p, a) }
    const foes: { x: number; y: number; bub?: number }[] = s.mode === 'coop' ? s.m : s.p.filter((o) => o.alive && o.team !== p.team), val = (i: number) => { // Đặt bom ở đây thì được gì
      let v = 0; const x = i % GW, y = Math.floor(i / GW); for (let d = 0; d < 4; d++) for (let k = 1; k <= p.r; k++) { const X = x + DX[d] * k, Y = y + DY[d] * k; if (!inside(X, Y) || s.g[ix(X, Y)] === C.wall) break; if (foes.some((o) => Math.round(o.x) === X && Math.round(o.y) === Y && !o.bub)) v += 5; if (s.g[ix(X, Y)] === C.crate || s.g[ix(X, Y)] === C.push) { v += 1; break } } for (const o of foes) if (Math.round(o.x) === x && Math.round(o.y) === y) v += 5; return v }
    const mine = s.b.filter((b) => b.own === p.id).length, can = mine < p.n; let best = -1, bv = 0
    for (let i = 0; i < D.length; i++) { if (B.dist[i] < 0 || D[i] < 90) continue; const x = i % GW, y = Math.floor(i / GW); let v = 0; const it = s.it.find((q) => q.x === x && q.y === y); if (it) v = 4; for (const o of s.p) if (o !== p && o.alive && o.bub > 0 && Math.round(o.x) === x && Math.round(o.y) === y) v = 14; if (can) v = Math.max(v, val(i) * 1.1); v /= B.dist[i] + 2.5; if (v > bv) { bv = v; best = i } }
    if (best < 0) { // Chưa có việc gì hay: tiến lại gần địch
      const T = [...foes].sort((m, n) => Math.hypot(m.x - p.x, m.y - p.y) - Math.hypot(n.x - p.x, n.y - p.y))[0]; let bd = 1e9; if (T) for (let i = 0; i < D.length; i++) if (B.dist[i] >= 0 && D[i] > 90) { const d = Math.hypot((i % GW) - T.x, Math.floor(i / GW) - T.y) + r() * 1.5; if (d < bd) { bd = d; best = i } } }
    if (best >= 0) walk(best)
    if (can && val(me) > 0 && (best === me || val(me) >= 5) && r() < 0.35 + lv * 0.6) { const x = me % GW, y = Math.floor(me / GW), D2 = this.danger({ x, y, r: p.r }), E = this.bfs(p, D2, me); let ok = -1, od = 9; for (let i = 0; i < D2.length; i++) if (E.dist[i] >= 0 && D2[i] > 90 && E.dist[i] < od) { od = E.dist[i]; ok = i } if (ok >= 0 && (od < 6 || r() > lv)) { a.b = 1; B.from = E.from; walk(ok); a.think = 0.05 } }
    this.follow(p, a)
  }
  private follow(p: Pl, a: AI) { while (a.path.length) { const i = a.path[0], x = i % GW, y = Math.floor(i / GW); if (Math.abs(p.x - x) < 0.13 && Math.abs(p.y - y) < 0.13) { a.path.shift(); continue } const dx = x - p.x, dy = y - p.y; if (Math.abs(dx) > Math.abs(dy)) { a.mx = Math.sign(dx); a.my = 0 } else { a.my = Math.sign(dy); a.mx = 0 } return } a.mx = a.my = 0; void round }
}
